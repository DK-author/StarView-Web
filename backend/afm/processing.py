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


def _line_edges(
    rows: int, cols: int, a: dict, b: dict
) -> tuple[float, float, float, float]:
    """Пересечения бесконечной прямой A-B с границами канала.

    Разрез показывает профиль всей прямой, а не только отрезка A-B: находим
    две крайние точки прямой на краях скана и берём их за начало и конец.
    """
    ax, ay = float(a["col"]), float(a["row"])
    bx, by = float(b["col"]), float(b["row"])
    dx, dy = bx - ax, by - ay
    if abs(dx) < 1e-12 and abs(dy) < 1e-12:
        return ax, ay, ax, ay

    candidates: list[tuple[float, float, float]] = []

    # t не ограничен отрезком A-B: нужны оба края бесконечной прямой.
    def add(x: float, y: float, t: float) -> None:
        if -1e-6 <= x <= cols - 1 + 1e-6 and -1e-6 <= y <= rows - 1 + 1e-6:
            candidates.append((t, x, y))

    if abs(dx) > 1e-12:
        for x in (0.0, float(cols - 1)):
            t = (x - ax) / dx
            add(x, ay + dy * t, t)
    if abs(dy) > 1e-12:
        for y in (0.0, float(rows - 1)):
            t = (y - ay) / dy
            add(ax + dx * t, y, t)

    if len(candidates) < 2:
        return ax, ay, bx, by
    candidates.sort(key=lambda item: item[0])
    _, x1, y1 = candidates[0]
    _, x2, y2 = candidates[-1]
    return (
        min(cols - 1.0, max(0.0, x1)),
        min(rows - 1.0, max(0.0, y1)),
        min(cols - 1.0, max(0.0, x2)),
        min(rows - 1.0, max(0.0, y2)),
    )


def profile(
    array: np.ndarray,
    scale: float,
    a: dict,
    b: dict,
    samples: int | None = None,
    full_line: bool = False,
) -> dict:
    """Профиль вдоль линии разреза: расстояния в нм и высоты в единицах канала.

    При ``full_line`` прямая A-B продолжается до краёв скана, поэтому график
    показывает весь разрез, а не только выбранный отрезок.
    """
    rows, cols = array.shape
    # Координаты за пределами канала обрезаются: иначе точки на краю читались
    # из последнего пикселя, а длина считалась до несуществующей координаты.
    if full_line:
        col_a, row_a, col_b, row_b = _line_edges(rows, cols, a, b)
    else:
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

def flatten_rows(array: np.ndarray, order: int = 1) -> np.ndarray:
    """Flatten: вычесть полином порядка 0–3 из каждой строки отдельно.

    Так Bruker убирает построчный дрейф: порядок 0 снимает сдвиг строки,
    1 — сдвиг и наклон, 2–3 — ещё и изгиб.
    """
    order = max(0, min(3, int(order)))
    source = array.astype(np.float64)
    result = source.copy()
    mask = np.isfinite(source) & (source != 0)
    rows, cols = source.shape
    x = np.linspace(-1.0, 1.0, cols)

    for row in range(rows):
        valid = mask[row]
        if int(valid.sum()) < order + 2:
            continue
        coefficients = np.polyfit(x[valid], source[row, valid], order)
        result[row, valid] -= np.polyval(coefficients, x[valid])
    return result.astype(np.float32)


def gaussian_kernel(sigma: float) -> np.ndarray:
    """Одномерное гауссово ядро с суммой 1 (радиус 3σ)."""
    sigma = max(0.3, float(sigma))
    radius = max(1, int(round(3.0 * sigma)))
    taps = np.arange(-radius, radius + 1, dtype=np.float64)
    kernel = np.exp(-(taps**2) / (2.0 * sigma * sigma))
    return kernel / float(kernel.sum())


def gaussian_line(
    array: np.ndarray, sigma: float = 1.5, axis: str = "x", highpass: bool = False
) -> np.ndarray:
    """Направленный фильтр Гаусса 1×N вдоль X или Y.

    Lowpass сглаживает вдоль оси, highpass оставляет только переходы — так
    Bruker советует искать границы зерна или области.
    """
    data = array.astype(np.float64)
    kernel = gaussian_kernel(sigma)
    index = 1 if axis == "x" else 0
    length = data.shape[index]
    pad = len(kernel) // 2
    pad_width = [(0, 0), (0, 0)]
    pad_width[index] = (pad, pad)
    padded = np.pad(data, pad_width, mode="edge")

    smooth = np.zeros_like(data)
    for offset, weight in enumerate(kernel):
        window = [slice(None), slice(None)]
        window[index] = slice(offset, offset + length)
        smooth += weight * padded[tuple(window)]

    if highpass:
        return (data - smooth).astype(np.float32)
    return smooth.astype(np.float32)


def clean_spikes(array: np.ndarray, sigma: float = 3.0) -> tuple[np.ndarray, int]:
    """Clean Image: точки вне mean ± k·σ заменить средним 3×3.

    Возвращает новую матрицу и число заменённых точек.
    """
    data = array.astype(np.float64)
    valid = np.isfinite(data) & (data != 0)
    if int(valid.sum()) < 10:
        return array.astype(np.float32), 0

    values = data[valid]
    mean = float(np.mean(values))
    deviation = float(np.std(values))
    if deviation <= 0:
        return array.astype(np.float32), 0

    outliers = valid & (np.abs(data - mean) > max(0.1, float(sigma)) * deviation)
    replacement = smooth_2d(array).astype(np.float64)
    result = np.where(outliers, replacement, data)
    return result.astype(np.float32), int(outliers.sum())


def bearing(array: np.ndarray, bins: int = 180, levels=(10, 30, 50, 70, 90)) -> dict:
    """Bearing: кривая опорной площади по гистограмме высот.

    Кривая даёт долю площади выше плоскости z. Уровни — глубина, на которой
    эта доля равна 10, 30, 50, 70 и 90 процентам.
    """
    data = array[np.isfinite(array) & (array != 0)].astype(np.float64)
    if data.size < 10:
        return {}

    lo = float(np.min(data))
    hi = float(np.max(data))
    if hi <= lo:
        return {}
    counts, edges = np.histogram(data, bins=int(bins), range=(lo, hi))
    centers = (edges[:-1] + edges[1:]) / 2.0
    total = float(counts.sum())
    above = np.cumsum(counts[::-1])[::-1] / total * 100.0

    curve = [[float(centers[i]), float(above[i])] for i in range(len(centers))]

    level_rows = []
    for percent in levels:
        position = int(np.argmax(above <= float(percent)))
        if above[position] > float(percent) and position < len(above) - 1:
            position += 1
        level_rows.append(
            {
                "percent": float(percent),
                "height": float(centers[position]),
                "depth": float(hi - centers[position]),
            }
        )

    z = data - float(np.mean(data))
    rq = float(np.sqrt(np.mean(z**2)))
    ra = float(np.mean(np.abs(z)))
    return {
        "curve": curve,
        "levels": level_rows,
        "stats": {
            "Ra": ra,
            "Rq": rq,
            "Rsk": float(np.mean(z**3) / rq**3) if rq > 0 else 0.0,
            "Rku": float(np.mean(z**4) / rq**4) if rq > 0 else 0.0,
            "min": lo,
            "max": hi,
            "mean": float(np.mean(data)),
            "span": hi - lo,
            "pixels": int(data.size),
        },
    }


def psd(array: np.ndarray, scale_nm_per_pixel: float = 0.0, bins: int = 64) -> dict:
    """PSD: |FFT|² с усреднением по кольцам от центра спектра.

    Частоты — в 1/мкм, если известен масштаб, иначе в 1/пиксель. Плотность
    мощности нормируется на площадь пикселя, единица — нм²·мкм².
    """
    data = array.astype(np.float64)
    valid = np.isfinite(data) & (data != 0)
    if int(valid.sum()) < 64:
        return {}
    fill = float(np.mean(data[valid]))
    data = np.where(valid, data, fill)
    data = data - float(np.mean(data))

    rows, cols = data.shape
    window = np.outer(np.hanning(rows), np.hanning(cols))
    power = np.abs(np.fft.fft2(data * window)) ** 2

    fy = np.fft.fftfreq(rows)[:, None]
    fx = np.fft.fftfreq(cols)[None, :]
    radius = np.sqrt(fx**2 + fy**2)

    step_nm = float(scale_nm_per_pixel or 0.0)
    if step_nm > 0:
        unit = "1/мкм"
        pixel_area = (step_nm / 1000.0) ** 2
    else:
        unit = "1/px"
        pixel_area = 1.0

    limit = 0.5
    edges = np.linspace(0.0, limit, int(bins) + 1)
    centers: list[float] = []
    density: list[float] = []
    for index in range(int(bins)):
        ring = (radius >= edges[index]) & (radius < edges[index + 1])
        count = int(ring.sum())
        if count == 0:
            continue
        centers.append(float((edges[index] + edges[index + 1]) / 2.0))
        density.append(float(power[ring].sum() / count * pixel_area))

    if not centers:
        return {}

    scale_um = step_nm / 1000.0 if step_nm > 0 else 0.0
    freqs = [value / scale_um if scale_um > 0 else value for value in centers]
    rms = float(np.sqrt(np.sum(power) / (rows * cols) ** 2))

    slope = 0.0
    if len(freqs) >= 8:
        start = max(1, len(freqs) // 5)
        stop = max(start + 4, int(len(freqs) * 0.8))
        log_f = np.log10(np.maximum(np.array(freqs[start:stop]), 1e-30))
        log_p = np.log10(np.maximum(np.array(density[start:stop]), 1e-30))
        if np.all(np.isfinite(log_f)) and np.all(np.isfinite(log_p)):
            slope = float(np.polyfit(log_f, log_p, 1)[0])

    return {
        "freqs": [float(value) for value in freqs],
        "psd": density,
        "slope": slope,
        "rms": rms,
        "unit": unit,
        "nyquist": float(limit / scale_um) if scale_um > 0 else 0.5,
    }


def _window_sum(mask: np.ndarray, side: int) -> np.ndarray:
    """Сумма True в окне side×side для каждого пикселя (через интеграл)."""
    pad = side // 2
    padded = np.pad(mask.astype(np.int32), pad, mode="constant")
    integral = np.pad(padded.cumsum(0).cumsum(1), ((1, 0), (1, 0)))
    rows, cols = mask.shape
    return (
        integral[side : side + rows, side : side + cols]
        - integral[0:rows, side : side + cols]
        - integral[side : side + rows, 0:cols]
        + integral[0:rows, 0:cols]
    )


def count_morphology(mask: np.ndarray, side: int, pixels_off: int) -> np.ndarray:
    """Count-based эрозия и дилатация по схеме NanoScope.

    ``pixels_off`` — сколько «пустых» пикселей в окне нужно, чтобы пиксель
    выключился при эрозии (или включился при дилатации). Малое число — сильное
    действие. Пара работает как opening: сначала разделить, потом залечить.
    """
    side = max(3, min(11, int(side)))
    if side % 2 == 0:
        side += 1
    area = side * side
    pixels_off = max(1, min(area, int(pixels_off)))

    counts = _window_sum(mask, side)
    eroded = mask & ((area - counts) < pixels_off)
    filled = _window_sum(eroded, side)
    dilated = (filled >= pixels_off) | eroded
    return dilated


def _label_runs(mask: np.ndarray) -> tuple[np.ndarray, int]:
    """Разметка связных областей построчным объединением участков (как в CIPShape)."""
    rows, cols = mask.shape
    padded = np.zeros((rows, cols + 2), dtype=np.int8)
    padded[:, 1:-1] = mask.astype(np.int8)
    changes = np.diff(padded, axis=1)
    starts = np.argwhere(changes == 1)
    ends = np.argwhere(changes == -1)

    runs: list[tuple[int, int, int]] = []
    row_runs: list[list[int]] = [[] for _ in range(rows)]
    for (row, start), (_, stop) in zip(starts, ends):
        index = len(runs)
        runs.append((int(row), int(start), int(stop)))
        row_runs[int(row)].append(index)

    parent = list(range(len(runs)))

    def find(node: int) -> int:
        while parent[node] != node:
            parent[node] = parent[parent[node]]
            node = parent[node]
        return node

    def union(left: int, right: int) -> None:
        left_root, right_root = find(left), find(right)
        if left_root != right_root:
            parent[right_root] = left_root

    for row in range(1, rows):
        previous = row_runs[row - 1]
        current = row_runs[row]
        i = j = 0
        while i < len(previous) and j < len(current):
            _, previous_start, previous_stop = runs[previous[i]]
            _, current_start, current_stop = runs[current[j]]
            if previous_start < current_stop and current_start < previous_stop:
                union(previous[i], current[j])
            if previous_stop <= current_stop:
                i += 1
            else:
                j += 1

    labels = np.zeros(mask.shape, dtype=np.int32)
    roots: dict[int, int] = {}
    for index, (row, start, stop) in enumerate(runs):
        root = find(index)
        label = roots.setdefault(root, len(roots) + 1)
        labels[row, start:stop] = label
    return labels, len(roots)


def particles(
    array: np.ndarray,
    scale_nm_per_pixel: float = 0.0,
    threshold_percent: float = 50.0,
    direction: str = "above",
    neighborhood: int = 3,
    pixels_off: int = 1,
    include_boundary: bool = True,
    filter_sigma: float = 3.0,
    max_particles: int = 200,
) -> dict:
    """Particle Analysis: порог → связные области → морфология → отбор частиц.

    Порядок повторяет Bruker: порог в процентах диапазона высот, разметка
    строк, count-based эрозия/дилатация, отсев объектов на краю кадра и
    «непредставительных» (площадь меньше mean − k·σ), затем метрики.
    """
    data = array.astype(np.float64)
    valid = np.isfinite(data) & (data != 0)
    if int(valid.sum()) < 10:
        return {}

    values = data[valid]
    lo = float(np.min(values))
    hi = float(np.max(values))
    percent = max(0.0, min(100.0, float(threshold_percent)))
    threshold = lo + (hi - lo) * percent / 100.0

    if direction == "below":
        mask = valid & (data <= threshold)
    else:
        mask = valid & (data >= threshold)
    if int(mask.sum()) == 0:
        return {}

    separated = count_morphology(mask, neighborhood, pixels_off)
    labels, count = _label_runs(separated)

    step_nm = float(scale_nm_per_pixel or 0.0)
    pixel_area_um2 = (step_nm / 1000.0) ** 2 if step_nm > 0 else 0.0
    rows, cols = data.shape
    items: list[dict] = []

    for label in range(1, count + 1):
        region = labels == label
        area = int(region.sum())
        if area < 3:
            continue
        ys, xs = np.nonzero(region)
        heights = data[region]
        boundary = bool(
            ys.min() == 0 or xs.min() == 0 or ys.max() == rows - 1 or xs.max() == cols - 1
        )
        items.append(
            {
                "label": label,
                "area_px": area,
                "area_um2": area * pixel_area_um2,
                "diameter_um": 2.0 * math.sqrt(area / math.pi) * (step_nm / 1000.0),
                "mean_height": float(np.mean(heights)),
                "max_height": float(np.max(heights)),
                "col": float(xs.mean()),
                "row": float(ys.mean()),
                "boundary": boundary,
            }
        )

    if not include_boundary:
        items = [item for item in items if not item["boundary"]]

    removed_small = 0
    if filter_sigma > 0 and len(items) >= 3:
        areas = np.array([item["area_px"] for item in items], dtype=np.float64)
        cutoff = float(np.mean(areas) - float(filter_sigma) * float(np.std(areas)))
        kept = [item for item in items if item["area_px"] >= cutoff]
        removed_small = len(items) - len(kept)
        items = kept

    items.sort(key=lambda item: item["area_px"], reverse=True)
    items = items[: max(1, int(max_particles))]
    for index, item in enumerate(items):
        item["index"] = index + 1

    total_area = int(sum(item["area_px"] for item in items))
    mean_area = float(np.mean([item["area_px"] for item in items])) if items else 0.0
    histogram = {"bins": [], "counts": []}
    if items:
        areas = np.array([item["area_um2"] if pixel_area_um2 else item["area_px"] for item in items])
        counts, edges = np.histogram(areas, bins=20)
        histogram = {
            "bins": [float((edges[i] + edges[i + 1]) / 2.0) for i in range(20)],
            "counts": [int(value) for value in counts],
        }

    summary = {
        "count": len(items),
        "coverage": total_area / float(rows * cols),
        "mean_area_um2": mean_area * pixel_area_um2,
        "mean_diameter_um": 2.0 * math.sqrt(mean_area / math.pi) * (step_nm / 1000.0),
        "total_area_um2": total_area * pixel_area_um2,
        "threshold": float(threshold),
        "threshold_percent": percent,
        "direction": direction,
        "pixels": int(mask.sum()),
        "removed_small": removed_small,
    }
    return {"summary": summary, "particles": items, "histogram": histogram}


def scan_quality(array: np.ndarray, sigma: float = 3.0) -> dict:
    """Tip Qualification для скана: спайки и сбойные строки.

    Спайк — точка, которая выше среднего 8 соседей больше, чем μ + k·σ таких
    превышений. Сбойная строка — строка, где средняя разница с соседней строкой
    выходит за μ ± k·σ. Так Bruker отбрасывает плохие точки перед метрологией.
    """
    data = array.astype(np.float64)
    valid = np.isfinite(data) & (data != 0)
    if int(valid.sum()) < 64:
        return {}

    padded = np.pad(data, 1, mode="edge")
    neighbor_sum = np.zeros_like(data)
    for dy in range(3):
        for dx in range(3):
            if dy == 1 and dx == 1:
                continue
            neighbor_sum += padded[dy : dy + data.shape[0], dx : dx + data.shape[1]]
    delta = np.where(valid, data - neighbor_sum / 8.0, 0.0)

    positive = delta[valid & (delta > 0)]
    spike_mask = np.zeros(data.shape, dtype=bool)
    if positive.size >= 8:
        limit = float(np.mean(positive) + float(sigma) * float(np.std(positive)))
        spike_mask = valid & (delta > limit)

    diff = np.abs(np.diff(np.where(valid, data, np.nan), axis=0))
    row_quality = np.nanmean(diff, axis=1)
    finite_rows = row_quality[np.isfinite(row_quality)]
    bad_rows: list[int] = []
    if finite_rows.size >= 8:
        center = float(np.mean(finite_rows))
        spread = float(np.std(finite_rows))
        if spread > 0:
            for index, value in enumerate(row_quality):
                if not np.isfinite(value):
                    continue
                if abs(value - center) > float(sigma) * spread:
                    bad_rows.append(int(index + 1))

    spikes = int(spike_mask.sum())
    total = int(valid.sum())
    share = spikes / float(total) if total else 0.0
    # Порог по доле, а не по числу: у большого скана больше и пикселей, и
    # локальных максимумов. До 0,2 % спайков скан считается чистым.
    verdict = "good"
    if bad_rows or share > 0.002:
        verdict = "suspect"
    if len(bad_rows) > 2 or share > 0.02:
        verdict = "bad"

    ys, xs = np.nonzero(spike_mask)
    points = [
        {"col": float(x), "row": float(y), "delta": float(delta[y, x])}
        for y, x in zip(ys[:200], xs[:200])
    ]
    return {
        "spikes": spikes,
        "spike_share": spikes / float(total) if total else 0.0,
        "bad_rows": bad_rows[:40],
        "row_spread": float(np.mean(finite_rows)) if finite_rows.size else 0.0,
        "points": points,
        "verdict": verdict,
    }


def depth_width(
    array: np.ndarray,
    bins: int = 160,
    cutoff: float = 1.0,
    peak_fraction: float = 0.5,
) -> dict:
    """Depth и Width: два пика на гистограмме высот.

    Порядок как в Bruker: сгладить гистограмму гауссовым ядром, найти
    локальные пики и взять два самых сильных. Centroid пика — средняя
    высота по его доле. Depth — расстояние между центроидами, Width —
    расстояние между внешними точками пиков на уровне peak_fraction
    от высоты пика.
    """
    data = array[np.isfinite(array) & (array != 0)].astype(np.float64)
    if data.size < 64:
        return {}

    lo = float(np.min(data))
    hi = float(np.max(data))
    if hi <= lo:
        return {}

    counts, edges = np.histogram(data, bins=int(bins), range=(lo, hi))
    centers = (edges[:-1] + edges[1:]) / 2.0
    kernel = gaussian_kernel(cutoff)
    smoothed = np.convolve(counts.astype(np.float64), kernel, mode="same")

    candidates: list[dict] = []
    for index in range(1, len(smoothed) - 1):
        value = float(smoothed[index])
        if value <= 0:
            continue
        if value < smoothed[index - 1] or value < smoothed[index + 1]:
            continue

        level = value * float(peak_fraction)
        left = index
        while left > 0 and smoothed[left - 1] > level:
            left -= 1
        right = index
        while right < len(smoothed) - 1 and smoothed[right + 1] > level:
            right += 1

        span = slice(left, right + 1)
        weights = smoothed[span]
        total = float(weights.sum())
        if total <= 0:
            continue
        centroid = float(np.sum(centers[span] * weights) / total)
        candidates.append(
            {
                "height": centroid,
                "count": int(counts[index]),
                "left": float(centers[left]),
                "right": float(centers[right]),
            }
        )

    candidates.sort(key=lambda peak: peak["count"], reverse=True)
    chosen: list[dict] = []
    for peak in candidates:
        if all(abs(peak["height"] - other["height"]) > (hi - lo) * 0.02 for other in chosen):
            chosen.append(peak)
        if len(chosen) == 2:
            break

    depth = None
    width = None
    if len(chosen) == 2:
        depth = abs(chosen[0]["height"] - chosen[1]["height"])
        low_peak, high_peak = sorted(chosen, key=lambda peak: peak["height"])
        width = max(0.0, high_peak["right"] - low_peak["left"])

    return {
        "bins": [float(center) for center in centers],
        "counts": [int(count) for count in counts],
        "smoothed": [float(value) for value in smoothed],
        "peaks": chosen,
        "depth": depth,
        "width": width,
        "span": hi - lo,
        "peak_fraction": float(peak_fraction),
        "cutoff": float(cutoff),
        "pixels": int(data.size),
    }


def _gaussian_kernel(size: int, sigma: float) -> np.ndarray:
    """Симметричное гауссово ядро (сумма = 1)."""
    if size % 2 == 0:
        size += 1
    size = max(3, int(size))
    half = size // 2
    axis = np.arange(size, dtype=np.float64) - half
    xx, yy = np.meshgrid(axis, axis)
    kernel = np.exp(-(xx * xx + yy * yy) / (2.0 * float(sigma) * float(sigma)))
    total = float(kernel.sum())
    if total <= 0.0:
        return np.ones((size, size), dtype=np.float64) / (size * size)
    return (kernel / total).astype(np.float64)


def _fft_convolve2d_same(array: np.ndarray, kernel: np.ndarray) -> np.ndarray:
    """Свёртка 2D через БПФ (режим 'same'), без внешних зависимостей."""
    rows, cols = array.shape
    kr, kc = kernel.shape
    shape = (rows + kr - 1, cols + kc - 1)
    f = np.fft.rfft2(array, s=shape)
    k = np.fft.rfft2(kernel[::-1, ::-1], s=shape)
    out = np.fft.irfft2(f * k, s=shape)
    r0 = kr // 2
    c0 = kc // 2
    return out[r0 : r0 + rows, c0 : c0 + cols]


def remove_region(array: np.ndarray, mask: np.ndarray, sigma: float | None = None) -> np.ndarray:
    """Удалить область ``mask`` из матрицы высот и замостить её фоном.

    Замощение делается нормализованной гауссовой свёрткой: каждый пиксель
    дыры получает взвешенное по расстоянию среднее из окружающих неповреждённых
    пикселей. Исходный файл не меняется — функция возвращает новую матрицу.
    """
    arr = np.asarray(array, dtype=np.float64)
    m = np.asarray(mask, dtype=bool)
    if m.shape != arr.shape:
        raise ValueError("mask shape must match array shape")
    if not m.any():
        return arr.astype(np.float32)

    valid = (~m) & np.isfinite(arr)
    if not valid.any():
        return arr.astype(np.float32)

    # Оценка размера дыры по ограничивающему прямоугольнику.
    rows_idx = np.where(m.any(axis=1))[0]
    cols_idx = np.where(m.any(axis=0))[0]
    height = int(rows_idx[-1] - rows_idx[0] + 1) if rows_idx.size else 1
    width = int(cols_idx[-1] - cols_idx[0] + 1) if cols_idx.size else 1
    radius = max(height, width) / 2.0
    if sigma is None:
        sigma = max(8.0, radius / 2.0)
    sigma = float(max(2.0, min(sigma, 64.0)))
    size = int(2 * math.ceil(3.0 * sigma) + 1)
    size = max(7, min(size, 255))
    kernel = _gaussian_kernel(size, sigma)

    # Нормализованная свёртка: numerator = conv(arr * valid), denom = conv(valid).
    numerator = _fft_convolve2d_same(arr * valid.astype(np.float64), kernel)
    denominator = _fft_convolve2d_same(valid.astype(np.float64), kernel)
    safe_denom = np.where(denominator > 1e-12, denominator, 1.0)
    filled = numerator / safe_denom

    # Там, где контекста нет (изолированная дыра), берём глобальное среднее.
    global_mean = float(np.mean(arr[valid]))
    filled = np.where(denominator > 1e-12, filled, global_mean)

    result = np.where(m, filled, arr)
    # Невалидные пиксели вне маски оставляем как есть.
    return result.astype(np.float32)
