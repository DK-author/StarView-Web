"""Обработка матрицы высот: выравнивание, фильтры, профили и измерения.

Все функции работают с ``numpy``-массивами и не зависят от pySPM, поэтому их
легко проверять отдельно от чтения файлов.
"""

from __future__ import annotations

import math

import numpy as np


def plane_level(array: np.ndarray) -> tuple[np.ndarray, dict]:
    """Вычесть наклонную плоскость z = a·x + b·y + c (метод наименьших квадратов).

    «Заваленные» сканы дают неверные Ra/Rq: наклон добавляет к рельефу
    линейный тренд, который не является шероховатостью.
    """
    rows, cols = array.shape
    yy, xx = np.mgrid[0:rows, 0:cols]

    # viewer3d.py считает 0 «нет данных» — такие точки не должны влиять на
    # подгонку плоскости.
    mask = array != 0
    if int(mask.sum()) < 4:
        mask = np.ones(array.shape, dtype=bool)

    matrix = np.column_stack(
        [xx[mask].ravel(), yy[mask].ravel(), np.ones(int(mask.sum()))]
    ).astype(np.float64)
    target = array[mask].ravel().astype(np.float64)

    coefficients, *_ = np.linalg.lstsq(matrix, target, rcond=None)
    a, b, c = (float(value) for value in coefficients)

    plane = a * xx + b * yy + c
    leveled = (array.astype(np.float64) - plane).astype(np.float32)
    return leveled, {"a": a, "b": b, "c": c}


def median_filter(array: np.ndarray, size: int = 3) -> np.ndarray:
    """Медианный фильтр: убирает одиночные выбросы, сохраняя края ступеней."""
    side = int(size)
    if side % 2 == 0:
        side += 1
    side = max(3, min(9, side))
    pad = side // 2

    rows, cols = array.shape
    padded = np.pad(array, pad, mode="edge")
    # sliding_window_view даёт представление без копии — быстрее и меньше памяти,
    # чем ручной стек из side*side срезов.
    windows = np.lib.stride_tricks.sliding_window_view(padded, (side, side))
    return np.median(windows, axis=(2, 3)).astype(np.float32)


def line_smooth(array: np.ndarray, passes: int = 1) -> np.ndarray:
    """Сгладить вдоль строк фильтром 1-2-1 (мягче медианы, без «пластилина»)."""
    result = array.astype(np.float32, copy=True)
    for _ in range(max(1, min(5, int(passes)))):
        padded = np.pad(result, ((0, 0), (1, 1)), mode="edge")
        result = (
            0.25 * padded[:, :-2] + 0.5 * padded[:, 1:-1] + 0.25 * padded[:, 2:]
        ).astype(np.float32)
    return result


def smooth_2d(array: np.ndarray) -> np.ndarray:
    """Лёгкое сглаживание 3×3 — визуально «спокойнее» рельеф без потери формы."""
    rows, cols = array.shape
    padded = np.pad(array, 1, mode="edge")
    total = np.zeros((rows, cols), dtype=np.float64)
    for dy in range(3):
        for dx in range(3):
            total += padded[dy : dy + rows, dx : dx + cols]
    return (total / 9.0).astype(np.float32)


def bilinear(array: np.ndarray, xs, ys) -> np.ndarray:
    """Билинейная выборка по дробным координатам (col, row)."""
    rows, cols = array.shape
    x = np.clip(np.asarray(xs, dtype=np.float64), 0.0, cols - 1.0)
    y = np.clip(np.asarray(ys, dtype=np.float64), 0.0, rows - 1.0)

    x0 = np.floor(x).astype(np.int64)
    y0 = np.floor(y).astype(np.int64)
    x1 = np.minimum(x0 + 1, cols - 1)
    y1 = np.minimum(y0 + 1, rows - 1)
    fx = x - x0
    fy = y - y0

    source = array.astype(np.float64)
    value = (
        source[y0, x0] * (1 - fx) * (1 - fy)
        + source[y0, x1] * fx * (1 - fy)
        + source[y1, x0] * (1 - fx) * fy
        + source[y1, x1] * fx * fy
    )
    return value


def rough_stats(values: np.ndarray) -> tuple[float, float]:
    """Ra и Rq по набору значений (как calculate_roughness в viewer3d.py)."""
    data = np.asarray(values, dtype=np.float64)
    data = data[np.isfinite(data)]
    if data.size == 0:
        return 0.0, 0.0
    deviations = data - np.mean(data)
    return float(np.mean(np.abs(deviations))), float(np.sqrt(np.mean(deviations**2)))


def polygon_mask(rows: int, cols: int, points: list[list[float]]) -> np.ndarray:
    """Маска «точка внутри многоугольника» (алгоритм трассировки луча)."""
    if len(points) < 3:
        return np.zeros((rows, cols), dtype=bool)

    xs = np.arange(cols, dtype=np.float64)[None, :]
    ys = np.arange(rows, dtype=np.float64)[:, None]
    inside = np.zeros((rows, cols), dtype=bool)

    for index, point in enumerate(points):
        x1, y1 = float(point[0]), float(point[1])
        x2, y2 = float(points[(index + 1) % len(points)][0]), float(
            points[(index + 1) % len(points)][1]
        )
        if y1 == y2:
            continue
        between = (ys >= min(y1, y2)) & (ys < max(y1, y2))
        cross_x = x1 + (ys - y1) * (x2 - x1) / (y2 - y1)
        inside ^= between & (xs < cross_x)
    return inside


def profile(
    array: np.ndarray,
    scale: float,
    a: dict,
    b: dict,
    samples: int | None = None,
) -> dict:
    """Профиль вдоль линии A-B: расстояния в нм и высоты в единицах канала."""
    rows, cols = array.shape
    # Координаты за пределами канала обрезаются: иначе точки на краю читались
    # из последнего пикселя, а длина считалась до несуществующей координаты.
    col_a = min(cols - 1.0, max(0.0, float(a["col"])))
    row_a = min(rows - 1.0, max(0.0, float(a["row"])))
    col_b = min(cols - 1.0, max(0.0, float(b["col"])))
    row_b = min(rows - 1.0, max(0.0, float(b["row"])))

    length_px = math.hypot(col_b - col_a, row_b - row_a)
    count = int(samples or 0) or int(min(2048, max(64, round(length_px))))
    count = max(2, min(4096, count))

    t = np.linspace(0.0, 1.0, count)
    xs = col_a + (col_b - col_a) * t
    ys = row_a + (row_b - row_a) * t
    heights = bilinear(array, xs, ys)

    ra, rq = rough_stats(heights)
    step = float(scale) if scale and np.isfinite(scale) and scale > 0 else 0.0
    distances = (t * length_px * step).tolist()

    return {
        "length_px": float(length_px),
        "length_nm": float(length_px * step),
        "scale_nm_per_pixel": float(step),
        "unit": "",
        "dz": float(np.max(heights) - np.min(heights)),
        "min": float(np.min(heights)),
        "max": float(np.max(heights)),
        "ra": ra,
        "rq": rq,
        "heights": heights.astype(float).tolist(),
        "distances_nm": distances,
        "points": count,
    }


def distance(array: np.ndarray, scale: float, a: dict, b: dict) -> dict:
    """Расстояние между двумя точками: по плоскости, разница высот и уклон."""
    rows, cols = array.shape
    # Координаты за пределами канала обрезаются: иначе точки на краю читались
    # из последнего пикселя, а длина считалась до несуществующей координаты.
    col_a = min(cols - 1.0, max(0.0, float(a["col"])))
    row_a = min(rows - 1.0, max(0.0, float(a["row"])))
    col_b = min(cols - 1.0, max(0.0, float(b["col"])))
    row_b = min(rows - 1.0, max(0.0, float(b["row"])))

    length_px = math.hypot(col_b - col_a, row_b - row_a)
    step = float(scale) if scale and np.isfinite(scale) and scale > 0 else 0.0
    lateral = length_px * step

    h1 = float(bilinear(array, [col_a], [row_a])[0])
    h2 = float(bilinear(array, [col_b], [row_b])[0])
    dz = h2 - h1

    slope = math.degrees(math.atan2(dz, lateral)) if lateral > 0 else 0.0
    total = math.hypot(lateral, dz) if lateral > 0 else abs(dz)

    return {
        "length_px": float(length_px),
        "lateral_nm": float(lateral),
        "dz": dz,
        "distance_nm": float(total),
        "slope_deg": float(slope),
        "h1": h1,
        "h2": h2,
        "scale_nm_per_pixel": float(step),
    }


def iso_parameters(
    array: np.ndarray, mask: np.ndarray, scale_nm_per_pixel: float = 0.0
) -> dict[str, float]:
    """Параметры шероховатости по ISO 4287 / ISO 25178 для выделенной области.

    Все величины считаются из уже имеющихся данных, поэтому стоят почти
    ничего. Нули трактуются как «нет данных» (как в viewer3d.py) и не входят
    ни в среднее, ни в размах.
    """
    values = array[mask]
    values = values[np.isfinite(values) & (values != 0)]
    if values.size < 10:
        return {}

    data = values.astype(np.float64)
    z = data - float(np.mean(data))
    ra = float(np.mean(np.abs(z)))
    rq = float(np.sqrt(np.mean(z**2)))

    rsk = float(np.mean(z**3) / rq**3) if rq > 0 else 0.0
    rku = float(np.mean(z**4) / rq**4) if rq > 0 else 0.0

    rp = float(np.max(z))
    rv = float(-np.min(z))
    rt = rp + rv

    # Rz по ISO 4287: среднее из пяти размахов вдоль пяти равных участков.
    rows_present = np.flatnonzero(mask.any(axis=1))
    ranges: list[float] = []
    if rows_present.size >= 5:
        for segment in np.array_split(rows_present, 5):
            chunk_mask = mask[segment]
            chunk = array[segment][chunk_mask]
            chunk = chunk[np.isfinite(chunk) & (chunk != 0)]
            if chunk.size:
                ranges.append(float(np.max(chunk) - np.min(chunk)))
    rz = float(np.mean(ranges)) if ranges else rt

    sdr = 0.0
    scale = float(scale_nm_per_pixel or 0.0)
    if scale > 0 and mask.any():
        source = np.where(mask, array.astype(np.float64), np.nan)
        # Градиент по NaN даёт NaN на краях области — их просто не учитываем.
        gy, gx = np.gradient(source)
        ratio = np.sqrt(1.0 + (gx / scale) ** 2 + (gy / scale) ** 2)
        valid = np.isfinite(ratio) & mask
        if valid.any():
            sdr = float((np.mean(ratio[valid]) - 1.0) * 100.0)

    return {
        "Ra": ra,
        "Rq": rq,
        "Rz": rz,
        "Rt": rt,
        "Rp": rp,
        "Rv": rv,
        "Rsk": rsk,
        "Rku": rku,
        "Sa": ra,
        "Sq": rq,
        "Sz": rt,
        "Sdr": sdr,
    }


def region_stats(array: np.ndarray, mask: np.ndarray) -> tuple[float, float, float, int]:
    """Ra/Rq/среднее по маске (нули считаются отсутствием данных)."""
    values = array[mask]
    values = values[np.isfinite(values) & (values != 0)]
    if values.size == 0:
        return 0.0, 0.0, 0.0, 0
    ra, rq = rough_stats(values)
    return ra, rq, float(np.mean(values)), int(values.size)
