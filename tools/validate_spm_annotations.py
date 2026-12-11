"""Независимый валидатор .spm с пометками.

Не импортирует код приложения. Читает заголовок Bruker по спецификации:
секции начинаются с ``\\*``, поля — ``\\Key: value``, данные лежат по
абсолютным смещениям ``\\Data offset``.

Проверяет:

1. число и порядок блоков данных совпадает;
2. метаданные каждого блока (размер, формат, калибровка) совпадают;
3. байты каждого блока данных совпадают побайтно (SHA-256);
4. блоки данных не пересекаются с заголовком;
5. пометки лежат в поле ``\\Text`` и декодируются в тот же JSON;
6. удаление пометок возвращает файл байт-в-байт.

Запуск:

    python tools/validate_spm_annotations.py original.spm annotated.spm
"""

from __future__ import annotations

import base64
import hashlib
import json
import re
import sys
from pathlib import Path

SECTION_RE = re.compile(rb"^\\\*", re.MULTILINE)
FIELD_RE = re.compile(rb"^\\([^:\r\n]+):[ \t]*(.*)$", re.MULTILINE)
OFFSET_RE = re.compile(rb"\\Data offset: (\d+)")
TEXT_RE = re.compile(rb"\\Text: ([^\r\n]*)")
PREFIX = b"STARVIEW1:"


def split_header(raw: bytes) -> tuple[bytes, bytes]:
    end = raw.find(b"\\*File list end")
    if end < 0:
        raise ValueError("Нет маркера \\*File list end")
    newline = raw.find(b"\n", end)
    if newline < 0:
        raise ValueError("Обрезанный заголовок")
    return raw[: newline + 1], raw[newline + 1 :]


def sections(header: bytes) -> list[tuple[bytes, dict[bytes, bytes]]]:
    result = []
    matches = list(SECTION_RE.finditer(header))
    for index, match in enumerate(matches):
        start = match.start()
        end = matches[index + 1].start() if index + 1 < len(matches) else len(header)
        block = header[start:end]
        name = block.split(b"\n", 1)[0].strip()
        fields = {}
        for field in FIELD_RE.finditer(block):
            fields[field.group(1).strip()] = field.group(2).strip()
        result.append((name, fields))
    return result


def data_blocks(raw: bytes):
    header, body = split_header(raw)
    blocks = []
    for name, fields in sections(header):
        if b"Data offset" not in fields or b"Data length" not in fields:
            continue
        offset = int(fields[b"Data offset"])
        length = int(fields[b"Data length"])
        if offset < len(header):
            raise ValueError(f"Блок {name!r} начинается внутри заголовка")
        if offset + length > len(raw):
            raise ValueError(f"Блок {name!r} выходит за конец файла")
        blocks.append(
            {
                "section": name,
                "offset": offset,
                "length": length,
                "bytes_per_pixel": fields.get(b"Bytes/pixel"),
                "samps": fields.get(b"Samps/line"),
                "lines": fields.get(b"Number of lines"),
                "scan_size": fields.get(b"Scan Size"),
                "sha256": hashlib.sha256(raw[offset : offset + length]).hexdigest(),
            }
        )
    return header, blocks


def annotations(raw: bytes) -> dict | None:
    header, _ = split_header(raw)
    match = TEXT_RE.search(header)
    if not match or not match.group(1).startswith(PREFIX):
        return None
    encoded = match.group(1)[len(PREFIX) :].strip()
    encoded += b"=" * (-len(encoded) % 4)
    return json.loads(base64.urlsafe_b64decode(encoded).decode("utf-8"))


def compare(original: Path, annotated: Path) -> list[str]:
    problems = []
    raw_a = original.read_bytes()
    raw_b = annotated.read_bytes()
    header_a, blocks_a = data_blocks(raw_a)
    header_b, blocks_b = data_blocks(raw_b)

    if len(blocks_a) != len(blocks_b):
        problems.append(f"Число блоков данных: {len(blocks_a)} != {len(blocks_b)}")
        return problems

    delta = len(header_b) - len(header_a)
    for index, (a, b) in enumerate(zip(blocks_a, blocks_b)):
        for key in ("length", "bytes_per_pixel", "samps", "lines", "scan_size"):
            if a[key] != b[key]:
                problems.append(f"Блок {index}: {key} {a[key]!r} != {b[key]!r}")
        if a["sha256"] != b["sha256"]:
            problems.append(f"Блок {index}: байты данных различаются")
        if b["offset"] != a["offset"] + delta:
            problems.append(
                f"Блок {index}: смещение {b['offset']} != {a['offset']} + {delta}"
            )

    # Метаданные заголовка: всё, кроме Text, смещений и размера заголовка.
    def metadata(header: bytes):
        items = []
        for name, fields in sections(header):
            clean = {
                key: value
                for key, value in fields.items()
                if key not in (b"Text", b"Data offset")
            }
            items.append((name, clean))
        return items

    meta_a = metadata(header_a)
    meta_b = metadata(header_b)
    if len(meta_a) != len(meta_b):
        problems.append("Число секций заголовка различается")
    else:
        for (name_a, fields_a), (name_b, fields_b) in zip(meta_a, meta_b):
            if name_a != name_b:
                problems.append(f"Секция {name_a!r} != {name_b!r}")
                continue
            for key in set(fields_a) | set(fields_b):
                if key == b"Data length" and name_a == b"\\*File list":
                    continue  # размер заголовка меняется на длину пометок
                if fields_a.get(key) != fields_b.get(key):
                    problems.append(
                        f"{name_a.decode('latin-1')}: {key.decode('latin-1')} "
                        f"{fields_a.get(key)!r} != {fields_b.get(key)!r}"
                    )

    payload = annotations(raw_b)
    if payload is None:
        problems.append("В файле с пометками нет поля \\Text: STARVIEW1:…")
    elif not isinstance(payload.get("annotations"), list):
        problems.append("Пометки не содержат список annotations")

    # Удаление пометок должно вернуть исходный файл байт-в-байт.
    if strip_local(raw_b) != raw_a:
        problems.append("Удаление пометок не вернуло исходный файл байт-в-байт")

    return problems


def strip_local(raw: bytes) -> bytes:
    """Независимо убрать поле Text и вернуть смещения назад."""
    header, body = split_header(raw)
    match = TEXT_RE.search(header)
    if not match or not match.group(1).startswith(PREFIX):
        return raw
    base = header[: match.start(1)] + header[match.end(1) :]
    delta = len(base) - len(header)
    for _ in range(6):
        shifted = OFFSET_RE.sub(
            lambda m: b"\\Data offset: " + str(int(m.group(1)) + delta).encode(), base
        )
        first = re.search(rb"\\Data length: (\d+)", shifted)
        if first:
            shifted = (
                shifted[: first.start(1)]
                + str(int(first.group(1)) + delta).encode()
                + shifted[first.end(1) :]
            )
        next_delta = len(shifted) - len(header)
        if next_delta == delta:
            return shifted + body
        delta = next_delta
    return shifted + body


def main() -> int:
    if len(sys.argv) != 3:
        print("Использование: validate_spm_annotations.py original.spm annotated.spm")
        return 2
    original, annotated = Path(sys.argv[1]), Path(sys.argv[2])
    problems = compare(original, annotated)
    if problems:
        print("FAIL")
        for problem in problems:
            print(" -", problem)
        return 1
    print("PASS")
    print(f"Заголовок: {len(original.read_bytes())} -> {len(annotated.read_bytes())} байт")
    print("Данные всех блоков совпадают побайтно, пометки читаются и удаляются.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
