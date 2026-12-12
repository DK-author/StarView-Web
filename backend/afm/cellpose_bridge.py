"""Мост к Cellpose в отдельном окружении.

Приложение работает на numpy/scipy/scikit-image и не зависит от torch.
Cellpose живёт в своём виртуальном окружении (.venv-cellpose в корне проекта
или там, куда указывает CELLPOSE_PYTHON) и запускается один раз как воркер:
модель грузится при старте, дальше каждый скан — одна строка JSON.

Если окружения нет, модуль установлен криво или воркер упал, ``segment``
возвращает None: вызывающий код откатывается на классический watershed.
Приложение при этом продолжает работать.
"""

from __future__ import annotations

import json
import os
import queue
import subprocess
import sys
import tempfile
import threading
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parents[2]
WORKER = Path(__file__).with_name("cellpose_worker.py")

_LOCK = threading.Lock()
_PROCESS: subprocess.Popen | None = None
_LINES: "queue.Queue[str | None]" = queue.Queue()
_BROKEN = False
_MODEL = ""


def python_path() -> Path | None:
    """Интерпретатор с Cellpose: env-переменная или окружение в корне."""
    candidates: list[Path] = []
    override = os.environ.get("CELLPOSE_PYTHON", "").strip()
    if override:
        candidates.append(Path(override))
    for folder in (".venv-cellpose", "venv-cellpose"):
        base = ROOT / folder
        candidates.append(base / ("Scripts/python.exe" if os.name == "nt" else "bin/python"))
    for path in candidates:
        if path.is_file():
            return path
    return None


def available() -> bool:
    return not _BROKEN and python_path() is not None


def trained_model() -> str:
    """Веса, дообученные на каталоге сканов, если они уже собраны."""
    base = ROOT / "data" / "cellpose-models"
    for path in (base / "models" / "catalog", base / "catalog"):
        if path.exists():
            return str(path)
    return ""


def model_name() -> str:
    # Дообученные веса включаются явно: CELLPOSE_MODEL=<путь>.
    return _MODEL or os.environ.get("CELLPOSE_MODEL") or "cyto3"


def _reader(stream) -> None:
    for line in stream:
        _LINES.put(line)
    _LINES.put(None)


def _start(timeout: float) -> subprocess.Popen | None:
    """Поднять воркер и дождаться готовности модели."""
    global _PROCESS, _BROKEN, _MODEL, _LINES
    python = python_path()
    if python is None:
        return None
    flags = 0
    if os.name == "nt":
        flags = getattr(subprocess, "CREATE_NO_WINDOW", 0)
    _LINES = queue.Queue()
    env = dict(os.environ)
    env.setdefault("CELLPOSE_MODEL", model_name())
    try:
        process = subprocess.Popen(
            [str(python), str(WORKER)],
            stdin=subprocess.PIPE,
            stdout=subprocess.PIPE,
            stderr=subprocess.DEVNULL,
            text=True,
            encoding="utf-8",
            bufsize=1,
            cwd=str(ROOT),
            env=env,
            creationflags=flags,
        )
    except OSError:
        _BROKEN = True
        return None
    assert process.stdout is not None
    threading.Thread(target=_reader, args=(process.stdout,), daemon=True).start()
    try:
        line = _LINES.get(timeout=timeout)
    except queue.Empty:
        process.kill()
        _BROKEN = True
        return None
    if not line:
        process.kill()
        _BROKEN = True
        return None
    try:
        hello = json.loads(line)
    except json.JSONDecodeError:
        process.kill()
        _BROKEN = True
        return None
    if not hello.get("ready"):
        process.kill()
        _BROKEN = True
        return None
    _MODEL = str(hello.get("model") or "")
    _PROCESS = process
    return process


def _stop() -> None:
    global _PROCESS
    if _PROCESS is not None:
        try:
            if _PROCESS.stdin:
                _PROCESS.stdin.write("quit\n")
                _PROCESS.stdin.flush()
        except OSError:
            pass
        try:
            _PROCESS.wait(timeout=2)
        except subprocess.TimeoutExpired:
            _PROCESS.kill()
    _PROCESS = None


def segment(
    height: np.ndarray,
    *,
    diameter: float = 0.0,
    flow_threshold: float = 0.4,
    cellprob_threshold: float = 0.0,
    want_prob: bool = False,
    timeout: float = 600.0,
) -> np.ndarray | tuple[np.ndarray, np.ndarray] | None:
    """Метки клеток от Cellpose или None, если модель недоступна.

    При want_prob=True возвращает пару (метки, карта вероятности «клетка»).
    """
    global _BROKEN, _PROCESS
    if _BROKEN:
        return None
    if python_path() is None:
        return None

    image = np.ascontiguousarray(np.asarray(height, dtype=np.float32))
    with _LOCK:
        process = _PROCESS
        if process is None or process.poll() is not None:
            process = _start(timeout=timeout)
            if process is None:
                return None
        with tempfile.TemporaryDirectory(prefix="sv-cellpose-") as folder:
            source = Path(folder) / "height.npy"
            target = Path(folder) / "masks.npy"
            np.save(source, image)
            request = json.dumps(
                {
                    "input": str(source),
                    "output": str(target),
                    "diameter": diameter,
                    "flow_threshold": flow_threshold,
                    "cellprob_threshold": cellprob_threshold,
                    "want_prob": want_prob,
                }
            )
            try:
                assert process.stdin is not None
                process.stdin.write(request + "\n")
                process.stdin.flush()
            except (OSError, ValueError):
                _BROKEN = True
                _PROCESS = None
                return None
            try:
                line = _LINES.get(timeout=timeout)
            except queue.Empty:
                _BROKEN = True
                _stop()
                return None
            if not line:
                _BROKEN = True
                _PROCESS = None
                return None
            try:
                answer = json.loads(line)
            except json.JSONDecodeError:
                _BROKEN = True
                _PROCESS = None
                return None
            if not answer.get("ok"):
                return None
            try:
                masks = np.load(target)
            except OSError:
                return None
            masks = np.asarray(masks, dtype=np.int32)
            prob = None
            if want_prob:
                try:
                    prob = np.asarray(np.load(str(target) + ".prob.npy"), dtype=np.float32)
                except OSError:
                    prob = None
    if masks.shape != image.shape:
        return None
    if want_prob and prob is not None and prob.shape == image.shape:
        return masks, prob
    return masks if masks.max() > 0 else None


def shutdown() -> None:
    """Остановить воркер (вызывается при выключении приложения)."""
    with _LOCK:
        _stop()


if __name__ == "__main__":  # ручная проверка моста
    probe = np.zeros((64, 64), dtype=np.float32)
    print("python:", python_path())
    print("available:", available())
    result = segment(probe, timeout=600)
    print("masks:", None if result is None else (result.shape, int(result.max())))
    shutdown()
    sys.exit(0)
