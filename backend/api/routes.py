"""Маршруты API."""

from __future__ import annotations

import numpy as np
from fastapi import APIRouter, File, HTTPException, UploadFile
from fastapi.responses import JSONResponse
from starlette.concurrency import run_in_threadpool

from backend.afm.channels import channel_unit
from backend.afm.reader import SpmError
from backend.afm.service import (
    DocumentStore,
    channel_payload,
    open_document,
    preview_document,
)
from backend.api.schemas import (
    ChannelDataResponse,
    HealthResponse,
    PreviewResponse,
    RoughnessRequest,
    RoughnessResponse,
    UploadResponse,
)
from backend.config import MAX_UPLOAD_BYTES

router = APIRouter(prefix="/api", tags=["afm"])
store = DocumentStore()


def _http_error(exc: SpmError, status: int = 422) -> HTTPException:
    return HTTPException(status_code=status, detail=str(exc))


@router.get("/health", response_model=HealthResponse)
async def health() -> HealthResponse:
    return HealthResponse()


@router.post("/upload", response_model=UploadResponse)
async def upload(file: UploadFile = File(...)):
    filename = file.filename or ""
    if not filename.lower().endswith(".spm"):
        raise HTTPException(status_code=400, detail="Ожидается файл с расширением .spm")

    raw = await file.read()
    await file.close()

    if not raw:
        raise HTTPException(status_code=400, detail="Загруженный файл пуст")
    if len(raw) > MAX_UPLOAD_BYTES:
        raise HTTPException(
            status_code=413,
            detail=f"Файл больше допустимых {MAX_UPLOAD_BYTES // (1024 * 1024)} МБ",
        )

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
    filename = file.filename or ""
    if not filename.lower().endswith(".spm"):
        raise HTTPException(status_code=400, detail="Ожидается файл с расширением .spm")

    raw = await file.read()
    await file.close()

    if not raw:
        raise HTTPException(status_code=400, detail="Загруженный файл пуст")
    if len(raw) > MAX_UPLOAD_BYTES:
        raise HTTPException(
            status_code=413,
            detail=f"Файл больше допустимых {MAX_UPLOAD_BYTES // (1024 * 1024)} МБ",
        )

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
    """Ra / Rq по прямоугольной области — алгоритм из viewer3d.py."""
    try:
        document = store.get(request.session_id)
        channel = document.get(request.channel)
    except SpmError as exc:
        raise _http_error(exc, status=404) from exc

    array = channel.array
    rows, cols = array.shape

    x1, x2 = sorted((int(np.clip(request.x1, 0, cols - 1)), int(np.clip(request.x2, 0, cols - 1))))
    y1, y2 = sorted((int(np.clip(request.y1, 0, rows - 1)), int(np.clip(request.y2, 0, rows - 1))))

    if x2 - x1 < 2 or y2 - y1 < 2:
        raise HTTPException(status_code=422, detail="Выделенная область слишком мала")

    values = array[y1:y2, x1:x2].ravel()
    values = values[values != 0]
    if values.size < 10:
        raise HTTPException(status_code=422, detail="В выделенной области недостаточно данных")

    # viewer3d.py::calculate_roughness возвращает Ra/Rq в единицах данных канала
    # (без умножения на масштаб пикселя), поэтому повторяем это точно.
    deviations = values - np.mean(values)

    return RoughnessResponse(
        Ra=float(np.mean(np.abs(deviations))),
        Rq=float(np.sqrt(np.mean(deviations ** 2))),
        mean=float(np.mean(values)),
        unit=channel_unit(channel.name) or "nm",
        pixels=int(values.size),
        region={"x1": x1, "y1": y1, "x2": x2, "y2": y2},
    )


@router.delete("/files/{session_id}")
async def delete_file(session_id: str):
    try:
        store.get(session_id)
    except SpmError as exc:
        raise _http_error(exc, status=404) from exc
    store.remove(session_id)
    return JSONResponse({"success": True})