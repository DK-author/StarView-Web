"""Сегментация клеток и разбор изображения по нескольким каналам .spm.

Задача — найти границы клеток в двух ситуациях: одиночные клетки с тонкими
выпячиваниями (филоподии) и монослой, где клетки касаются друг друга. Поэтому
границы ищутся не по одному каналу, а по сумме градиентов нескольких:
для живых клеток это высота + адгезия (или диссипация), для сухих —
высота + ошибка пиковой силы. Линии контактов в этих каналах дают самый
контрастный перепад.

Схема обработки:

1. сглаживание каналов и робастная нормировка (1–99 перцентили);
2. две маски: ядро (верх плато высоты) и тело (низкий порог + поддержка
   второго канала), связь между ними — гистерезис;
3. центры клеток — максимумы карты вероятности Cellpose (или distance
   transform), посчитанные только внутри ядра;
4. границы — watershed по объединённой карте градиентов внутри маски тела,
   затем слияние соседей без настоящего перепада;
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
    name = str(model_name())
    # У дообученных весов в отчёте — имя файла, а не полный путь.
    if "/" in name or "\\" in name:
        name = name.replace("\\", "/").rsplit("/", 1)[-1]
    return f"cellpose {name}"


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
    core, weak = _foreground(matrix, companion)
    body = _body_mask(core, weak, matrix)
    edge = _edge_map(matrix, companion, 1.0)
    # Диаметр — по ядру: если мерить по телу, у распластанной клетки он выходит
    # в разы больше, и маркеры соседей сливаются в один.
    diameter = _size_hint(matrix, core)

    answer = None
    try:  # pragma: no cover - зависит от окружения
        from .cellpose_bridge import segment as cellpose_segment

        image = (_robust(matrix) * 255.0).astype(np.float32)
        answer = cellpose_segment(image, diameter=diameter, want_prob=True)
    except Exception:  # pragma: no cover - воркер упал или нет весов
        answer = None

    if answer is not None:
        masks, prob = answer if isinstance(answer, tuple) else (answer, None)
        masks = np.asarray(masks, dtype=np.int32)
        markers = None
        if prob is not None and np.shape(prob) == matrix.shape:
            markers = _prob_markers(np.asarray(prob, dtype=np.float32), core, diameter)
        if (markers is None or markers.max() == 0) and masks.max() > 0:
            markers = _label_centers(masks)
        if markers is not None and markers.max() > 0:
            # Маркеры — центры клеток, границы растут до края тела, а не до
            # середины склона горки.
            labels = watershed(edge, markers, mask=body)
            labels = _drop_small(
                _clean_labels(
                    _merge_weak_borders(_absorb_enclosed(labels), edge), min_pixels
                ),
                min_pixels,
            )
            if labels.max() > 0:
                return labels, f"{_cellpose_engine()} + watershed"
        if masks.max() > 0:
            return masks, _cellpose_engine()

    labels = _watershed_labels(matrix, companion, body, 1.0, centers=core)
    labels = _merge_weak_borders(_absorb_enclosed(labels), edge)
    labels = _drop_small(_clean_labels(labels, min_pixels), min_pixels)
    return labels, "watershed+структурный тензор"


def _prob_markers(prob: np.ndarray, mask: np.ndarray, diameter: float) -> np.ndarray:
    """Центры клеток — локальные максимумы карты вероятности внутри маски."""
    smooth = ndi.gaussian_filter(prob, 2.0)
    # Маркеры реже половины диаметра не ставим: иначе у одной клетки с
    # неоднородной яркостью появляются два центра и контур режется пополам.
    distance = max(4, int(round(diameter / 2.0)))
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


def _detrend(array: np.ndarray) -> np.ndarray:
    """Убрать наклон подложки: плоскость по всему кадру, а не по клеткам.

    Порог по высоте должен опираться на фон, а не на наклон стола: иначе на
    одном краю кадра порог «съедает» тело клетки, а на другом — тянет фон.
    """
    data = np.asarray(array, dtype=np.float32)
    rows, cols = data.shape
    step_r = max(1, rows // 96)
    step_c = max(1, cols // 96)
    rr, cc = np.mgrid[0:rows:step_r, 0:cols:step_c]
    z = data[rr, cc].astype(np.float64).ravel()
    design = np.column_stack(
        [cc.ravel().astype(np.float64), rr.ravel().astype(np.float64), np.ones(rr.size)]
    )
    try:
        coeffs, *_ = np.linalg.lstsq(design, z, rcond=None)
    except Exception:
        return data
    plane = (
        coeffs[0] * np.arange(cols)[None, :]
        + coeffs[1] * np.arange(rows)[:, None]
        + coeffs[2]
    )
    return (data - plane).astype(np.float32)


def _levels(smooth: np.ndarray) -> tuple[float, float]:
    """Два порога по высоте: высокий — ядро (горка), низкий — тело.

    Otsu на высотах делит кадр на «высокое» и «низкое», и в «высокое» попадает
    только горка в центре клетки. Тело клетки (клякса) лежит на подложке тонким
    слоем в десятки нанометров и отделено от фона слабо, поэтому низкий порог
    берётся от разброса фона: медиана плюс три сигмы.
    """
    data = np.asarray(smooth, dtype=np.float32)
    values = data[np.isfinite(data)]
    if values.size == 0:
        return 0.0, 1.0
    p10, p50, p995 = (float(v) for v in np.percentile(values, (10.0, 50.0, 99.5)))
    # Шум фона по нижней половине распределения: там нет клеток, поэтому
    # оценка не зависит от того, какую часть кадра занимает монослой.
    sigma = max((p50 - p10) / 1.2816, 1e-9)
    peak = max(p995, p50 + 6.0 * sigma)
    # Ядро — верхняя часть плато, а не «половина кадра по Otsu».
    high = p50 + 0.45 * (peak - p50)
    low = p50 + 3.0 * sigma
    low = min(low, p50 + 0.85 * (high - p50))
    low = max(low, p50 + 1e-9)
    if high <= low:
        high = low + max(sigma, 1e-9)
    return float(low), float(high)


def _second_support(second: np.ndarray | None, near_mask: np.ndarray):
    """Второй канал (адгезия, диссипация) уточняет край распластанного тела.

    Клетка прикреплена к подложке сильнее фона, поэтому её тело видно во втором
    канале и там, где высота почти сравнялась с подложкой. Поддержка добавляется
    только вплотную к уже найденному низкому рельефу, чтобы не тянуть в маску
    шум по всему кадру.
    """
    if second is None:
        return None
    data = ndi.gaussian_filter(_detrend(np.asarray(second, dtype=np.float32)), 1.5)
    med = float(np.median(data))
    mad = float(np.median(np.abs(data - med))) * 1.4826
    if not np.isfinite(mad) or mad <= 1e-9:
        return None
    inner = np.asarray(near_mask, dtype=bool)
    if inner.any():
        inside = float(np.median(data[inner]))
        outside_ring = ndi.binary_dilation(inner, iterations=6) & ~inner
        outside = float(np.median(data[outside_ring])) if outside_ring.any() else med
        # Знак берём из самих данных: в адгезии клетка ярче подложки, в
        # ошибке пиковой силы иногда темнее. Жёсткое «ярче» пропускало такие
        # каналы мимо.
        sign = 1.0 if inside >= outside else -1.0
    else:
        sign = 1.0
    strong = sign * (data - med) > 2.5 * mad
    near = ndi.binary_dilation(inner, iterations=3)
    return strong & near


def _foreground(height, second) -> tuple[np.ndarray, np.ndarray]:
    """Две маски: ядро (высокий порог) и всё слабое, что с ним связано.

    Раньше клетка бралась по одному порогу Otsu, и в маску попадала только
    высокая часть — горка в центре. Плоское тело, ламеллы и филоподии ниже
    этого порога, поэтому граница обрывалась по склону горки. Теперь порогов
    два: высокий (ядро) и низкий (тело), а связь между ними даёт гистерезис.
    """
    height = np.asarray(height, dtype=np.float32)
    smooth = ndi.gaussian_filter(_detrend(height), 1.5)
    low, high = _levels(smooth)
    core = ndi.binary_fill_holes(smooth > high)
    core = closing(core, disk(1))
    weak = smooth > low
    weak = ndi.binary_closing(weak, structure=np.ones((3, 3)))
    # Второй канал (ошибка пиковой силы, деформация, адгезия) показывает всё
    # тело клетки, включая тонкую ламеллу, где высота почти равна подложке.
    support = _second_support(second, weak)
    if support is not None:
        weak = weak | support
    if not core.any():
        # Очень ровный рельеф: ядро не выделяется, берём верхние 15 % высот.
        core = smooth > float(np.percentile(smooth, 85))
    return core, weak


def _body_mask(core: np.ndarray, weak: np.ndarray, matrix: np.ndarray) -> np.ndarray:
    """Ядро, выращенное в тело: гистерезис с ограничением по расстоянию.

    Распластанная клетка бывает в 4–5 раз шире ядра, поэтому предел роста
    берётся с запасом: два с половиной диаметра ядра и не больше трети кадра.
    Жёсткие 1.8 диаметра обрезали ламеллу и щупальца, и контур оставался на
    горке. Соседей всё равно разделяет watershed по гребням градиента.
    """
    body = ndi.binary_propagation(core, structure=np.ones((3, 3)), mask=weak) | core
    span = float(_size_hint(matrix, core))
    reach = min(2.5 * span, 0.35 * min(matrix.shape))
    distance = ndi.distance_transform_edt(~np.asarray(core, dtype=bool))
    body = body & (distance <= reach)
    body = ndi.binary_fill_holes(body)
    body = closing(body, disk(2))
    if body.sum() < core.sum():
        return np.asarray(core, dtype=bool)
    return body


def _label_centers(masks: np.ndarray) -> np.ndarray:
    """Центры готовых меток — маркеры для watershed по телу клетки."""
    data = np.asarray(masks, dtype=np.int32)
    markers = np.zeros(data.shape, dtype=np.int32)
    for region in regionprops(data):
        row, col = region.centroid
        markers[min(max(int(round(row)), 0), data.shape[0] - 1), min(max(int(round(col)), 0), data.shape[1] - 1)] = int(region.label)
    return markers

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


def _watershed_labels(
    height,
    second,
    mask,
    sensitivity: float,
    centers: np.ndarray | None = None,
) -> np.ndarray:
    rows, cols = height.shape
    radius = max(4.0, min(rows, cols) / 26.0 / max(0.4, sensitivity))
    min_distance = max(3, int(round(radius)))
    edge = _edge_map(height, second, 1.0)
    # Центры ищем только в ядре: тело плоское и шумное, из него получались
    # лишние маркеры и клетки-осколки. Границы всё равно растут по всей маске.
    center_mask = mask if centers is None else centers
    center_labels = np.asarray(center_mask, dtype=np.uint8)
    if not center_labels.any():
        center_labels = np.asarray(mask, dtype=np.uint8)

    # Центры — максимумы «отрицательных границ»: внутри клетки градиента нет
    # даже в монослое, а на контактах есть. Distance transform давал бы один
    # центр на весь монослой, поэтому он только запасной вариант.
    score = ndi.gaussian_filter(_robust(-edge), 2.0)
    coords = peak_local_max(
        score,
        min_distance=min_distance,
        labels=center_labels,
        exclude_border=False,
    )
    if len(coords) < 2:
        dist = ndi.distance_transform_edt(center_labels)
        coords = peak_local_max(
            dist,
            min_distance=min_distance,
            labels=center_labels,
            exclude_border=False,
        )
    if len(coords) == 0:
        coords = peak_local_max(score, min_distance=2, labels=center_labels)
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


def _border_edge(labels: np.ndarray, edge: np.ndarray) -> tuple[dict, dict]:
    """Средний перепад на общей границе пар меток и на внешнем контуре каждой.

    Возвращает два словаря: {(a, b): сила общей границы} и {label: сила
    внешнего контура}. Сравнение этих чисел отличает настоящий контакт двух
    клеток от ложного разреза одной клетки по внутренней складке.
    """
    data = np.asarray(labels, dtype=np.int32)
    strength = np.asarray(edge, dtype=np.float32)
    pair_sum: dict[tuple[int, int], float] = {}
    pair_count: dict[tuple[int, int], int] = {}
    rows, cols = data.shape
    for axis, shift in ((0, 1), (1, 1)):
        other = np.roll(data, shift, axis=axis)
        shared = (data > 0) & (other > 0) & (data != other)
        if axis == 0:
            shared[-1, :] = False
        else:
            shared[:, -1] = False
        if not shared.any():
            continue
        left = np.minimum(data[shared], other[shared]).astype(np.int64)
        right = np.maximum(data[shared], other[shared]).astype(np.int64)
        values = strength[shared].astype(np.float64)
        keys = left * 1_000_003 + right
        uniq, inverse = np.unique(keys, return_inverse=True)
        sums = np.bincount(inverse, weights=values)
        counts = np.bincount(inverse)
        for index, key in enumerate(uniq):
            a = int(key // 1_000_003)
            b = int(key % 1_000_003)
            pair_sum[(a, b)] = float(sums[index])
            pair_count[(a, b)] = int(counts[index])

    outer_sum: dict[int, float] = {}
    outer_count: dict[int, int] = {}
    background = data == 0
    near_background = ndi.binary_dilation(background, iterations=1) & ~background
    for value in np.unique(data[data > 0]):
        pixels = (data == value) & near_background
        if pixels.any():
            outer_sum[int(value)] = float(np.sum(strength[pixels]))
            outer_count[int(value)] = int(np.count_nonzero(pixels))
    pairs = {key: pair_sum[key] / max(1, pair_count[key]) for key in pair_sum}
    outer = {key: outer_sum[key] / max(1, outer_count[key]) for key in outer_sum}
    return pairs, outer


def _merge_weak_borders(
    labels: np.ndarray, edge: np.ndarray, ratio: float = 0.8
) -> np.ndarray:
    """Слить соседей, которые вместе образуют одну клетку.

    Watershed любит разрезать одну клетку по внутренней складке — например,
    по светлому краю ядра. Настоящий контакт двух клеток даёт перепад не
    меньше внешнего контура, а складка — заметно меньше. Второй признак:
    объединение двух кусков остаётся компактным (высокая solidity) — так
    выглядит разрезанная клетка, но не две соседние.
    """
    result = np.asarray(labels, dtype=np.int32).copy()
    for _ in range(4):
        pairs, outer = _border_edge(result, edge)
        if not pairs:
            break
        merged = False
        for (left, right), value in sorted(pairs.items(), key=lambda item: item[1]):
            if left not in outer or right not in outer:
                continue
            weak = value < ratio * min(outer[left], outer[right])
            if not weak:
                united = (result == left) | (result == right)
                props = regionprops(united.astype(np.uint8))[0]
                small = min(
                    float(np.count_nonzero(result == left)),
                    float(np.count_nonzero(result == right)),
                )
                # Одна клетка: объединение компактно и хотя бы один кусок —
                # не отдельный мелкий объект рядом.
                weak = float(props.solidity) >= 0.9 and small >= 0.2 * props.area
            if not weak:
                continue
            result[result == right] = left
            merged = True
        if not merged:
            break
    return result


def _absorb_enclosed(labels: np.ndarray, ratio: float = 0.35) -> np.ndarray:
    """Втянуть область, окружённую одной клеткой: это не отдельная клетка.

    Внутри тела бывают яркие гранулы. Watershed делает из них отдельную метку,
    хотя снаружи только одна соседняя клетка — такую метку возвращаем соседу.
    """
    result = np.array(labels, copy=True)
    for region in regionprops(np.asarray(labels, dtype=np.int32)):
        mask = labels == region.label
        grown = ndi.binary_dilation(mask, iterations=1) & ~mask
        neighbours = result[grown]
        neighbours = neighbours[neighbours > 0]
        if neighbours.size == 0:
            continue
        values = np.unique(neighbours)
        if values.size != 1:
            continue
        other = int(values[0])
        other_area = float(np.count_nonzero(labels == other))
        if region.area < ratio * other_area:
            result[mask] = other
    return result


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
    """Контур клетки для рисунка на карте: до `limit` точек [col, row].

    Маска сглаживается перед обводкой: иначе на карте видна лестница из
    пикселей, а не граница мембраны.
    """
    soft = ndi.gaussian_filter(mask.astype(np.float32), 1.0)
    contours = find_contours(soft, 0.5)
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

    # Ядро и тело. Горка в центре — это ядро с околоядерной зоной, а плоский
    # край — распластанное тело с ламеллами и щупальцами. Делим по высоте:
    # ядро — верхняя половина пика, тело — всё, что ниже.
    peak_robust = float(np.percentile(height_values, 99.0))
    core_cutoff = 0.5 * peak_robust if peak_robust > 1e-6 else 0.0
    core_values = height_values[height_values >= core_cutoff] if core_cutoff else height_values[:0]
    core_area_um2 = float(core_values.size) * um * um
    core_fraction = core_area_um2 / area_um2 if area_um2 > 0 else 0.0
    core_height_um = float(np.mean(core_values)) / 1000.0 if core_values.size else mean_height_um
    core_diameter_um = 2.0 * math.sqrt(core_area_um2 / math.pi) if core_area_um2 > 0 else 0.0
    skirt = height_values[height_values < core_cutoff] if core_cutoff else height_values
    periphery_height_um = float(np.mean(skirt)) / 1000.0 if skirt.size else mean_height_um
    spread_ratio = area_um2 / core_area_um2 if core_area_um2 > 1e-9 else 1.0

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
        "core_area_um2": round(core_area_um2, 3),
        "core_fraction": round(core_fraction, 3),
        "core_diameter_um": round(core_diameter_um, 3),
        "core_height_um": round(core_height_um, 3),
        "periphery_height_um": round(periphery_height_um, 3),
        "spread_ratio": round(spread_ratio, 3),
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


# Клетка считается распластанной, если тело в 1.8 раза больше ядра.
SPREAD_LIMIT = 1.8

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
    spread = float(cell.get("spread_ratio") or 1.0)
    core_frac = float(cell.get("core_fraction") or 1.0)

    if area < 8:
        path.append(f"площадь {area:.1f} мкм² < 8 — мелкая клетка")
        return "platelet", path, 0.72

    # Круглую клетку не должны «выдавать» за фибробласт её филоподии:
    # форма оценивается по эксцентриситету и solidity, а число выпячиваний
    # идёт только дополнительным признаком.
    if ecc < 0.45 and solid > 0.88 and circ > 0.6 and spread < SPREAD_LIMIT:
        path.append("низкий эксцентриситет, цельный круглый контур")
        if cell["peak_height_um"] - cell["min_height_um"] > 0.25 * cell["peak_height_um"]:
            path.append("внутри есть впадина — двувогнутая форма")
        if protrusions >= 3:
            path.append(f"по контуру {protrusions} тонких выпячиваний (филоподии)")
        return "erythrocyte", path, 0.78

    if (
        ecc > 0.65
        or (ecc > 0.45 and solid < 0.82)
        or (protrusions >= 6 and ecc > 0.4)
        or (spread >= 2.2 and core_frac <= 0.5)
    ):
        path.append("вытянутая форма / неровный контур с выпячиваниями")
        if spread >= 2.2:
            path.append(f"тело в {spread:.1f} раза больше ядра — клетка распластана")
        if parallel > 0.5 and fibers > 0.45:
            path.append("волокна цитоскелета параллельны — миграционный фенотип")
        return "fibroblast", path, 0.74

    if (area >= 40 and circ >= 0.5 and solid >= 0.82) or (
        area >= 25 and spread >= 1.3 and solid >= 0.78
    ):
        path.append("крупная полигональная клетка с ровной мембраной")
        if parallel > 0.35:
            path.append("умеренная упорядоченность волокон")
        return "endothelial", path, 0.68

    if ecc < 0.7 and area < 60 and core_frac >= 0.35:
        path.append("округлая небольшая клетка, волокна без выраженного порядка")
        return "lymphocyte", path, 0.64

    path.append("признаки не совпали ни с одним профилем")
    return "unknown", path, 0.35


def _adhesion_channel(name: str) -> bool:
    """Второй канал действительно про адгезию, а не про ошибку силы."""
    text = (name or "").lower()
    return "adhes" in text or "адгез" in text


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

        # Мелкие везикулы и поры: white/bottom-hat по сглаженной высоте
        # находит выпуклости меньше тела клетки (разность гауссианов).
        local = np.where(mask, height, np.nan)
        if np.isfinite(local).any():
            filled = np.where(mask, height, float(np.nanmedian(local)))
            smooth = ndi.gaussian_filter(filled, 1.0)
            bright = smooth - ndi.gaussian_filter(smooth, 4.0)
            dark = ndi.gaussian_filter(smooth, 4.0) - smooth
            for key, field, label in (
                ("vesicle", bright, "Везикула / выступ"),
                ("pore", dark, "Пора / впадина"),
            ):
                if not np.isfinite(field).any() or float(np.nanmax(field)) <= 1e-6:
                    continue
                spot = np.unravel_index(np.nanargmax(np.where(mask, field, np.nan)), field.shape)
                if not mask[spot]:
                    continue
                points.append(
                    {
                        "key": key,
                        "label": label,
                        "col": float(spot[1]),
                        "row": float(spot[0]),
                        "value": round(float(field[spot]) / 1000.0, 4),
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
    spread = float(cell.get("spread_ratio") or 1.0)
    core_frac = float(cell.get("core_fraction") or 0.0)
    if spread >= SPREAD_LIMIT:
        features.append(
            f"распластана по подложке: тело в {spread:.1f} раза больше ядра "
            f"({core_frac * 100:.0f} % площади)"
        )
    elif core_frac > 0:
        features.append(f"компактная: ядро занимает {core_frac * 100:.0f} % площади")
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
    if _adhesion_channel(str(cell.get("second_channel") or "")):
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
    core = ""
    core_area = float(cell.get("core_area_um2") or 0.0)
    if core_area > 0:
        angle = float(cell.get("core_fraction") or 0.0) * 100.0
        core = (
            f" Ядро {float(cell.get('core_height_um') or 0) * 1000:.0f} нм, "
            f"{core_area:.1f} мкм² ({angle:.0f} % площади)"
        )
        spread = float(cell.get("spread_ratio") or 1.0)
        core += (
            f", тело в {spread:.1f} раза больше ядра — клетка распластана."
            if spread >= SPREAD_LIMIT
            else ", тело компактное."
        )
    features = _features(cell, alive)
    body = f" Особенности: {', '.join(features)}." if features else ""
    state = "живая" if alive else "мёртвая или повреждённая"
    return f"{head}.{core}{body} {layer.capitalize()}, клетка {state} (индекс {viable_score:.2f})."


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
    monolayer = coverage > 0.40 and len(props_list) > 3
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
        alive, score, viability_path = _viability(
            cell, companion is not None and _adhesion_channel(second_name)
        )
        neighbours = neighbour_map.get(int(region.label), 0)
        layer = _layer(cell, monolayer, neighbours)
        layer_code = (
            "isolated" if not monolayer else ("monolayer" if neighbours > 0 else "monolayer_isolated")
        )
        points = _interesting_points(cell, matrix, companion, coherence, labels, scale_nm)
        cell.update(
            {
                "type": cell_type,
                "type_label": CELL_LABELS.get(cell_type, CELL_LABELS["unknown"]),
                "alive": bool(alive),
                "viability": score,
                "layer": layer,
                "layer_code": layer_code,
                "neighbours": neighbours,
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

    # Отчёт строится для каждой клетки: в окне выбирают разные клетки, и текст
    # должен идти за выбранной, а не оставаться от первой.
    for cell in cells:
        cell["report"] = _report(cell, summary)
    first = cells[0] if cells else None
    report = cells[0]["report"] if cells else _report(None, summary)
    return {"summary": summary, "cells": cells, "report": report}


# Статьи по типам клеток: обзоры, где разобраны форма, тело и цитоскелет.
# Ссылка стоит в конце отчёта, чтобы студент сразу видел источник.
CELL_REFERENCES: dict[str, dict[str, str]] = {
    "erythrocyte": {
        "title": "Nanoscale Surface Characterization of Human Erythrocytes by Atomic Force Microscopy: A Critical Review (IEEE Trans Nanobioscience, 2015)",
        "url": "https://doi.org/10.1109/TNB.2015.2424674",
        "note": "обзор: форма, мембрана и жёсткость эритроцита по данным АСМ",
    },
    "platelet": {
        "title": "Roll, adhere, spread and contract: structural mechanics of platelet function (Eur J Cell Biol, 2015)",
        "url": "https://doi.org/10.1016/j.ejcb.2015.01.001",
        "note": "обзор: активация, распластывание и цитоскелет тромбоцита",
    },
    "lymphocyte": {
        "title": "Viscoelastic Properties Measurement of Human Lymphocytes by Atomic Force Microscopy (IEEE Trans Nanobioscience, 2016)",
        "url": "https://doi.org/10.1109/TNB.2016.2547639",
        "note": "упругие свойства лимфоцита по данным АСМ",
    },
    "fibroblast": {
        "title": "Fibroblasts lead the way: a unified view of three-dimensional cell motility (Trends Cell Biol, 2015)",
        "url": "https://doi.org/10.1016/j.tcb.2015.07.013",
        "note": "обзор: ламеллы, распластывание и движение фибробласта",
    },
    "endothelial": {
        "title": "Integration of substrate- and flow-derived stresses in endothelial cell mechanobiology (Commun Biol, 2021)",
        "url": "https://doi.org/10.1038/s42003-021-02285-w",
        "note": "обзор механобиологии эндотелиальной клетки",
    },
    "macrophage": {
        "title": "The structural characteristics of mononuclear-macrophage membrane observed by atomic force microscopy (PubMed 30946900)",
        "url": "https://pubmed.ncbi.nlm.nih.gov/30946900/",
        "note": "мембрана и подосомы макрофага по данным АСМ",
    },
    "unknown": {
        "title": "Atomic force microscopy-based mechanobiology (Nature Reviews Physics, 2019)",
        "url": "https://doi.org/10.1038/s42254-018-0001-7",
        "note": "обзор: как АСМ измеряет форму и механику клеток",
    },
}


def _reference(cell_type: str) -> dict[str, str]:
    item = CELL_REFERENCES.get(cell_type) or CELL_REFERENCES["unknown"]
    return {"title": item["title"], "url": item["url"], "note": item["note"]}


def _nm(value_um: float) -> str:
    return f"{value_um * 1000:.0f} нм"


def _report_sections(cell: dict, summary: dict) -> list[dict]:
    """Разделы отчёта. У каждой строки есть код и параметры для перевода."""
    area = float(cell.get("area_um2") or 0.0)
    core_area = float(cell.get("core_area_um2") or 0.0)
    body_area = max(0.0, area - core_area)
    spread = float(cell.get("spread_ratio") or 1.0)
    core_frac = float(cell.get("core_fraction") or 0.0)
    core_d = float(cell.get("core_diameter_um") or 0.0)
    sections = [
        {
            "key": "morphology",
            "title": "Морфология",
            "rows": [
                {
                    "key": "area",
                    "label": "Площадь",
                    "value": f"{area:.1f} мкм², периметр {float(cell.get('perimeter_um') or 0):.1f} мкм",
                    "params": {"area": f"{area:.1f}", "perimeter": f"{float(cell.get('perimeter_um') or 0):.1f}"},
                },
                {
                    "key": "axes",
                    "label": "Оси",
                    "value": (
                        f"{float(cell.get('major_axis_um') or 0):.1f} × "
                        f"{float(cell.get('minor_axis_um') or 0):.1f} мкм, "
                        f"удлинение {float(cell.get('aspect') or 1):.2f}"
                    ),
                    "params": {
                        "major": f"{float(cell.get('major_axis_um') or 0):.1f}",
                        "minor": f"{float(cell.get('minor_axis_um') or 0):.1f}",
                        "aspect": f"{float(cell.get('aspect') or 1):.2f}",
                    },
                },
                {
                    "key": "shape",
                    "label": "Форма",
                    "value": (
                        f"округлость {float(cell.get('circularity') or 0):.2f}, "
                        f"цельность {float(cell.get('solidity') or 0):.2f}"
                    ),
                    "params": {
                        "circularity": f"{float(cell.get('circularity') or 0):.2f}",
                        "solidity": f"{float(cell.get('solidity') or 0):.2f}",
                    },
                },
                {
                    "key": "height",
                    "label": "Высота",
                    "value": (
                        f"средняя {_nm(float(cell.get('mean_height_um') or 0))}, "
                        f"пик {_nm(float(cell.get('peak_height_um') or 0))}"
                    ),
                    "params": {
                        "mean": f"{float(cell.get('mean_height_um') or 0) * 1000:.0f}",
                        "peak": f"{float(cell.get('peak_height_um') or 0) * 1000:.0f}",
                    },
                },
                {
                    "key": "volume",
                    "label": "Объём",
                    "value": f"{float(cell.get('volume_um3') or 0):.2f} мкм³",
                    "params": {"volume": f"{float(cell.get('volume_um3') or 0):.2f}"},
                },
            ],
        },
        {
            "key": "nucleusBody",
            "title": "Ядро и тело",
            "rows": [
                {
                    "key": "nucleus",
                    "label": "Ядро",
                    "value": f"{core_area:.1f} мкм², диаметр {core_d:.1f} мкм",
                    "params": {"area": f"{core_area:.1f}", "diameter": f"{core_d:.1f}"},
                },
                {
                    "key": "coreHeight",
                    "label": "Высота ядра",
                    "value": _nm(float(cell.get("core_height_um") or 0)),
                    "params": {"height": f"{float(cell.get('core_height_um') or 0) * 1000:.0f}"},
                },
                {
                    "key": "body",
                    "label": "Тело",
                    "value": (
                        f"{body_area:.1f} мкм², высота краёв "
                        f"{_nm(float(cell.get('periphery_height_um') or 0))}"
                    ),
                    "params": {
                        "area": f"{body_area:.1f}",
                        "edge": f"{float(cell.get('periphery_height_um') or 0) * 1000:.0f}",
                    },
                },
                {
                    "key": "spread" if spread >= 1.2 else "compact",
                    "label": "Распластанность",
                    "value": (
                        f"тело в {spread:.1f} раза больше ядра, ядро {core_frac * 100:.0f} % площади"
                        if spread >= 1.2
                        else f"клетка компактная, ядро {core_frac * 100:.0f} % площади"
                    ),
                    "params": {"ratio": f"{spread:.1f}", "fraction": f"{core_frac * 100:.0f}"},
                },
            ],
        },
    ]

    fibers = float(cell.get("fiber_coherence") or 0.0)
    fiber_rows = [
        {
            "key": "coherence",
            "label": "Когерентность",
            "value": (
                f"{fibers:.2f}, параллельных участков "
                f"{float(cell.get('parallel_fraction') or 0) * 100:.0f} %"
            ),
            "params": {
                "coherence": f"{fibers:.2f}",
                "parallel": f"{float(cell.get('parallel_fraction') or 0) * 100:.0f}",
            },
        }
    ]
    if fibers >= 0.4:
        fiber_rows.append(
            {
                "key": "direction",
                "label": "Направление",
                "value": f"{float(cell.get('fiber_angle_deg') or 0):.0f}° — пучки идут согласованно",
                "params": {"angle": f"{float(cell.get('fiber_angle_deg') or 0):.0f}"},
            }
        )
    sections.append({"key": "cytoskeleton", "title": "Цитоскелет", "rows": fiber_rows})

    channel = str(cell.get("second_channel") or "")
    if channel:
        adhesion = float(cell.get("adhesion_mean") or 0.0)
        if _adhesion_channel(channel):
            sections.append(
                {
                    "key": "adhesion",
                    "title": "Адгезия к подложке",
                    "rows": [
                        {"key": "channel", "label": "Канал", "value": channel, "params": {"channel": channel}},
                        {
                            "key": "adhesion",
                            "label": "Средняя адгезия",
                            "value": f"{adhesion:.3f} отн. ед.",
                            "params": {"value": f"{adhesion:.3f}"},
                        },
                        {
                            "key": "adhesionStrong" if adhesion > 0.35 else "adhesionWeak",
                            "label": "Вывод",
                            "value": (
                                "клетка прочно прикреплена"
                                if adhesion > 0.35
                                else "слабое прикрепление или начало открепления"
                            ),
                        },
                    ],
                }
            )
        else:
            sections.append(
                {
                    "key": "secondChannel",
                    "title": "Второй канал",
                    "rows": [
                        {"key": "channel", "label": "Канал", "value": channel, "params": {"channel": channel}},
                        {
                            "key": "meanValue",
                            "label": "Среднее значение",
                            "value": f"{adhesion:.3f}",
                            "params": {"value": f"{adhesion:.3f}"},
                        },
                        {"key": "role", "label": "Роль", "value": "уточняет край тела на плоских участках"},
                    ],
                }
            )

    sections.append(
        {
            "key": "environment",
            "title": "Окружение",
            "rows": [
                {
                    "key": "placement",
                    "label": "Слой",
                    "value": str(cell.get("layer") or "—"),
                    "params": {
                        "code": str(cell.get("layer_code") or "isolated"),
                        "neighbours": str(int(cell.get("neighbours") or 0)),
                    },
                },
                {
                    "key": "cellsInFrame",
                    "label": "Клеток в кадре",
                    "value": (
                        f"{int(summary.get('cells') or 0)}, "
                        f"{'монослой' if summary.get('monolayer') else 'изолированные клетки'}"
                    ),
                    "params": {
                        "cells": str(int(summary.get("cells") or 0)),
                        "monolayer": "1" if summary.get("monolayer") else "0",
                    },
                },
            ],
        }
    )

    sections.append(
        {
            "key": "state",
            "title": "Состояние",
            "rows": [
                {
                    "key": "status",
                    "label": "Статус",
                    "value": "живая" if cell.get("alive") else "мёртвая или повреждённая",
                    "params": {"alive": "1" if cell.get("alive") else "0"},
                },
                {
                    "key": "viability",
                    "label": "Индекс жизнеспособности",
                    "value": f"{float(cell.get('viability') or 0):.2f}",
                    "params": {"index": f"{float(cell.get('viability') or 0):.2f}"},
                },
                {
                    "key": "confidence",
                    "label": "Уверенность типа",
                    "value": f"{round(float(cell.get('confidence') or 0) * 100)} %",
                    "params": {"percent": str(round(float(cell.get("confidence") or 0) * 100))},
                },
            ],
        }
    )
    return sections


def _narrative(cell: dict, summary: dict) -> list[str]:
    """Связный текст отчёта: что видно, что это значит, чем ограничен вывод."""
    area = float(cell.get("area_um2") or 0.0)
    core_area = float(cell.get("core_area_um2") or 0.0)
    spread = float(cell.get("spread_ratio") or 1.0)
    core_d = float(cell.get("core_diameter_um") or 0.0)
    kind = str(cell.get("type_label") or "клетка")
    paragraphs: list[str] = []

    if spread >= SPREAD_LIMIT and core_area > 0:
        paragraphs.append(
            f"На подложке лежит распластанное тело площадью {area:.1f} мкм². "
            f"Высокая часть в центре — ядро диаметром {core_d:.1f} мкм и высотой "
            f"{_nm(float(cell.get('core_height_um') or 0))}. Вокруг ядра тонкий слой "
            f"толщиной {_nm(float(cell.get('periphery_height_um') or 0))} — это тело клетки "
            f"с ламеллами и щупальцами. Тело в {spread:.1f} раза больше ядра, значит клетка "
            "прикрепилась и растеклась по подложке, а не висит округлым шаром."
        )
    else:
        paragraphs.append(
            f"Клетка ({kind}) площадью {area:.1f} мкм² и высотой "
            f"{_nm(float(cell.get('mean_height_um') or 0))}. Ядро занимает "
            f"{float(cell.get('core_fraction') or 0) * 100:.0f} % площади, тело компактное: "
            "клетка не растеклась по подложке."
        )

    fibers = float(cell.get("fiber_coherence") or 0.0)
    protrusions = int(cell.get("protrusions") or 0)
    signs: list[str] = []
    if spread >= SPREAD_LIMIT:
        signs.append("широкое тело и тонкие края")
    if protrusions:
        signs.append(f"{protrusions} выпячиваний по контуру")
    if fibers >= 0.4:
        signs.append(
            f"согласованные пучки волокон под {float(cell.get('fiber_angle_deg') or 0):.0f}°"
        )
    if signs:
        paragraphs.append(
            "Признаки активного состояния: " + ", ".join(signs) + ". "
            "Такая картина обычна для клетки, которая распластывается, ползёт или держит контакт с соседями."
        )
    if _adhesion_channel(str(cell.get("second_channel") or "")):
        adhesion = float(cell.get("adhesion_mean") or 0.0)
        paragraphs.append(
            "Адгезия к подложке "
            + ("высокая: клетка держится крепко." if adhesion > 0.35 else "низкая: контакт с подложкой слабый.")
        )

    limit = (
        "Границы найдены по высоте и второму каналу (гистерезис: ядро плюс тело). "
        "Тип клетки и состояние — оценка по правилам, а не лабораторный анализ."
    )
    if summary.get("warning") == "scan_too_small":
        limit += " Скан меньше 300 px: тонкие щупальца и края тела могут быть не видны."
    paragraphs.append(limit)
    return paragraphs


def _report(cell: dict | None, summary: dict) -> dict:
    """Полный отчёт по клетке: поля, разделы, текст и ссылка на статью."""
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
            "sections": [],
            "narrative": [],
            "reference": _reference("unknown"),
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
        "sections": _report_sections(cell, summary),
        "narrative": _narrative(cell, summary),
        "reference": _reference(str(cell.get("type") or "unknown")),
    }
