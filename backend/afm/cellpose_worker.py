"""Воркер Cellpose: держит модель в памяти и считает по запросу.

Запускается отдельным интерпретатором (см. cellpose_bridge.py), потому что
Cellpose тянет torch: приложению эти зависимости не нужны и они не должны
ломать его окружение.

Протокол — построчный JSON через stdin/stdout:

    -> {"input": "...npy", "output": "...npy", "diameter": 0,
        "flow_threshold": 0.4, "cellprob_threshold": 0.0}
    <- {"ok": true, "count": 12, "shape": [512, 512]}

Вход — 2D-массив float32 (нормированный рельеф), выход — метки int32 в .npy.
"""

from __future__ import annotations

import json
import os
import sys

import numpy as np


def main() -> int:
    # На Windows torch и numpy из разных колёс конфликтуют по OpenMP.
    os.environ.setdefault("KMP_DUPLICATE_LIB_OK", "TRUE")

    import torch  # noqa: F401  (нужен до cellpose: он выбирает потоки)
    torch.set_num_threads(max(1, min(8, (os.cpu_count() or 2) - 1)))

    from cellpose import models  # type: ignore

    model_name = os.environ.get("CELLPOSE_MODEL", "cyto3")
    if os.path.exists(model_name):
        # Дообученные веса каталога: путь вместо имени стандартной модели.
        model = models.CellposeModel(gpu=False, pretrained_model=model_name)
    else:
        model = models.Cellpose(gpu=False, model_type=model_name)

    sys.stdout.write(json.dumps({"ready": True, "model": model_name}) + "\n")
    sys.stdout.flush()

    for line in sys.stdin:
        line = line.strip()
        if not line:
            continue
        if line in ("quit", "exit"):
            break
        try:
            request = json.loads(line)
            image = np.load(request["input"])
            image = np.asarray(image, dtype=np.float32)
            result = model.eval(
                image,
                diameter=float(request.get("diameter") or 0.0),
                channels=[0, 0],
                flow_threshold=float(request.get("flow_threshold", 0.4)),
                cellprob_threshold=float(request.get("cellprob_threshold", 0.0)),
            )
            masks = np.asarray(result[0], dtype=np.int32)
            np.save(request["output"], masks)
            answer = {"ok": True, "count": int(masks.max()), "shape": list(masks.shape)}
            if request.get("want_prob"):
                # Карта вероятности «это клетка»: по ней приложение ставит
                # маркеры для watershed, когда маски нужно уточнить.
                prob = np.asarray(result[1][2], dtype=np.float32)
                np.save(str(request["output"]) + ".prob.npy", prob)
                answer["prob"] = str(request["output"]) + ".prob.npy"
        except Exception as exc:  # noqa: BLE001 - ошибка уходит клиенту текстом
            answer = {"ok": False, "error": f"{type(exc).__name__}: {exc}"}
        sys.stdout.write(json.dumps(answer) + "\n")
        sys.stdout.flush()
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
