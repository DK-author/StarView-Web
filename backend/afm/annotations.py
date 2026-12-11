"""Пометки внутри .spm без нарушения формата Bruker.

Данные Bruker занимают начало файла, а все секции читаются по смещениям из
заголовка. Поэтому блок пометок дописывается в конец файла после маркера:
Gwyddion и другие просмотрщики читают скан как обычно, а StarView находит
маркер и восстанавливает пометки.

Формат блока:

    \\n[STARVIEW-ANNOTATIONS-V1]\\n
    <JSON UTF-8>
    \\n[/STARVIEW-ANNOTATIONS-V1]\\n
"""

from __future__ import annotations

import json
from pathlib import Path

MARKER = b"\n[STARVIEW-ANNOTATIONS-V1]\n"
CLOSE = b"\n[/STARVIEW-ANNOTATIONS-V1]\n"


def embed(raw: bytes, payload: dict) -> bytes:
    """Вернуть копию файла с блоком пометок в конце (старый блок заменяется)."""
    body = strip(raw)
    data = json.dumps(payload, ensure_ascii=False, separators=(",", ":")).encode("utf-8")
    return body + MARKER + data + CLOSE


def strip(raw: bytes) -> bytes:
    """Убрать ранее добавленный блок пометок, если он есть."""
    index = raw.rfind(MARKER)
    if index < 0:
        return raw
    return raw[:index]


def extract(raw: bytes) -> dict | None:
    """Достать пометки из файла. None — если блока нет или он повреждён."""
    index = raw.rfind(MARKER)
    if index < 0:
        return None
    start = index + len(MARKER)
    end = raw.find(CLOSE, start)
    if end < 0:
        return None
    try:
        payload = json.loads(raw[start:end].decode("utf-8"))
    except (UnicodeDecodeError, json.JSONDecodeError):
        return None
    return payload if isinstance(payload, dict) else None


def read_file(path: Path) -> dict | None:
    try:
        return extract(path.read_bytes())
    except OSError:
        return None
