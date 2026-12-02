"""Маршруты API."""

from __future__ import annotations

import numpy as np
from fastapi import APIRouter, File, HTTPException, UploadFile
from fastapi.responses import JSONResponse
from starlette.concurrency import run_in_threadpool

from backend.afm.channels import channel_unit
from backend.afm.processing import (
    distance,
    iso_parameters,
    line_smooth,
    median_filter,
    plane_level,
    polygon_mask,
    profile,
    region_stats,
    row_level,
    smooth_2d,
)
from backend.afm.reader import SpmError
from backend.afm.service import (
    DocumentStore,
    channel_payload,
    open_document,
    preview_document,
)
from backend.api.schemas import (
    ChannelDataResponse,
    DistanceRequest,
    DistanceResponse,
    HealthResponse,
    PreviewResponse,
    ProcessingRequest,
    ProcessingResponse,
    ProfileRequest,
    ProfileResponse,
    RoughnessRequest,
    RoughnessResponse,
    UploadResponse,
)
from backend.accounts import store as accounts
from backend.config import DATA_DIR, MAX_UPLOAD_BYTES

router = APIRouter(prefix="/api", tags=["afm"])
store = DocumentStore()


def _http_error(exc: SpmError, status: int = 422) -> HTTPException:
    return HTTPException(status_code=status, detail=str(exc))


def _check_upload(filename: str, raw: bytes) -> None:
    if not filename.lower().endswith(".spm"):
        raise HTTPException(status_code=400, detail="Ожидается файл с расширением .spm")
    if not raw:
        raise HTTPException(status_code=400, detail="Загруженный файл пуст")
    if len(raw) > MAX_UPLOAD_BYTES:
        raise HTTPException(
            status_code=413,
            detail=f"Файл больше допустимых {MAX_UPLOAD_BYTES // (1024 * 1024)} МБ",
        )


async def _read_upload(file: UploadFile) -> tuple[str, bytes]:
    filename = file.filename or ""
    raw = await file.read()
    await file.close()
    _check_upload(filename, raw)
    return filename, raw


@router.get("/health", response_model=HealthResponse)
async def health() -> HealthResponse:
    return HealthResponse()


@router.get("/ready")
async def ready() -> dict:
    """Готовность сервера: база данных и каталог данных доступны."""
    try:
        accounts.init_db()
        removed = accounts.cleanup_expired_sessions()
        with accounts.db() as connection:
            connection.execute("SELECT 1").fetchone()
        return {
            "status": "ready",
            "database": "ok",
            "data_dir": str(DATA_DIR),
            "expired_sessions_removed": removed,
        }
    except Exception as exc:
        raise HTTPException(status_code=503, detail=f"Сервер не готов: {exc}") from exc


@router.post("/upload", response_model=UploadResponse)
async def upload(file: UploadFile = File(...)):
    filename, raw = await _read_upload(file)

    try:
        document = open_document(filename, raw)
    except SpmError as exc:
        raise _http_error(exc, status=400) from exc

    store.add(document)
    primary = document.get(None)
    summary = document.summary()

    return UploadResponse(
        session_id=summary["session_id"],
        filename=summary["filename"],
        size_bytes=summary["size_bytes"],
        channels=summary["channels"],
        default_channel=summary["default_channel"],
        labels=summary["labels"],
        units=summary["units"],
        rows=summary["rows"],
        cols=summary["cols"],
        min=summary["min"],
        max=summary["max"],
        errors=summary["errors"],
        data=ChannelDataResponse(**channel_payload(primary)),
    )


@router.post("/preview", response_model=PreviewResponse)
async def preview(file: UploadFile = File(...)):
    """Миниатюра 2D-канала для сетки превью папки.

    Разбор идёт в пуле потоков: иначе папка из десятков файлов блокировала бы
    event loop и остальные запросы сервера ждали бы очереди.
    """
    filename, raw = await _read_upload(file)
    try:
        summary = await run_in_threadpool(preview_document, filename, raw)
    except SpmError as exc:
        raise _http_error(exc, status=422) from exc

    return PreviewResponse(**summary)


@router.get("/files", response_model=list[dict])
async def list_files():
    return store.list()


@router.get("/files/{session_id}")
async def file_info(session_id: str):
    try:
        document = store.get(session_id)
    except SpmError as exc:
        raise _http_error(exc, status=404) from exc
    return document.summary()


@router.get("/files/{session_id}/channel/{channel}", response_model=ChannelDataResponse)
async def get_channel(session_id: str, channel: str):
    try:
        document = store.get(session_id)
        data = document.get(channel)
    except SpmError as exc:
        raise _http_error(exc, status=404) from exc
    return ChannelDataResponse(**channel_payload(data))


@router.post("/roughness", response_model=RoughnessResponse)
async def roughness(request: RoughnessRequest):
    """Ra / Rq по прямоугольнику или по обведённой области — как в viewer3d.py."""
    try:
        document = store.get(request.session_id)
        channel = document.get(request.channel)
    except SpmError as exc:
        raise _http_error(exc, status=404) from exc

    array = channel.array
    rows, cols = array.shape

    if request.polygon and len(request.polygon) >= 3:
        points = [
            [float(point[0]), float(point[1])]
            for point in request.polygon
            if len(point) >= 2
        ]
        mask = polygon_mask(rows, cols, points)
        if int(mask.sum()) < 10:
            raise HTTPException(
                status_code=422, detail="В обведённой области недостаточно данных"
            )
        ra, rq, mean, pixels = region_stats(array, mask)
        ys, xs = np.nonzero(mask)
        region = {
            "x1": int(xs.min()),
            "y1": int(ys.min()),
            "x2": int(xs.max()),
            "y2": int(ys.max()),
        }
    else:
        x1, x2 = sorted(
            (int(np.clip(request.x1, 0, cols - 1)), int(np.clip(request.x2, 0, cols - 1)))
        )
        y1, y2 = sorted(
            (int(np.clip(request.y1, 0, rows - 1)), int(np.clip(request.y2, 0, rows - 1)))
        )

        if x2 - x1 < 2 or y2 - y1 < 2:
            raise HTTPException(status_code=422, detail="Выделенная область слишком мала")

        mask = np.zeros((rows, cols), dtype=bool)
        mask[y1:y2, x1:x2] = True
        ra, rq, mean, pixels = region_stats(array, mask)
        if pixels < 10:
            raise HTTPException(
                status_code=422, detail="В выделенной области недостаточно данных"
            )
        region = {"x1": x1, "y1": y1, "x2": x2, "y2": y2}

    return RoughnessResponse(
        Ra=ra,
        Rq=rq,
        mean=mean,
        unit=channel_unit(channel.name) or "nm",
        pixels=pixels,
        region=region,
        parameters=iso_parameters(array, mask, channel.scale),
        scale_nm_per_pixel=float(channel.scale or 0),
    )


@router.post("/processing", response_model=ProcessingResponse)
async def processing(request: ProcessingRequest):
    """Фильтры и выравнивание канала. Результат заменяет данные сессии."""
    try:
        document = store.get(request.session_id)
        channel = document.get(request.channel)
    except SpmError as exc:
        raise _http_error(exc, status=404) from exc

    action = request.action
    info: dict[str, float] = {}

    try:
        if action == "plane":
            result, coefficients = plane_level(channel.array)
            info = coefficients
        elif action == "median":
            result = median_filter(channel.array, request.size)
            info = {"size": float(request.size)}
        elif action == "rowlevel":
            result = row_level(channel.array)
        elif action == "smooth":
            result = smooth_2d(line_smooth(channel.array))
        elif action == "undo":
            return ProcessingResponse(
                action=action,
                info={},
                data=ChannelDataResponse(**channel_payload(document.undo_channel(channel.name))),
            )
        elif action == "reset":
            result = document.reload_channel(channel.name).array
        else:  # pragma: no cover - Literal в схеме уже отсекает такое
            raise HTTPException(status_code=400, detail=f"Неизвестное действие: {action}")

        updated = document.replace_channel(channel.name, result)
    except SpmError as exc:
        raise _http_error(exc, status=422) from exc

    return ProcessingResponse(
        action=action,
        info=info,
        data=ChannelDataResponse(**channel_payload(updated)),
    )


@router.post("/profile", response_model=ProfileResponse)
async def channel_profile(request: ProfileRequest):
    """2D-профиль вдоль линии разреза."""
    try:
        document = store.get(request.session_id)
        channel = document.get(request.channel)
    except SpmError as exc:
        raise _http_error(exc, status=404) from exc

    payload = profile(
        channel.array,
        channel.scale,
        request.a.model_dump(),
        request.b.model_dump(),
        request.samples,
    )
    payload["unit"] = channel_unit(channel.name) or "nm"
    return ProfileResponse(**payload)


@router.post("/distance", response_model=DistanceResponse)
async def measure_distance(request: DistanceRequest):
    """Расстояние и разница высот между двумя точками."""
    try:
        document = store.get(request.session_id)
        channel = document.get(request.channel)
    except SpmError as exc:
        raise _http_error(exc, status=404) from exc

    payload = distance(
        channel.array,
        channel.scale,
        request.a.model_dump(),
        request.b.model_dump(),
    )
    payload["unit"] = channel_unit(channel.name) or "nm"
    return DistanceResponse(**payload)


@router.delete("/files/{session_id}")
async def delete_file(session_id: str):
    try:
        store.get(session_id)
    except SpmError as exc:
        raise _http_error(exc, status=404) from exc
    store.remove(session_id)
    return JSONResponse({"success": True})
