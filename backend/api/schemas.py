"""Pydantic-схемы запросов и ответов API."""

from __future__ import annotations

from pydantic import BaseModel, Field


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


class RoughnessRequest(BaseModel):
    session_id: str
    channel: str | None = None
    x1: float = Field(ge=0)
    y1: float = Field(ge=0)
    x2: float = Field(ge=0)
    y2: float = Field(ge=0)


class RoughnessResponse(BaseModel):
    Ra: float
    Rq: float
    mean: float
    unit: str
    pixels: int
    region: dict[str, int]


class HealthResponse(BaseModel):
    status: str = "ok"
    version: str = "1.0.0"