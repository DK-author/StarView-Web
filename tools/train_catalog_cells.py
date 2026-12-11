"""Дообучение Cellpose на сканах из AFMcatalog.

Сканы каталога лежат в папках по типу клетки. Контуры для обучения строятся
автоматически текущим конвейером (watershed + Cellpose-вероятность), затем
маски сохраняются и Cellpose дообучается на них. Это human-in-the-loop:
ошибочные клетки можно удалить в окне «Клетки» до запуска обучения.

Запуск в отдельном окружении (как в README):

    .venv-cellpose/Scripts/python.exe tools/train_catalog_cells.py --epochs 30

Результат: data/cellpose-models/catalog/ — веса, которые подхватывает
cellpose_bridge через переменную CELLPOSE_MODEL.
"""

from __future__ import annotations

import argparse
import json
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parent.parent
import sys

sys.path.insert(0, str(ROOT))

from backend.afm import catalog  # noqa: E402
from backend.afm.cells import analyze_cells  # noqa: E402
from backend.afm.service import open_document  # noqa: E402

LABELS_DIR = ROOT / "data" / "catalog_labels"
MODELS_DIR = ROOT / "data" / "cellpose-models"


def rasterize(shape, contour):
    """Многоугольник контура → бинарная маска (без skimage.draw)."""
    rows, cols = shape
    yy, xx = np.mgrid[0:rows, 0:cols]
    mask = np.zeros(shape, dtype=bool)
    points = [(float(p[0]), float(p[1])) for p in contour if len(p) >= 2]
    if len(points) < 3:
        return mask
    inside = np.zeros(shape, dtype=bool)
    j = len(points) - 1
    for i in range(len(points)):
        xi, yi = points[i]
        xj, yj = points[j]
        cond = ((yi > yy) != (yj > yy)) & (
            xx < (xj - xi) * (yy - yi) / ((yj - yi) or 1e-9) + xi
        )
        inside ^= cond
        j = i
    return inside & (xx >= 0) & (yy >= 0)


def prepare(limit_per_repo: int = 8):
    LABELS_DIR.mkdir(parents=True, exist_ok=True)
    images, masks, index = [], [], []
    for repo in catalog.repositories():
        slug = repo["slug"]
        for item in catalog.list_files(slug)[:limit_per_repo]:
            name, raw = catalog.read_file(slug, item["name"])
            document = open_document(name, raw)
            channel = document.get(document.default_channel)
            result = analyze_cells(
                channel.array,
                scale_nm_per_pixel=channel.scale,
            )
            rows, cols = channel.array.shape
            mask = np.zeros((rows, cols), dtype=np.int32)
            for cell in result.get("cells", []):
                contour = cell.get("contour") or []
                if len(contour) < 3:
                    continue
                mask[rasterize((rows, cols), contour)] = int(cell["label"])
            if not mask.any():
                continue
            images.append(channel.array.astype(np.float32))
            masks.append(mask)
            index.append({"repo": slug, "file": name, "cells": len(result.get("cells", []))})
            print(f"{slug}/{name}: клеток {len(result.get('cells', []))}")
    (LABELS_DIR / "index.json").write_text(
        json.dumps(index, ensure_ascii=False, indent=2), encoding="utf-8"
    )
    return images, masks


def train(images, masks, epochs: int):
    from cellpose import models  # импорт только в окружении .venv-cellpose

    model = models.CellposeModel(gpu=False)
    MODELS_DIR.mkdir(parents=True, exist_ok=True)
    model.train(
        train_data=images,
        train_labels=masks,
        channels=[0, 0],
        n_epochs=epochs,
        learning_rate=1e-5,
        model_name="catalog",
        save_path=str(MODELS_DIR),
        min_train_masks=1,
    )
    print(f"Готово: {MODELS_DIR}")


def main() -> None:
    parser = argparse.ArgumentParser(description="Дообучение Cellpose на AFMcatalog")
    parser.add_argument("--epochs", type=int, default=30)
    parser.add_argument("--files-per-repo", type=int, default=8)
    args = parser.parse_args()
    images, masks = prepare(args.files_per_repo)
    if not images:
        print("Нет масок для обучения")
        return
    train(images, masks, args.epochs)


if __name__ == "__main__":
    main()
