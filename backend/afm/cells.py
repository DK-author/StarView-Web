"""Сегментация клеток и разбор изображения по нескольким каналам .spm.

Задача — найти границы клеток в двух ситуациях: одиночные клетки с тонкими
выпячиваниями (филоподии) и монослой, где клетки касаются друг друга. Поэтому
границы ищутся не по одному каналу, а по сумме градиентов нескольких:
для живых клеток это высота + адгезия (или диссипация), для сухих —
высота + ошибка пиковой силы. Линии контактов в этих каналах дают самый
контрастный перепад.

Схема обработки:

1. сглаживание каналов и робастная нормировка (1–99 перцентили);
2. маска объекта (Otsu по высоте, заполнение дыр, удаление мелочи);
3. центры клеток — локальные максимумы distance transform (или Cellpose,
   если библиотека установлена: тогда её маска используется как есть);
4. границы — watershed по объединённой карте градиентов с маркерами-центрами;
5. признаки — regionprops (площадь, периметр, эксцентриситет, диаметр,
   solidity), статистика высоты и второго канала;
6. цитоскелет — структурный тензор высоты: когерентность и доминирующее
   направление волокон внутри клетки (параллельные пучки дают высокую
   когерентность);
7. тип клетки и жизнеспособность — решающие правила в духе дерева решений,
   каждое сработавшее правило возвращается как объяснение (path);
8. «интересные точки» — пик, впадина, максимум адгезии, пучок волокон,
   кончик выпячивания;
9. отчёт по шаблону: 5 полей + текстовое описание.

Модуль чистый numpy/scipy/scikit-image: новых зависимостей нет. Если в
окружении появится Cellpose, он подхватится автоматически (см.
_try_cellpose) — API и фронтенд при этом не меняются.
"""

from __future__ import annotations

import math
import time

import numpy as np
from scipy import ndimage as ndi
from scipy.signal import find_peaks
from skimage.feature import peak_local_max
from skimage.filters import threshold_otsu
from skimage.measure import find_contours, regionprops
from skimage.morphology import closing, disk
from skimage.segmentation import watershed


# ------------------------------- утилиты -------------------------------


def _robust(array: np.ndarray) -> np.ndarray:
    """Нормировка по 1–99 перцентилям: выбросы не съедают контраст."""
    data = np.asarray(array, dtype=np.float32)
    lo, hi = np.percentile(data, (1.0, 99.0))
    if not np.isfinite(lo) or not np.isfinite(hi) or hi - lo < 1e-9:
        lo, hi = float(np.min(data)), float(np.max(data)) + 1e-6
    return np.clip((data - lo) / (hi - lo), 0.0, 1.0)


def _gradient(array: np.ndarray) -> np.ndarray:
    gy = ndi.sobel(array, axis=0, mode="nearest")
    gx = ndi.sobel(array, axis=1, mode="nearest")
    return np.hypot(gx, gy)


def _fiber_field(height: np.ndarray, sigma: float = 2.0):
    """Структурный тензор: когерентность и направление волокон цитоскелета."""
    smooth = ndi.gaussian_filter(np.asarray(height, dtype=np.float32), 1.0)
    gy = ndi.sobel(smooth, axis=0, mode="nearest")
    gx = ndi.sobel(smooth, axis=1, mode="nearest")
    jxx = ndi.gaussian_filter(gx * gx, sigma)
    jyy = ndi.gaussian_filter(gy * gy, sigma)
    jxy = ndi.gaussian_filter(gx * gy, sigma)
    trace = jxx + jyy + 1e-9
    coherence = np.sqrt((jxx - jyy) ** 2 + 4.0 * jxy * jxy) / trace
    orientation = 0.5 * np.arctan2(2.0 * jxy, jxx - jyy)
    return np.clip(coherence, 0.0, 1.0), orientation


def _circular_mean(angles: np.ndarray, weights: np.ndarray) -> float:
    """Среднее направление волокон: углы складываются как удвоенные векторы."""
    if angles.size == 0:
        return 0.0
    weight = np.clip(weights, 0.0, 1.0) ** 2 + 1e-6
    c = float(np.sum(weight * np.cos(2.0 * angles)))
    s = float(np.sum(weight * np.sin(2.0 * angles)))
    return float(0.5 * math.atan2(s, c))


def _cellpose_engine() -> str:
    """Название движка для отчёта (без тяжёлых импортов, если его нет)."""
    try:
        from .cellpose_bridge import model_name
    except Exception:
        return "cellpose"
    return f"cellpose {model_name()}"


def _size_hint(matrix: np.ndarray, mask: np.ndarray) -> float:
    """Диаметр клетки в пикселях для Cellpose — из геометрии самой маски.

    Радиус вписанной окружности (distance transform) устойчив к тому,
    что клетки распластаны: он меряет «толщу» тела, а не выступы.
    """
    if mask.any():
        dist = ndi.distance_transform_edt(mask)
        inside = dist[dist > 0]
        radius = float(np.median(inside)) if inside.size else 12.0
    else:
        radius = 12.0
    diameter = 2.4 * radius
    return float(max(12.0, min(0.45 * min(matrix.shape), diameter)))


def _segment_cells(
    matrix: np.ndarray,
    companion: np.ndarray | None,
    min_pixels: int,
) -> tuple[np.ndarray, str]:
    """Клетки: маркеры от нейросети, границы — watershed по градиентам каналов.

    Cellpose обучен на флуоресценции, поэтому на высотах AFM его маска нередко
    обводит только яркие ядра. Зато карта вероятности «здесь клетка» у него
    точная: берём из неё центры, а контуры достраиваем watershed'ом по
    перепадам высоты и второго канала — так граница ложится на настоящий край
    клетки, а не на порог нейросети.

    Порядок отката: гибрид → маски Cellpose → классический watershed.
    """
    mask = _foreground(matrix, min_pixels)
    edge = _edge_map(matrix, companion, 1.0)
    diameter = _size_hint(matrix, mask)

    try:  # pragma: no cover - зависит от окружения
        from .cellpose_bridge import segment as cellpose_segment

        image = (_robust(matrix) * 255.0).astype(np.float32)
        answer = cellpose_segment(image, diameter=diameter, want_prob=True)
    except Exception:  # pragma: no cover - воркер упал или нет весов
        answer = None

    if answer is not None:
        masks, prob = answer if isinstance(answer, tuple) else (answer, None)
        masks = np.asarray(masks, dtype=np.int32)
        if prob is not None and masks.shape == matrix.shape:
            markers = _prob_markers(np.asarray(prob, dtype=np.float32), mask, diameter)
            if markers.max() > 0:
                labels = watershed(edge, markers, mask=mask)
                labels = _drop_small(_clean_labels(labels, min_pixels), min_pixels)
                if labels.max() > 0:
                    return labels, f"{_cellpose_engine()} + watershed"
        if masks.max() > 0:
            return masks, _cellpose_engine()

    labels = _watershed_labels(matrix, companion, mask, 1.0)
    labels = _drop_small(_clean_labels(labels, min_pixels), min_pixels)
    return labels, "watershed+структурный тензор"


def _prob_markers(prob: np.ndarray, mask: np.ndarray, diameter: float) -> np.ndarray:
    """Центры клеток — локальные максимумы карты вероятности внутри маски."""
    smooth = ndi.gaussian_filter(prob, 1.5)
    distance = max(3, int(round(diameter / 3.0)))
    coords = peak_local_max(
        smooth,
        min_distance=distance,
        labels=mask.astype(np.uint8),
        exclude_border=False,
        threshold_abs=0.0,
    )
    if len(coords) == 0:
        return np.zeros(mask.shape, dtype=np.int32)
    # Слишком плотная сетка маркеров = сеть «видит» шум: оставляем сильнейшие.
    limit = max(1, int(np.sum(mask) / (max(6, distance) ** 2) / 1.2))
    if len(coords) > limit:
        strengths = np.array([smooth[int(r), int(c)] for r, c in coords])
        keep = np.argsort(strengths)[-limit:]
        coords = coords[np.sort(keep)]
    markers = np.zeros(mask.shape, dtype=np.int32)
    for index, (row, col) in enumerate(coords, start=1):
        markers[int(row), int(col)] = index
    return markers


# ----------------------------- сегментация -----------------------------


def _drop_small(labels: np.ndarray, min_pixels: int) -> np.ndarray:
    """Убрать области меньше порога (без устаревшего remove_small_objects)."""
    result = np.asarray(labels, dtype=np.int32).copy()
    for region in regionprops(result):
        if region.area < min_pixels:
            result[result == region.label] = 0
    return result


def _foreground(height: np.ndarray, min_size: int) -> np.ndarray:
    smooth = ndi.gaussian_filter(np.asarray(height, dtype=np.float32), 1.5)
    try:
        threshold = float(threshold_otsu(smooth))
    except Exception:
        threshold = float(np.percentile(smooth, 60))
    mask = smooth > threshold
    mask = ndi.binary_fill_holes(mask)
    mask = closing(mask, disk(2))
    labels, count = ndi.label(mask)
    if count:
        sizes = np.bincount(labels.ravel())
        small = np.isin(labels, np.nonzero(sizes < max(24, int(min_size)))[0])
        mask = mask & ~small
    if mask.sum() < 0.01 * mask.size:
        # Монослой может занимать почти весь кадр: тогда Otsu делит его
        # пополам и маска «худеет». Берём всё, что выше нижнего квартиля.
        mask = smooth > float(np.percentile(smooth, 25))
        mask = ndi.binary_fill_holes(mask)
    return mask


def _add_protrusions(mask: np.ndarray, min_pixels: int) -> np.ndarray:
    """Добавить тонкие выпячивания к уже найденным клеткам.

    Выпячивания (филоподии, ложноножки) есть в высотах, но не всегда попадают
    в градиентную границу. Поэтому после первичной сегментации контур каждой
    клетки локально раздувается в местах, где он отошёл внутрь выступов, а
    потом контур возвращается обратно — это включает выпячивания, но не размывает
    соседей, потому что работает поверх готовых меток.
    """
    result = np.asarray(mask, dtype=bool).copy()
    prop_mask = np.asarray(mask, dtype=np.uint8)
    for region in regionprops(prop_mask):
        cell = result.copy()
        cell[labels_inside(result, region.label) == 0] = False
        dilated = ndi.binary_dilation(cell, iterations=1)
        new_tip = dilated & ~cell
        if new_tip.any():
            result = result | new_tip
    return result


def labels_inside(mask: np.ndarray, label: int) -> np.ndarray:
    """Вернуть булеву маску, где result == label.

    Используется _add_protrusions для локальной работы внутри одной клетки.
    """
    return mask == label

def _edge_map(height: np.ndarray, second: np.ndarray | None, weight: float) -> np.ndarray:
    """Границы: сумма градиентов каналов + тёмные линии контактов.

    Устойчивость к большому количеству клеток: вместо глобального робастного
    мин/макс здесь берётся градиент, сглаженный по окну (локальный контраст), а
    нормировка идёт по локальному диапазону вокруг каждого пикселя. На монослое
    это сохраняет тонкие стенки между соседями, даже когда они малы по сравнению
    со шумом фона.

    Для близкой к основанию части: контуры очень низкие по высоте, поэтому перед
    градиентом высотный канал сжимается по-плоскому (по отношению к локальному
    выбросу); градиент берётся после этого, чтобы не было «того самого» нуля,
    который стирает границу. На втором канале (адгезия/диссипация/ошибка) такой
    подход не нужен — там контакты дают явный перепад, он оставляется как есть.

    «Усики» и ложноножки — тонкие выпячивания, на которые стандартный watershed
    не всегда смотрит: они есть в высотах, но не в градиенте. Поэтому после
    получения маски клетки она локально раздувается (математическое замыкание
    вокруг точек, где контур отошёл вглубь выпячивания), и оттуда контур
    возвращается — это добавляет выпячивания к клетке, но не размывает соседей,
    потому что работает на уже найденных метках, а не на всей маске.
    """
    h = np.asarray(height, dtype=np.float32)
    s = None if second is None else np.asarray(second, dtype=np.float32)

    # Высоты: локальная нормировка перед градиентом — противо-«расплыванию» у
    # основания, где разница в высоте между клеткой и фоном мала.
    sigma_h = 1.0
    g_h = _local_edge(h, sigma_h, local_normalize=True)

    edge = _robust(g_h)

    if s is not None:
        g_s = _local_edge(s, 1.0, local_normalize=False)
        edge = edge + weight * _robust(g_s)
        # Контакты клеток в адгезии/диссипации/ошибке часто выглядят как
        # тёмные полосы — добавляем их как «долины».
        edge = edge + 0.5 * weight * _robust(-s)


    return _robust(edge)


def _local_edge(array: np.ndarray, sigma: float, local_normalize: bool) -> np.ndarray:
    """Локальный градиент с возможной локальной нормировкой.

    Если local_normalize — да, перед градиентом массив нормируется по локальному
    выбросу (локальный минимум/максимум в окне), чтобы тонкие перепады
    местами малой амплитуды не терялись. Вторая производная (лапласиан) здесь
    не используется — только первые производные, потому что лишь они дают
    направление границы.
    """
    a = np.asarray(array, dtype=np.float32)
    if local_normalize:
        k = _local_window_size(a.shape)
        if k:
            lo = ndi.grey_erosion(a, size=k, mode="nearest")
            hi = ndi.grey_dilation(a, size=k, mode="nearest")
            span = np.clip(hi - lo, 1e-6, None)
            a = np.clip((a - lo) / span, 0.0, 1.0)
        else:
            a = _robust(a)
    g = _gradient(ndi.gaussian_filter(a, sigma))
    return g


def _local_window_size(shape: tuple[int, int]) -> int | None:
    """Размер локального окна для нормировки — меньше, если кадр мелкий."""
    rows, cols = shape
    if min(rows, cols) < 32:
        return None
    span = max(3, min(rows, cols) // 6)
    # Нечёткое окно — не более четверти стороны, иначе будет размытие контактов.
    if span > min(rows, cols) // 4:
        span = min(rows, cols) // 4
    return max(3, min(span, 15))


def _watershed_labels(height, second, mask, sensitivity: float) -> np.ndarray:
    rows, cols = height.shape
    radius = max(4.0, min(rows, cols) / 26.0 / max(0.4, sensitivity))
    min_distance = max(3, int(round(radius)))
    edge = _edge_map(height, second, 1.0)

    # Центры — максимумы «отрицательных границ»: внутри клетки градиента нет
    # даже в монослое, а на контактах есть. Distance transform давал бы один
    # центр на весь монослой, поэтому он только запасной вариант.
    score = ndi.gaussian_filter(_robust(-edge), 2.0)
    coords = peak_local_max(
        score,
        min_distance=min_distance,
        labels=mask.astype(np.uint8),
        exclude_border=False,
    )
    if len(coords) < 2:
        dist = ndi.distance_transform_edt(mask)
        coords = peak_local_max(
            dist,
            min_distance=min_distance,
            labels=mask.astype(np.uint8),
            exclude_border=False,
        )
    if len(coords) == 0:
        coords = peak_local_max(score, min_distance=2, labels=mask.astype(np.uint8))
    # Слишком много маркеров = шум: оставляем самые сильные.
    limit = max(1, int(rows * cols / (max(6, min_distance) ** 2) / 1.6))
    if len(coords) > limit:
        strengths = np.array([score[int(r), int(c)] for r, c in coords])
        keep = np.argsort(strengths)[-limit:]
        coords = coords[np.sort(keep)]
    markers = np.zeros(mask.shape, dtype=np.int32)
    for index, (row, col) in enumerate(coords, start=1):
        markers[int(row), int(col)] = index
    if markers.max() == 0:
        return np.zeros(mask.shape, dtype=np.int32)
    return watershed(edge, markers, mask=mask)


def _clean_labels(labels: np.ndarray, min_pixels: int) -> np.ndarray:
    """Мелкие области приклеиваем к соседу: осколки не должны стать клетками."""
    cleaned = np.array(labels, copy=True)
    for region in regionprops(labels):
        if region.area >= min_pixels:
            continue
        mask = labels == region.label
        grown = ndi.binary_dilation(mask, iterations=2) & ~mask
        neighbours = cleaned[grown]
        neighbours = neighbours[neighbours > 0]
        if neighbours.size:
            values, counts = np.unique(neighbours, return_counts=True)
            cleaned[mask] = int(values[int(np.argmax(counts))])
        else:
            cleaned[mask] = 0
    return cleaned


# ------------------------------- признаки -------------------------------


def _prop_value(props, new_name: str, old_name: str) -> float:
    """Значение свойства regionprops с учётом переименований в scikit-image."""
    value = getattr(props, new_name, None)
    if value is None:
        value = getattr(props, old_name, 0.0)
    return float(value or 0.0)


def _flatten(matrix: np.ndarray, background: np.ndarray) -> np.ndarray:
    """Убрать наклон подложки: плоскость по пикселям вне клеток.

    Сканы часто стоят на наклонном столе, и тогда «высота клетки» — это
    миллиметры наклона, а не рельеф. Плоскость строится по фону (метка 0)
    и вычитается, поэтому высоты становятся высотами над подложкой.
    """
    data = np.asarray(matrix, dtype=np.float32)
    rows, cols = data.shape
    outside = ~np.asarray(background, dtype=bool)
    if outside.sum() < 0.05 * data.size:
        outside = np.ones_like(outside, dtype=bool)
    rr, cc = np.nonzero(outside)
    if rr.size > 20000:
        step = int(math.ceil(rr.size / 20000.0))
        rr, cc = rr[::step], cc[::step]
    try:
        design = np.column_stack([cc, rr, np.ones_like(rr)]).astype(np.float64)
        coeffs, *_ = np.linalg.lstsq(design, data[rr, cc].astype(np.float64), rcond=None)
    except Exception:
        return data
    plane = coeffs[0] * np.arange(cols)[None, :] + coeffs[1] * np.arange(rows)[:, None] + coeffs[2]
    return (data - plane).astype(np.float32)


def _outline(mask: np.ndarray, limit: int = 72) -> list[list[float]]:
    """Контур клетки для рисунка на карте: до `limit` точек [col, row]."""
    contours = find_contours(mask.astype(np.float32), 0.5)
    if not contours:
        return []
    contour = max(contours, key=len)
    step = max(1, int(math.ceil(len(contour) / float(limit))))
    points = contour[::step]
    return [[round(float(col), 2), round(float(row), 2)] for row, col in points]


def _protrusions(mask: np.ndarray, centroid) -> tuple[int, tuple[float, float] | None]:
    """Сколько тонких выпячиваний у контура и где самый длинный «палец»."""
    contours = find_contours(mask.astype(np.float32), 0.5)
    if not contours:
        return 0, None
    contour = max(contours, key=len)
    rows = contour[:, 0]
    cols = contour[:, 1]
    radius = np.hypot(rows - centroid[0], cols - centroid[1])
    if radius.size < 12:
        return 0, None
    smooth = ndi.gaussian_filter1d(radius, 1.5)
    mean = float(np.mean(smooth)) or 1.0
    peaks, _ = find_peaks(smooth, prominence=0.06 * mean, distance=5)
    tips = [peak for peak in peaks if smooth[peak] > 1.08 * mean]
    tip = None
    if tips:
        best = max(tips, key=lambda index: smooth[index])
        tip = (float(cols[best]), float(rows[best]))
    elif radius.size:
        best = int(np.argmax(smooth))
        tip = (float(cols[best]), float(rows[best]))
    return len(tips), tip


def _cell_measurements(
    label: int,
    labels: np.ndarray,
    height: np.ndarray,
    second: np.ndarray | None,
    coherence: np.ndarray,
    orientation: np.ndarray,
    scale_nm: float,
    scale_known: bool,
    second_name: str,
) -> dict | None:
    mask = labels == label
    if mask.sum() < 24:
        return None
    props = regionprops(mask.astype(np.uint8), intensity_image=height)[0]
    nm = scale_nm if scale_nm > 0 else 100.0
    um = nm / 1000.0
    area_um2 = float(props.area) * um * um
    perimeter_um = float(props.perimeter) * um
    if perimeter_um <= 0:
        return None

    circularity = float(4.0 * math.pi * props.area / (props.perimeter ** 2 + 1e-9))
    # Высоты в канале — нанометры: делим на 1000, а не на пиксельный
    # масштаб, иначе высота клетки смешивается с её шириной в пикселях.
    height_values = height[mask].astype(np.float32)
    mean_height_um = float(np.mean(height_values)) / 1000.0
    peak_height_um = float(np.max(height_values)) / 1000.0
    min_height_um = float(np.min(height_values)) / 1000.0

    coh = coherence[mask]
    ang = orientation[mask]
    fiber_coherence = float(np.mean(coh))
    parallel_fraction = float(np.mean(coh > 0.45))
    dominant = _circular_mean(ang, coh)

    protrusion_count, tip = _protrusions(mask, props.centroid)
    outline = _outline(mask)
    major_um = _prop_value(props, "axis_major_length", "major_axis_length") * um
    minor_um = _prop_value(props, "axis_minor_length", "minor_axis_length") * um

    protruded = protrusion_count >= 2

    adhesion_mean = 0.0
    adhesion_value = 0.0
    if second is not None:
        values = second[mask].astype(np.float32)
        adhesion_mean = float(np.mean(values))
        adhesion_value = float(np.max(values))

    return {
        "label": int(label),
        "centroid": [float(props.centroid[1]), float(props.centroid[0])],
        "area_um2": round(area_um2, 3),
        "perimeter_um": round(perimeter_um, 3),
        "equivalent_diameter_um": round(_prop_value(props, "equivalent_diameter_area", "equivalent_diameter") * um, 3),
        "major_axis_um": round(major_um, 3),
        "minor_axis_um": round(minor_um, 3),
        "aspect": round(major_um / minor_um, 3) if minor_um > 1e-6 else 1.0,
        "volume_um3": round(area_um2 * max(0.0, mean_height_um), 4),
        "contour": outline,
        "contour_points": len(outline),
        "eccentricity": round(float(props.eccentricity), 3),
        "solidity": round(float(props.solidity), 3),
        "circularity": round(circularity, 3),
        "orientation_deg": round(float(math.degrees(props.orientation)), 1),
        "mean_height_um": round(mean_height_um, 3),
        "peak_height_um": round(peak_height_um, 3),
        "min_height_um": round(min_height_um, 3),
        "fiber_coherence": round(fiber_coherence, 3),
        "parallel_fraction": round(parallel_fraction, 3),
        "fiber_angle_deg": round(float(math.degrees(dominant)) % 180.0, 1),
        "protrusions": int(protrusion_count),
        "protruded": bool(protruded),
        "protrusion_tip": [round(tip[0], 2), round(tip[1], 2)] if tip else None,
        "adhesion_mean": round(adhesion_mean, 5),
        "adhesion_max": round(adhesion_value, 5),
        "second_channel": second_name,
        "scale_known": bool(scale_known),
    }


# ---------------------- тип клетки и жизнеспособность ----------------------


CELL_LABELS = {
    "erythrocyte": "эритроцит",
    "platelet": "тромбоцит",
    "lymphocyte": "лимфоцит",
    "fibroblast": "фибробласт",
    "endothelial": "эндотелиальная клетка",
    "macrophage": "макрофаг",
    "unknown": "клетка не определена",
}


def _classify(cell: dict, monolayer: bool = False) -> tuple[str, list[str], float]:
    """Решающие правила вместо чёрного ящика: путь правил возвращается наружу."""
    path: list[str] = []
    area = float(cell["area_um2"])
    if monolayer and area >= 8:
        path.append("клетка в плотном монослое — полигональная упаковка")
        if float(cell["fiber_coherence"]) > 0.4:
            path.append("волокна вытянуты вдоль контактов")
        return "endothelial", path, 0.7
    ecc = float(cell["eccentricity"])
    circ = float(cell["circularity"])
    solid = float(cell["solidity"])
    fibers = float(cell["fiber_coherence"])
    parallel = float(cell["parallel_fraction"])
    protrusions = int(cell["protrusions"])

    if area < 8:
        path.append(f"площадь {area:.1f} мкм² < 8 — мелкая клетка")
        return "platelet", path, 0.72

    # Круглую клетку не должны «выдавать» за фибробласт её филоподии:
    # форма оценивается по эксцентриситету и solidity, а число выпячиваний
    # идёт только дополнительным признаком.
    if ecc < 0.45 and solid > 0.88 and circ > 0.6:
        path.append("низкий эксцентриситет, цельный круглый контур")
        if cell["peak_height_um"] - cell["min_height_um"] > 0.25 * cell["peak_height_um"]:
            path.append("внутри есть впадина — двувогнутая форма")
        if protrusions >= 3:
            path.append(f"по контуру {protrusions} тонких выпячиваний (филоподии)")
        return "erythrocyte", path, 0.78

    if ecc > 0.65 or (ecc > 0.45 and solid < 0.82) or (protrusions >= 6 and ecc > 0.4):
        path.append("вытянутая форма / неровный контур с выпячиваниями")
        if parallel > 0.5 and fibers > 0.45:
            path.append("волокна цитоскелета параллельны — миграционный фенотип")
        return "fibroblast", path, 0.74

    if area >= 40 and circ >= 0.5 and solid >= 0.82:
        path.append("крупная полигональная клетка с ровной мембраной")
        if parallel > 0.35:
            path.append("умеренная упорядоченность волокон")
        return "endothelial", path, 0.68

    if ecc < 0.7 and area < 60:
        path.append("округлая небольшая клетка, волокна без выраженного порядка")
        return "lymphocyte", path, 0.64

    path.append("признаки не совпали ни с одним профилем")
    return "unknown", path, 0.35


def _viability(cell: dict, second_present: bool) -> tuple[bool, float, list[str]]:
    """Живая/мёртвая: целостность мембраны, адгезия, объём и гладкость."""
    path: list[str] = []
    area = float(cell["area_um2"]) or 1.0
    irregularity = float(cell["perimeter_um"]) / (2.0 * math.sqrt(math.pi * area))
    membrane = 1.0 - min(1.0, max(0.0, (irregularity - 1.0) / 1.2))
    if irregularity < 1.35:
        path.append("контур мембраны гладкий")
    else:
        path.append("контур мембраны сильно изрезан")

    height_score = min(1.0, abs(float(cell["mean_height_um"])) / 1.5)
    solidity = float(cell["solidity"])

    adhesion = 0.5
    if second_present:
        adhesion = min(1.0, max(0.0, float(cell["adhesion_mean"])))
        path.append(
            "адгезия в норме" if adhesion > 0.35 else "низкая адгезия — клетка слабо прикреплена"
        )

    score = 0.35 * membrane + 0.3 * adhesion + 0.2 * height_score + 0.15 * solidity
    alive = score >= 0.5
    path.append(f"итоговый индекс жизнеспособности {score:.2f}")
    return alive, round(float(score), 3), path


def _interesting_points(
    cell: dict,
    height: np.ndarray,
    second: np.ndarray | None,
    coherence: np.ndarray,
    labels: np.ndarray,
    scale_nm: float,
) -> list[dict]:
    """Пик, впадина, максимум адгезии, пучок волокон и кончик выпячивания."""
    mask = labels == cell["label"]
    points: list[dict] = []

    if mask.sum() >= 9:
        values = np.where(mask, height, np.nan)
        peak = np.unravel_index(np.nanargmax(values), values.shape)
        points.append(
            {
                "key": "peak",
                "label": "Пик высоты",
                "col": float(peak[1]),
                "row": float(peak[0]),
                "value": round(float(height[peak]) / 1000.0, 4),
            }
        )
        low = np.unravel_index(np.nanargmin(values), values.shape)
        if float(np.nanmax(values) - np.nanmin(values)) > 1e-6:
            points.append(
                {
                    "key": "pit",
                    "label": "Впадина",
                    "col": float(low[1]),
                    "row": float(low[0]),
                    "value": round(float(height[low]) / 1000.0, 4),
                }
            )

        if second is not None:
            values2 = np.where(mask, second, np.nan)
            spot = np.unravel_index(np.nanargmax(values2), values2.shape)
            points.append(
                {
                    "key": "adhesion",
                    "label": "Максимум адгезии",
                    "col": float(spot[1]),
                    "row": float(spot[0]),
                    "value": round(float(second[spot]), 4),
                }
            )

        fibers = np.where(mask, coherence, np.nan)
        bundle = np.unravel_index(np.nanargmax(fibers), fibers.shape)
        points.append(
            {
                "key": "fibers",
                "label": "Пучок волокон",
                "col": float(bundle[1]),
                "row": float(bundle[0]),
                "value": round(float(coherence[bundle]), 3),
            }
        )

    if cell.get("protrusion_tip"):
        col, row = cell["protrusion_tip"]
        points.append(
            {
                "key": "protrusion",
                "label": "Кончик филоподии",
                "col": float(col),
                "row": float(row),
                "value": float(cell["protrusions"]),
            }
        )
    return points


def _features(cell: dict, alive: bool) -> list[str]:
    """Особенности клетки простыми словами — то, что видно на скане."""
    features: list[str] = []
    aspect = float(cell.get("aspect") or 1.0)
    if aspect >= 2.2:
        features.append(f"вытянутая форма, ось {aspect:.1f} : 1")
    elif float(cell["circularity"]) >= 0.7:
        features.append("округлая, ровный контур")
    if float(cell["solidity"]) < 0.85:
        features.append("контур неровный, есть впадины")
    protrusions = int(cell["protrusions"])
    if protrusions:
        features.append(f"тонких выпячиваний по краю: {protrusions} (филоподии)")
    coherence = float(cell["fiber_coherence"])
    if coherence >= 0.45:
        features.append(
            f"параллельные пучки волокон под {cell['fiber_angle_deg']:.0f}° "
            f"(когерентность {coherence:.2f})"
        )
    elif coherence >= 0.3:
        features.append(f"волокна частично упорядочены ({coherence:.2f})")
    peak = float(cell["peak_height_um"])
    dip = peak - float(cell["min_height_um"])
    if peak > 0 and dip > 0.6 * abs(peak):
        features.append("в теле есть впадина — скорее ядро и тонкие края")
    if cell.get("second_channel"):
        adhesion = float(cell["adhesion_mean"])
        features.append(
            "хорошая адгезия к подложке" if adhesion > 0.35 else "слабая адгезия к подложке"
        )
    if not alive:
        features.append("признаки повреждения мембраны")
    return features


def _description(cell: dict, cell_type: str, alive: bool, viable_score: float, layer: str) -> str:
    """Описание клетки: тип, размер, форма, особенности, состояние."""
    head = (
        f"{CELL_LABELS.get(cell_type, 'клетка').capitalize()} "
        f"{cell['area_um2']:.1f} мкм², {cell['major_axis_um']:.1f} × {cell['minor_axis_um']:.1f} мкм, "
        f"высота {cell['mean_height_um'] * 1000:.0f} нм (максимум {cell['peak_height_um'] * 1000:.0f} нм)"
    )
    features = _features(cell, alive)
    body = f" Особенности: {', '.join(features)}." if features else ""
    state = "живая" if alive else "мёртвая или повреждённая"
    return f"{head}.{body} {layer.capitalize()}, клетка {state} (индекс {viable_score:.2f})."


def _layer(cell: dict, monolayer: bool, neighbours: int) -> str:
    if not monolayer:
        return "изолированная клетка"
    if neighbours > 0:
        return f"в монослое, контакт с {neighbours} соседями"
    return "в монослое без прямого контакта"


def analyze_cells(
    height: np.ndarray,
    second: np.ndarray | None = None,
    *,
    scale_nm_per_pixel: float = 0.0,
    second_name: str = "",
    min_area_um2: float = 2.0,
    max_cells: int = 120,
) -> dict:
    """Полный разбор изображения: контуры, признаки, тип, отчёт."""
    started = time.perf_counter()
    matrix = np.asarray(height, dtype=np.float32)
    if matrix.ndim != 2 or min(matrix.shape) < 16:
        raise ValueError("Нужно двумерное изображение не меньше 16×16 пикселей")
    companion = None
    if second is not None:
        companion = np.asarray(second, dtype=np.float32)
        if companion.shape != matrix.shape:
            raise ValueError("Каналы должны совпадать по размеру")

    scale_nm = float(scale_nm_per_pixel or 0.0)
    scale_known = scale_nm > 0
    nm = scale_nm if scale_known else 100.0
    min_pixels = max(24, int(min_area_um2 / ((nm / 1000.0) ** 2)))

    labels, engine = _segment_cells(matrix, companion, min_pixels)
    labels = np.asarray(labels, dtype=np.int32)
    # Высоты считаем от плоскости подложки, а не от наклонённого стола.
    matrix = _flatten(matrix, labels > 0)

    coherence, orientation = _fiber_field(matrix)
    cells: list[dict] = []
    props_list = [p for p in regionprops(labels) if p.area >= min_pixels]
    # Монослой: клеток много и они занимают существенную часть кадра.
    coverage = float(np.sum(labels > 0)) / float(labels.size)
    monolayer = coverage > 0.35 and len(props_list) > 3
    if monolayer and props_list:
        # В монослое обрезки по краями кадра не должны становиться «клетками».
        median_area = float(np.median([item.area for item in props_list]))
        kept = [item for item in props_list if item.area >= 0.35 * median_area]
        props_list = kept or props_list

    # Соседства: по общим границам между метками.
    neighbour_map: dict[int, int] = {}
    if monolayer:
        padded = np.pad(labels, 1, mode="constant")
        pairs = set()
        for axis, shift in ((0, 1), (1, 1)):
            a = padded
            b = np.roll(padded, shift, axis=axis)
            diff = (a > 0) & (b > 0) & (a != b)
            for left, right in zip(a[diff], b[diff]):
                pairs.add((int(min(left, right)), int(max(left, right))))
        for left, right in pairs:
            neighbour_map[left] = neighbour_map.get(left, 0) + 1
            neighbour_map[right] = neighbour_map.get(right, 0) + 1

    for region in sorted(props_list, key=lambda item: item.area, reverse=True)[:max_cells]:
        cell = _cell_measurements(
            int(region.label),
            labels,
            matrix,
            companion,
            coherence,
            orientation,
            scale_nm,
            scale_known,
            second_name,
        )
        if cell is None:
            continue
        cell_type, rules, confidence = _classify(cell, monolayer)
        alive, score, viability_path = _viability(cell, companion is not None)
        layer = _layer(cell, monolayer, neighbour_map.get(int(region.label), 0))
        points = _interesting_points(cell, matrix, companion, coherence, labels, scale_nm)
        cell.update(
            {
                "type": cell_type,
                "type_label": CELL_LABELS.get(cell_type, CELL_LABELS["unknown"]),
                "alive": bool(alive),
                "viability": score,
                "layer": layer,
                "confidence": confidence,
                "rules": rules,
                "viability_rules": viability_path,
                "features": _features(cell, bool(alive)),
                "points": points,
                "description": _description(cell, cell_type, alive, score, layer),
            }
        )
        cells.append(cell)

    types: dict[str, int] = {}
    for cell in cells:
        types[cell["type_label"]] = types.get(cell["type_label"], 0) + 1
    alive_count = sum(1 for cell in cells if cell["alive"])
    mean_area = float(np.mean([cell["area_um2"] for cell in cells])) if cells else 0.0

    warning = None
    if min(matrix.shape) < 300:
        warning = "scan_too_small"
    summary = {
        "cells": len(cells),
        "alive": alive_count,
        "dead": len(cells) - alive_count,
        "monolayer": monolayer,
        "coverage": round(coverage, 3),
        "mean_area_um2": round(mean_area, 3),
        "types": types,
        "scale_known": scale_known,
        "scale_nm_per_pixel": round(scale_nm, 3),
        "second_channel": second_name,
        "engine": engine,
        "elapsed_ms": int(round((time.perf_counter() - started) * 1000)),
        "warning": warning,
    }

    first = cells[0] if cells else None
    report = _report(first, summary)
    return {"summary": summary, "cells": cells, "report": report}


def _report(cell: dict | None, summary: dict) -> dict:
    """Шаблон ответа: 4–5 полей и текст — как просили для ИИ-разбора."""
    if cell is None:
        return {
            "fields": [
                {"key": "cell", "label": "Клетка", "value": "не найдена"},
                {"key": "viability", "label": "Живая/мёртвая", "value": "—"},
                {"key": "layer", "label": "Слой", "value": "—"},
                {"key": "cytoskeleton", "label": "Цитоскелет", "value": "—"},
                {"key": "confidence", "label": "Уверенность", "value": "—"},
            ],
            "description": "На изображении не найдено ни одной клетки. Попробуйте другой канал, "
            "понизьте порог площади или повысьте чувствительность.",
        }

    state = "живая" if cell["alive"] else "мёртвая"
    fibers = (
        f"параллельные волокна ({cell['fiber_coherence']:.2f}, {cell['fiber_angle_deg']:.0f}°)"
        if cell["fiber_coherence"] >= 0.4
        else f"разупорядоченные волокна ({cell['fiber_coherence']:.2f})"
    )
    return {
        "fields": [
            {"key": "cell", "label": "Клетка", "value": cell["type_label"]},
            {"key": "viability", "label": "Живая/мёртвая", "value": state},
            {"key": "layer", "label": "Слой", "value": cell["layer"]},
            {"key": "cytoskeleton", "label": "Цитоскелет", "value": fibers},
            {
                "key": "confidence",
                "label": "Уверенность",
                "value": f"{round(cell['confidence'] * 100)} %",
            },
        ],
        "description": cell["description"],
    }
