"""Публичный каталог АСМ-сканов клеток (папка AFMcatalog).

Каталог — это набор репозиториев по типу клетки. Файлы не копируются в базу:
репозиторий читает их прямо с диска, поэтому каталог можно пополнять папками.
"""

from __future__ import annotations

from pathlib import Path

from backend.config import ROOT_DIR

CATALOG_DIR = ROOT_DIR / "AFMcatalog"

# slug → (название, короткое описание)
REPOSITORIES: dict[str, tuple[str, str]] = {
    "endothelial_cells": ("Эндотелиальные клетки", "HUVEC, контроль и облучение, глаутаральдегид"),
    "erythrocytes": ("Эритроциты", "Круглые клетки крови, края и центральная ямка"),
    "fibroblasts": ("Фибробласты", "Распластанные клетки с отростками и фибриллами"),
    "lymphocytes": ("Лимфоциты", "Мелкие округлые клетки иммунной системы"),
    "platelets": ("Тромбоциты", "Мелкие диски и агрегаты"),
}


class CatalogError(Exception):
    """Каталог или файл недоступны."""


def _folder(slug: str) -> Path:
    if slug not in REPOSITORIES:
        raise CatalogError("Неизвестный репозиторий каталога")
    folder = (CATALOG_DIR / slug).resolve()
    if CATALOG_DIR.resolve() not in folder.parents and folder != CATALOG_DIR.resolve():
        raise CatalogError("Недопустимый путь репозитория")
    return folder


def repositories() -> list[dict]:
    items = []
    for slug, (title, note) in REPOSITORIES.items():
        folder = _folder(slug)
        files = sorted(folder.glob("*.spm")) if folder.is_dir() else []
        items.append(
            {
                "slug": slug,
                "title": title,
                "note": note,
                "files": len(files),
                "bytes": sum(path.stat().st_size for path in files),
            }
        )
    return items


def _safe_file(slug: str, filename: str) -> Path:
    folder = _folder(slug)
    name = Path(filename).name
    if not name.lower().endswith(".spm"):
        raise CatalogError("Ожидается файл .spm")
    path = (folder / name).resolve()
    if path.parent != folder or not path.is_file():
        raise CatalogError("Файл не найден в репозитории")
    return path


def list_files(slug: str) -> list[dict]:
    folder = _folder(slug)
    if not folder.is_dir():
        return []
    files = []
    for path in sorted(folder.glob("*.spm")):
        stat = path.stat()
        files.append(
            {
                "name": path.name,
                "size_bytes": stat.st_size,
                "modified": stat.st_mtime,
                "path": path,
            }
        )
    return files


def read_file(slug: str, filename: str) -> tuple[str, bytes]:
    path = _safe_file(slug, filename)
    return path.name, path.read_bytes()
