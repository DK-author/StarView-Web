"""Собрать превью всех сканов AFMcatalog в data/catalog_thumbs.

Файлы .spm читаются медленно, поэтому миниатюры считаются заранее. Маршрут
/api/catalog/{slug}/{name}/thumb сначала берёт готовый JSON с диска.
"""

from __future__ import annotations

import json
import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from backend.afm import catalog  # noqa: E402
from backend.afm.service import preview_document  # noqa: E402

OUT_DIR = ROOT / "data" / "catalog_thumbs"


def main() -> None:
    total = 0
    made = 0
    for repo in catalog.repositories():
        slug = repo["slug"]
        for item in catalog.list_files(slug):
            total += 1
            name = item["name"]
            target = OUT_DIR / slug / f"{name}.json"
            if target.is_file():
                continue
            started = time.perf_counter()
            try:
                preview = preview_document(name, item["path"].read_bytes())
            except Exception as exc:  # noqa: BLE001 - пропускаем битый файл
                print(f"SKIP {slug}/{name}: {exc}", flush=True)
                continue
            thumb = {
                "rows": preview["thumb_rows"],
                "cols": preview["thumb_cols"],
                "min": preview["thumb_min"],
                "max": preview["thumb_max"],
                "data_b64": preview["thumb_b64"],
            }
            target.parent.mkdir(parents=True, exist_ok=True)
            target.write_text(json.dumps(thumb), encoding="utf-8")
            made += 1
            elapsed = time.perf_counter() - started
            print(f"OK {slug}/{name} {elapsed:.1f}s", flush=True)
    print(f"DONE made={made} total={total}", flush=True)


if __name__ == "__main__":
    main()
