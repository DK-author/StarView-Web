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
    action: Literal["plane", "median", "smooth", "reset", "undo"]
    size: int = Field(default=3, ge=3, le=9)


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