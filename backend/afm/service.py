"""Работа с загруженным файлом: чтение каналов и экспорт в Base64."""

from __future__ import annotations

import base64
import shutil
import tempfile
import uuid
from dataclasses import dataclass, field
from pathlib import Path
from threading import Lock

import numpy as np

from backend.afm.channels import channel_label, channel_unit
from backend.afm.reader import (
    ChannelData,
    SpmError,
    load_all_channels,
    pick_default,
    read_channel,
    validate_header,
)
from backend.config import (
    CHANNEL_PRIORITY,
    DEFAULT_CHANNEL,
    MAX_SESSIONS,
    PREVIEW_THUMB_SIDE,
    TEMP_PREFIX,
)


def encode_float32(array: np.ndarray) -> str:
    """Матрица float32 (C-order) → Base64."""
    return base64.b64encode(
        np.ascontiguousarray(array, dtype=np.float32).tobytes(order="C")
    ).decode("ascii")


def channel_payload(channel: ChannelData) -> dict:
    return {
        "rows": int(channel.array.shape[0]),
        "cols": int(channel.array.shape[1]),
        "min": float(np.min(channel.array)),
        "max": float(np.max(channel.array)),
        "unit": channel_unit(channel.name),
        "scale_nm_per_pixel": float(channel.scale),
        "data_b64": encode_float32(channel.array),
    }


@dataclass
class AfmDocument:
    """Один загруженный .spm файл, лежащий во временном каталоге."""

    session_id: str
    filename: str
    size_bytes: int
    temp_dir: tempfile.TemporaryDirectory
    path: Path
    channels: dict[str, ChannelData]
    default_channel: str
    errors: list[str] = field(default_factory=list)
    # История обработки канала: «Вернуть оригинал» перечитывает файл, а Ctrl+Z
    # откатывает один шаг назад (плоскость, фильтр, выравнивание строк).
    history: dict[str, list[np.ndarray]] = field(default_factory=dict)
    # Последний результат ИИ-анализа клеток и параметры, под которые он
    # посчитан: при повторном открытии того же скана с теми же каналами
    # результат отдаётся из кэша, а не пересчитывается заново.
    last_analysis: dict | None = field(default=None)
    last_analysis_params: tuple | None = field(default=None)

    @property
    def channel_names(self) -> list[str]:
        return [name for name in CHANNEL_PRIORITY if name in self.channels]

    def get(self, channel: str | None) -> ChannelData:
        name = channel or self.default_channel
        if name not in self.channels:
            raise SpmError(f"Канал «{name}» не найден в файле")
        return self.channels[name]

    def replace_channel(self, name: str, array: np.ndarray) -> ChannelData:
        """Заменить данные канала (фильтры, выравнивание плоскости).

        Масштаб пикселя сохраняется: фильтры не меняют геометрию скана.
        """
        current = self.get(name)
        matrix = np.ascontiguousarray(array, dtype=np.float32)
        if matrix.shape != current.array.shape:
            raise SpmError(
                f"Размер результата {matrix.shape} не совпадает с каналом "
                f"{current.array.shape}"
            )
        stack = self.history.setdefault(name, [])
        stack.append(np.array(current.array, dtype=np.float32, copy=True))
        del stack[:-12]
        updated = ChannelData(name=current.name, array=matrix, scale=current.scale)
        self.channels[name] = updated
        return updated

    def undo_channel(self, name: str) -> ChannelData:
        """Откатить последнее изменение канала."""
        stack = self.history.get(name) or []
        if not stack:
            raise SpmError("Нет действий для отмены")
        previous = stack.pop()
        current = self.get(name)
        restored = ChannelData(name=current.name, array=previous, scale=current.scale)
        self.channels[name] = restored
        return restored

    def reload_channel(self, name: str) -> ChannelData:
        """Перечитать канал из файла — «вернуть оригинал» после фильтров."""
        if name not in self.channels:
            raise SpmError(f"Канал «{name}» не найден в файле")
        fresh = read_channel(self.path, name)
        self.channels[name] = fresh
        return fresh

    def summary(self) -> dict:
        primary = self.get(None)
        return {
            "session_id": self.session_id,
            "filename": self.filename,
            "size_bytes": self.size_bytes,
            "channels": self.channel_names,
            "default_channel": self.default_channel,
            "labels": {name: channel_label(name) for name in self.channel_names},
            "units": {name: channel_unit(name) for name in self.channel_names},
            "rows": int(primary.array.shape[0]),
            "cols": int(primary.array.shape[1]),
            "min": float(np.min(primary.array)),
            "max": float(np.max(primary.array)),
            "errors": self.errors,
        }

    def dispose(self) -> None:
        try:
            self.temp_dir.cleanup()
        except Exception:
            pass


class DocumentStore:
    """Хранилище загруженных документов в памяти процесса."""

    def __init__(self) -> None:
        self._items: dict[str, AfmDocument] = {}
        self._lock = Lock()
        self.sweep_orphans()

    def sweep_orphans(self) -> int:
        """Удалить временные каталоги, оставшиеся от упавших процессов.

        TemporaryDirectory чистит себя при штатном завершении, но при
        принудительном завершении процесса (Stop-Process / SIGKILL) финализаторы
        не выполняются и каталоги остаются на диске.
        """
        removed = 0
        try:
            candidates = Path(tempfile.gettempdir()).glob(f"{TEMP_PREFIX}*")
        except OSError:
            return 0

        for path in candidates:
            if not path.is_dir():
                continue
            with self._lock:
                in_use = any(doc.temp_dir.name == str(path) for doc in self._items.values())
            if in_use:
                continue
            try:
                shutil.rmtree(path, ignore_errors=False)
                removed += 1
            except OSError:
                # Каталог может ещё удерживаться другим живым процессом.
                continue
        return removed

    def add(self, document: AfmDocument) -> None:
        """Добавить документ, вытеснив самые старые сверх лимита.

        Без вытеснения повторные загрузки в браузере копят все каналы в памяти.
        """
        evicted: list[AfmDocument] = []
        with self._lock:
            self._items[document.session_id] = document
            while len(self._items) > MAX_SESSIONS:
                oldest_id = next(iter(self._items))
                evicted.append(self._items.pop(oldest_id))
        for old in evicted:
            old.dispose()

    def get(self, session_id: str) -> AfmDocument:
        with self._lock:
            document = self._items.get(session_id)
        if document is None:
            raise SpmError(
                "Файл не найден в текущей сессии сервера — загрузите его снова."
            )
        return document

    def list(self) -> list[dict]:
        with self._lock:
            documents = list(self._items.values())
        return [doc.summary() for doc in documents]

    def remove(self, session_id: str) -> None:
        with self._lock:
            document = self._items.pop(session_id, None)
        if document is not None:
            document.dispose()


def _block_mean(array: np.ndarray, side: int) -> np.ndarray:
    """Уменьшить матрицу усреднением блоков (без «битых» пикселей на краю)."""
    rows, cols = array.shape
    step_r = max(1, int(np.ceil(rows / side)))
    step_c = max(1, int(np.ceil(cols / side)))
    rows_even = max(step_r, (rows // step_r) * step_r)
    cols_even = max(step_c, (cols // step_c) * step_c)
    trimmed = np.asarray(array[:rows_even, :cols_even], dtype=np.float32)
    blocks = trimmed.reshape(rows_even // step_r, step_r, cols_even // step_c, step_c)
    return np.ascontiguousarray(blocks.mean(axis=(1, 3), dtype=np.float32))


def preview_document(
    filename: str, raw: bytes, side: int = PREVIEW_THUMB_SIDE
) -> dict:
    """Короткое чтение файла для галереи папки: один канал и миниатюра.

    Полный разбор (все каналы + сессия) для сетки превью слишком дорог:
    на папку из десятков файлов это десятки секунд и мегабайты памяти.
    """
    safe_name = Path(filename or "scan.spm").name
    if not safe_name.lower().endswith(".spm"):
        raise SpmError("Ожидается файл с расширением .spm")

    temp_dir = tempfile.TemporaryDirectory(prefix=TEMP_PREFIX)
    try:
        path = Path(temp_dir.name) / safe_name
        path.write_bytes(raw)
        validate_header(path)

        errors: list[str] = []
        channel: ChannelData | None = None
        for name in CHANNEL_PRIORITY:
            try:
                channel = read_channel(path, name)
                break
            except SpmError as exc:
                errors.append(str(exc))

        if channel is None:
            raise SpmError(errors[0] if errors else "Ни один канал не прочитан")

        thumb = _block_mean(channel.array, side)
        return {
            "filename": safe_name,
            "size_bytes": len(raw),
            "channel": channel.name,
            "label": channel_label(channel.name),
            "unit": channel_unit(channel.name),
            "rows": int(channel.array.shape[0]),
            "cols": int(channel.array.shape[1]),
            "min": float(np.min(channel.array)),
            "max": float(np.max(channel.array)),
            "scale_nm_per_pixel": float(channel.scale),
            "thumb_rows": int(thumb.shape[0]),
            "thumb_cols": int(thumb.shape[1]),
            "thumb_min": float(np.min(thumb)),
            "thumb_max": float(np.max(thumb)),
            "thumb_b64": encode_float32(thumb),
        }
    finally:
        temp_dir.cleanup()


def document_thumb(document: AfmDocument, side: int = PREVIEW_THUMB_SIDE) -> dict:
    """Миниатюра уже открытого документа — для карточки в библиотеке.

    Отдельное чтение файла не нужно: каналы уже в памяти.
    """
    primary = document.get(None)
    thumb = _block_mean(primary.array, side)
    return {
        "rows": int(thumb.shape[0]),
        "cols": int(thumb.shape[1]),
        "min": float(np.min(thumb)),
        "max": float(np.max(thumb)),
        "unit": channel_unit(primary.name),
        "data_b64": encode_float32(thumb),
    }


def open_document(filename: str, raw: bytes) -> AfmDocument:
    """Разобрать байты .spm в документ с каналами."""
    safe_name = Path(filename or "scan.spm").name
    if not safe_name.lower().endswith(".spm"):
        raise SpmError("Ожидается файл с расширением .spm")

    temp_dir = tempfile.TemporaryDirectory(prefix=TEMP_PREFIX)
    path = Path(temp_dir.name) / safe_name
    try:
        path.write_bytes(raw)
        validate_header(path)

        # Один проход по каналам: list_channels + load_channels читали бы
        # каждый канал дважды, что на 1024×1024 × 8 каналов заметно медленно.
        loaded, read_errors = load_all_channels(path)
        if not loaded:
            raise SpmError(
                "Ни один канал не прочитан. Ожидались: "
                + ", ".join(CHANNEL_PRIORITY)
            )

        default_channel = pick_default(list(loaded)) or DEFAULT_CHANNEL
        return AfmDocument(
            session_id=uuid.uuid4().hex,
            filename=safe_name,
            size_bytes=len(raw),
            temp_dir=temp_dir,
            path=path,
            channels=loaded,
            default_channel=default_channel,
            errors=read_errors,
        )
    except Exception:
        temp_dir.cleanup()
        raise