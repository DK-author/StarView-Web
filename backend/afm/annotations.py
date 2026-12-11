"""Пометки внутри .spm без нарушения формата Bruker.

Пометки живут в штатном текстовом поле ``\\Text:`` секции ``\\*File list``.
Это поле — комментарий файла по спецификации Bruker; Gwyddion и другие
читатели показывают его как текст и не трогают данные.

Значение поля::

    STARVIEW1:<base64url JSON без padding>

Так как поле находится в заголовке, все абсолютные смещения данных
(``\\Data offset``) и размер заголовка (первое ``\\Data length``) сдвигаются
на ту же величину. Функция пересчитывает их, поэтому бинарные блоки остаются
на своих местах и читаются один-в-один.

Старый вариант с блоком в конце файла поддерживается только для чтения:
``extract`` понимает оба формата, ``embed`` всегда пишет в заголовок.
"""

from __future__ import annotations

import base64
import json
import re

TEXT_PREFIX = "STARVIEW1:"
LEGACY_MARKER = b"\n[STARVIEW-ANNOTATIONS-V1]\n"
LEGACY_CLOSE = b"\n[/STARVIEW-ANNOTATIONS-V1]\n"

_TEXT_RE = re.compile(rb"\\Text: ([^\r\n]*)")
_OFFSET_RE = re.compile(rb"\\Data offset: (\d+)")
_LENGTH_RE = re.compile(rb"\\Data length: (\d+)")


def _split_header(raw: bytes) -> tuple[bytes, bytes] | None:
    end = raw.find(b"\\*File list end")
    if end < 0:
        return None
    newline = raw.find(b"\n", end)
    if newline < 0:
        return None
    return raw[: newline + 1], raw[newline + 1 :]


def _encode(payload: dict) -> bytes:
    data = json.dumps(payload, ensure_ascii=False, separators=(",", ":")).encode("utf-8")
    return TEXT_PREFIX.encode("ascii") + base64.urlsafe_b64encode(data).rstrip(b"=")


def _decode(value: bytes) -> dict | None:
    if not value.startswith(TEXT_PREFIX.encode("ascii")):
        return None
    encoded = value[len(TEXT_PREFIX) :].strip()
    padding = b"=" * (-len(encoded) % 4)
    try:
        data = base64.urlsafe_b64decode(encoded + padding)
        payload = json.loads(data.decode("utf-8"))
    except (ValueError, UnicodeDecodeError, json.JSONDecodeError):
        return None
    return payload if isinstance(payload, dict) else None


def _with_text(header: bytes, value: bytes | None) -> bytes:
    """Заменить значение \\Text (или добавить строку, если её нет)."""
    match = _TEXT_RE.search(header)
    if match:
        return header[: match.start(1)] + (value or b"") + header[match.end(1) :]
    if value is None:
        return header
    line = b"\\Text: " + value + b"\r\r\n"
    anchor = header.find(b"\\*File list\r")
    if anchor < 0:
        return header
    newline = header.find(b"\n", anchor)
    if newline < 0:
        return header
    return header[: newline + 1] + line + header[newline + 1 :]


def _shift(header: bytes, delta: int) -> bytes:
    """Сдвинуть все абсолютные смещения данных и размер заголовка."""
    if not delta:
        return header
    header = _OFFSET_RE.sub(
        lambda m: b"\\Data offset: " + str(int(m.group(1)) + delta).encode("ascii"),
        header,
    )
    # Первое \Data length — размер заголовка; остальные — размеры каналов.
    first = _LENGTH_RE.search(header)
    if first:
        header = (
            header[: first.start(1)]
            + str(int(first.group(1)) + delta).encode("ascii")
            + header[first.end(1) :]
        )
    return header


def _rebuild(header: bytes, value: bytes | None) -> bytes:
    """Собрать заголовок с новым Text и согласованными смещениями."""
    base = _with_text(header, value)
    delta = len(base) - len(header)
    # Смещения и размер заголовка могут изменить число цифр — повторяем,
    # пока длина не перестанет меняться.
    for _ in range(6):
        shifted = _shift(base, delta)
        next_delta = len(shifted) - len(header)
        if next_delta == delta:
            return shifted
        delta = next_delta
    return _shift(base, delta)


def embed(raw: bytes, payload: dict) -> bytes:
    """Вернуть копию файла с пометками в поле \\Text."""
    clean = strip(raw)
    parts = _split_header(clean)
    if parts is None:
        # Не Bruker-файл: оставляем прежний безопасный блок в конце.
        return clean + LEGACY_MARKER + json.dumps(payload, ensure_ascii=False).encode("utf-8") + LEGACY_CLOSE
    header, body = parts
    return _rebuild(header, _encode(payload)) + body


def strip(raw: bytes) -> bytes:
    """Убрать пометки и вернуть исходные смещения."""
    # Старый блок в конце файла.
    legacy = raw.rfind(LEGACY_MARKER)
    if legacy >= 0:
        raw = raw[:legacy]
    parts = _split_header(raw)
    if parts is None:
        return raw
    header, body = parts
    match = _TEXT_RE.search(header)
    if not match or not match.group(1).startswith(TEXT_PREFIX.encode("ascii")):
        return raw
    return _rebuild(header, b"") + body


def extract(raw: bytes) -> dict | None:
    """Достать пометки из \\Text или из старого блока в конце."""
    parts = _split_header(raw)
    if parts is not None:
        match = _TEXT_RE.search(parts[0])
        if match:
            payload = _decode(match.group(1))
            if payload is not None:
                return payload
    index = raw.rfind(LEGACY_MARKER)
    if index >= 0:
        start = index + len(LEGACY_MARKER)
        end = raw.find(LEGACY_CLOSE, start)
        if end >= 0:
            try:
                payload = json.loads(raw[start:end].decode("utf-8"))
            except (UnicodeDecodeError, json.JSONDecodeError):
                return None
            return payload if isinstance(payload, dict) else None
    return None


def read_file(path) -> dict | None:
    try:
        return extract(path.read_bytes())
    except OSError:
        return None
