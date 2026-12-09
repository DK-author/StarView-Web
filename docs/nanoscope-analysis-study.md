# Bruker NanoScope Analysis 1.8.0.0 — разбор устройства и алгоритмов

Источник: папка `Bruker(для изучения)/Bruker/NanoScopeAnalysis` (копия установки
`D:\Program Files\Bruker\NanoScopeAnalysis`).
Метод разбора: справка `Help/Content` (104 темы, версия 1.80, 2015 год), таблицы экспортов
и RTTI-имена классов в DLL, строковые таблицы параметров, лог установки.

---

## 1. Что это за программа

Программа для офлайн-анализа AFM-сканов: открывает `.spm` и другие файлы NanoScope,
строит 2D/3D-виды, правит артефакты сканирования и считает метрики поверхности.

Список функций (не только кнопок меню, а именно вычислительных блоков):
Flatten, Plane Fit, Gaussian, Lowpass, Median, Clean Image, Erase, Spectrum 2D,
Rotate, Crop & Split, Image Math, Roughness (Ra/Rq/S-параметры), Bearing,
Depth, Width, Section, Step, PSD, Tip Qualification, Particle Analysis,
Patterned Sample Analysis, XY Drift, Force Volume/QNM/MIRO.

Версия: `FileVersion 1.8.0.0`, справка ссылается на «NanoScope Analysis 1.80».
В именах PDB виден путь сборки: `g:\Jenkins\workspace\VCA_ship_2_1_6_FULL\build\Release\x64`
(VCA — внутренний каркас Bruker, на нём собраны все служебные DLL).

---

## 2. Устройство: слои и файлы

| Слой | Файлы | Роль |
|---|---|---|
| Оболочка | `NanoScopeAnalysis.exe` (managed, WPF), `NanoScopeAnalysis.exe.config`, `aa_startuplog.txt` (дамп .NET-кода запуска) | окна, дерево файлов, вкладки, история данных |
| Каркас приложения | `VcaCore.dll`, `VcaDataService.dll`, `VcaEventService.dll`, `VcaNamingService.dll`, `VcaFiniteStateMachine.dll`, `ServiceCore.dll`, `Infrastructure/*` | сервисы, события, состояния, имена объектов |
| Анализ (движок) | `nsimageprocessing.dll` (~1.1 МБ) | **все алгоритмы обработки изображения**, классы `CIP*` и `*Analysis` |
| Анализ (UI/адаптер) | `NsDataAnalysisExt.dll` (6.7 МБ), `AnalysisModuleMFCAdaptor.dll`, `Interop.AnalysisModuleMFCAdaptorLib.dll` | диалоги MFC, структуры входов/выходов, словарь параметров |
| Математика | `MathCore.dll`, `blas.dll`, `lapack.dll`, `CMatrix`/`boost::numeric::ublas` | МНК, полиномы, матрицы, собственные задачи |
| FFT | `libfftw3f-3.dll`, `applications/fftw`, `applications/rfftw` | быстрое преобразование Фурье (2D и 1D) |
| Чтение/запись файлов | `NanoscopeDataFile.dll`, `SpmLabDataFile.dll`, `FileProvider.dll`, `DataSourceDLL.dll`, `DataCore.dll`, `DataFlow.dll` | разбор заголовков `.spm`, каналы, калибровка |
| 3D и графика | `D3dImageCtrl.dll`, `DirectX/*.cab`, `freeglut.dll`, `gnuplot/*` | Direct3D-поверхность, 2D-плоттеры (gnuplot) |
| Доп. модули | `Harmonixdll.dll` (гармонический анализ), `Miro.dll` (наложение оптики), `Db/CodaApDataBase.mdb` | опции |
| Прочее | `Templates/*.tmp` (шаблоны кривых), `Legacy/NSRS232`, `Config/<пользователь>/*.cfg` | настройки, наследие |

Вывод по структуре: UI и математика разнесены. Интерфейс зовёт объект анализа
(`CIP*Object` / `*Analysis`), тот берёт обёртку данных (`CIPDataWrapper`,
`CIPStandardDW`, `CIPStandardFloatDW`, `CIPCDDW`) и считает. Результаты лежат
в структурах `tag*Inputs` / `tag*Results`, поэтому каждый блок имеет фиксированный
набор входов и выходов.

Классы-объекты фильтров: `CIPFlattenObject`, `CIPPlanefitAutoObject`, `CIPGaussianObject`,
`CIPLowPassObject`, `CIPMedianObject`, `CIPCleanImageObject`, `CIPEraseScanLinesObject`,
`CIPSpectrum2DObject`, `CIPRotateImageObject`, `CIPRoughnessObject`, `CIPSectionObject`,
`CIPStepImage`, `CIPDepthImage`.
Классы-вычислители: `flattenAnalysis`, `planefitAutoAnalysis`, `gaussianAnalysis`,
`lowPassAnalysis`, `medianAnalysis`, `cleanImageAnalysis`, `roughnessAnalysis`,
`sectionAnalysis`, `stepAnalysis`, `depthAnalysis`, `widthAnalysis`, `psdAnalysis`,
`spectrum2dAnalysis`, `xyDriftAnalysis`, `calibrationAnalysis`, `correlationAnalysis`,
`grainSizeAnalysis`, `patternRecAnalysis`, `thermalTuneAnalysis`.
Геометрия и статистика: `CIPShape`, `CIPShapeStatistics`, `CIPRoughMoments`, `CIPMean`,
`CIPVariance`, `CIPNthMoment`, `CIPHistogram`, `CIPMultiHistogram`, `CIPPeakLocator`,
`CIPPeak`, `CIPGrid`, `CIPSpanningLine`, `CIPHLine`, `CIPVLine`, `CIPRectangle`,
`CIPhRectangle`, `CIPPoint`, `CIPSurface`, `CIPNoCrossSurface`.
Аппроксимации: `CIPCircleFit`, `CIPGaussianFit`, `CIPLorenzianFit`, `CIPExponentialFit`,
`CIPExponentialDecayFit`, `CIPdInversFit`, `CIPGInversFit`, `CIPHarmonicPeakFit`,
`CIPSimpleHarmonicOscillatorFit`, `CIPWormLikeChainFit`, `CIPNonLinearFit`.

---

## 3. Алгоритмы по функциям

### 3.1 Flatten (выравнивание строк)
Для **каждой строки** скана отдельно строится МНК-полином и вычитается:

| Порядок | Полином | Что убирает |
|---|---|---|
| 0 | z = a | сдвиг строки по Z («колода карт») |
| 1 | z = a + bx | сдвиг и наклон строки |
| 2 | z = a + bx + cx² | плюс изгиб 2-го порядка |
| 3 | z = a + bx + cx² + dx³ | плюс изгиб 3-го порядка |

Дополнительно:
* маска (stopband) — области, которые не участвуют в подгонке;
* порог по Z в процентах диапазона: `Use Z >=`, `Use Z <`, `No thresholding`,
  отдельно «для всего изображения» или «для каждой строки»;
* показ исключённых точек синим.

Классы: `CIPFlattenObject`, `flattenAnalysis::compute/computeMaskedShape`,
`tagFlattenInputs`, `tagFlattenResults`.

### 3.2 Plane Fit (единая плоскость/полином)
Один полином на всё изображение, вычитается целиком. Режимы X, Y, XY; порядок 0–3;
для XY можно включить перекрёстные члены (до `x³y³`, 16 коэффициентов). Порог по Z —
в процентах от полного диапазона высот. Маска (passband) тоже поддерживается.

Практический смысл: Flatten убирает построчный дрейф, Plane Fit — общий наклон и
«седло». Именно Plane Fit рекомендуют делать перед Roughness, Bearing, PSA.

### 3.3 Gaussian (направленный фильтр)
* Ядро 1×N (одномерное), применяется **только вдоль X или только вдоль Y**.
* σ задаётся параметром `Filter Size` (3 пикселя … половина скана), единицы:
  расстояние, пространственная частота, время, пиксели.
* `Lowpass` — свёртка с ядром. `Highpass` — из пикселя вычитается сглаженное значение,
  среднее (DC) удаляется, остаются только переходы.

Прямо в справке сказано: highpass-Gaussian применяют «for edge detection of different
regions or grain boundaries». Композит по X и Y даёт карту границ.

### 3.4 Lowpass, Median, Clean Image, Erase
* `Lowpass` — среднее по окну **3×3** (в справке прямо: «это Mean, а не настоящий lowpass»).
* `Median` — медиана в окне 3×3, 5×5, 7×7, 9×9, 11×11.
* `Clean Image` — отсечение спайков и стриков: точки вне `mean ± k·σ` (k = 0…10)
  заменяются средним. Работает в выделенном боксе.
* `Erase` — строка или область заменяется интерполяцией по соседним строкам.

### 3.5 Spectrum 2D (частотная фильтрация)
FFT2 данных → рисование passband/stopband боксов (симметрично относительно
`f_x = −f_y`) → IFFT. Работает как lowpass, bandpass, highpass и notch (удаление
электрической/акустической наводки). Для спектра показываются X/Y/R-период, угол,
амплитуда, RMS, power, PSD.

### 3.6 Roughness
1. Перед статистикой данные **автоматически** приводятся плоскостью 1-го порядка
   (по ASME/ISO); исключения — `Raw Mean` и `Mean`.
2. Метрики: `Ra`, `Rq`, `Rmax`, `Z Range`, `Skewness`, `Kurtosis`, `Rz` и `Rz Count`,
   `Peak Count`, `Valley Count`, `Rp`, `Rpm`, `Rv`, `Rvm`, `Line Density`.
3. `Surface Area` — сумма площадей треугольников из трёх соседних точек
   (`CIPMath::triangleArea`, `CIPStandardDW::surfaceArea`, `surfaceArea3D`).
4. 3D-параметры ISO 25178: `Sa`, `Sq`, `Sp`, `Sv`, `Sz`, `Ssk`, `Sku`, `Sdq`, `Sdr`,
   `Sds`, `Sbi`, `Sci`, `Svi`, `Sm`, `Sc`, `Vv`.
   `Sds` (плотность вершин): вершина — точка выше всех 8 соседей, вершины разнесены
   минимум на 1 % от меньшей стороны, порог 5 % `Sz` над средней плоскостью.
5. Исключение данных: stopband-боксы, порог по высоте (`Use Threshold`,
   `Feature Direction` Above/Below), отсев граничных и «нерeпрезентативных» объектов.

### 3.7 Bearing Analysis (кривая опорной площади)
Гистограмма высот всех точек области → интеграл гистограммы = доля площади выше
заданной плоскости. Результаты: `Bearing Area`, `Bearing Area Percent`, `Bearing Depth`,
`Bearing Volume`, `Center Line Average`, `Histogram Area/Percent/Depth`.
Можно задать до шести уровней «процент площади → глубина».

### 3.8 Depth и Width (два пика на гистограмме)
Общий приём (класс `depthAnalysis`, для Width — `widthAnalysis`):
1. Взять бокс, собрать гистограмму высот (`CIPHistogram`).
2. Сгладить гистограмму lowpass-фильтром (`Histogram Filter Cutoff`) — получается
   «correlation curve».
3. Найти пики (`CIPPeakLocator::findPeaks`, параметры `Minimum Peak To Peak`,
   порог, `orderBySize`, `orderByLocation`).
4. Взять два самых сильных пика и посчитать их **центроиды** (`Left/Right Peak Cutoff` —
   сколько процентов вершины пика входит в центроид).
5. Depth = расстояние между центроидами. Width = то же плюс плоскость порога,
   `Threshold to Local Min/Max`, выбор объектов (`selectFeature`) и erode/dilate.

### 3.9 Section и Step
`Section`: профиль вдоль линии (до 6 линий), `Ra`, `Rq`, `Rmax`, `Rz`, `Rz Count`,
длина по поверхности, угол, `Radius` + `Radius Sigma` (подгонка окружности,
`CIPCircleFit`), FFT вдоль линии (`CIPReal1DFft`) с частотным отсечением `lc`,
от которого зависят значения шероховатости.
`Step`: усреднённый по боксу профиль, две пары курсоров, `Level` (выравнивание
наклонов) и `Measure` (разница средних высот двух ступеней).

### 3.10 PSD
`|FFT|²` изображения, затем усреднение по кольцам/полосам от центра спектра.
Нормировки: `1D PSD = P/Δf`, `1D Isotropic = P/(2πf)`, `2D Isotropic = P/(2πfΔf)`.
Нижняя частота `1/L`, верхняя — Найквист `(N/2)/L`. `Equivalent RMS = sqrt(суммарная мощность)`.

### 3.11 Tip Qualification
1. Найти локальные максимумы в окне `Tip Image Size`.
2. Отсев спайков: для каждой точки `Δ(x,y)` = значение минус среднее 8 соседей;
   по всем положительным `Δ` считаются `μ` и `σ`; точки с `Δ > μ + M·σ` отбрасываются.
3. Отсев разрывов: для каждой строки `δy` = среднее |разность с соседней строкой|;
   строки вне `μ ± M·σ` отбрасываются вместе с окрестностями.
4. Из наклонов вокруг пиков строится «огибающая» — модель кончика (никакой склон
   образца не может быть круче склона иглы).
5. На двух высотах от вершины считаются `ETD` (диаметр равновеликого круга) и `AR`
   (отношение Y/X). Статус: `Good` / `Worn` / `Bad` / `Suspect` / `No Tip`.

### 3.12 Patterned Sample Analysis
Автокоррекция наклона каждой строки → поиск пиков (объектов) → отсев частичных
объектов на краю → нумерация слева-направо, снизу-вверх → подгонка основания
(эллипс, прямоугольник, сфера, конус) → углы слева/справа сверху, посередине, снизу,
`RMS Err` подгонки, ширина, высота, `Top`/`Bottom`. `Top` и `Bottom` затем
используются как порог в Bearing, Particle и Roughness.

### 3.13 Particle Analysis — ближайший аналог поиска клеток

Порядок обработки (`grainSizeAnalysis`, `widthAnalysis`):

1. **Порог по высоте.** Вход: гистограмма глубин (`CIPHistogram`) и курсор на ней
   (`Threshold Height`), направление `Above` / `Below`. Всё выше (или ниже) порога —
   «частицы». Справка: «particles are conjoined pixels above or below a given threshold
   height».
2. **Связные области.** Из пороговой маски строятся объекты `CIPShape`.
   Видны методы построчной разметки: `getHorizontalSet`, `getVerticalSet`,
   `findNearestHorizontalNeighbor`, `findNearestVerticalNeighbor`, `makeSubSets`,
   `andOne`, `andNot`, `subtract`, `includedIn`. Это классическая разметка связных
   компонент по строкам (объединение пересекающихся участков соседних строк),
   плюс логические операции над масками.
3. **Erode / Dilate.** Морфология с параметрами:
   * `Neighborhood Size` — квадрат N×N;
   * `Number Pixels Off` — сколько «выключенных» пикселей в окне нужно, чтобы
     сработало преобразование. Малое число = сильное действие.
   Справка: Dilate склеивает и «залечивает» зёрна, Erode разделяет слипшиеся.
   Есть `undoErodeDilate` — то есть эрозия/дилатация пересчитываются без потери
   исходных меток.
4. **Отбор объектов.**
   * `Boundary Particles`: Yes — объекты на границе бокса входят, No — только целиком
     внутри (`removeBoundaryShapes`).
   * `Non-Representative Particles`: No — отбрасываются объекты с площадью меньше
     `mean(area) − 3σ` (в Roughness то же через `Particle Filter Sigma`,
     `removeNonRepresentativeShapes`).
   * Ручной выбор: `Particle Select`, `Particle Remove`, `Particle Accumulate`.
5. **Метрики** (`CIPShape`): площадь (`getAreaData`), диаметр (`getDiameter`),
   высота/средний Z (`getAverageZ`, `getMaxHeight`), центр (`getCenter`, `computeCenter`),
   ориентация (`getOrientation`), максимальная длина и ширина (`getMaxLength`, `getMaxWidth`),
   объём (`getVolume`), статистика (`getStatistics`, `CIPShapeStatistics`).
   Сводка: `Total Count`, `Density`, `Height` (mean/min/max/σ), `Area`, `Diameter`.
   Опорная высота: `Relative To Threshold` или `Relative To Max Peak`.
6. **Гистограммы** площади, высоты и диаметра; экспорт таблицы и гистограммы
   (`Export Particle Histogram`).

Чего в движке **нет**: нет watershed, нет скелетизации, нет distance transform,
нет поиска границ по градиенту для частиц. Разделение соприкасающихся объектов —
только эрозией. Границы объекта — изоповерхность порога по высоте.

### 3.14 XY Drift
Кросс-корреляция двух последовательных изображений (`CIPCrossCorrelation`,
`correlationAnalysis`, `adjustCorrelationData`, `computeShift`), результат — сдвиг,
кнопка `Apply Correction`.

---

## 4. Общие приёмы, которые повторяются во всех функциях

1. **Всё считается в структурах входов/выходов** `tag*Inputs` → `tag*Results`.
   Один и тот же набор параметров используют и диалог, и авто-программа, и скрипт.
2. **Гистограмма — главный инструмент выбора порога.** Depth, Width, Bearing,
   Particle, Flatten, Plane Fit, Roughness — все берут порог с гистограммы высот.
3. **Порог в процентах диапазона Z**, а не в абсолютных нанометрах (`Z Threshold Percent`).
4. **Маски (stopband/passband) — первоклассный объект**, а не «обрезка»:
   они исключают области из подгонки и из статистики.
5. **Перед любой метрологией — выравнивание**: Flatten (построчно) или Plane Fit (общий).
6. **Сглаживание делают до порога**, а не после: шум убирают Gaussian/Median/Lowpass,
   чтобы гистограмма была бимодальной.
7. **Фурье есть в двух видах** — 2D (Spectrum 2D, PSD) и 1D вдоль профиля (Section).
8. **Результат — таблица чисел плюс график.** Никаких «картинок-масок» как основного
   выхода: маска нужна только чтобы показать выбранные объекты.

---

## 5. Что из этого применимо к нашему поиску границ клеток

Сейчас в `backend/afm/cells.py`: карта границ `_edge_map` (градиент по высоте и по
второму каналу, локальная нормировка `_local_edge`), маркеры из вероятностной карты
`_prob_markers`, разметка и добавление выпячиваний `_add_protrusions`.

Bruker-схема для той же задачи другая и проще: порог по высоте → связные области →
count-based erode/dilate → отбор по площади/границе. Что стоит взять:

1. **Порог брать по гистограмме и в процентах диапазона.** У нас высота нормируется
   локально — это хорошо; добавить к этому выбор порога по межпиковому минимуму
   гистограммы даст устойчивость при большом числе клеток.
2. **Count-based морфология («N pixels off»).** Это мягче обычной эрозии: объект
   теряется только если в окне N×N слишком много «пустых» пикселей. Для тонких
   перешейков между клетками это лучше, чем жёсткая эрозия 3×3, которая съедает
   и выпячивания.
3. **Отсев «нерeпрезентативных» объектов по `mean − 3σ` площади** — ровно наша
   проблема мелких ложных фрагментов у основания. Дешевле и предсказуемее, чем
   подбор `min_pixels`.
4. **Отдельный флаг для объектов на границе кадра** (`Boundary Particles`).
   У нас клетки на краю либо теряются, либо получают обрезанный контур.
5. **Диаметр объекта** рядом с площадью: наноскоп выдаёт площадь, диаметр и высоту,
   и по ним удобно сверяться. Формулу диаметра справка не описывает (метод
   `CIPShape::getDiameter`); вероятнее всего это круг той же площади, как `ETD`
   в Tip Qualification.
6. **Порядок операций**: сначала сгладить, потом порог, потом морфология, потом
   метрики. У нас градиент считается по несглаженной высоте — шум даёт лишние
   границы.

Ограничение: у Bruker нет watershed, значит при плотном монослое он разделяет клетки
плохо. Наш градиентный подход с маркерами для плотных монослоёв сильнее. Разумный
гибрид: маркеры по вероятностной карте (как сейчас) + count-based эрозия для
перешейков + отсев по `mean − 3σ` + флаг границы кадра.

---

## 6. Где это лежит и как проверено

* Справка в текстовом виде: `Help/Content/**/*.htm` (ключевые темы —
  `Offline_Image_Analysis/*` и `Offline_Image_Modification/*`).
* Имена классов и методов: таблицы экспортов и RTTI в `nsimageprocessing.dll`,
  `MathCore.dll`, `NsDataAnalysisExt.dll`.
* Параметры интерфейса: строковые таблицы `NsDataAnalysisExt.dll`
  (`Threshold Height`, `Neighborhood Size`, `Number Pixels Off`, `Particle Filter Sigma`,
  `Boundary Particles`, `Non-Representative Particles`, `Relative To Threshold`).
* Версия и состав установки: `NanoScopeAnalysis.exe` (1.8.0.0), лог установки
  `12-8-2026NanoScopeAnalysis.log`, `aa_startuplog.txt`.

Проверено чтением файлов; программа не запускалась, поэтому числа на реальных
сканах не сверялись с нашими результатами.
