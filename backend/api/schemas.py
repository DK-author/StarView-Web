"""Pydantic-схемы запросов и ответов API."""

from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, Field

from backend.config import APP_VERSION


class ChannelDataResponse(BaseModel):
    rows: int
    cols: int
    min: float
    max: float
    unit: str = ""
    scale_nm_per_pixel: float = 1.0
    data_b64: str


class UploadResponse(BaseModel):
    session_id: str
    filename: str
    size_bytes: int
    channels: list[str]
    default_channel: str
    labels: dict[str, str]
    units: dict[str, str]
    rows: int
    cols: int
    min: float
    max: float
    errors: list[str]
    data: ChannelDataResponse
    # Пометки, встроенные в .spm (поле \Text), — чтобы показать их сразу.
    annotations: list[dict] = []


class PreviewResponse(BaseModel):
    """Краткая карточка файла для галереи папки."""

    filename: str
    size_bytes: int
    channel: str
    label: str
    unit: str = ""
    rows: int
    cols: int
    min: float
    max: float
    scale_nm_per_pixel: float = 0.0
    thumb_rows: int
    thumb_cols: int
    thumb_min: float
    thumb_max: float
    thumb_b64: str


class PointIn(BaseModel):
    col: float = Field(ge=0)
    row: float = Field(ge=0)


class RoughnessRequest(BaseModel):
    session_id: str
    channel: str | None = None
    x1: float = Field(default=0, ge=0)
    y1: float = Field(default=0, ge=0)
    x2: float = Field(default=0, ge=0)
    y2: float = Field(default=0, ge=0)
    # Обводка произвольной формы: список [col, row]. Если задана — используется
    # вместо прямоугольника.
    polygon: list[list[float]] | None = None


class RoughnessResponse(BaseModel):
    Ra: float
    Rq: float
    mean: float
    unit: str
    pixels: int
    region: dict[str, int]
    # ISO 4287 / ISO 25178: Rz, Rt, Rp, Rv, Rsk, Rku, Sa, Sq, Sz, Sdr.
    parameters: dict[str, float] = {}
    scale_nm_per_pixel: float = 0.0


class ProcessingRequest(BaseModel):
    session_id: str
    channel: str | None = None
    action: Literal[
        "plane",
        "flatten",
        "median",
        "smooth",
        "gaussian",
        "highpass",
        "clean",
        "remove",
        "reset",
        "undo",
    ]
    size: int = Field(default=3, ge=3, le=9)
    # Flatten: порядок полинома 0–3 (0 — только сдвиг строки).
    order: int = Field(default=1, ge=0, le=3)
    # Gaussian / highpass: ось и ширина ядра в пикселях.
    axis: Literal["x", "y"] = "x"
    sigma: float = Field(default=1.5, ge=0.3, le=12.0)
    # Clean Image: порог отсечения в сигмах.
    level: float = Field(default=3.0, ge=0.5, le=10.0)
    # Remove region: многоугольник (список [x, y]) или прямоугольник.
    polygon: list[list[float]] | None = None
    x1: int | None = None
    y1: int | None = None
    x2: int | None = None
    y2: int | None = None


class ProcessingResponse(BaseModel):
    action: str
    info: dict[str, float]
    data: ChannelDataResponse


class ProfileRequest(BaseModel):
    session_id: str
    channel: str | None = None
    a: PointIn
    b: PointIn
    samples: int | None = Field(default=None, ge=2, le=4096)
    # Продолжить прямую A-B до краёв скана: профиль всего разреза.
    full_line: bool = False


class ProfileResponse(BaseModel):
    length_px: float
    length_nm: float
    scale_nm_per_pixel: float
    unit: str
    dz: float
    min: float
    max: float
    ra: float
    rq: float
    heights: list[float]
    distances_nm: list[float]
    points: int


class DistanceRequest(BaseModel):
    session_id: str
    channel: str | None = None
    a: PointIn
    b: PointIn


class DistanceResponse(BaseModel):
    length_px: float
    lateral_nm: float
    dz: float
    distance_nm: float
    slope_deg: float
    h1: float
    h2: float
    scale_nm_per_pixel: float
    unit: str


class BearingRequest(BaseModel):
    session_id: str
    channel: str | None = None


class BearingResponse(BaseModel):
    curve: list[list[float]]
    levels: list[dict]
    stats: dict
    unit: str
    scale_nm_per_pixel: float = 0.0


class PsdRequest(BaseModel):
    session_id: str
    channel: str | None = None


class PsdResponse(BaseModel):
    freqs: list[float]
    psd: list[float]
    slope: float
    rms: float
    unit: str
    nyquist: float
    scale_nm_per_pixel: float = 0.0


class ParticleRequest(BaseModel):
    """Particle Analysis: порог по высоте, морфология и отбор объектов."""

    session_id: str
    channel: str | None = None
    threshold_percent: float = Field(default=50.0, ge=0.0, le=100.0)
    direction: Literal["above", "below"] = "above"
    neighborhood: int = Field(default=3, ge=3, le=11)
    pixels_off: int = Field(default=1, ge=1, le=121)
    include_boundary: bool = True
    filter_sigma: float = Field(default=3.0, ge=0.0, le=5.0)
    max_particles: int = Field(default=200, ge=1, le=500)


class ParticleResponse(BaseModel):
    summary: dict
    particles: list[dict]
    histogram: dict
    unit: str = ""
    scale_nm_per_pixel: float = 0.0


class QualityRequest(BaseModel):
    session_id: str
    channel: str | None = None
    sigma: float = Field(default=3.0, ge=1.0, le=6.0)


class QualityResponse(BaseModel):
    spikes: int
    spike_share: float
    bad_rows: list[int]
    row_spread: float
    points: list[dict]
    verdict: str
    unit: str = ""


class DepthRequest(BaseModel):
    """Depth и Width: два пика на гистограмме высот."""

    session_id: str
    channel: str | None = None
    bins: int = Field(default=160, ge=64, le=400)
    cutoff: float = Field(default=1.0, ge=0.5, le=20.0)
    peak_fraction: float = Field(default=0.5, ge=0.1, le=1.0)


class DepthResponse(BaseModel):
    bins: list[float]
    counts: list[int]
    smoothed: list[float]
    peaks: list[dict]
    depth: float | None = None
    width: float | None = None
    span: float
    peak_fraction: float
    cutoff: float
    pixels: int
    unit: str = ""


class CellAnalysisRequest(BaseModel):
    """Разбор клеток: канал высоты плюс второй канал (адгезия / ошибка силы)."""

    session_id: str
    height_channel: str | None = None
    second_channel: str | None = None
    min_area_um2: float = Field(default=2.0, ge=0.1, le=500.0)
    max_cells: int = Field(default=120, ge=1, le=500)


class CellAnalysisResponse(BaseModel):
    summary: dict
    cells: list[dict]
    report: dict


class HealthResponse(BaseModel):
    status: str = "ok"
    version: str = APP_VERSION