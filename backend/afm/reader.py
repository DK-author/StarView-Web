"""Чтение .spm файлов.

Алгоритм взят из десктопного viewer3d.py (AFMData.load_spm): перебор каналов
по списку, чтение через AFMReader.spm.load_spm, пропуск неудачных каналов.

Отличия, необходимые для сервера:
* проверка заголовка Bruker до вызова парсера (pySPM зависает на мусоре);
* запасной путь через pySPM, если AFMReader падает на масштабе пикселя;
* чтение выполняется в отдельном процессе с таймаутом, чтобы зависший
  разбор не блокировал сервер.
"""

from __future__ import annotations

import json
import subprocess
import sys
from dataclasses import dataclass
from pathlib import Path

import numpy as np

from backend.config import (
    CHANNEL_PRIORITY,
    DEFAULT_CHANNEL,
    HEADER_SCAN_LIMIT,
    READ_TIMEOUT_SECONDS,
)

HEADER_END_MARKER = b"*File list end"
IMAGE_LIST_MARKER = b"*Ciao image list"


class SpmError(Exception):
    """Ошибка чтения .spm, пригодная для показа пользователю."""


@dataclass
class ChannelData:
    name: str
    array: np.ndarray
    scale: float


def validate_header(path: Path) -> None:
    """Проверить, что файл содержит заголовок Bruker .spm.

    pySPM.Bruker читает заголовок в цикле ``while True`` до маркера
    ``*File list end``. Файл без маркера подвешивает разбор навсегда,
    поэтому маркеры проверяются до вызова парсера.
    """
    with path.open("rb") as stream:
        head = stream.read(HEADER_SCAN_LIMIT)

    if not head:
        raise SpmError("Файл пуст")

    if HEADER_END_MARKER not in head:
        raise SpmError(
            "Файл не является корректным Bruker .spm: не найден маркер конца "
            "заголовка (*File list end). Файл повреждён или имеет другой формат."
        )
    if IMAGE_LIST_MARKER not in head:
        raise SpmError(
            "В файле нет списка изображений (*Ciao image list) — это не Bruker .spm."
        )


def _read_via_afmreader(path: Path, channel: str) -> tuple[np.ndarray, float]:
    from AFMReader.spm import load_spm

    data, scale = load_spm(file_path=path, channel=channel)
    array = np.asarray(data, dtype=np.float32)
    return array, float(scale) if np.isscalar(scale) else 1.0


def _read_via_pyspm(path: Path, channel: str) -> tuple[np.ndarray, float]:
    """Запасной путь: тот же pySPM, что использует AFMReader внутри.

    Нужен, когда AFMReader падает на вычислении масштаба пикселя уже после
    успешного декодирования изображения.
    """
    import pySPM

    scan = pySPM.Bruker(path)
    image = scan.get_channel(channel)
    array = np.flipud(np.array(image.pixels)).astype(np.float32)
    try:
        scale = float(scan._get_layer_size(
            scan.layers.index(next(
                layer for layer in scan.layers
                if channel in str(layer.get(b"@2:Image Data", [b""])[0])
            )), "latin1"
        )["x"])
    except Exception:
        scale = 0.0
    return array, scale


def read_channel(path: Path, channel: str) -> ChannelData:
    """Прочитать один канал, пробуя AFMReader, затем pySPM."""
    errors: list[str] = []
    for reader in (_read_via_afmreader, _read_via_pyspm):
        try:
            array, scale = reader(path, channel)
        except Exception as exc:
            errors.append(f"{reader.__name__}: {type(exc).__name__}: {exc}")
            continue

        if array.ndim != 2 or array.size == 0:
            errors.append(f"{reader.__name__}: не двумерная матрица")
            continue
        if not np.isfinite(array).all():
            errors.append(f"{reader.__name__}: матрица содержит NaN/Inf")
            continue
        return ChannelData(name=channel, array=np.ascontiguousarray(array), scale=scale)

    raise SpmError(f"канал «{channel}» не прочитан ({'; '.join(errors)})")


def load_all_channels(path: Path) -> tuple[dict[str, ChannelData], list[str]]:
    """Прочитать все доступные каналы за один проход.

    Возвращает (каналы, список ошибок). Каждый канал читается ровно один раз —
    важно для больших файлов, где повторное чтение стоит секунд.
    """
    loaded: dict[str, ChannelData] = {}
    errors: list[str] = []
    for channel in CHANNEL_PRIORITY:
        try:
            loaded[channel] = read_channel(path, channel)
        except SpmError as exc:
            errors.append(str(exc))
    return loaded, errors


def list_channels(path: Path) -> list[str]:
    """Какие каналы из приоритетного списка реально читаются."""
    available: list[str] = []
    for channel in CHANNEL_PRIORITY:
        try:
            read_channel(path, channel)
        except SpmError:
            continue
        available.append(channel)
    return available


def load_channels(path: Path, channels: list[str]) -> dict[str, ChannelData]:
    """Прочитать указанные каналы; отсутствующие пропускаются."""
    loaded: dict[str, ChannelData] = {}
    for channel in channels:
        try:
            loaded[channel] = read_channel(path, channel)
        except SpmError:
            continue
    return loaded


# --------------------------------------------------------------------------
# Изолированное чтение в подпроцессе (защита от зависания парсера).
# --------------------------------------------------------------------------

def _worker(path: str, channels: list[str]) -> dict:
    """Точка входа подпроцесса: печатает JSON в stdout."""
    result: dict = {"channels": {}, "errors": []}
    file_path = Path(path)
    validate_header(file_path)
    for channel in channels:
        try:
            data = read_channel(file_path, channel)
        except SpmError as exc:
            result["errors"].append(str(exc))
            continue
        result["channels"][channel] = {
            "rows": int(data.array.shape[0]),
            "cols": int(data.array.shape[1]),
            "min": float(np.min(data.array)),
            "max": float(np.max(data.array)),
            "scale": float(data.scale),
            "values": data.array.ravel(order="C").tolist(),
        }
    return result


def read_channels_isolated(path: Path, channels: list[str]) -> dict:
    """Запустить чтение в отдельном процессе с таймаутом."""
    payload = json.dumps({"path": str(path), "channels": channels})
    code = (
        "import json,sys;"
        "from backend.afm.reader import _worker;"
        "args=json.loads(sys.stdin.read());"
        "print(json.dumps(_worker(args['path'], args['channels'])))"
    )
    try:
        proc = subprocess.run(
            [sys.executable, "-c", code],
            input=payload,
            capture_output=True,
            text=True,
            timeout=READ_TIMEOUT_SECONDS,
            cwd=str(Path(__file__).resolve().parent.parent.parent),
        )
    except subprocess.TimeoutExpired as exc:
        raise SpmError(
            f"Чтение файла превысило {READ_TIMEOUT_SECONDS} с. Файл повреждён "
            "или слишком велик."
        ) from exc

    if proc.returncode != 0:
        message = (proc.stderr or "").strip().splitlines()
        detail = message[-1] if message else f"код {proc.returncode}"
        raise SpmError(f"Не удалось прочитать файл: {detail}")

    try:
        return json.loads(proc.stdout.strip().splitlines()[-1])
    except (json.JSONDecodeError, IndexError) as exc:
        raise SpmError("Внутренняя ошибка чтения файла") from exc


def pick_default(channels: list[str]) -> str | None:
    """Основной канал для 3D: Height, иначе первый доступный."""
    if DEFAULT_CHANNEL in channels:
        return DEFAULT_CHANNEL
    for channel in CHANNEL_PRIORITY:
        if channel in channels:
            return channel
    return channels[0] if channels else None