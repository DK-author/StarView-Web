"""Маршруты API."""

from __future__ import annotations

import json
from pathlib import Path

import numpy as np
from fastapi import APIRouter, File, HTTPException, UploadFile
from fastapi.responses import JSONResponse
from starlette.concurrency import run_in_threadpool

from backend.afm import annotations as annotation_store
from backend.afm import catalog
from backend.afm.cells import analyze_cells
from backend.afm.channels import channel_unit
from backend.afm.processing import (
    bearing,
    clean_spikes,
    depth_width,
    distance,
    flatten_rows,
    gaussian_line,
    iso_parameters,
    line_smooth,
    median_filter,
    particles,
    plane_level,
    polygon_mask,
    remove_region,
    profile,
    psd,
    region_stats,
    scan_quality,
    smooth_2d,
)
from backend.afm.reader import SpmError
from backend.afm.service import (
    DocumentStore,
    channel_payload,
    document_thumb,
    open_document,
    preview_document,
)
from backend.api.schemas import (
    BearingRequest,
    BearingResponse,
    CellAnalysisRequest,
    DepthRequest,
    DepthResponse,
    CellAnalysisResponse,
    ChannelDataResponse,
    DistanceRequest,
    DistanceResponse,
    HealthResponse,
    ParticleRequest,
    ParticleResponse,
    PreviewResponse,
    ProcessingRequest,
    ProcessingResponse,
    ProfileRequest,
    ProfileResponse,
    PsdRequest,
    PsdResponse,
    QualityRequest,
    QualityResponse,
    RoughnessRequest,
    RoughnessResponse,
    UploadResponse,
)
from backend.accounts import core as accounts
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
    embedded = annotation_store.extract(raw) or {}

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
        annotations=embedded.get("annotations") or [],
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

        # Границы включительные: рамка на карте нарисована от x1 до x2 и от y1
        # до y2, поэтому последний столбец и строка тоже входят в область.
        mask = np.zeros((rows, cols), dtype=bool)
        mask[y1 : y2 + 1, x1 : x2 + 1] = True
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
        elif action == "flatten":
            result = flatten_rows(channel.array, request.order)
            info = {"order": float(request.order)}
        elif action == "gaussian":
            result = gaussian_line(channel.array, request.sigma, request.axis)
            info = {"sigma": float(request.sigma)}
        elif action == "highpass":
            result = gaussian_line(channel.array, request.sigma, request.axis, highpass=True)
            info = {"sigma": float(request.sigma)}
        elif action == "clean":
            result, replaced = clean_spikes(channel.array, request.level)
            info = {"replaced": float(replaced), "level": float(request.level)}
        elif action == "median":
            # Размер окна медианы всегда нечётный: сообщаем фактический, иначе
            # при size=4 в отчёте одно число, а фильтр применяется с другим.
            side = int(request.size)
            if side % 2 == 0:
                side += 1
            side = max(3, min(9, side))
            result = median_filter(channel.array, side)
            info = {"size": float(side)}
        elif action == "smooth":
            result = smooth_2d(line_smooth(channel.array))
        elif action == "remove":
            rows, cols = channel.array.shape
            if request.polygon:
                mask = polygon_mask(rows, cols, request.polygon)
            elif request.x1 is not None and request.y1 is not None and request.x2 is not None and request.y2 is not None:
                x1 = max(0, min(int(request.x1), int(request.x2)))
                x2 = min(cols - 1, max(int(request.x1), int(request.x2)))
                y1 = max(0, min(int(request.y1), int(request.y2)))
                y2 = min(rows - 1, max(int(request.y1), int(request.y2)))
                mask = np.zeros((rows, cols), dtype=bool)
                mask[y1 : y2 + 1, x1 : x2 + 1] = True
            else:
                raise HTTPException(status_code=422, detail="Не указана область для удаления")
            if not bool(mask.any()):
                raise HTTPException(status_code=422, detail="Пустая область")
            result = remove_region(channel.array, mask)
            info = {"pixels": float(mask.sum())}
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
        request.full_line,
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


@router.post("/bearing", response_model=BearingResponse)
async def bearing_analysis(request: BearingRequest):
    """Кривая опорной площади и глубины уровней (Bearing Analysis)."""
    try:
        document = store.get(request.session_id)
        channel = document.get(request.channel)
    except SpmError as exc:
        raise _http_error(exc, status=404) from exc

    payload = await run_in_threadpool(bearing, channel.array)
    if not payload:
        raise HTTPException(status_code=422, detail="В канале нет данных для расчёта")
    payload["unit"] = channel_unit(channel.name) or "nm"
    payload["scale_nm_per_pixel"] = float(channel.scale or 0)
    return BearingResponse(**payload)


@router.post("/psd", response_model=PsdResponse)
async def psd_analysis(request: PsdRequest):
    """Спектральная плотность мощности с усреднением по кольцам."""
    try:
        document = store.get(request.session_id)
        channel = document.get(request.channel)
    except SpmError as exc:
        raise _http_error(exc, status=404) from exc

    payload = await run_in_threadpool(psd, channel.array, channel.scale)
    if not payload:
        raise HTTPException(status_code=422, detail="В канале нет данных для спектра")
    payload["scale_nm_per_pixel"] = float(channel.scale or 0)
    return PsdResponse(**payload)


@router.post("/particles", response_model=ParticleResponse)
async def particle_analysis(request: ParticleRequest):
    """Particle Analysis: порог, связные области, морфология, метрики."""
    try:
        document = store.get(request.session_id)
        channel = document.get(request.channel)
    except SpmError as exc:
        raise _http_error(exc, status=404) from exc

    payload = await run_in_threadpool(
        particles,
        channel.array,
        channel.scale,
        request.threshold_percent,
        request.direction,
        request.neighborhood,
        request.pixels_off,
        request.include_boundary,
        request.filter_sigma,
        request.max_particles,
    )
    if not payload:
        raise HTTPException(status_code=422, detail="Порог не дал ни одной частицы")
    payload["unit"] = channel_unit(channel.name) or "nm"
    payload["scale_nm_per_pixel"] = float(channel.scale or 0)
    return ParticleResponse(**payload)


@router.post("/quality", response_model=QualityResponse)
async def quality_analysis(request: QualityRequest):
    """Проверка скана: спайки и сбойные строки (упрощённый Tip Qualification)."""
    try:
        document = store.get(request.session_id)
        channel = document.get(request.channel)
    except SpmError as exc:
        raise _http_error(exc, status=404) from exc

    payload = await run_in_threadpool(scan_quality, channel.array, request.sigma)
    if not payload:
        raise HTTPException(status_code=422, detail="В канале нет данных для проверки")
    payload["unit"] = channel_unit(channel.name) or "nm"
    return QualityResponse(**payload)


@router.post("/depth", response_model=DepthResponse)
async def depth_analysis(request: DepthRequest):
    """Depth и Width: два пика гистограммы высот."""
    try:
        document = store.get(request.session_id)
        channel = document.get(request.channel)
    except SpmError as exc:
        raise _http_error(exc, status=404) from exc

    payload = await run_in_threadpool(
        depth_width,
        channel.array,
        request.bins,
        request.cutoff,
        request.peak_fraction,
    )
    if not payload:
        raise HTTPException(status_code=422, detail="В канале нет данных для гистограммы")
    payload["unit"] = channel_unit(channel.name) or "nm"
    return DepthResponse(**payload)


@router.post("/cells/analyze", response_model=CellAnalysisResponse)
async def cells_analyze(request: CellAnalysisRequest):
    """Сегментация клеток и разбор по нескольким каналам."""
    try:
        document = store.get(request.session_id)
        height = document.get(request.height_channel)
        # Нейросеть анализирует все каналы сразу: если второй канал не задан,
        # берём первый доступный канал, отличный от высоты, как сопровождающий.
        second = None
        second_name = request.second_channel
        if not second_name:
            for name in document.channel_names:
                if name != height.name:
                    second_name = name
                    break
        if second_name and second_name != height.name:
            try:
                second = document.get(second_name)
            except SpmError:
                second = None
    except SpmError as exc:
        raise _http_error(exc, status=404) from exc

    params = (request.height_channel, request.second_channel, request.min_area_um2, request.max_cells)
    # Кэш: если параметры те же, что и при прошлом расчёте — отдаём готовый
    # результат без повторного прогона нейросети.
    if document.last_analysis is not None and document.last_analysis_params == params:
        return CellAnalysisResponse(**document.last_analysis)

    try:
        result = await run_in_threadpool(
            analyze_cells,
            height.array,
            second.array if second else None,
            scale_nm_per_pixel=height.scale,
            second_name=second.name if second else "",
            min_area_um2=request.min_area_um2,
            max_cells=request.max_cells,
        )
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    document.last_analysis = result
    document.last_analysis_params = params
    return CellAnalysisResponse(**result)


@router.get("/files/{session_id}/cells")
async def cells_cached(session_id: str):
    """Последний результат ИИ-анализа для этого файла (из кэша сервера)."""
    try:
        document = store.get(session_id)
    except SpmError as exc:
        raise _http_error(exc, status=404) from exc
    if document.last_analysis is None:
        return {"result": None, "params": None}
    return {"result": document.last_analysis, "params": list(document.last_analysis_params or ())}


@router.get("/catalog")
async def catalog_repositories():
    """Публичные репозитории каталога AFMcatalog с числом сканов."""
    return {"repositories": catalog.repositories()}


@router.get("/catalog/{slug}")
async def catalog_files(slug: str):
    """Сканы одного репозитория каталога."""
    try:
        files = await run_in_threadpool(catalog.list_files, slug)
    except catalog.CatalogError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    return {
        "slug": slug,
        "files": [
            {"name": item["name"], "size_bytes": item["size_bytes"]}
            for item in files
        ],
    }


# Миниатюры каталога: файлы большие, поэтому считаем один раз на файл
# и держим результат на диске.
_catalog_thumbs: dict[tuple[str, str], dict] = {}
CATALOG_THUMB_DIR = Path(catalog.CATALOG_DIR).parent / "data" / "catalog_thumbs"


def _catalog_thumb_path(slug: str, name: str) -> Path:
    safe = Path(name).name.replace("/", "_").replace("\\", "_")
    return CATALOG_THUMB_DIR / slug / f"{safe}.json"


@router.get("/catalog/{slug}/{filename}/thumb")
async def catalog_thumb(slug: str, filename: str):
    """Превью скана из каталога (ленивая загрузка карточки)."""
    key = (slug, filename)
    cached = _catalog_thumbs.get(key)
    if cached is not None:
        return {"thumb": cached}
    disk = _catalog_thumb_path(slug, filename)
    if disk.is_file():
        try:
            thumb = json.loads(disk.read_text(encoding="utf-8"))
            _catalog_thumbs[key] = thumb
            return {"thumb": thumb}
        except (OSError, ValueError):
            pass
    try:
        name, raw = await run_in_threadpool(catalog.read_file, slug, filename)
    except catalog.CatalogError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    try:
        # Короткое чтение: только первый канал и миниатюра. Полный разбор
        # всех каналов занимает десятки секунд на больших .spm.
        preview = await run_in_threadpool(preview_document, name, raw)
    except SpmError as exc:
        raise _http_error(exc, status=422) from exc
    thumb = {
        "rows": preview["thumb_rows"],
        "cols": preview["thumb_cols"],
        "min": preview["thumb_min"],
        "max": preview["thumb_max"],
        "data_b64": preview["thumb_b64"],
    }
    if len(_catalog_thumbs) >= 128:
        _catalog_thumbs.clear()
    _catalog_thumbs[(slug, name)] = thumb
    try:
        disk.parent.mkdir(parents=True, exist_ok=True)
        disk.write_text(json.dumps(thumb), encoding="utf-8")
    except OSError:
        pass
    return {"thumb": thumb}


@router.get("/catalog/{slug}/{filename}/open", response_model=UploadResponse)
async def catalog_open(slug: str, filename: str):
    """Открыть скан из каталога в сцене (сессия как после загрузки)."""
    try:
        name, raw = await run_in_threadpool(catalog.read_file, slug, filename)
    except catalog.CatalogError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    try:
        document = await run_in_threadpool(open_document, name, raw)
    except SpmError as exc:
        raise _http_error(exc, status=422) from exc
    store.add(document)
    summary = document.summary()
    embedded = annotation_store.extract(raw) or {}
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
        data=channel_payload(document.get(None)),
        annotations=embedded.get("annotations") or [],
    )


@router.delete("/files/{session_id}")
async def delete_file(session_id: str):
    try:
        store.get(session_id)
    except SpmError as exc:
        raise _http_error(exc, status=404) from exc
    store.remove(session_id)
    return JSONResponse({"success": True})
