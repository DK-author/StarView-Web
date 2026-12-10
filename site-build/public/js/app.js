var __esm = (fn, res, err) => () => {
  if (fn)
    try {
      res = fn(fn = 0);
    } catch (e) {
      err = [e];
    }
  if (err)
    throw err[0];
  return res;
};

// frontend/js/i18n.js
function setLang(code) {
  current = DICT[code] ? code : "ru";
  document.documentElement.lang = current;
  return current;
}
function getLang() {
  return current;
}
function t(key, vars) {
  const dict = DICT[current] || RU;
  let text = dict[key] ?? RU[key] ?? key;
  if (vars) {
    for (const [name, value] of Object.entries(vars)) {
      text = text.replaceAll(`{${name}}`, String(value));
    }
  }
  return text;
}
function applyStatic(root = document) {
  root.querySelectorAll("[data-i18n]").forEach((node) => {
    node.textContent = t(node.dataset.i18n);
  });
  root.querySelectorAll("[data-i18n-title]").forEach((node) => {
    node.title = t(node.dataset.i18nTitle);
  });
  root.querySelectorAll("[data-i18n-placeholder]").forEach((node) => {
    node.placeholder = t(node.dataset.i18nPlaceholder);
  });
  root.querySelectorAll("[data-i18n-aria]").forEach((node) => {
    node.setAttribute("aria-label", t(node.dataset.i18nAria));
  });
}
var RU, BE, EN, EXTRA, DICT, current = "ru";
var init_i18n = __esm(() => {
  RU = {
    "app.open": "Открыть .spm",
    "app.folder": "Папка",
    "app.commands": "Команды",
    "app.settings": "Настройки",
    "app.help": "Справка",
    "app.title": "StarView Studio — лабораторный практикум по СЗМ",
    "unit.px": "px",
    "toast.noScale": "В файле не указан размер скана — длины показаны в пикселях.",
    "app.task": "Задание",
    "task.title": "Задание",
    "task.intro": "Загрузите JSON-сценарий и проверьте расчёт.",
    "task.load": "Загрузить сценарий",
    "task.check": "Проверить",
    "task.next": "Далее",
    "task.done": "Все шаги выполнены.",
    "task.parseError": "Ошибка разбора JSON",
    "task.noCheck": "Нет критерия проверки.",
    "task.noData": "Нет данных. Сначала загрузите файл и посчитайте параметр.",
    "task.ok": "Верно",
    "task.fail": "Не совпадает",
    "app.close": "Закрыть",
    "panel.files": "Файлы",
    "panel.channels": "Каналы",
    "panel.palette": "Палитра",
    "panel.inspector": "Свойства",
    "files.empty": "Файлы не загружены",
    "channels.empty": "Откройте файл",
    "color.range": "Диапазон и контраст",
    "empty.title": "Перетащите файл .spm",
    "empty.hint": "или откройте один файл либо целую папку с превью",
    "empty.open": "Открыть файл",
    "empty.folder": "Папка",
    "empty.step1": "Откройте .spm или папку",
    "empty.step2": "Выберите канал и палитру",
    "empty.step3": "Настройте рельеф и свет",
    "drop.release": "Отпустите, чтобы открыть",
    "metric.ra": "Ra",
    "metric.rq": "Rq",
    "metric.dz": "ΔZ",
    "metric.size": "Размер",
    "map.empty": "Нет данных",
    "view.reset": "Сбросить вид (R)",
    "view.fly": "Свободный полёт (F): WASD + мышь",
    "view.screenshot": "Скриншот",
    "view.axes": "Оси и отметки",
    "card.layers": "Слои",
    "field.geometry": "Рельеф",
    "field.overlay": "Наложение",
    "field.relief": "(Рельеф)",
    "card.tools": "Инструменты",
    "tool.cut": "Разрез",
    "tool.roughness": "Ra / Rq",
    "tool.distance": "Расстояние",
    "tool.resetCut": "Сбросить разрез",
    "tool.shape.rect": "Прямоугольник",
    "tool.shape.lasso": "Обводка",
    "card.processing": "Обработка",
    "proc.plane": "Выровнять плоскость",
    "proc.median": "Очистить шум",
    "proc.smooth": "Сгладить",
    "proc.reset": "Вернуть оригинал",
    "proc.undo": "Отменить (Ctrl+Z)",
    "proc.undoHint": "Откатить последний шаг обработки",
    "proc.hint": "Фильтры меняют данные канала. Ctrl+Z откатывает шаг, «Вернуть оригинал» перечитывает файл заново.",
    "proc.align": "Выравнивание",
    "proc.align.plane": "Плоскость",
    "proc.align.flatten": "Построчно (Flatten)",
    "proc.order": "Порядок полинома",
    "proc.order.0": "0 — сдвиг строки",
    "proc.order.1": "1 — наклон",
    "proc.order.2": "2 — изгиб",
    "proc.order.3": "3 — изгиб и волна",
    "proc.apply": "Применить выравнивание",
    "proc.axis": "Ось фильтра",
    "proc.sigma": "Ширина ядра",
    "proc.gaussian": "Сгладить по оси",
    "proc.highpass": "Границы",
    "proc.cleanLevel": "Отсечение выбросов",
    "proc.cleanApply": "Убрать выбросы",
    "proc.flattenDone": "Flatten: порядок {order}",
    "proc.gaussDone": "Gaussian {axis}, σ {sigma}",
    "proc.highpassDone": "Highpass {axis}, σ {sigma}",
    "proc.cleanDone": "Заменено точек: {n}",
    "rail.surface": "Поверхность",
    "cmd.surface": "Анализ поверхности",
    "cmd.particles": "Частицы по порогу",
    "surface.title": "Анализ поверхности",
    "surface.subtitle": "Опорная кривая, спектр, частицы и качество скана",
    "surface.tab.bearing": "Опорная кривая",
    "surface.tab.depth": "Глубина и ширина",
    "surface.tab.psd": "Спектр",
    "surface.tab.particles": "Частицы",
    "surface.tab.quality": "Качество",
    "surface.export": "Экспорт CSV",
    "surface.hint": "Расчёт идёт по текущим данным канала.",
    "surface.more": "Дополнительно",
    "surface.run": "Посчитать",
    "surface.running": "Считаю…",
    "surface.done": "Готово",
    "surface.failed": "Не удалось посчитать",
    "surface.empty": "Откройте файл .spm",
    "surface.noData": "Нет данных для расчёта",
    "surface.channel": "Канал",
    "surface.bearing.curve": "Кривая опорной площади",
    "surface.bearing.levels": "Уровни",
    "surface.bearing.percent": "Доля площади, %",
    "surface.bearing.depth": "Глубина",
    "surface.bearing.height": "Высота",
    "surface.psd.title": "Спектральная плотность мощности",
    "surface.psd.slope": "Наклон, log–log",
    "surface.psd.rms": "RMS",
    "surface.psd.freq": "Частота",
    "surface.particles.threshold": "Порог по высоте, %",
    "surface.particles.direction": "Направление",
    "surface.particles.above": "Выше порога",
    "surface.particles.below": "Ниже порога",
    "surface.particles.neighborhood": "Окно морфологии",
    "surface.particles.off": "Пикселей выкл.",
    "surface.particles.boundary": "Считать частицы на краю",
    "surface.particles.filter": "Отсев мелких, σ",
    "surface.particles.count": "Частиц",
    "surface.particles.coverage": "Заполнение",
    "surface.particles.meanArea": "Средняя площадь",
    "surface.particles.meanDiameter": "Средний диаметр",
    "surface.particles.removed": "Отсеяно мелких",
    "surface.particles.table": "Частицы",
    "surface.particles.area": "Площадь, мкм²",
    "surface.particles.diameter": "Диаметр, мкм",
    "surface.particles.height": "Высота",
    "surface.particles.edge": "Край",
    "surface.quality.verdict": "Оценка",
    "surface.quality.good": "Скан чистый",
    "surface.quality.suspect": "Есть замечания",
    "surface.quality.bad": "Скан с дефектами",
    "surface.quality.spikes": "Спайков",
    "surface.quality.rows": "Сбойные строки",
    "surface.quality.sigma": "Порог, σ",
    "surface.quality.none": "Сбойных строк нет",
    "surface.quality.hint": "Спайки и сбойные строки портят Ra и границы. Проверьте скан до измерений.",
    "surface.depth.cutoff": "Сглаживание гистограммы, σ бинов",
    "surface.depth.fraction": "Доля пика для центроида",
    "surface.depth.depth": "Глубина между пиками",
    "surface.depth.width": "Ширина по уровню",
    "surface.depth.span": "Диапазон высот",
    "surface.depth.peak": "Пик",
    "surface.depth.count": "Точек",
    "surface.depth.hint": "Два горба — это, например, плёнка и подложка. Глубина — расстояние между центрами пиков, ширина — по внешним краям на выбранной доле.",
    "surface.depth.none": "Двух пиков нет. Уменьшите сглаживание или смените долю пика.",
    "card.light": "Свет",
    "light.azimuth": "Азимут",
    "light.elevation": "Высота",
    "light.intensity": "Яркость",
    "light.shadows": "Тени рельефа",
    "light.reset": "Сбросить свет",
    "card.view": "Вид",
    "view.detail": "Детализация",
    "view.zscale": "Масштаб Z",
    "view.aspect": "Пропорции Y",
    "view.axesMode": "Оси и отметки",
    "view.axes.off": "Скрыть",
    "view.axes.extent": "Только длина",
    "view.axes.ticks": "Отметки с единицами",
    "view.grid": "Сетка",
    "card.file": "Файл",
    "field.file": "Файл",
    "field.size": "Размер",
    "field.channel": "Канал",
    "field.heights": "Высоты",
    "hint.toolsIdle": "Выберите инструмент и работайте на 2D-карте.",
    "hint.toolsMoved": "Инструменты перенесены на левую панель. Здесь — настройки выделения и обработка.",
    "hint.cutA": "Точка A → точка B на 2D-карте",
    "hint.cutPickB": "Точка A выбрана → кликните для точки B",
    "hint.cutToggle": "Клик по стороне линии скрывает/показывает эту половину",
    "hint.rect": "Протяните прямоугольник на 2D-карте",
    "hint.lasso": "Обведите область на 2D-карте",
    "hint.distance": "Две точки на 2D-карте: расстояние и разница высот",
    "hint.small": "Область слишком мала — выделите больше",
    "profile.title": "Профиль разреза",
    "profile.hide": "Скрыть профиль",
    "profile.empty": "Постройте разрез — профиль появится здесь",
    "profile.metrics": "L {l} · ΔZ {dz} · Ra {ra} {unit} · Rq {rq} {unit}",
    "gallery.title": "Папка",
    "gallery.search": "Поиск по имени",
    "gallery.pick": "Другая папка",
    "gallery.reopen": "Сохранённая папка",
    "gallery.empty": "Выберите папку — превью появятся здесь",
    "gallery.hint": "Клик по карточке открывает файл в 3D",
    "gallery.sort": "Сортировка",
    "gallery.sort.name": "По имени",
    "gallery.sort.size": "По размеру",
    "gallery.sort.date": "По дате",
    "gallery.noFiles": "Файлы .spm не найдены",
    "gallery.files": "файлов .spm: {n}",
    "gallery.skipped": "пропущено других: {n}",
    "gallery.progress": "Превью: {done} / {total}",
    "gallery.done": "Готово: {n}",
    "gallery.none": "Нет файлов .spm",
    "command.placeholder": "Команда или палитра…",
    "command.title": "Командная палитра",
    "command.empty": "Ничего не найдено",
    "command.updown": "↑ ↓ — выбор",
    "command.enter": "Enter — выполнить",
    "command.esc": "Esc — закрыть",
    "color.title": "Настройка цвета",
    "color.subtitle": "Диапазон высот, контраст и гамма",
    "color.min": "Минимум",
    "color.max": "Максимум",
    "color.contrast": "Контраст",
    "color.offset": "Смещение",
    "action.auto": "Авто",
    "action.reset": "Сбросить",
    "action.close": "Закрыть",
    "settings.title": "Настройки",
    "settings.subtitle": "Язык, тема, адрес сервера и раскладка",
    "settings.language": "Язык",
    "settings.theme": "Тема",
    "settings.theme.dark": "Тёмная",
    "settings.theme.light": "Светлая",
    "settings.axes": "Оси и отметки",
    "settings.grid": "Сетка на сцене",
    "settings.detail": "Детализация поверхности",
    "settings.resetLayout": "Сбросить раскладку панелей",
    "settings.apiBase": "Адрес API",
    "settings.apiSave": "Сохранить адрес",
    "settings.apiTest": "Проверить подключение",
    "settings.apiReset": "Сбросить адрес",
    "settings.apiSaved": "Адрес API сохранён",
    "settings.apiResetDone": "Адрес API сброшен",
    "settings.apiOk": "Подключение успешно: v{version}, {latency} мс",
    "settings.apiFail": "Не удалось подключиться: {error}",
    "help.title": "Справка",
    "help.intro": "Короткое руководство: что показывает программа и как получить корректные числа.",
    "help.basics.title": "Начало работы",
    "help.basics.body": "Нажмите «Открыть .spm» или перетащите файл в окно. «Папка» открывает сетку превью всех .spm в каталоге — карточка загружает файл в сцену. Слева список файлов текущей сессии, каналы и палитры, справа инспектор с инструментами. Ctrl+K открывает командную палитру.",
    "help.channels.title": "Каналы",
    "help.channels.body": "Height — топография в нм, по ней считается рельеф и шероховатость. Height Sensor, Peak Force Error, Adhesion, Deformation, Dissipation и модули показывают другие сигналы зонда. «Наложение» раскрашивает рельеф значениями другого канала, не меняя геометрию.",
    "help.view.title": "Сцена и вид",
    "help.view.body": "3D / 2D / Split переключают режим. Мышью вращайте сцену, колесом — масштаб, правой кнопкой — сдвиг. F включает свободный полёт: WASD, Q/E и мышь. «Детализация» задаёт число полигонов, «Масштаб Z» усиливает рельеф, «Пропорции Y» убирают вытянутость по вертикали кадра. Оси можно скрыть, показать только длину скана или полные отметки с единицами.",
    "help.cut.title": "Разрез и профиль",
    "help.cut.body": "Инструмент «Разрез»: точка A, затем точка B. Линия режет поверхность, клик по стороне линии скрывает половину. Внизу появляется профиль вдоль линии: расстояние в мкм, перепад высот и Ra/Rq профиля. «Сбросить разрез» убирает и линию, и профиль.",
    "help.roughness.title": "Шероховатость Ra / Rq",
    "help.roughness.body": "Ra — среднее абсолютное отклонение от средней линии, Rq — среднеквадратичное. Выделите прямоугольник или обведите область («Обводка»), расчёт идёт по исходным данным канала. Пиксели со значением 0 считаются отсутствием данных и не учитываются.",
    "help.distance.title": "Расстояние",
    "help.distance.body": "Две точки на карте: программа покажет расстояние по плоскости, разницу высот, наклон в градусах и длину по поверхности.",
    "help.processing.title": "Обработка данных",
    "help.processing.body": "«Выровнять плоскость» вычитает наклон ax+by+c по методу наименьших квадратов — без этого Ra/Rq завышены. «Очистить шум» — медианный фильтр 3×3, «Выровнять строки» убирает полосы построчного сканирования, «Сгладить» — мягкое усреднение. «Вернуть оригинал» перечитывает файл.",
    "help.metrics.title": "Параметры",
    "help.metrics.body": "ΔZ — полный перепад высот канала. Размер — число точек скана. «нм/px» — размер пикселя, по нему расстояния переводятся в нанометры и микрометры.",
    "help.light.title": "Свет и тени",
    "help.light.body": "Азимут и высота источника задают направление света, яркость — контраст бликов. Тени подчёркивают мелкий рельеф и шероховатость: включите их, если границы зёрен плохо видны.",
    "help.keys.title": "Горячие клавиши",
    "help.keys.body": "Ctrl+O — открыть файл, Ctrl+K — команды, R — сбросить вид, C — разрез, M — Ra/Rq, D — расстояние, F — полёт, Esc — закрыть окно или режим, двойной клик по карте — сбросить инструменты.",
    "help.gallery.title": "Менеджер файлов",
    "help.gallery.body": "Окно папки показывает миниатюры всех .spm, поиск по имени, сортировку по имени, размеру и дате. Карточка показывает канал, размер скана и размер файла. Двойной клик по карточке тоже открывает файл.",
    "docs.title": "Документация",
    "docs.intro": "Полное руководство по функциям и частым вопросам.",
    "docs.tab.functions": "Функции",
    "docs.tab.faq": "Вопросы",
    "docs.functions.title": "Основные функции",
    "docs.functions.body": "Открытие .spm и папок, выбор канала и палитры, 3D/2D/Split, профиль разреза, Ra/Rq, расстояние, обработка, пометки преподавателя, библиотека и группы.",
    "docs.faq.title": "Частые вопросы",
    "docs.faq.body": "Если файл не открывается, проверьте формат .spm и доступ к папке. Если числа завышены, сначала выровняйте плоскость.",
    "loading.read": "Чтение каналов на сервере",
    "loading.upload": "Загрузка и чтение каналов…",
    "loading.channel": "Чтение канала…",
    "loading.rough": "Расчёт шероховатости…",
    "loading.profile": "Построение профиля…",
    "loading.proc": "Обработка канала…",
    "loading.preview": "Превью папки…",
    "status.ready": "Готов к работе",
    "status.readyHint": "Готов к работе. Откройте файл .spm или папку.",
    "status.opened": "Открыт {name}",
    "status.channel": "Канал: {name}",
    "status.openFailed": "Не удалось открыть файл",
    "status.channelFailed": "Ошибка чтения канала",
    "status.folderFailed": "Не удалось открыть папку",
    "status.noAccess": "Нет доступа к папке",
    "status.noSavedFolder": "Нет сохранённой папки",
    "status.expired": "Сессия файла на сервере истекла — откройте файл снова",
    "status.unavailable": "Файл недоступен — откройте его снова",
    "status.cutOn": "Режим разреза включён",
    "status.roughOn": "Режим шероховатости включён",
    "status.distanceOn": "Режим измерения включён",
    "status.modeOff": "Режим отключён",
    "status.cutDone": "Разрез выполнен",
    "status.cutReset": "Разрез сброшен",
    "status.halfShown": "Половина {side} показана",
    "status.halfHidden": "Половина {side} скрыта",
    "status.viewReset": "Вид сброшен",
    "status.noFile": "Сначала откройте файл .spm",
    "status.planeDone": "Плоскость вычтена: a={a}, b={b}",
    "status.filterDone": "Фильтр применён: {name}",
    "status.original": "Оригинал канала восстановлен",
    "status.undoDone": "Последний шаг обработки отменён",
    "status.shotSaved": "Скриншот сохранён: {name}",
    "status.shotFailed": "Не удалось сделать скриншот",
    "status.roughResult": "Ra = {ra} {unit} · Rq = {rq} {unit}",
    "status.distance": "L = {l} · ΔZ = {dz} · наклон {slope}°",
    "status.profile": "Профиль: L = {l} · ΔZ = {dz}",
    "status.profileFailed": "Не удалось построить профиль",
    "status.flyOn": "Полёт: WASD + мышь, Q/E — вниз/вверх",
    "status.flyOff": "Полёт выключен",
    "status.axes": "Оси: {mode}",
    "status.processFail": "Ошибка обработки канала",
    "toast.notSpm": "Поддерживаются только файлы .spm",
    "toast.overlayMismatch": "Размеры канала наложения не совпадают — наложение отключено",
    "toast.offline": "Backend недоступен. Запустите: python -m uvicorn backend.main:app --port 8000 и откройте http://127.0.0.1:8000/",
    "toast.offlineStatic": "Сервер обработки недоступен: загрузка .spm и анализ работают только при запущенном backend. На этом сайте доступен просмотр интерфейса.",
    "cmd.open": "Открыть файл .spm",
    "cmd.folder": "Просмотр папки с превью",
    "cmd.view3d": "Режим: 3D",
    "cmd.view2d": "Режим: 2D",
    "cmd.viewsplit": "Режим: Split",
    "cmd.resetView": "Сбросить вид",
    "cmd.fly": "Свободный полёт камеры",
    "cmd.screenshot": "Скриншот сцены",
    "cmd.cut": "Инструмент: разрез",
    "cmd.roughness": "Инструмент: Ra / Rq",
    "cmd.distance": "Инструмент: расстояние",
    "cmd.annotate": "Пометка на карте",
    "cmd.resetCut": "Сбросить разрез",
    "cmd.color": "Диапазон и контраст",
    "cmd.settings": "Настройки",
    "cmd.help": "Справка",
    "cmd.theme": "Тема: переключить",
    "cmd.plane": "Обработка: выровнять плоскость",
    "cmd.median": "Обработка: очистить шум",
    "cmd.smooth": "Обработка: сгладить",
    "cmd.original": "Обработка: вернуть оригинал",
    "cmd.palette": "Палитра: {name}",
    "api.timeout": "Превышено время ожидания сервера ({origin}). Проверьте адрес API в настройках или повторите попытку.",
    "api.connectionFailed": "Не удалось связаться с сервером ({origin}). Проверьте адрес API в настройках или запустите: python -m uvicorn backend.main:app --port 8000",
    "api.serverError": "Ошибка сервера",
    "api.emptyHeights": "Сервер вернул пустые данные высот",
    "api.badLength": "Некорректная длина данных: {bytes} байт",
    "api.sizeMismatch": "Размер данных {bytes} байт ≠ {rows}×{cols} float32 ({expected} байт)",
    "account.timeout": "Превышено время ожидания сервера. Проверьте адрес API в настройках.",
    "account.connectionFailed": "Не удалось связаться с сервером ({origin}). Проверьте адрес API в настройках.",
    "surface.badLength": "Длина массива {got} не равна {rows}×{cols}",
    "task.tolerance": "допуск {tol}",
    "unit.bytes": "Б",
    "unit.kb": "КБ",
    "unit.mb": "МБ",
    "unit.gb": "ГБ",
    "unit.nm": "нм",
    "unit.um": "мкм",
    "unit.nmPerPx": "нм/px"
  };
  BE = {
    "app.open": "Адкрыць .spm",
    "app.folder": "Папка",
    "app.commands": "Каманды",
    "app.settings": "Налады",
    "app.help": "Даведка",
    "app.title": "StarView Studio — лабараторны практыкум па СЗМ",
    "unit.px": "px",
    "toast.noScale": "У файле не пазначаны памер скана — даўжыні паказаны ў пікселях.",
    "app.task": "Заданне",
    "task.title": "Заданне",
    "task.intro": "Загрузіце JSON-сцэнарый і праверце разлік.",
    "task.load": "Загрузіць сцэнарый",
    "task.check": "Праверыць",
    "task.next": "Далей",
    "task.done": "Усе крокі выкананы.",
    "task.parseError": "Памылка разбору JSON",
    "task.noCheck": "Няма крытэрыю праверкі.",
    "task.noData": "Няма даных.",
    "task.ok": "Верна",
    "task.fail": "Не супадае",
    "app.close": "Закрыць",
    "panel.files": "Файлы",
    "panel.channels": "Каналы",
    "panel.palette": "Палітра",
    "panel.inspector": "Уласцівасці",
    "files.empty": "Файлы не загружаны",
    "channels.empty": "Адкрыйце файл",
    "color.range": "Дыяпазон і кантраст",
    "empty.title": "Перацягніце файл .spm",
    "empty.hint": "або адкрыйце адзін файл ці цэлую папку з прэв'ю",
    "empty.open": "Адкрыць файл",
    "empty.folder": "Папка",
    "empty.step1": "Откройте .spm или папку",
    "empty.step2": "Выберите канал и палитру",
    "empty.step3": "Настройте рельеф и свет",
    "drop.release": "Адпусціце, каб адкрыць",
    "metric.ra": "Ra",
    "metric.rq": "Rq",
    "metric.dz": "ΔZ",
    "metric.size": "Памер",
    "map.empty": "Няма даных",
    "view.reset": "Скінуць від (R)",
    "view.fly": "Свабодны палёт (F): WASD + мыш",
    "view.screenshot": "Здымак",
    "view.axes": "Восі і адзнакі",
    "card.layers": "Слаі",
    "field.geometry": "Рэльеф",
    "field.overlay": "Накладанне",
    "field.relief": "(Рэльеф)",
    "card.tools": "Інструменты",
    "tool.cut": "Разрэз",
    "tool.roughness": "Ra / Rq",
    "tool.distance": "Адлегласць",
    "tool.resetCut": "Скінуць разрэз",
    "tool.shape.rect": "Прамавугольнік",
    "tool.shape.lasso": "Абводка",
    "card.processing": "Апрацоўка",
    "proc.plane": "Выраўнаваць плоскасць",
    "proc.median": "Ачысціць шум",
    "proc.smooth": "Згладзіць",
    "proc.reset": "Вярнуць арыгінал",
    "proc.undo": "Адмяніць (Ctrl+Z)",
    "proc.undoHint": "Адкаціць апошні крок апрацоўкі",
    "proc.hint": "Фільтры змяняюць даныя канала. Ctrl+Z адкатвае крок, «Вярнуць арыгінал» перачытвае файл.",
    "proc.align": "Выраўноўванне",
    "proc.align.plane": "Плоскасць",
    "proc.align.flatten": "Парадкова (Flatten)",
    "proc.order": "Парадак палінома",
    "proc.order.0": "0 — зрух радка",
    "proc.order.1": "1 — нахіл",
    "proc.order.2": "2 — выгін",
    "proc.order.3": "3 — выгін і хваля",
    "proc.apply": "Прымяніць выраўноўванне",
    "proc.axis": "Вось фільтра",
    "proc.sigma": "Шырыня ядра",
    "proc.gaussian": "Згладзіць па восі",
    "proc.highpass": "Мяжы",
    "proc.cleanLevel": "Адсячэнне выкідаў",
    "proc.cleanApply": "Прыбраць выкіды",
    "proc.flattenDone": "Flatten: парадак {order}",
    "proc.gaussDone": "Gaussian {axis}, σ {sigma}",
    "proc.highpassDone": "Highpass {axis}, σ {sigma}",
    "proc.cleanDone": "Заменина пунктаў: {n}",
    "rail.surface": "Паверхня",
    "cmd.surface": "Аналіз паверхні",
    "cmd.particles": "Часціцы па парогу",
    "surface.title": "Аналіз паверхні",
    "surface.subtitle": "Апорная крывая, спектр, часціцы і якасць скана",
    "surface.tab.bearing": "Апорная крывая",
    "surface.tab.depth": "Глыбіня і шырыня",
    "surface.tab.psd": "Спектр",
    "surface.tab.particles": "Часціцы",
    "surface.tab.quality": "Якасць",
    "surface.export": "Экспорт CSV",
    "surface.hint": "Разлік ідзе па бягучых даных канала.",
    "surface.more": "Дадаткова",
    "surface.run": "Падлічыць",
    "surface.running": "Лічу…",
    "surface.done": "Гатова",
    "surface.failed": "Не ўдалося падлічыць",
    "surface.empty": "Адкрыйце файл .spm",
    "surface.noData": "Няма даных для разліку",
    "surface.channel": "Канал",
    "surface.bearing.curve": "Крывая апорнай плошчы",
    "surface.bearing.levels": "Узроўні",
    "surface.bearing.percent": "Доля плошчы, %",
    "surface.bearing.depth": "Глыбіня",
    "surface.bearing.height": "Вышыня",
    "surface.psd.title": "Спектральная шчыльнасць магутнасці",
    "surface.psd.slope": "Нахіл, log–log",
    "surface.psd.rms": "RMS",
    "surface.psd.freq": "Частата",
    "surface.particles.threshold": "Парог па вышыні, %",
    "surface.particles.direction": "Кірунак",
    "surface.particles.above": "Вышэй парога",
    "surface.particles.below": "Ніжэй парога",
    "surface.particles.neighborhood": "Акно марфалогіі",
    "surface.particles.off": "Пікселяў выкл.",
    "surface.particles.boundary": "Лічыць часціцы на краі",
    "surface.particles.filter": "Адсеў дробных, σ",
    "surface.particles.count": "Часціц",
    "surface.particles.coverage": "Запаўненне",
    "surface.particles.meanArea": "Сярэдняя плошча",
    "surface.particles.meanDiameter": "Сярэдні дыяметр",
    "surface.particles.removed": "Адсеяна дробных",
    "surface.particles.table": "Часціцы",
    "surface.particles.area": "Плошча, мкм²",
    "surface.particles.diameter": "Дыяметр, мкм",
    "surface.particles.height": "Вышыня",
    "surface.particles.edge": "Край",
    "surface.quality.verdict": "Ацэнка",
    "surface.quality.good": "Скан чысты",
    "surface.quality.suspect": "Ёсць заўвагі",
    "surface.quality.bad": "Скан з дэфектамі",
    "surface.quality.spikes": "Спайкаў",
    "surface.quality.rows": "Збойныя радкі",
    "surface.quality.sigma": "Парог, σ",
    "surface.quality.none": "Збойных радкоў няма",
    "surface.quality.hint": "Спайкі і збойныя радкі псуюць Ra і межы. Праверце скан да вымярэнняў.",
    "surface.depth.cutoff": "Згладжванне гістаграмы, σ бінаў",
    "surface.depth.fraction": "Доля піка для цэнтроіда",
    "surface.depth.depth": "Глыбіня паміж пікамі",
    "surface.depth.width": "Шырыня па ўзроўні",
    "surface.depth.span": "Дыяпазон вышынь",
    "surface.depth.peak": "Пік",
    "surface.depth.count": "Пунктаў",
    "surface.depth.hint": "Два гарбы — гэта, напрыклад, плёнка і падкладка. Глыбіня — адлегласць паміж цэнтрамі пікаў, шырыня — па вонкавых краях на абранай долі.",
    "surface.depth.none": "Двух пікаў няма. Памяншыце згладжванне або змяніце долю піка.",
    "card.light": "Святло",
    "light.azimuth": "Азімут",
    "light.elevation": "Вышыня",
    "light.intensity": "Яркасць",
    "light.shadows": "Цені рэльефу",
    "light.reset": "Скінуць святло",
    "card.view": "Від",
    "view.detail": "Дэталізацыя",
    "view.zscale": "Маштаб Z",
    "view.aspect": "Прапорцыі Y",
    "view.axesMode": "Восі і адзнакі",
    "view.axes.off": "Схаваць",
    "view.axes.extent": "Толькі даўжыня",
    "view.axes.ticks": "Адзнакі з адзінкамі",
    "view.grid": "Сетка",
    "card.file": "Файл",
    "field.file": "Файл",
    "field.size": "Памер",
    "field.channel": "Канал",
    "field.heights": "Вышыні",
    "hint.toolsIdle": "Выберыце інструмент і працуйце на 2D-карце.",
    "hint.toolsMoved": "Інструменты перанесены на левую панэль. Тут — налады вылучэння і апрацоўка.",
    "hint.cutA": "Кропка A → кропка B на 2D-карце",
    "hint.cutPickB": "Кропка A выбрана → націсніце для кропкі B",
    "hint.cutToggle": "Клік па баку лініі хавае/паказвае гэтую палову",
    "hint.rect": "Працягніце прамавугольнік на 2D-карце",
    "hint.lasso": "Абвядзіце вобласць на 2D-карце",
    "hint.distance": "Дзве кропкі на 2D-карце: адлегласць і розніца вышынь",
    "hint.small": "Вобласць занадта малая — выдзеліце больш",
    "profile.title": "Профіль разрэзу",
    "profile.hide": "Схаваць профіль",
    "profile.empty": "Пабудуйце разрэз — профіль з'явіцца тут",
    "profile.metrics": "L {l} · ΔZ {dz} · Ra {ra} {unit} · Rq {rq} {unit}",
    "gallery.title": "Папка",
    "gallery.search": "Пошук па імені",
    "gallery.pick": "Іншая папка",
    "gallery.reopen": "Захаваная папка",
    "gallery.empty": "Выберыце папку — прэв'ю з'явяцца тут",
    "gallery.hint": "Клік па картцы адкрывае файл у 3D",
    "gallery.sort": "Сартаванне",
    "gallery.sort.name": "Па імені",
    "gallery.sort.size": "Па памеры",
    "gallery.sort.date": "Па даце",
    "gallery.noFiles": "Файлы .spm не знойдзены",
    "gallery.files": "файлаў .spm: {n}",
    "gallery.skipped": "прапушчана іншых: {n}",
    "gallery.progress": "Прэв'ю: {done} / {total}",
    "gallery.done": "Гатова: {n}",
    "gallery.none": "Няма файлаў .spm",
    "command.placeholder": "Каманда або палітра…",
    "command.title": "Камандная палітра",
    "command.empty": "Нічога не знойдзена",
    "command.updown": "↑ ↓ — выбар",
    "command.enter": "Enter — выканаць",
    "command.esc": "Esc — зачыніць",
    "color.title": "Налада колеру",
    "color.subtitle": "Дыяпазон вышынь, кантраст і гама",
    "color.min": "Мінімум",
    "color.max": "Максімум",
    "color.contrast": "Кантраст",
    "color.offset": "Зрух",
    "action.auto": "Аўта",
    "action.reset": "Скінуць",
    "action.close": "Закрыць",
    "settings.title": "Налады",
    "settings.subtitle": "Мова, тэма, адрас сервера і раскладка",
    "settings.language": "Мова",
    "settings.theme": "Тэма",
    "settings.theme.dark": "Цёмная",
    "settings.theme.light": "Светлая",
    "settings.axes": "Восі і адзнакі",
    "settings.grid": "Сетка на сцэне",
    "settings.detail": "Дэталізацыя паверхні",
    "settings.resetLayout": "Скінуць раскладку панэляў",
    "settings.apiBase": "Адрас API",
    "settings.apiSave": "Захаваць адрас",
    "settings.apiTest": "Праверыць падключэнне",
    "settings.apiReset": "Скінуць адрас",
    "settings.apiSaved": "Адрас API захаваны",
    "settings.apiResetDone": "Адрас API скінуты",
    "settings.apiOk": "Падключэнне паспяховае: v{version}, {latency} мс",
    "settings.apiFail": "Не ўдалося падключыцца: {error}",
    "help.title": "Даведка",
    "help.intro": "Кароткае кіраўніцтва: што паказвае праграма і як атрымаць слушныя лікі.",
    "help.basics.title": "Пачатак працы",
    "help.basics.body": "Націсніце «Адкрыць .spm» або перацягніце файл у акно. «Папка» адкрывае сетку прэв'ю ўсіх .spm у каталозе — картка загружае файл у сцэну. Злева спіс файлаў бягучай сесіі, каналы і палітры, справа інспектар з інструментамі. Ctrl+K адкрывае камандную палітру.",
    "help.channels.title": "Каналы",
    "help.channels.body": "Height — тапаграфія ў нм, па ёй лічацца рэльеф і шурпатасць. Height Sensor, Peak Force Error, Adhesion, Deformation, Dissipation і модулі паказваюць іншыя сігналы зонда. «Накладанне» афарбоўвае рэльеф значэннямі іншага канала, не змяняючы геаметрыю.",
    "help.view.title": "Сцэна і від",
    "help.view.body": "3D / 2D / Split пераключаюць рэжым. Мышшу круціце сцэну, колцам — маштаб, правай кнопкай — зрух. F уключае свабодны палёт: WASD, Q/E і мыш. «Дэталізацыя» задае колькасць палігонаў, «Маштаб Z» узмацняе рэльеф, «Прапорцыі Y» прыбіраюць выцягнутасць па вертыкалі. Восі можна схаваць, паказаць толькі даўжыню скана або поўныя адзнакі з адзінкамі.",
    "help.cut.title": "Разрэз і профіль",
    "help.cut.body": "Інструмент «Разрэз»: кропка A, потым кропка B. Лінія рэжа паверхню, клік па баку лініі хавае палову. Унізе з'яўляецца профіль уздоўж лініі: адлегласць у мкм, перапад вышынь і Ra/Rq профілю. «Скінуць разрэз» прыбірае і лінію, і профіль.",
    "help.roughness.title": "Шурпатасць Ra / Rq",
    "help.roughness.body": "Ra — сярэдняе абсалютнае адхіленне ад сярэдняй лініі, Rq — сярэднеквадратычнае. Выдзеліце прамавугольнік або абвядзіце вобласць («Абводка»), разлік ідзе па зыходных даных канала. Пікселі са значэннем 0 лічацца адсутнасцю даных.",
    "help.distance.title": "Адлегласць",
    "help.distance.body": "Дзве кропкі на карце: праграма пакажа адлегласць па плоскасці, розніцу вышынь, нахіл у градусах і даўжыню па паверхні.",
    "help.processing.title": "Апрацоўка даных",
    "help.processing.body": "«Выраўнаваць плоскасць» аднімае нахіл ax+by+c метадам найменшых квадратаў — без гэтага Ra/Rq завышаныя. «Ачысціць шум» — медыянны фільтр 3×3, «Выраўнаваць радкі» прыбірае палосы пабудовага сканавання, «Згладзіць» — мяккае асярэдненне. «Вярнуць арыгінал» перачытвае файл.",
    "help.metrics.title": "Параметры",
    "help.metrics.body": "ΔZ — поўны перапад вышынь канала. Памер — колькасць кропак скана. «нм/px» — памер пікселя, па ім адлегласці пераводзяцца ў нанаметры і мікраметры.",
    "help.light.title": "Святло і цені",
    "help.light.body": "Азімут і вышыня крыніцы задаюць напрамак святла, яркасць — кантраст блікаў. Цені падкрэсліваюць дробны рэльеф і шурпатасць: уключыце іх, калі межы зярнят дрэнна бачныя.",
    "help.keys.title": "Гарачыя клавішы",
    "help.keys.body": "Ctrl+O — адкрыць файл, Ctrl+K — каманды, R — скінуць від, C — разрэз, M — Ra/Rq, D — адлегласць, F — палёт, Esc — зачыніць акно або рэжым, падвойны клік па карце — скінуць інструменты.",
    "help.gallery.title": "Менеджар файлаў",
    "help.gallery.body": "Акно папкі паказвае мініяцюры ўсіх .spm, пошук па імені, сартаванне па імені, памеры і даце. Картка паказвае канал, памер скана і памер файла. Падвойны клік па картцы таксама адкрывае файл.",
    "docs.title": "Дакументацыя",
    "docs.intro": "Поўнае кіраўніцтва па функцыях і частыя пытанні.",
    "docs.tab.functions": "Функцыі",
    "docs.tab.faq": "Пытанні",
    "docs.functions.title": "Асноўныя функцыі",
    "docs.functions.body": "Адкрыццё .spm і папак, выбар канала і палітры, 3D/2D/Split, профіль разрэза, Ra/Rq, адлегласць, апрацоўка, паметкі выкладчыка, бібліятэка і класы.",
    "docs.faq.title": "Частыя пытанні",
    "docs.faq.body": "Калі файл не адкрываецца, праверце фармат .spm і доступ да папкі. Калі лікі завышаныя, спачатку выраўнуйце плоскасць.",
    "loading.read": "Чытанне каналаў на серверы",
    "loading.upload": "Загрузка і чытанне каналаў…",
    "loading.channel": "Чытанне канала…",
    "loading.rough": "Разлік шурпатасці…",
    "loading.profile": "Пабудова профілю…",
    "loading.proc": "Апрацоўка канала…",
    "loading.preview": "Прэв'ю папкі…",
    "status.ready": "Гатовы да працы",
    "status.readyHint": "Гатовы да працы. Адкрыйце файл .spm або папку.",
    "status.opened": "Адкрыты {name}",
    "status.channel": "Канал: {name}",
    "status.openFailed": "Не ўдалося адкрыць файл",
    "status.channelFailed": "Памылка чытання канала",
    "status.folderFailed": "Не ўдалося адкрыць папку",
    "status.noAccess": "Няма доступу да папкі",
    "status.noSavedFolder": "Няма захаванай папкі",
    "status.expired": "Сесія файла на серверы скончылася — адкрыйце файл зноў",
    "status.unavailable": "Файл недаступны — адкрыйце яго зноў",
    "status.cutOn": "Рэжым разрэзу ўключаны",
    "status.roughOn": "Рэжым шурпатасці ўключаны",
    "status.distanceOn": "Рэжым вымярэння ўключаны",
    "status.modeOff": "Рэжым адключаны",
    "status.cutDone": "Разрэз выкананы",
    "status.cutReset": "Разрэз скінуты",
    "status.halfShown": "Палова {side} паказана",
    "status.halfHidden": "Палова {side} схавана",
    "status.viewReset": "Від скінуты",
    "status.noFile": "Спачатку адкрыйце файл .spm",
    "status.planeDone": "Плоскасць аднята: a={a}, b={b}",
    "status.filterDone": "Фільтр ужыты: {name}",
    "status.original": "Арыгінал канала адноўлены",
    "status.undoDone": "Апошні крок апрацоўкі адменены",
    "status.shotSaved": "Здымак захаваны: {name}",
    "status.shotFailed": "Не ўдалося зрабіць здымак",
    "status.roughResult": "Ra = {ra} {unit} · Rq = {rq} {unit}",
    "status.distance": "L = {l} · ΔZ = {dz} · нахіл {slope}°",
    "status.profile": "Профіль: L = {l} · ΔZ = {dz}",
    "status.profileFailed": "Не ўдалося пабудаваць профіль",
    "status.flyOn": "Палёт: WASD + мыш, Q/E — уніз/уверх",
    "status.flyOff": "Палёт выключаны",
    "status.axes": "Восі: {mode}",
    "status.processFail": "Памылка апрацоўкі канала",
    "toast.notSpm": "Падтрымліваюцца толькі файлы .spm",
    "toast.overlayMismatch": "Памеры канала накладання не супадаюць — накладанне адключана",
    "toast.offline": "Backend недаступны. Запусціце: python -m uvicorn backend.main:app --port 8000 і адкрыйце http://127.0.0.1:8000/",
    "toast.offlineStatic": "Сервер апрацоўкі недаступны: загрузка .spm і аналіз працуюць толькі пры запушчаным backend. На гэтым сайце даступны прагляд інтэрфейсу.",
    "cmd.open": "Адкрыць файл .spm",
    "cmd.folder": "Прагляд папкі з прэв'ю",
    "cmd.view3d": "Рэжым: 3D",
    "cmd.view2d": "Рэжым: 2D",
    "cmd.viewsplit": "Рэжым: Split",
    "cmd.resetView": "Скінуць від",
    "cmd.fly": "Свабодны палёт камеры",
    "cmd.screenshot": "Здымак сцэны",
    "cmd.cut": "Інструмент: разрэз",
    "cmd.roughness": "Інструмент: Ra / Rq",
    "cmd.distance": "Інструмент: адлегласць",
    "cmd.annotate": "Паметка на карце",
    "cmd.resetCut": "Скінуць разрэз",
    "cmd.color": "Дыяпазон і кантраст",
    "cmd.settings": "Налады",
    "cmd.help": "Даведка",
    "cmd.theme": "Тэма: пераключыць",
    "cmd.plane": "Апрацоўка: выраўнаваць плоскасць",
    "cmd.median": "Апрацоўка: ачысціць шум",
    "cmd.smooth": "Апрацоўка: згладзіць",
    "cmd.original": "Апрацоўка: вярнуць арыгінал",
    "cmd.palette": "Палітра: {name}",
    "api.timeout": "Перавышаны час чакання сервера ({origin}). Праверце адрас API ў наладах або паўтарыце спробу.",
    "api.connectionFailed": "Не ўдалося звязацца з серверам ({origin}). Праверце адрас API ў наладах або запусціце: python -m uvicorn backend.main:app --port 8000",
    "api.serverError": "Памылка сервера",
    "api.emptyHeights": "Сервер вярнуў пустыя даныя вышынь",
    "api.badLength": "Некарэктная даўжыня даных: {bytes} байт",
    "api.sizeMismatch": "Памер даных {bytes} байт ≠ {rows}×{cols} float32 ({expected} байт)",
    "account.timeout": "Перавышаны час чакання сервера. Праверце адрас API ў наладах.",
    "account.connectionFailed": "Не ўдалося звязацца з серверам ({origin}). Праверце адрас API ў наладах.",
    "surface.badLength": "Даўжыня масіва {got} не роўная {rows}×{cols}",
    "task.tolerance": "допушчэнне {tol}",
    "unit.bytes": "Б",
    "unit.kb": "КБ",
    "unit.mb": "МБ",
    "unit.gb": "ГБ",
    "unit.nm": "нм",
    "unit.um": "мкм",
    "unit.nmPerPx": "нм/px"
  };
  EN = {
    "app.open": "Open .spm",
    "app.folder": "Folder",
    "app.commands": "Commands",
    "app.settings": "Settings",
    "app.help": "Help",
    "app.title": "StarView Studio — scanning probe microscopy lab",
    "unit.px": "px",
    "toast.noScale": "The file has no scan size — lengths are shown in pixels.",
    "app.task": "Task",
    "task.title": "Task",
    "task.intro": "Load a JSON scenario and verify the calculation.",
    "task.load": "Load scenario",
    "task.check": "Check",
    "task.next": "Next",
    "task.done": "All steps done.",
    "task.parseError": "JSON parse error",
    "task.noCheck": "No check criterion.",
    "task.noData": "No data.",
    "task.ok": "Correct",
    "task.fail": "Mismatch",
    "app.close": "Close",
    "panel.files": "Files",
    "panel.channels": "Channels",
    "panel.palette": "Palette",
    "panel.inspector": "Properties",
    "files.empty": "No files loaded",
    "channels.empty": "Open a file",
    "color.range": "Range and contrast",
    "empty.title": "Drop a .spm file",
    "empty.hint": "or open a single file or a whole folder with previews",
    "empty.open": "Open file",
    "empty.folder": "Folder",
    "empty.step1": "Open a .spm or folder",
    "empty.step2": "Pick a channel and palette",
    "empty.step3": "Tune relief and light",
    "empty.step1": "Open a .spm or folder",
    "empty.step2": "Pick a channel and palette",
    "empty.step3": "Tune relief and light",
    "drop.release": "Release to open",
    "metric.ra": "Ra",
    "metric.rq": "Rq",
    "metric.dz": "ΔZ",
    "metric.size": "Size",
    "map.empty": "No data",
    "view.reset": "Reset view (R)",
    "view.fly": "Free flight (F): WASD + mouse",
    "view.screenshot": "Screenshot",
    "view.axes": "Axes and ticks",
    "card.layers": "Layers",
    "field.geometry": "Relief",
    "field.overlay": "Overlay",
    "field.relief": "(Relief)",
    "card.tools": "Tools",
    "tool.cut": "Cut",
    "tool.roughness": "Ra / Rq",
    "tool.distance": "Distance",
    "tool.resetCut": "Reset cut",
    "tool.shape.rect": "Rectangle",
    "tool.shape.lasso": "Lasso",
    "card.processing": "Processing",
    "proc.plane": "Level plane",
    "proc.median": "Remove noise",
    "proc.smooth": "Smooth",
    "proc.reset": "Restore original",
    "proc.undo": "Undo (Ctrl+Z)",
    "proc.undoHint": "Roll back the last processing step",
    "proc.hint": "Filters change the channel data. Ctrl+Z rolls back one step; “Restore original” re-reads the file.",
    "proc.align": "Alignment",
    "proc.align.plane": "Plane",
    "proc.align.flatten": "Row by row (Flatten)",
    "proc.order": "Polynomial order",
    "proc.order.0": "0 — row offset",
    "proc.order.1": "1 — slope",
    "proc.order.2": "2 — bow",
    "proc.order.3": "3 — bow and wave",
    "proc.apply": "Apply alignment",
    "proc.axis": "Filter axis",
    "proc.sigma": "Kernel width",
    "proc.gaussian": "Smooth along axis",
    "proc.highpass": "Edges",
    "proc.cleanLevel": "Outlier cutoff",
    "proc.cleanApply": "Remove outliers",
    "proc.flattenDone": "Flatten: order {order}",
    "proc.gaussDone": "Gaussian {axis}, σ {sigma}",
    "proc.highpassDone": "Highpass {axis}, σ {sigma}",
    "proc.cleanDone": "Replaced points: {n}",
    "rail.surface": "Surface",
    "cmd.surface": "Surface analysis",
    "cmd.particles": "Particles by threshold",
    "surface.title": "Surface analysis",
    "surface.subtitle": "Bearing curve, spectrum, particles and scan quality",
    "surface.tab.bearing": "Bearing curve",
    "surface.tab.depth": "Depth and width",
    "surface.tab.psd": "Spectrum",
    "surface.tab.particles": "Particles",
    "surface.tab.quality": "Quality",
    "surface.export": "Export CSV",
    "surface.hint": "The calculation uses the current channel data.",
    "surface.more": "Advanced",
    "surface.run": "Calculate",
    "surface.running": "Calculating…",
    "surface.done": "Done",
    "surface.failed": "Calculation failed",
    "surface.empty": "Open a .spm file",
    "surface.noData": "No data to calculate",
    "surface.channel": "Channel",
    "surface.bearing.curve": "Bearing area curve",
    "surface.bearing.levels": "Levels",
    "surface.bearing.percent": "Area share, %",
    "surface.bearing.depth": "Depth",
    "surface.bearing.height": "Height",
    "surface.psd.title": "Power spectral density",
    "surface.psd.slope": "Slope, log–log",
    "surface.psd.rms": "RMS",
    "surface.psd.freq": "Frequency",
    "surface.particles.threshold": "Height threshold, %",
    "surface.particles.direction": "Direction",
    "surface.particles.above": "Above threshold",
    "surface.particles.below": "Below threshold",
    "surface.particles.neighborhood": "Morphology window",
    "surface.particles.off": "Pixels off",
    "surface.particles.boundary": "Count particles on the edge",
    "surface.particles.filter": "Small particle cutoff, σ",
    "surface.particles.count": "Particles",
    "surface.particles.coverage": "Coverage",
    "surface.particles.meanArea": "Mean area",
    "surface.particles.meanDiameter": "Mean diameter",
    "surface.particles.removed": "Small particles removed",
    "surface.particles.table": "Particles",
    "surface.particles.area": "Area, µm²",
    "surface.particles.diameter": "Diameter, µm",
    "surface.particles.height": "Height",
    "surface.particles.edge": "Edge",
    "surface.quality.verdict": "Verdict",
    "surface.quality.good": "Scan is clean",
    "surface.quality.suspect": "Some issues",
    "surface.quality.bad": "Scan has defects",
    "surface.quality.spikes": "Spikes",
    "surface.quality.rows": "Bad rows",
    "surface.quality.sigma": "Threshold, σ",
    "surface.quality.none": "No bad rows",
    "surface.quality.hint": "Spikes and bad rows spoil Ra and edges. Check the scan before measurements.",
    "surface.depth.cutoff": "Histogram smoothing, σ bins",
    "surface.depth.fraction": "Peak fraction for centroid",
    "surface.depth.depth": "Depth between peaks",
    "surface.depth.width": "Width at level",
    "surface.depth.span": "Height range",
    "surface.depth.peak": "Peak",
    "surface.depth.count": "Points",
    "surface.depth.hint": "Two humps are, for example, film and substrate. Depth is the distance between peak centres; width is taken at the outer edges of the chosen fraction.",
    "surface.depth.none": "No two peaks found. Lower the smoothing or change the peak fraction.",
    "card.light": "Light",
    "light.azimuth": "Azimuth",
    "light.elevation": "Elevation",
    "light.intensity": "Intensity",
    "light.shadows": "Relief shadows",
    "light.reset": "Reset light",
    "card.view": "View",
    "view.detail": "Detail",
    "view.zscale": "Z scale",
    "view.aspect": "Y proportions",
    "view.axesMode": "Axes and ticks",
    "view.axes.off": "Hidden",
    "view.axes.extent": "Extent only",
    "view.axes.ticks": "Ticks with units",
    "view.grid": "Grid",
    "card.file": "File",
    "field.file": "File",
    "field.size": "Size",
    "field.channel": "Channel",
    "field.heights": "Heights",
    "hint.toolsIdle": "Pick a tool and work on the 2D map.",
    "hint.toolsMoved": "Tools moved to the left rail. Selection settings and processing are here.",
    "hint.cutA": "Point A → point B on the 2D map",
    "hint.cutPickB": "Point A set → click for point B",
    "hint.cutToggle": "Click a side of the line to hide or show that half",
    "hint.rect": "Drag a rectangle on the 2D map",
    "hint.lasso": "Draw around an area on the 2D map",
    "hint.distance": "Two points on the 2D map: distance and height difference",
    "hint.small": "Area is too small — select more",
    "profile.title": "Cut profile",
    "profile.hide": "Hide profile",
    "profile.empty": "Make a cut — the profile appears here",
    "profile.metrics": "L {l} · ΔZ {dz} · Ra {ra} {unit} · Rq {rq} {unit}",
    "gallery.title": "Folder",
    "gallery.search": "Search by name",
    "gallery.pick": "Another folder",
    "gallery.reopen": "Saved folder",
    "gallery.empty": "Choose a folder — previews appear here",
    "gallery.hint": "Click a card to open the file in 3D",
    "gallery.sort": "Sort",
    "gallery.sort.name": "By name",
    "gallery.sort.size": "By size",
    "gallery.sort.date": "By date",
    "gallery.noFiles": "No .spm files found",
    "gallery.files": ".spm files: {n}",
    "gallery.skipped": "other files skipped: {n}",
    "gallery.progress": "Previews: {done} / {total}",
    "gallery.done": "Done: {n}",
    "gallery.none": "No .spm files",
    "command.placeholder": "Command or palette…",
    "command.title": "Command palette",
    "command.empty": "Nothing found",
    "command.updown": "↑ ↓ — select",
    "command.enter": "Enter — run",
    "command.esc": "Esc — close",
    "color.title": "Color settings",
    "color.subtitle": "Height range, contrast and gamma",
    "color.min": "Minimum",
    "color.max": "Maximum",
    "color.contrast": "Contrast",
    "color.offset": "Offset",
    "action.auto": "Auto",
    "action.reset": "Reset",
    "action.close": "Close",
    "settings.title": "Settings",
    "settings.subtitle": "Language, theme, server address and layout",
    "settings.language": "Language",
    "settings.theme": "Theme",
    "settings.theme.dark": "Dark",
    "settings.theme.light": "Light",
    "settings.axes": "Axes and ticks",
    "settings.grid": "Scene grid",
    "settings.detail": "Surface detail",
    "settings.resetLayout": "Reset panel layout",
    "settings.apiBase": "API address",
    "settings.apiSave": "Save address",
    "settings.apiTest": "Test connection",
    "settings.apiReset": "Reset address",
    "settings.apiSaved": "API address saved",
    "settings.apiResetDone": "API address reset",
    "settings.apiOk": "Connection OK: v{version}, {latency} ms",
    "settings.apiFail": "Connection failed: {error}",
    "help.title": "Help",
    "help.intro": "A short guide: what the app shows and how to get valid numbers.",
    "help.basics.title": "Getting started",
    "help.basics.body": "Click “Open .spm” or drop a file into the window. “Folder” shows preview thumbnails of every .spm in a directory — a card loads the file into the scene. The left panel holds session files, channels and palettes; the inspector on the right holds the tools. Ctrl+K opens the command palette.",
    "help.channels.title": "Channels",
    "help.channels.body": "Height is topography in nm and drives the relief and roughness. Height Sensor, Peak Force Error, Adhesion, Deformation, Dissipation and modulus channels show other probe signals. “Overlay” colors the relief by another channel without changing the geometry.",
    "help.view.title": "Scene and view",
    "help.view.body": "3D / 2D / Split switch the layout. Drag to orbit, scroll to zoom, right-drag to pan. F enables free flight: WASD, Q/E and the mouse. “Detail” sets the polygon count, “Z scale” exaggerates the relief, “Y proportions” removes vertical stretching. Axes can be hidden, show only the scan extent, or show full ticks with units.",
    "help.cut.title": "Cut and profile",
    "help.cut.body": "The “Cut” tool: point A, then point B. The line slices the surface; clicking a side hides that half. A profile along the line appears below with distance in µm, height step and profile Ra/Rq. “Reset cut” removes both the line and the profile.",
    "help.roughness.title": "Roughness Ra / Rq",
    "help.roughness.body": "Ra is the mean absolute deviation from the mean line, Rq the root mean square. Drag a rectangle or draw around an area (“Lasso”); the calculation uses the channel data. Pixels equal to 0 are treated as missing data.",
    "help.distance.title": "Distance",
    "help.distance.body": "Pick two points on the map: the app reports the in-plane distance, height difference, slope in degrees and distance along the surface.",
    "help.processing.title": "Data processing",
    "help.processing.body": "“Level plane” subtracts an ax+by+c tilt fitted by least squares — without it Ra/Rq are inflated. “Remove noise” is a 3×3 median filter, “Level rows” removes scan-line stripes, “Smooth” is a gentle average. “Restore original” re-reads the file.",
    "help.metrics.title": "Parameters",
    "help.metrics.body": "ΔZ is the full height range of the channel. Size is the number of scan points. “nm/px” is the pixel size used to convert distances to nanometres and micrometres.",
    "help.light.title": "Light and shadows",
    "help.light.body": "Azimuth and elevation set the light direction, intensity sets highlight contrast. Shadows emphasise fine relief and roughness: enable them when grain boundaries are hard to see.",
    "help.keys.title": "Keyboard shortcuts",
    "help.keys.body": "Ctrl+O — open file, Ctrl+K — commands, R — reset view, C — cut, M — Ra/Rq, D — distance, F — free flight, Esc — close a dialog or mode, double click the map — reset tools.",
    "help.gallery.title": "File manager",
    "help.gallery.body": "The folder window shows thumbnails of all .spm files, search by name, and sorting by name, size or date. Each card shows channel, scan size and file size. Double-clicking a card also opens the file.",
    "docs.title": "Documentation",
    "docs.intro": "Complete guide to features and frequently asked questions.",
    "docs.tab.functions": "Features",
    "docs.tab.faq": "FAQ",
    "docs.functions.title": "Core features",
    "docs.functions.body": "Opening .spm files and folders, channel and palette selection, 3D/2D/Split views, cut profile, Ra/Rq, distance, processing, teacher notes, library and classes.",
    "docs.faq.title": "Frequently asked questions",
    "docs.faq.body": "If a file does not open, check the .spm format and folder access. If values are too high, level the plane first.",
    "loading.read": "Reading channels on the server",
    "loading.upload": "Uploading and reading channels…",
    "loading.channel": "Reading channel…",
    "loading.rough": "Computing roughness…",
    "loading.profile": "Building profile…",
    "loading.proc": "Processing channel…",
    "loading.preview": "Folder previews…",
    "status.ready": "Ready",
    "status.readyHint": "Ready. Open a .spm file or a folder.",
    "status.opened": "Opened {name}",
    "status.channel": "Channel: {name}",
    "status.openFailed": "Could not open the file",
    "status.channelFailed": "Channel read failed",
    "status.folderFailed": "Failed to open folder",
    "status.noAccess": "No access to folder",
    "status.noSavedFolder": "No saved folder",
    "status.expired": "Server session expired — open the file again",
    "status.unavailable": "File is unavailable — open it again",
    "status.cutOn": "Cut mode on",
    "status.roughOn": "Roughness mode on",
    "status.distanceOn": "Measure mode on",
    "status.modeOff": "Mode off",
    "status.cutDone": "Cut applied",
    "status.cutReset": "Cut reset",
    "status.halfShown": "Half {side} shown",
    "status.halfHidden": "Half {side} hidden",
    "status.viewReset": "View reset",
    "status.noFile": "Open a .spm file first",
    "status.planeDone": "Plane subtracted: a={a}, b={b}",
    "status.filterDone": "Filter applied: {name}",
    "status.original": "Original channel restored",
    "status.undoDone": "Last processing step undone",
    "status.shotSaved": "Screenshot saved: {name}",
    "status.shotFailed": "Could not take a screenshot",
    "status.roughResult": "Ra = {ra} {unit} · Rq = {rq} {unit}",
    "status.distance": "L = {l} · ΔZ = {dz} · slope {slope}°",
    "status.profile": "Profile: L = {l} · ΔZ = {dz}",
    "status.profileFailed": "Could not build the profile",
    "status.flyOn": "Flight: WASD + mouse, Q/E — down/up",
    "status.flyOff": "Flight off",
    "status.axes": "Axes: {mode}",
    "status.processFail": "Channel processing failed",
    "toast.notSpm": "Only .spm files are supported",
    "toast.overlayMismatch": "Overlay channel size differs — overlay disabled",
    "toast.offline": "Backend is unavailable. Run: python -m uvicorn backend.main:app --port 8000 and open http://127.0.0.1:8000/",
    "toast.offlineStatic": "Processing server unavailable: .spm loading and analysis require a running backend. This site shows the interface preview.",
    "cmd.open": "Open .spm file",
    "cmd.folder": "Folder previews",
    "cmd.view3d": "Mode: 3D",
    "cmd.view2d": "Mode: 2D",
    "cmd.viewsplit": "Mode: Split",
    "cmd.resetView": "Reset view",
    "cmd.fly": "Free camera flight",
    "cmd.screenshot": "Scene screenshot",
    "cmd.cut": "Tool: cut",
    "cmd.roughness": "Tool: Ra / Rq",
    "cmd.distance": "Tool: distance",
    "cmd.annotate": "Note on the map",
    "cmd.resetCut": "Reset cut",
    "cmd.color": "Range and contrast",
    "cmd.settings": "Settings",
    "cmd.help": "Help",
    "cmd.theme": "Theme: toggle",
    "cmd.plane": "Processing: level plane",
    "cmd.median": "Processing: remove noise",
    "cmd.smooth": "Processing: smooth",
    "cmd.original": "Processing: restore original",
    "cmd.palette": "Palette: {name}",
    "api.timeout": "Server response timed out ({origin}). Check the API address in settings or try again.",
    "api.connectionFailed": "Could not reach the server ({origin}). Check the API address in settings or run: python -m uvicorn backend.main:app --port 8000",
    "api.serverError": "Server error",
    "api.emptyHeights": "Server returned empty height data",
    "api.badLength": "Incorrect data length: {bytes} bytes",
    "api.sizeMismatch": "Data size {bytes} bytes ≠ {rows}×{cols} float32 ({expected} bytes)",
    "account.timeout": "Server response timed out. Check the API address in settings.",
    "account.connectionFailed": "Could not reach the server ({origin}). Check the API address in settings.",
    "surface.badLength": "Array length {got} does not equal {rows}×{cols}",
    "task.tolerance": "tolerance {tol}",
    "unit.bytes": "B",
    "unit.kb": "KB",
    "unit.mb": "MB",
    "unit.gb": "GB",
    "unit.nm": "nm",
    "unit.um": "µm",
    "unit.nmPerPx": "nm/px"
  };
  EXTRA = {
    ru: {
      "account.title": "Личный кабинет",
      "a11y.skipToScene": "Перейти к сцене",
      "a11y.tools": "Инструменты",
      "a11y.scene": "Сцена 3D/2D",
      "a11y.map": "2D-карта канала",
      "a11y.quickstart": "Быстрый старт",
      "a11y.inspector": "Данные и свойства",
      "a11y.docSections": "Разделы документации",
      "a11y.helpSections": "Разделы справки",
      "account.subtitle": "Библиотека, группы и пометки преподавателя",
      "account.signin": "Войти",
      "account.signup": "Регистрация",
      "account.email": "Почта",
      "account.password": "Пароль",
      "account.name": "Имя",
      "account.surname": "Фамилия",
      "account.role": "Роль",
      "account.role.student": "Студент",
      "account.role.teacher": "Преподаватель",
      "account.role.hint": "Преподаватель создаёт группы и оставляет пометки на точках.",
      "account.login": "Войти",
      "account.register": "Создать аккаунт",
      "account.logout": "Выйти",
      "account.password.change": "Смена пароля",
      "account.password.old": "Текущий пароль",
      "account.password.new": "Новый пароль",
      "account.password.btn": "Сменить",
      "account.password.changed": "Пароль изменён",
      "account.delete.title": "Удалить аккаунт",
      "account.delete.btn": "Удалить навсегда",
      "account.delete.confirm": "Удалить аккаунт и все данные? Это действие необратимо.",
      "account.delete.done": "Аккаунт удалён",
      "account.delete.hint": "Удаляются все файлы библиотеки, классы и данные аккаунта.",
      "account.sessions.title": "Активные сессии",
      "account.sessions.revokeOthers": "Завершить остальные",
      "account.sessions.revoked": "Остальные сессии завершены",
      "account.sessions.unknown": "Неизвестное устройство",
      "account.sessions.empty": "Нет активных сессий",
      "account.sessions.seen": "активна",
      "account.sessions.current": "текущая",
      "account.2fa.title": "Двухфакторная аутентификация",
      "account.2fa.enabled": "Включена",
      "account.2fa.disabled": "Выключена",
      "account.2fa.enable": "Включить",
      "account.2fa.verify": "Подтвердить",
      "account.2fa.disable": "Выключить",
      "account.2fa.secret": "Секрет",
      "account.2fa.code": "Код 2FA",
      "account.2fa.verified": "2FA включена",
      "account.2fa.disabledOk": "2FA выключена",
      "account.2fa.recovery": "Резервные коды",
      "account.2fa.recoveryHint": "Сохраните эти коды в безопасном месте. Каждый можно использовать один раз.",
      "account.2fa.regen": "Новые резервные коды",
      "account.2fa.regenOk": "Резервные коды обновлены",
      "account.2fa.hideCodes": "Скрыть коды",
      "account.2fa.qrHint": "QR-код недоступен без интернета — введите секрет вручную.",
      "account.tab.activity": "Активность",
      "activity.tasks": "Мои задачи",
      "activity.notifications": "Уведомления",
      "activity.noTasks": "Нет активных заданий.",
      "activity.noNotifications": "Нет уведомлений.",
      "activity.deadline": "срок {date}",
      "workspace.switch": "Сменить пространство",
      "workspace.personal": "Личная песочница",
      "workspace.labs": "Мои лаборатории",
      "workspace.courses": "Учебные курсы",
      "workspace.empty": "Нет доступных пространств.",
      "workspace.role.owner": "Руководитель",
      "workspace.role.co_teacher": "Преподаватель",
      "workspace.role.assistant": "Ассистент",
      "workspace.role.student": "Участник",
      "workspace.role.guest": "Гость",
      "workspace.public": "Публичный репозиторий",
      "hub.invite.title": "Приглашения",
      "hub.invite.email": "Почта участника",
      "hub.invite.days": "Срок действия, дней",
      "hub.invite.create": "Создать приглашение",
      "hub.invite.created": "Ссылка для {email}:",
      "hub.join.placeholder": "Код класса или токен приглашения",
      "hub.role.owner": "Владелец",
      "hub.role.researcher": "Исследователь",
      "hub.role.viewer": "Наблюдатель",
      "hub.role.instructor": "Преподаватель",
      "hub.role.student": "Студент",
      "hub.publish.title": "Публикация в репозиторий",
      "hub.publish.hint": "Без паспорта данных файл не станет публичным. Заполните поля и выберите, что можно делать другим.",
      "hub.publish.materialHint": "Например: плёнка Ленгмюра–Блоджетт",
      "hub.publish.probeHint": "Например: RTESPA-150, 6 Н/м",
      "hub.publish.raw": "Разрешить скачивание исходного файла",
      "hub.publish.fork": "Разрешить клонирование со слоями обработки",
      "hub.publish.comments": "Разрешить пометки на точках",
      "hub.publish.submit": "Опубликовать",
      "hub.publish.done": "Файл опубликован",
      "hub.publish.field.title": "Название",
      "hub.publish.field.description": "Описание образца",
      "hub.publish.field.material": "Материал",
      "hub.publish.field.medium": "Среда сканирования",
      "hub.publish.field.probe": "Тип зонда",
      "hub.publish.field.license": "Лицензия",
      "hub.medium.air": "Воздух",
      "hub.medium.liquid": "Жидкость",
      "hub.medium.vacuum": "Вакуум",
      "hub.license.CC BY 4.0": "CC BY 4.0",
      "hub.license.CC BY-NC 4.0": "CC BY-NC 4.0",
      "hub.license.CC BY-SA 4.0": "CC BY-SA 4.0",
      "hub.license.CC0 1.0": "CC0 1.0",
      "hub.license.all-rights-reserved": "Все права защищены",
      "hub.fork": "Клонировать в библиотеку",
      "hub.fork.done": "Клон сохранён: {name}",
      "hub.unpublished": "Файл снят с публикации",
      "hub.folder.publishHint": "Публикуются отдельные файлы",
      "hub.views": "Публикаций",
      "hub.showcaseHint": "Открытые сканы всех авторов. Скачивание и клонирование зависят от настроек автора.",
      "hub.claim.done": "Файл сохранён в личную библиотеку",
      "hub.profile.title": "Академический профиль",
      "hub.profile.orcid": "ORCID",
      "hub.profile.affiliation": "Организация",
      "hub.profile.interests": "Научные интересы",
      "hub.profile.public": "Показывать публичную страницу профиля",
      "hub.profile.verified": "Подтверждённый исследователь",
      "hub.profile.notVerified": "Добавьте ORCID, чтобы получить отметку",
      "cmd.workspaces": "Сменить пространство",
      "cmd.activity": "Мои задачи и активность",
      "account.tab.profile": "Профиль",
      "account.tab.library": "Библиотека",
      "account.tab.classes": "Группы",
      "account.tab.marks": "Пометки",
      "account.tab.audit": "Логи аккаунтов",
      "account.empty.audit": "Логов пока нет",
      "account.guest.title": "Аккаунт нужен для библиотеки и групп",
      "account.guest.body": "Без входа просмотр и обработка работают как раньше. Аккаунт сохраняет файлы в личную библиотеку, избранное и пометки преподавателя.",
      "account.local": "Данные хранятся на этом компьютере, в папке data.",
      "account.stats.files": "Файлов",
      "account.stats.favorites": "В избранном",
      "account.stats.classes": "Групп",
      "account.saveCurrent": "Сохранить в библиотеку",
      "account.saved": "Файл «{name}» сохранён в библиотеку",
      "account.saveFailed": "Не удалось сохранить файл",
      "account.open": "Открыть",
      "account.delete": "Удалить",
      "account.favorite": "В избранное",
      "account.unfavorite": "Убрать из избранного",
      "account.public": "Общий",
      "account.folderPrivate": "Личная папка",
      "account.makePublic": "Сделать общим",
      "account.makePrivate": "Сделать личным",
      "account.shareTo": "В группу",
      "account.share": "Поделиться",
      "account.scope.mine": "Мои файлы",
      "account.scope.favorites": "Избранное",
      "account.scope.public": "Общие",
      "account.empty.library": "Библиотека пуста. Откройте .spm и сохраните его сюда.",
      "account.empty.classes": "Пока нет групп. Преподаватель создаёт группу, студенты входят по коду.",
      "account.empty.marks": "У этого файла ещё нет пометок.",
      "account.currentFile": "Текущий файл",
      "account.noFile": "Сначала откройте файл из библиотеки",
      "account.loginRequired": "Войдите в аккаунт",
      "account.error": "Ошибка аккаунта",
      "account.owner": "владелец",
      "account.you": "вы",
      "account.profileSaved": "Профиль обновлён",
      "account.registration": "Новый аккаунт",
      "account.haveAccount": "Уже есть аккаунт? Войти",
      "account.noAccount": "Нет аккаунта? Зарегистрироваться",
      "account.copyCode": "Скопировать код",
      "account.copied": "Код скопирован",
      "class.create": "Новая группа",
      "class.name": "Название",
      "class.subject": "Предмет",
      "class.kind.educational": "Учебная",
      "class.kind.research": "Исследовательская",
      "class.join": "Войти по коду",
      "class.code": "Код группы",
      "class.createBtn": "Создать группу",
      "class.joinBtn": "Присоединиться",
      "class.members": "Участников",
      "class.files": "Файлов",
      "class.delete": "Удалить группу",
      "class.deleteConfirm": "Удалить группу «{name}»? Файлы библиотеки останутся.",
      "class.removeMember": "Убрать",
      "class.owner": "Преподаватель",
      "class.emptyFiles": "В группе пока нет файлов",
      "class.shareHint": "Преподаватель добавляет файлы из своей библиотеки.",
      "class.joined": "Вы вошли в группу «{name}»",
      "class.log": "Журнал изменений",
      "class.logEmpty": "Записей пока нет",
      "audit.class.create": "создан класс",
      "audit.class.update": "класс изменён",
      "audit.class.archive": "класс в архиве",
      "audit.class.unarchive": "класс возвращён из архива",
      "audit.class.join": "вход в класс",
      "audit.class.add_file": "файл добавлен в класс",
      "audit.class.remove_file": "файл убран из класса",
      "audit.class.add_staff": "добавлен преподаватель",
      "audit.class.remove_staff": "убран преподаватель",
      "audit.class.remove_member": "участник удалён",
      "audit.class.delete": "класс удалён",
      "audit.class.regenerate_code": "код класса обновлён",
      "audit.group.create": "группа создана",
      "audit.group.delete": "группа удалена",
      "audit.group.add_member": "участник добавлен в группу",
      "audit.group.remove_member": "участник убран из группы",
      "audit.assignment.create": "задание создано",
      "audit.assignment.update": "задание изменено",
      "audit.assignment.delete": "задание удалено",
      "audit.submission.create": "работа сдана",
      "audit.submission.grade": "работа оценена",
      "audit.submission.comment": "комментарий к работе",
      "audit.announcement.create": "объявление опубликовано",
      "audit.announcement.delete": "объявление удалено",
      "audit.account.delete": "аккаунт удалён",
      "audit.password.change": "пароль изменён",
      "audit.2fa.enable": "2FA включена",
      "audit.2fa.disable": "2FA выключена",
      "audit.2fa.recovery_used": "использован резервный код",
      "class.created": "Класс «{name}» создан, код {code}",
      "class.addFile": "Добавить файл в класс",
      "class.pickFile": "Выберите файл из библиотеки",
      "class.back": "К списку классов",
      "class.students": "Студентов",
      "class.myClasses": "Мои классы",
      "class.details": "Подробнее",
      "marks.new": "Новая пометка",
      "marks.field.title": "Короткий заголовок",
      "marks.field.body": "Пояснение для студентов",
      "marks.titlePlaceholder": "Например: пора в плёнке",
      "marks.bodyPlaceholder": "Что видно в этой точке и на что смотреть",
      "marks.point": "Точка {col} × {row} px",
      "marks.area": "Область {w} × {h} px, центр {col} × {row}",
      "marks.none": "Нет пометок",
      "marks.add": "Поставить пометку на карте",
      "marks.hint": "Включите инструмент и кликните по 2D-карте — точка; протяните рамку — пометка на область.",
      "marks.teacherOnly": "Пометки оставляет преподаватель",
      "marks.saved": "Пометка сохранена",
      "marks.delete": "Удалить пометку",
      "marks.by": "Автор: {name}",
      "marks.noBody": "Преподаватель не оставил пояснения.",
      "marks.openFile": "Открыть файл из библиотеки, чтобы увидеть пометки",
      "marks.marker": "Пометка {n}",
      "card.params": "Параметры ISO",
      "metric.params": "Параметры",
      "params.open": "Параметры шероховатости",
      "params.run": "Посчитать по всему скану",
      "params.name": "Параметр",
      "params.value": "Значение",
      "params.hint": "Выделите область инструментом Ra / Rq — здесь появятся Ra, Rq, Rz, Rt, Rsk, Rku, Sdr.",
      "params.empty": "Нет данных для расчёта",
      "params.whole": "Весь скан",
      "params.selection": "Выделенная область",
      "params.hint.ra": "Ra — среднее абсолютное отклонение профиля от средней линии.",
      "params.hint.rq": "Rq — среднеквадратичное отклонение; чувствительнее Ra к высоким пикам.",
      "params.hint.rz": "Rz — средняя высота неровностей по пяти участкам (ISO 4287).",
      "params.hint.rt": "Rt — полная высота профиля от самого низкого до самого высокого пика.",
      "params.hint.rsk": "Rsk — асимметрия: < 0 впадины, > 0 пики.",
      "params.hint.rku": "Rku — островершинность: 3 для нормального профиля, больше — острые пики.",
      "params.hint.sdr": "Sdr — приращение площади поверхности, % (ISO 25178).",
      "itab.view": "Вид",
      "itab.tools": "Анализ",
      "itab.data": "Данные",
      "dock.title": "Данные",
      "stage.tag": "Сцена",
      "stage.drop": "Отпустите, чтобы открыть",
      "stage.keys": "ЛКМ — вращение · Shift — панорама · колесо — масштаб",
      "rail.cut": "Разрез",
      "rail.roughness": "Ra / Rq",
      "rail.distance": "Длина",
      "rail.reset": "Сброс разреза",
      "view.3d": "Только 3D (1)",
      "view.2d": "Только 2D (2)",
      "view.split": "3D и 2D (3)",
      "view.resetProps": "Сбросить пропорции 1:1",
      "view.zoomReset": "Сбросить масштаб 2D (0)",
      "view.zoomIn": "Увеличить 2D",
      "view.zoomOut": "Уменьшить 2D",
      "tool.annotate": "Пометка",
      "hint.annotate": "Клик — точка, протяжка — область пометки",
      "status.annotateOn": "Режим пометки: клик — точка, протяжка — область",
      "field.version": "Версия",
      "settings.hint": "Оси, сетка и детализация живут в инспекторе, во вкладке «Вид» — настройка не дублируется.",
      "action.save": "Сохранить",
      "action.cancel": "Отмена",
      "status.paramsDone": "Параметры ISO посчитаны",
      "cmd.undo": "Обработка: отменить шаг",
      "cmd.params": "Параметры ISO по всему скану",
      "cmd.zoomReset": "Сбросить масштаб 2D",
      "cmd.save": "Сохранить файл в библиотеку",
      "cmd.account": "Личный кабинет",
      "cmd.library": "Библиотека файлов",
      "account.role.assistant": "Ассистент",
      "account.role.observer": "Наблюдатель",
      "account.role.admin": "Администратор",
      "account.bio": "О себе",
      "account.group": "Группа",
      "account.avatarColor": "Цвет аватара",
      "account.avatar": "Аватар",
      "account.avatar.upload": "Загрузить фото",
      "account.avatar.remove": "Удалить",
      "account.avatar.tooBig": "Файл больше 400 КБ — выберите изображение меньше",
      "account.avatar.bad": "Не удалось прочитать изображение — выберите JPEG или PNG",
      "account.locale": "Язык",
      "account.lastSeen": "Был(а) в сети",
      "account.status.active": "Активен",
      "account.status.disabled": "Отключён",
      "account.tab.notifications": "Уведомления",
      "account.tab.assignments": "Задания",
      "account.tab.announcements": "Объявления",
      "account.tab.progress": "Прогресс",
      "class.desc": "Описание",
      "class.semester": "Семестр",
      "class.color": "Цвет",
      "class.starts": "Начало",
      "class.ends": "Окончание",
      "class.archive": "Архивировать",
      "class.unarchive": "Восстановить",
      "class.regenerateCode": "Новый код",
      "class.staff": "Преподаватели",
      "class.groups": "Группы",
      "class.addStaff": "Добавить преподавателя",
      "class.createGroup": "Создать группу",
      "class.assignments": "Задания",
      "class.announcements": "Объявления",
      "class.progress": "Прогресс",
      "class.exportCsv": "Экспорт CSV",
      "class.settings": "Настройки",
      "assignment.title": "Задание",
      "assignment.create": "Создать задание",
      "assignment.publish": "Опубликовать",
      "assignment.close": "Закрыть",
      "assignment.submit": "Сдать",
      "assignment.draft": "Черновик",
      "assignment.submitted": "Сдано",
      "assignment.graded": "Оценено",
      "assignment.published": "Опубликовано",
      "assignment.closed": "Закрыто",
      "assignment.grade": "Оценить",
      "assignment.returned": "На доработку",
      "assignment.overdue": "Просрочено",
      "assignment.notStarted": "Не начато",
      "assignment.needsRevision": "Нужна доработка",
      "announcement.title": "Объявление",
      "announcement.create": "Опубликовать объявление",
      "announcement.pinned": "Закреплено",
      "notification.title": "Уведомления",
      "notification.readAll": "Прочитать все",
      "notification.empty": "Нет уведомлений",
      "progress.status": "Статус",
      "progress.grade": "Оценка",
      "status.created": "Создано",
      "view.aspect": "Масштаб X·Y",
      "account.tab.published": "Файлы",
      "account.publishedHint": "Здесь ваши опубликованные файлы и папки. Публикация — «глаз» у файла или папки; новые файлы в опубликованной папке видны всем.",
      "account.empty.published": "Вы ещё ничего не опубликовали. Откройте библиотеку и нажмите «глаз» у файла.",
      "marks.edit": "Изменить",
      "marks.updated": "Пометка обновлена",
      "marks.deleted": "Пометка удалена",
      "marks.deleteConfirm": "Удалить пометку «{title}»?",
      "analysis.title": "ИИ-анализ клеток",
      "analysis.subtitle": "Нейросеть выделяет контуры всех клеток и разбирает каждую",
      "analysis.height": "Канал высоты",
      "analysis.second": "Второй канал",
      "analysis.none": "без второго канала",
      "analysis.run": "Найти клетки",
      "analysis.export": "Экспорт CSV",
      "analysis.exportGeo": "Экспорт GeoJSON",
      "analysis.deleteCell": "Удалить клетку",
      "analysis.undoDelete": "Отменить удаление",
      "analysis.deleted": "Клетка удалена из разбора",
      "analysis.running": "Анализ изображения…",
      "analysis.done": "Готово",
      "analysis.failed": "Анализ не удался",
      "analysis.empty": "Откройте .spm — тогда можно искать границы клеток.",
      "analysis.noCells": "Клеток не найдено: попробуйте другой канал высоты.",
      "analysis.summary": "Клеток: {cells} · живых {alive} · мёртвых {dead}",
      "analysis.meanArea": "средняя площадь {area} мкм²",
      "analysis.monolayer": "монослой",
      "analysis.isolated": "изолированные клетки",
      "analysis.cells": "Клетки на снимке",
      "analysis.points": "Интересные точки",
      "analysis.rules": "Почему так",
      "analysis.alive": "живая",
      "analysis.dead": "мёртвая",
      "analysis.field.cell": "Клетка",
      "analysis.field.viability": "Живая/мёртвая",
      "analysis.field.layer": "Слой",
      "analysis.field.cytoskeleton": "Цитоскелет",
      "analysis.field.confidence": "Уверенность",
      "analysis.fibersParallel": "параллельные волокна ({value}, {angle}°)",
      "analysis.fibersDisordered": "разупорядоченные волокна ({value})",
      "analysis.hint": "Клик по клетке на карте или в списке — её разбор.",
      "analysis.warning.smallScan": "Скан маленький (меньше 300 px): нейросеть может не найти клетки. Используйте скан побольше или другой канал.",
      "analysis.features": "Особенности",
      "analysis.param.area": "Площадь",
      "analysis.param.axes": "Оси",
      "analysis.param.aspect": "Удлинение",
      "analysis.param.circularity": "Округлость",
      "analysis.param.solidity": "Цельность",
      "analysis.param.height": "Высота",
      "analysis.param.volume": "Объём",
      "analysis.param.fibers": "Волокна",
      "analysis.param.protrusions": "Выпячивания",
      "analysis.param.confidence": "Уверенность",
      "analysis.param.core": "Ядро",
      "analysis.param.spread": "Распластанность",
      "report.title": "Полный отчёт ИИ",
      "report.reference": "Статья по этой клетке",
      "rail.cells": "Клетки",
      "cmd.analysis": "ИИ-анализ клеток",
      "library.title": "Библиотека",
      "library.subtitle": "Файлы на сервере: открыть и опубликовать",
      "library.search": "Поиск по имени",
      "library.sort.date": "Сначала новые",
      "library.sort.name": "По имени",
      "library.sort.size": "По размеру",
      "library.add": "Добавить файл",
      "library.local": "Локальная папка",
      "library.saveFolder": "Сохранить папку",
      "library.saving": "Сохранение {done}/{total}: {name}",
      "library.folderAdded": "Папка сохранена: файлов {n}",
      "library.folderRoot": "Все файлы",
      "library.folderSub": "Папки",
      "library.folderEmpty": "В этой папке нет .spm",
      "library.folderFiles": "{n} файлов",
      "library.foldersMenu": "Папки",
      "library.allFiles": "Все файлы",
      "library.subfolders": "подпапок: {n}",
      "library.folderPublish": "Опубликовать папку",
      "library.folderUnpublish": "Снять папку с публикации",
      "library.folderPublished": "Папка «{name}» опубликована",
      "library.folderUnpublished": "Папка «{name}» больше не опубликована",
      "library.empty": "Библиотека пуста — добавьте файл .spm",
      "library.notFound": "Ничего не найдено",
      "library.count": "Файлов: {n}",
      "library.loading": "Загрузка библиотеки…",
      "library.uploading": "Загрузка {done}/{total}: {name}",
      "library.added": "Добавлено файлов: {n}",
      "library.onlySpm": "Выберите файлы .spm",
      "library.publish": "Опубликовать",
      "library.unpublish": "Снять с публикации",
      "library.published": "Файл «{name}» опубликован",
      "library.unpublished": "Файл «{name}» больше не опубликован",
      "library.publishedBadge": "Опубликован",
      "library.deleteConfirm": "Удалить «{name}» из библиотеки?",
      "library.deleted": "Файл «{name}» удалён",
      "library.footerHint": "Кнопка с глазом публикует файл — его увидят другие пользователи.",
      "library.authRequired": "Войдите, чтобы открыть библиотеку"
    },
    be: {
      "account.title": "Асабісты кабінет",
      "a11y.skipToScene": "Перайсці да сцэны",
      "a11y.tools": "Інструменты",
      "a11y.scene": "Сцэна 3D/2D",
      "a11y.map": "2D-карта канала",
      "a11y.quickstart": "Хуткі старт",
      "a11y.inspector": "Даныя і ўласцівасці",
      "a11y.docSections": "Раздзелы дакументацыі",
      "a11y.helpSections": "Раздзелы даведкі",
      "account.subtitle": "Бібліятэка, класы і паметкі выкладчыка",
      "account.signin": "Увайсці",
      "account.signup": "Рэгістрацыя",
      "account.email": "Пошта",
      "account.password": "Пароль",
      "account.name": "Імя",
      "account.surname": "Прозвішча",
      "account.role": "Роля",
      "account.role.student": "Студэнт",
      "account.role.teacher": "Выкладчык",
      "account.role.hint": "Выкладчык стварае класы і пакідае паметкі на кропках.",
      "account.login": "Увайсці",
      "account.register": "Стварыць акаўнт",
      "account.logout": "Выйсці",
      "account.password.change": "Змена пароля",
      "account.password.old": "Бягучы пароль",
      "account.password.new": "Новы пароль",
      "account.password.btn": "Змяніць",
      "account.password.changed": "Пароль зменены",
      "account.delete.title": "Выдаліць акаўнт",
      "account.delete.btn": "Выдаліць назаўсёды",
      "account.delete.confirm": "Выдаліць акаўнт і ўсе даныя? Гэта дзеянне незваротна.",
      "account.delete.done": "Акаўнт выдалены",
      "account.delete.hint": "Выдаляюцца ўсе файлы бібліятэкі, класы і даныя.",
      "account.sessions.title": "Актыўныя сесіі",
      "account.sessions.revokeOthers": "Завяршыць астатнія",
      "account.sessions.revoked": "Астатнія сесіі завершаны",
      "account.sessions.unknown": "Невядомая прылада",
      "account.sessions.empty": "Няма актыўных сесій",
      "account.sessions.seen": "актыўная",
      "account.sessions.current": "бягучая",
      "account.2fa.title": "Двухфактарная аўтэнтыфікацыя",
      "account.2fa.enabled": "Уключана",
      "account.2fa.disabled": "Выключана",
      "account.2fa.enable": "Уключыць",
      "account.2fa.verify": "Пацвердзіць",
      "account.2fa.disable": "Выключыць",
      "account.2fa.secret": "Сакрэт",
      "account.2fa.code": "Код 2FA",
      "account.2fa.verified": "2FA уключана",
      "account.2fa.disabledOk": "2FA выключана",
      "account.2fa.recovery": "Рэзервныя коды",
      "account.2fa.recoveryHint": "Захавайце гэтыя коды ў бяспечным месцы.",
      "account.2fa.regen": "Новыя рэзервныя коды",
      "account.2fa.regenOk": "Рэзервныя коды абноўлены",
      "account.2fa.hideCodes": "Схаваць коды",
      "account.2fa.qrHint": "QR-код недаступны без інтэрнэту — увядзіце сакрэт уручную.",
      "account.tab.activity": "Актыўнасць",
      "activity.tasks": "Мае заданні",
      "activity.notifications": "Апавяшчэнні",
      "activity.noTasks": "Няма актыўных заданняў.",
      "activity.noNotifications": "Няма апавяшчэнняў.",
      "activity.deadline": "тэрмін {date}",
      "workspace.switch": "Змяніць прастору",
      "workspace.personal": "Асабістая пяшчонка",
      "workspace.labs": "Мае лабараторыі",
      "workspace.courses": "Навучальныя курсы",
      "workspace.empty": "Няма даступных прастор.",
      "workspace.role.owner": "Кіраўнік",
      "workspace.role.co_teacher": "Выкладчык",
      "workspace.role.assistant": "Асістэнт",
      "workspace.role.student": "Удзельнік",
      "workspace.role.guest": "Госць",
      "workspace.public": "Публічны рэпазітар",
      "hub.invite.title": "Запрашэнні",
      "hub.invite.email": "Пошта ўдзельніка",
      "hub.invite.days": "Тэрмін дзеяння, дзён",
      "hub.invite.create": "Стварыць запрашэнне",
      "hub.invite.created": "Спасылка для {email}:",
      "hub.join.placeholder": "Код класа або токен запрашэння",
      "hub.role.owner": "Уладальнік",
      "hub.role.researcher": "Даследчык",
      "hub.role.viewer": "Назіральнік",
      "hub.role.instructor": "Выкладчык",
      "hub.role.student": "Студэнт",
      "hub.publish.title": "Публікацыя ў рэпазітар",
      "hub.publish.hint": "Без пашпарта даных файл не стане публічным. Запоўніце палі і выберыце, што можна рабіць іншым.",
      "hub.publish.materialHint": "Напрыклад: плёнка Ленгмюра–Блоджэт",
      "hub.publish.probeHint": "Напрыклад: RTESPA-150, 6 Н/м",
      "hub.publish.raw": "Дазволіць спампоўку зыходнага файла",
      "hub.publish.fork": "Дазволіць кланаванне са слаямі апрацоўкі",
      "hub.publish.comments": "Дазволіць паметкі на пунктах",
      "hub.publish.submit": "Апублікаваць",
      "hub.publish.done": "Файл апублікаваны",
      "hub.publish.field.title": "Назва",
      "hub.publish.field.description": "Апісанне ўзору",
      "hub.publish.field.material": "Матэрыял",
      "hub.publish.field.medium": "Асяроддзе сканавання",
      "hub.publish.field.probe": "Тып зонда",
      "hub.publish.field.license": "Ліцэнзія",
      "hub.medium.air": "Паветра",
      "hub.medium.liquid": "Вадкасць",
      "hub.medium.vacuum": "Вакуум",
      "hub.license.CC BY 4.0": "CC BY 4.0",
      "hub.license.CC BY-NC 4.0": "CC BY-NC 4.0",
      "hub.license.CC BY-SA 4.0": "CC BY-SA 4.0",
      "hub.license.CC0 1.0": "CC0 1.0",
      "hub.license.all-rights-reserved": "Усе правы абаронены",
      "hub.fork": "Кланаваць у бібліятэку",
      "hub.fork.done": "Клон захаваны: {name}",
      "hub.unpublished": "Файл зняты з публікацыі",
      "hub.folder.publishHint": "Публікуюцца асобныя файлы",
      "hub.views": "Публікацый",
      "hub.showcaseHint": "Адкрытыя сканы ўсіх аўтараў. Спампоўка і кланаванне залежаць ад налад аўтара.",
      "hub.claim.done": "Файл захаваны ў асабістую бібліятэку",
      "hub.profile.title": "Акадэмічны профіль",
      "hub.profile.orcid": "ORCID",
      "hub.profile.affiliation": "Арганізацыя",
      "hub.profile.interests": "Навуковыя цікавасці",
      "hub.profile.public": "Паказваць публічную старонку профілю",
      "hub.profile.verified": "Пацверджаны даследчык",
      "hub.profile.notVerified": "Дадайце ORCID, каб атрымаць адзнаку",
      "cmd.workspaces": "Змяніць прастору",
      "cmd.activity": "Мае заданні і актыўнасць",
      "account.tab.profile": "Профіль",
      "account.tab.library": "Бібліятэка",
      "account.tab.classes": "Класы",
      "account.tab.marks": "Паметкі",
      "account.tab.audit": "Логі акаўнтаў",
      "account.empty.audit": "Логаў пакуль няма",
      "account.tab.notifications": "Апавяшчэнні",
      "account.tab.assignments": "Заданні",
      "account.tab.announcements": "Аб'явы",
      "account.tab.progress": "Прагрэс",
      "account.guest.title": "Акаўнт патрэбны для бібліятэкі і класаў",
      "account.guest.body": "Без уваходу прагляд і апрацоўка працуюць як раней. Акаўнт захоўвае файлы ў асабістую бібліятэку, выбранне і паметкі выкладчыка.",
      "account.local": "Даныя захоўваюцца на гэтым камп'ютары, у папцы data.",
      "account.stats.files": "Файлаў",
      "account.stats.favorites": "У выбранім",
      "account.stats.classes": "Класаў",
      "account.bio": "Аб сабе",
      "account.group": "Група",
      "account.avatarColor": "Колер аватара",
      "account.avatar": "Аватар",
      "account.avatar.upload": "Загруззіць фота",
      "account.avatar.remove": "Выдаліць",
      "account.avatar.tooBig": "Файл большы за 400 КБ — выберыце драбнейшае відарыса",
      "account.avatar.bad": "Не ўдалося прачытаць відарыс — выберыце JPEG або PNG",
      "account.locale": "Мова",
      "account.role.assistant": "Асістэнт",
      "account.role.observer": "Назіральнік",
      "account.role.admin": "Адміністратар",
      "account.saveCurrent": "Захаваць у бібліятэку",
      "account.saved": "Файл «{name}» захаваны ў бібліятэку",
      "account.saveFailed": "Не ўдалося захаваць файл",
      "account.open": "Адкрыць",
      "account.delete": "Выдаліць",
      "account.favorite": "У выбранне",
      "account.unfavorite": "Прыбраць з выбрання",
      "account.public": "Агульны",
      "account.folderPrivate": "Асабістая папка",
      "account.makePublic": "Зрабіць агульным",
      "account.makePrivate": "Зрабіць асабістым",
      "account.shareTo": "У клас",
      "account.share": "Падзяліцца",
      "account.scope.mine": "Мае файлы",
      "account.scope.favorites": "Выбранне",
      "account.scope.public": "Агульныя",
      "account.empty.library": "Бібліятэка пустая. Адкрыйце .spm і захавайце яго сюды.",
      "account.empty.classes": "Пакуль няма класаў. Выкладчык стварае клас, студэнты ўваходзяць па кодзе.",
      "account.empty.marks": "У гэтага файла яшчэ няма паметак.",
      "account.currentFile": "Бягучы файл",
      "account.noFile": "Спачатку адкрыйце файл з бібліятэкі",
      "account.loginRequired": "Увайдзіце ў акаўнт",
      "account.error": "Памылка акаўнта",
      "account.owner": "уладальнік",
      "account.you": "вы",
      "account.profileSaved": "Профіль абноўлены",
      "account.registration": "Новы акаўнт",
      "account.haveAccount": "Ужо ёсць акаўнт? Увайсці",
      "account.noAccount": "Няма акаўнта? Зарэгістравацца",
      "account.copyCode": "Скапіраваць код",
      "account.copied": "Код скапіраваны",
      "class.create": "Новы клас",
      "class.name": "Назва",
      "class.subject": "Прадмет",
      "class.kind.educational": "Вучэбная",
      "class.kind.research": "Даследчая",
      "class.join": "Увайсці па кодзе",
      "class.code": "Код класа",
      "class.createBtn": "Стварыць клас",
      "class.joinBtn": "Далучыцца",
      "class.members": "Удзельнікаў",
      "class.files": "Файлаў",
      "class.delete": "Выдаліць клас",
      "class.deleteConfirm": "Выдаліць клас «{name}»? Файлы бібліятэкі застануцца.",
      "class.removeMember": "Прыбраць",
      "class.owner": "Выкладчык",
      "class.emptyFiles": "У класе пакуль няма файлаў",
      "class.shareHint": "Выкладчык дадае файлы са сваёй бібліятэкі.",
      "class.joined": "Вы ўвайшлі ў клас «{name}»",
      "class.log": "Журнал змен",
      "class.logEmpty": "Запісаў пакуль няма",
      "audit.class.create": "створаны клас",
      "audit.class.update": "клас зменены",
      "audit.class.archive": "клас у архіве",
      "audit.class.unarchive": "клас вернуты з архіва",
      "audit.class.join": "уваход у клас",
      "audit.class.add_file": "файл дададзены ў клас",
      "audit.class.remove_file": "файл прыбраны з класа",
      "audit.class.add_staff": "дададзены выкладчык",
      "audit.class.remove_staff": "выкладчык прыбраны",
      "audit.class.remove_member": "ўдзельнік выдалены",
      "audit.class.delete": "клас выдалены",
      "audit.class.regenerate_code": "код класа абноўлены",
      "audit.group.create": "створана група",
      "audit.group.delete": "група выдалена",
      "audit.group.add_member": "удзельнік дададзены ў групу",
      "audit.group.remove_member": "удзельнік прыбраны з групы",
      "audit.assignment.create": "заданне створана",
      "audit.assignment.update": "заданне зменена",
      "audit.assignment.delete": "заданне выдалена",
      "audit.submission.create": "праца здадзена",
      "audit.submission.grade": "праца ацэнена",
      "audit.submission.comment": "каментар да працы",
      "audit.announcement.create": "аб'ява апублікавана",
      "audit.announcement.delete": "аб'ява выдалена",
      "audit.account.delete": "акаўнт выдалены",
      "audit.password.change": "пароль зменены",
      "audit.2fa.enable": "2FA уключана",
      "audit.2fa.disable": "2FA выключана",
      "audit.2fa.recovery_used": "выкарыстаны рэзервовы код",
      "class.created": "Клас «{name}» створаны, код {code}",
      "class.addFile": "Дадаць файл у клас",
      "class.pickFile": "Выберыце файл з бібліятэкі",
      "class.back": "Да спісу класаў",
      "class.students": "Студэнтаў",
      "class.myClasses": "Мае класы",
      "class.details": "Падрабязней",
      "marks.new": "Новая паметка",
      "marks.field.title": "Кароткі загаловак",
      "marks.field.body": "Тлумачэнне для студэнтаў",
      "marks.titlePlaceholder": "Напрыклад: пора ў плёнцы",
      "marks.bodyPlaceholder": "Што бачна ў гэтай кропцы і на што глядзець",
      "marks.point": "Кропка {col} × {row} px",
      "marks.area": "Вобласць {w} × {h} px, цэнтр {col} × {row}",
      "marks.none": "Няма паметак",
      "marks.add": "Паставіць паметку на карце",
      "marks.hint": "Уключыце інструмент і націсніце на 2D-карце — кропка; працягніце рамку — паметка на вобласць.",
      "marks.teacherOnly": "Паметкі пакідае выкладчык",
      "marks.saved": "Паметка захавана",
      "marks.delete": "Выдаліць паметку",
      "marks.by": "Аўтар: {name}",
      "marks.noBody": "Выкладчык не пакінуў тлумачэння.",
      "marks.openFile": "Адкрыйце файл з бібліятэкі, каб убачыць паметкі",
      "marks.marker": "Паметка {n}",
      "card.params": "Параметры ISO",
      "metric.params": "Параметры",
      "params.open": "Параметры шурпатасці",
      "params.run": "Палічыць па ўсім скане",
      "params.name": "Параметр",
      "params.value": "Значэнне",
      "params.hint": "Выдзеліце вобласць інструментам Ra / Rq — тут з'явяцца Ra, Rq, Rz, Rt, Rsk, Rku, Sdr.",
      "params.empty": "Няма даных для разліку",
      "params.whole": "Увесь скан",
      "params.selection": "Выдзеленая вобласць",
      "params.hint.ra": "Ra — сярэдняе абсалютнае адхіленне профілю ад сярэдняй лініі.",
      "params.hint.rq": "Rq — сярэдняквадратычнае адхіленне; адчувальнейшае за Ra да высокіх пікаў.",
      "params.hint.rz": "Rz — сярэдняя вышыня няроўнасцей па пяці ўчастках (ISO 4287).",
      "params.hint.rt": "Rt — поўная вышыня профілю ад самага нізкага да самага высокага піка.",
      "params.hint.rsk": "Rsk — асіметрыя: < 0 западзіны, > 0 пікі.",
      "params.hint.rku": "Rku — вастрыня вяршынь: 3 для нармальнага профілю, больш — вострыя пікі.",
      "params.hint.sdr": "Sdr — прырашчэнне плошчы паверхні, % (ISO 25178).",
      "itab.view": "Выгляд",
      "itab.tools": "Аналіз",
      "itab.data": "Даныя",
      "dock.title": "Даныя",
      "stage.tag": "Сцэна",
      "stage.drop": "Адпусціце, каб адкрыць",
      "stage.keys": "ЛКМ — вярчэнне · Shift — панарама · кола — маштаб",
      "rail.cut": "Разрэз",
      "rail.roughness": "Ra / Rq",
      "rail.distance": "Даўжыня",
      "rail.reset": "Скінуць разрэз",
      "view.3d": "Толькі 3D (1)",
      "view.2d": "Толькі 2D (2)",
      "view.split": "3D і 2D (3)",
      "view.resetProps": "Скінуць прапорцыі 1:1",
      "view.zoomReset": "Скінуць маштаб 2D (0)",
      "view.zoomIn": "Павялічыць 2D",
      "view.zoomOut": "Паменшыць 2D",
      "tool.annotate": "Паметка",
      "hint.annotate": "Клік — кропка, працяжка — вобласць паметкі",
      "status.annotateOn": "Рэжым паметкі: клік — кропка, працяжка — вобласць",
      "field.version": "Версія",
      "settings.hint": "Восі, сетка і дэталізацыя жывуць у інспектары, ва ўкладцы «Выгляд» — налада не дублюецца.",
      "action.save": "Захаваць",
      "action.cancel": "Адмена",
      "status.paramsDone": "Параметры ISO палічаны",
      "cmd.undo": "Апрацоўка: адмяніць крок",
      "cmd.params": "Параметры ISO па ўсім скане",
      "cmd.zoomReset": "Скінуць маштаб 2D",
      "cmd.save": "Захаваць файл у бібліятэку",
      "cmd.account": "Асабісты кабінет",
      "cmd.library": "Бібліятэка файлаў",
      "account.lastSeen": "Быў(-ла) у сетцы",
      "account.status.active": "Актыўны",
      "account.status.disabled": "Адключаны",
      "announcement.create": "Апублікаваць аб'яву",
      "announcement.pinned": "Замацавана",
      "announcement.title": "Аб'ява",
      "assignment.close": "Закрыць",
      "assignment.create": "Стварыць заданне",
      "assignment.draft": "Чарнавік",
      "assignment.graded": "Ацэнена",
      "assignment.published": "Апублікавана",
      "assignment.closed": "Закрыта",
      "assignment.grade": "Ацаніць",
      "assignment.needsRevision": "Патрабуе дапрацоўкі",
      "assignment.notStarted": "Не пачата",
      "assignment.overdue": "Прагэрмінавана",
      "assignment.publish": "Апублікаваць",
      "assignment.returned": "На дапрацоўку",
      "assignment.submit": "Здаць",
      "assignment.submitted": "Здадзена",
      "assignment.title": "Заданне",
      "class.addStaff": "Дадаць выкладчыка",
      "class.announcements": "Аб'явы",
      "class.archive": "Архіваваць",
      "class.assignments": "Заданні",
      "class.color": "Колер",
      "class.createGroup": "Стварыць групу",
      "class.desc": "Апісанне",
      "class.ends": "Заканчэнне",
      "class.exportCsv": "Экспарт CSV",
      "class.groups": "Групы",
      "class.progress": "Прагрэс",
      "class.regenerateCode": "Новы код",
      "class.semester": "Семестр",
      "class.settings": "Налады",
      "class.staff": "Выкладчыкі",
      "class.starts": "Пачатак",
      "class.unarchive": "Разархіваваць",
      "notification.empty": "Няма апавяшчэнняў",
      "notification.readAll": "Прачытаць усе",
      "notification.title": "Апавяшчэнні",
      "progress.grade": "Ацэнка",
      "progress.status": "Статус",
      "status.created": "Створана",
      "view.aspect": "Маштаб X·Y",
      "account.tab.published": "Файлы",
      "account.publishedHint": "Тут вашыя апублікаваныя файлы і папкі. Публікацыя — «вока» каля файла або папкі; новыя файлы ў апублікаванай папцы бачныя ўсім.",
      "account.empty.published": "Вы яшчэ нічога не апублікавалі. Адкрыйце бібліятэку і націсніце «вока» каля файла.",
      "marks.edit": "Змяніць",
      "marks.updated": "Паметка абноўлена",
      "marks.deleted": "Паметка выдалена",
      "marks.deleteConfirm": "Выдаліць паметку «{title}»?",
      "analysis.title": "ІІ-аналіз клетак",
      "analysis.subtitle": "Нейрасетка вылучае контуры ўсіх клетак і разбірае кожную",
      "analysis.height": "Канал вышыні",
      "analysis.second": "Другі канал",
      "analysis.none": "без другога канала",
      "analysis.run": "Знайсці клеткі",
      "analysis.export": "Экспарт CSV",
      "analysis.exportGeo": "Экспарт GeoJSON",
      "analysis.deleteCell": "Выдаліць клетку",
      "analysis.undoDelete": "Адмяніць выдаленне",
      "analysis.deleted": "Клетка выдалена з разбору",
      "analysis.running": "Аналіз выявы…",
      "analysis.done": "Гатова",
      "analysis.failed": "Аналіз не ўдаўся",
      "analysis.empty": "Адкрыйце .spm — тады можна шукаць межы клетак.",
      "analysis.noCells": "Клетак не знойдзена: паспрабуйце іншы канал вышыні.",
      "analysis.summary": "Клетак: {cells} · жывых {alive} · мёртвых {dead}",
      "analysis.meanArea": "сярэдняя плошча {area} мкм²",
      "analysis.monolayer": "манаслой",
      "analysis.isolated": "ізаляваныя клеткі",
      "analysis.cells": "Клеткі на здымку",
      "analysis.points": "Цікавыя пункты",
      "analysis.rules": "Чаму так",
      "analysis.features": "Асаблівасці",
      "analysis.param.area": "Плошча",
      "analysis.param.axes": "Восі",
      "analysis.param.aspect": "Падаўжэнне",
      "analysis.param.circularity": "Акругласць",
      "analysis.param.solidity": "Цэласнасць",
      "analysis.param.height": "Вышыня",
      "analysis.param.volume": "Аб'ём",
      "analysis.param.fibers": "Валакна",
      "analysis.param.protrusions": "Выпячванні",
      "analysis.param.confidence": "Упэўненасць",
      "analysis.param.core": "Ядро",
      "analysis.param.spread": "Распластанасць",
      "report.title": "Поўны справаздача ІІ",
      "report.reference": "Артыкул пра гэтую клетку",
      "rail.cells": "Клеткі",
      "analysis.alive": "жывая",
      "analysis.dead": "мёртвая",
      "analysis.field.cell": "Клетка",
      "analysis.field.viability": "Жывая/мёртвая",
      "analysis.field.layer": "Слой",
      "analysis.field.cytoskeleton": "Цытаскелет",
      "analysis.field.confidence": "Упэўненасць",
      "analysis.fibersParallel": "паралельныя валакна ({value}, {angle}°)",
      "analysis.fibersDisordered": "разбэшчаныя валакна ({value})",
      "analysis.hint": "Клік па клетцы на карце або ў спісе — яе разбор.",
      "analysis.warning.smallScan": "Скан малы (менш за 300 px): нейрасетка можа не знайсці клетак. Выкарыстайце большы скан або іншы канал.",
      "cmd.analysis": "ІІ-аналіз клетак",
      "library.title": "Бібліятэка",
      "library.subtitle": "Файлы на серверы: адкрыць і апублікаваць",
      "library.search": "Пошук па імені",
      "library.sort.date": "Спачатку новыя",
      "library.sort.name": "Па імені",
      "library.sort.size": "Па памеры",
      "library.add": "Дадаць файл",
      "library.local": "Лакальная папка",
      "library.saveFolder": "Захаваць папку",
      "library.saving": "Захаванне {done}/{total}: {name}",
      "library.folderAdded": "Папка захавана: файлаў {n}",
      "library.folderRoot": "Усе файлы",
      "library.folderSub": "Папкі",
      "library.folderEmpty": "У гэтай папцы няма .spm",
      "library.folderFiles": "{n} файлаў",
      "library.foldersMenu": "Папкі",
      "library.allFiles": "Усе файлы",
      "library.subfolders": "падпапак: {n}",
      "library.folderPublish": "Апублікаваць папку",
      "library.folderUnpublish": "Зняць папку з публікацыі",
      "library.folderPublished": "Папка «{name}» апублікавана",
      "library.folderUnpublished": "Папка «{name}» больш не апублікавана",
      "library.empty": "Бібліятэка пустая — дадайце файл .spm",
      "library.notFound": "Нічога не знойдзена",
      "library.count": "Файлаў: {n}",
      "library.loading": "Загрузка бібліятэкі…",
      "library.uploading": "Загрузка {done}/{total}: {name}",
      "library.added": "Дададзена файлаў: {n}",
      "library.onlySpm": "Выберыце файлы .spm",
      "library.publish": "Апублікаваць",
      "library.unpublish": "Зняць з публікацыі",
      "library.published": "Файл «{name}» апублікаваны",
      "library.unpublished": "Файл «{name}» больш не апублікаваны",
      "library.publishedBadge": "Апублікаваны",
      "library.deleteConfirm": "Выдаліць «{name}» з бібліятэкі?",
      "library.deleted": "Файл «{name}» выдалены",
      "library.footerHint": "Кнопка з вокам публікуе файл — яго ўбачаць іншыя карыстальнікі.",
      "library.authRequired": "Увайдзіце, каб адкрыць бібліятэку"
    },
    en: {
      "account.title": "Account",
      "a11y.skipToScene": "Skip to scene",
      "a11y.tools": "Tools",
      "a11y.scene": "3D/2D scene",
      "a11y.map": "2D channel map",
      "a11y.quickstart": "Quick start",
      "a11y.inspector": "Data and properties",
      "a11y.docSections": "Documentation sections",
      "a11y.helpSections": "Help sections",
      "account.subtitle": "Library, classes and teacher notes",
      "account.signin": "Sign in",
      "account.signup": "Sign up",
      "account.email": "Email",
      "account.password": "Password",
      "account.name": "First name",
      "account.surname": "Surname",
      "account.role": "Role",
      "account.role.student": "Student",
      "account.role.teacher": "Teacher",
      "account.role.hint": "Teachers create classes and leave notes on points.",
      "account.login": "Sign in",
      "account.register": "Create account",
      "account.logout": "Sign out",
      "account.password.change": "Change password",
      "account.password.old": "Current password",
      "account.password.new": "New password",
      "account.password.btn": "Change",
      "account.password.changed": "Password changed",
      "account.delete.title": "Delete account",
      "account.delete.btn": "Delete permanently",
      "account.delete.confirm": "Delete account and all data? This cannot be undone.",
      "account.delete.done": "Account deleted",
      "account.delete.hint": "All library files, classes and account data will be removed.",
      "account.sessions.title": "Active sessions",
      "account.sessions.revokeOthers": "End others",
      "account.sessions.revoked": "Other sessions ended",
      "account.sessions.unknown": "Unknown device",
      "account.sessions.empty": "No active sessions",
      "account.sessions.seen": "active",
      "account.sessions.current": "current",
      "account.2fa.title": "Two-factor authentication",
      "account.2fa.enabled": "Enabled",
      "account.2fa.disabled": "Disabled",
      "account.2fa.enable": "Enable",
      "account.2fa.verify": "Verify",
      "account.2fa.disable": "Disable",
      "account.2fa.secret": "Secret",
      "account.2fa.code": "2FA code",
      "account.2fa.verified": "2FA enabled",
      "account.2fa.disabledOk": "2FA disabled",
      "account.2fa.recovery": "Recovery codes",
      "account.2fa.recoveryHint": "Store these codes safely. Each can be used once.",
      "account.2fa.regen": "New recovery codes",
      "account.2fa.regenOk": "Recovery codes regenerated",
      "account.2fa.hideCodes": "Hide codes",
      "account.2fa.qrHint": "A QR code needs internet — enter the secret manually.",
      "account.tab.activity": "Activity",
      "activity.tasks": "My tasks",
      "activity.notifications": "Notifications",
      "activity.noTasks": "No active tasks.",
      "activity.noNotifications": "No notifications.",
      "activity.deadline": "due {date}",
      "workspace.switch": "Switch workspace",
      "workspace.personal": "Personal sandbox",
      "workspace.labs": "My labs",
      "workspace.courses": "Courses",
      "workspace.empty": "No workspaces available.",
      "workspace.role.owner": "Owner",
      "workspace.role.co_teacher": "Teacher",
      "workspace.role.assistant": "Assistant",
      "workspace.role.student": "Member",
      "workspace.role.guest": "Guest",
      "workspace.public": "Public repository",
      "hub.invite.title": "Invitations",
      "hub.invite.email": "Member email",
      "hub.invite.days": "Valid for, days",
      "hub.invite.create": "Create invitation",
      "hub.invite.created": "Link for {email}:",
      "hub.join.placeholder": "Class code or invitation token",
      "hub.role.owner": "Owner",
      "hub.role.researcher": "Researcher",
      "hub.role.viewer": "Viewer",
      "hub.role.instructor": "Instructor",
      "hub.role.student": "Student",
      "hub.publish.title": "Publish to repository",
      "hub.publish.hint": "A file does not become public without a data passport. Fill the fields and choose what others may do.",
      "hub.publish.materialHint": "For example: Langmuir–Blodgett film",
      "hub.publish.probeHint": "For example: RTESPA-150, 6 N/m",
      "hub.publish.raw": "Allow raw file download",
      "hub.publish.fork": "Allow cloning with processing layers",
      "hub.publish.comments": "Allow spatial pins",
      "hub.publish.submit": "Publish",
      "hub.publish.done": "File published",
      "hub.publish.field.title": "Title",
      "hub.publish.field.description": "Sample description",
      "hub.publish.field.material": "Material",
      "hub.publish.field.medium": "Scan medium",
      "hub.publish.field.probe": "Probe type",
      "hub.publish.field.license": "License",
      "hub.medium.air": "Air",
      "hub.medium.liquid": "Liquid",
      "hub.medium.vacuum": "Vacuum",
      "hub.license.CC BY 4.0": "CC BY 4.0",
      "hub.license.CC BY-NC 4.0": "CC BY-NC 4.0",
      "hub.license.CC BY-SA 4.0": "CC BY-SA 4.0",
      "hub.license.CC0 1.0": "CC0 1.0",
      "hub.license.all-rights-reserved": "All rights reserved",
      "hub.fork": "Clone to library",
      "hub.fork.done": "Clone saved: {name}",
      "hub.unpublished": "File removed from repository",
      "hub.folder.publishHint": "Files are published one by one",
      "hub.views": "Publications",
      "hub.showcaseHint": "Open scans by all authors. Download and cloning depend on the author settings.",
      "hub.claim.done": "File saved to your library",
      "hub.profile.title": "Academic profile",
      "hub.profile.orcid": "ORCID",
      "hub.profile.affiliation": "Affiliation",
      "hub.profile.interests": "Research interests",
      "hub.profile.public": "Show public profile page",
      "hub.profile.verified": "Verified researcher",
      "hub.profile.notVerified": "Add ORCID to get the badge",
      "cmd.workspaces": "Switch workspace",
      "cmd.activity": "My tasks and activity",
      "account.tab.profile": "Profile",
      "account.tab.library": "Library",
      "account.tab.classes": "Classes",
      "account.tab.marks": "Notes",
      "account.tab.audit": "Account logs",
      "account.empty.audit": "No logs yet",
      "account.tab.notifications": "Notifications",
      "account.tab.assignments": "Assignments",
      "account.tab.announcements": "Announcements",
      "account.tab.progress": "Progress",
      "account.guest.title": "An account is needed for the library and classes",
      "account.guest.body": "Viewing and processing work without signing in. An account saves files to your library, favourites and teacher notes.",
      "account.local": "Data is stored on this computer, in the data folder.",
      "account.stats.files": "Files",
      "account.stats.favorites": "Favourites",
      "account.stats.classes": "Classes",
      "account.bio": "Bio",
      "account.group": "Group",
      "account.avatarColor": "Avatar color",
      "account.avatar": "Avatar",
      "account.avatar.upload": "Upload photo",
      "account.avatar.remove": "Remove",
      "account.avatar.tooBig": "The file is larger than 400 KB — choose a smaller image",
      "account.avatar.bad": "Could not read the image — choose a JPEG or PNG file",
      "account.locale": "Language",
      "account.role.assistant": "Assistant",
      "account.role.observer": "Observer",
      "account.role.admin": "Admin",
      "account.saveCurrent": "Save to library",
      "account.saved": "“{name}” saved to the library",
      "account.saveFailed": "Could not save the file",
      "account.open": "Open",
      "account.delete": "Delete",
      "account.favorite": "Add to favourites",
      "account.unfavorite": "Remove from favourites",
      "account.public": "Shared",
      "account.folderPrivate": "Private folder",
      "account.makePublic": "Make shared",
      "account.makePrivate": "Make private",
      "account.shareTo": "To class",
      "account.share": "Share",
      "account.scope.mine": "My files",
      "account.scope.favorites": "Favourites",
      "account.scope.public": "Shared",
      "account.empty.library": "The library is empty. Open a .spm and save it here.",
      "account.empty.classes": "No classes yet. A teacher creates a class, students join by code.",
      "account.empty.marks": "This file has no notes yet.",
      "account.currentFile": "Current file",
      "account.noFile": "Open a file from the library first",
      "account.loginRequired": "Sign in to your account",
      "account.error": "Account error",
      "account.owner": "owner",
      "account.you": "you",
      "account.profileSaved": "Profile updated",
      "account.registration": "New account",
      "account.haveAccount": "Already have an account? Sign in",
      "account.noAccount": "No account? Sign up",
      "account.copyCode": "Copy code",
      "account.copied": "Code copied",
      "class.create": "New class",
      "class.name": "Name",
      "class.subject": "Subject",
      "class.kind.educational": "Educational",
      "class.kind.research": "Research",
      "class.join": "Join by code",
      "class.code": "Class code",
      "class.createBtn": "Create class",
      "class.joinBtn": "Join",
      "class.members": "Members",
      "class.files": "Files",
      "class.delete": "Delete class",
      "class.deleteConfirm": "Delete “{name}”? Library files stay.",
      "class.removeMember": "Remove",
      "class.owner": "Teacher",
      "class.emptyFiles": "No files in this class yet",
      "class.shareHint": "A teacher adds files from their library.",
      "class.joined": "You joined “{name}”",
      "class.log": "Change log",
      "class.logEmpty": "No entries yet",
      "audit.class.create": "class created",
      "audit.class.update": "class updated",
      "audit.class.archive": "class archived",
      "audit.class.unarchive": "class restored",
      "audit.class.join": "joined class",
      "audit.class.add_file": "file added to class",
      "audit.class.remove_file": "file removed from class",
      "audit.class.add_staff": "teacher added",
      "audit.class.remove_staff": "teacher removed",
      "audit.class.remove_member": "member removed",
      "audit.class.delete": "class deleted",
      "audit.class.regenerate_code": "class code renewed",
      "audit.group.create": "group created",
      "audit.group.delete": "group deleted",
      "audit.group.add_member": "member added to group",
      "audit.group.remove_member": "member removed from group",
      "audit.assignment.create": "assignment created",
      "audit.assignment.update": "assignment updated",
      "audit.assignment.delete": "assignment deleted",
      "audit.submission.create": "work submitted",
      "audit.submission.grade": "work graded",
      "audit.submission.comment": "comment on work",
      "audit.announcement.create": "announcement published",
      "audit.announcement.delete": "announcement deleted",
      "audit.account.delete": "account deleted",
      "audit.password.change": "password changed",
      "audit.2fa.enable": "2FA enabled",
      "audit.2fa.disable": "2FA disabled",
      "audit.2fa.recovery_used": "recovery code used",
      "class.created": "Class “{name}” created, code {code}",
      "class.addFile": "Add file to class",
      "class.pickFile": "Pick a library file",
      "class.back": "Back to classes",
      "class.students": "Students",
      "class.myClasses": "My classes",
      "class.details": "Details",
      "marks.new": "New note",
      "marks.field.title": "Short title",
      "marks.field.body": "Explanation for students",
      "marks.titlePlaceholder": "e.g. pore in the film",
      "marks.bodyPlaceholder": "What is visible at this point and what to look at",
      "marks.point": "Point {col} × {row} px",
      "marks.area": "Area {w} × {h} px, centre {col} × {row}",
      "marks.none": "No notes",
      "marks.add": "Place a note on the map",
      "marks.hint": "Enable the tool and click the 2D map for a point, or drag a box to annotate an area.",
      "marks.teacherOnly": "Notes are left by a teacher",
      "marks.saved": "Note saved",
      "marks.delete": "Delete note",
      "marks.by": "Author: {name}",
      "marks.noBody": "The teacher left no note.",
      "marks.openFile": "Open a library file to see its notes",
      "marks.marker": "Note {n}",
      "card.params": "ISO parameters",
      "metric.params": "Parameters",
      "params.open": "Roughness parameters",
      "params.run": "Compute over the whole scan",
      "params.name": "Parameter",
      "params.value": "Value",
      "params.hint": "Select an area with the Ra / Rq tool — Ra, Rq, Rz, Rt, Rsk, Rku and Sdr appear here.",
      "params.empty": "No data to compute",
      "params.whole": "Whole scan",
      "params.selection": "Selected area",
      "params.hint.ra": "Ra — mean absolute deviation of the profile from the mean line.",
      "params.hint.rq": "Rq — RMS deviation; more sensitive to high peaks than Ra.",
      "params.hint.rz": "Rz — mean roughness height over five sampling lengths (ISO 4287).",
      "params.hint.rt": "Rt — total profile height from the lowest valley to the highest peak.",
      "params.hint.rsk": "Rsk — skewness: < 0 valleys, > 0 peaks.",
      "params.hint.rku": "Rku — kurtosis: 3 for a normal profile, higher means sharp peaks.",
      "params.hint.sdr": "Sdr — developed interfacial area ratio, % (ISO 25178).",
      "itab.view": "View",
      "itab.tools": "Analysis",
      "itab.data": "Data",
      "dock.title": "Data",
      "stage.tag": "Scene",
      "stage.drop": "Drop to open",
      "stage.keys": "Drag — rotate · Shift — pan · Wheel — zoom",
      "rail.cut": "Cut",
      "rail.roughness": "Ra / Rq",
      "rail.distance": "Length",
      "rail.reset": "Reset cut",
      "view.3d": "3D only (1)",
      "view.2d": "2D only (2)",
      "view.split": "3D and 2D (3)",
      "view.resetProps": "Reset proportions 1:1",
      "view.zoomReset": "Reset 2D zoom (0)",
      "view.zoomIn": "Zoom in 2D",
      "view.zoomOut": "Zoom out 2D",
      "tool.annotate": "Note",
      "hint.annotate": "Click for a point, drag for an area note",
      "status.annotateOn": "Note mode: click for a point, drag for an area",
      "field.version": "Version",
      "settings.hint": "Axes, grid and detail live in the inspector’s View tab — settings are not duplicated.",
      "action.save": "Save",
      "action.cancel": "Cancel",
      "status.paramsDone": "ISO parameters computed",
      "cmd.undo": "Processing: undo step",
      "cmd.params": "ISO parameters over the whole scan",
      "cmd.zoomReset": "Reset 2D zoom",
      "cmd.save": "Save file to library",
      "cmd.account": "Account",
      "cmd.library": "File library",
      "account.lastSeen": "Last seen",
      "account.status.active": "Active",
      "account.status.disabled": "Disabled",
      "announcement.create": "Publish announcement",
      "announcement.pinned": "Pinned",
      "announcement.title": "Announcement",
      "assignment.close": "Close",
      "assignment.create": "Create assignment",
      "assignment.draft": "Draft",
      "assignment.graded": "Graded",
      "assignment.published": "Published",
      "assignment.closed": "Closed",
      "assignment.grade": "Grade",
      "assignment.needsRevision": "Needs revision",
      "assignment.notStarted": "Not started",
      "assignment.overdue": "Overdue",
      "assignment.publish": "Publish",
      "assignment.returned": "Returned",
      "assignment.submit": "Submit",
      "assignment.submitted": "Submitted",
      "assignment.title": "Assignment",
      "class.addStaff": "Add teacher",
      "class.announcements": "Announcements",
      "class.archive": "Archive",
      "class.assignments": "Assignments",
      "class.color": "Color",
      "class.createGroup": "Create group",
      "class.desc": "Description",
      "class.ends": "Ends",
      "class.exportCsv": "Export CSV",
      "class.groups": "Groups",
      "class.progress": "Progress",
      "class.regenerateCode": "New code",
      "class.semester": "Semester",
      "class.settings": "Settings",
      "class.staff": "Teachers",
      "class.starts": "Starts",
      "class.unarchive": "Unarchive",
      "notification.empty": "No notifications",
      "notification.readAll": "Mark all as read",
      "notification.title": "Notifications",
      "progress.grade": "Grade",
      "progress.status": "Status",
      "status.created": "Created",
      "view.aspect": "X·Y scale",
      "account.tab.published": "Files",
      "account.publishedHint": "Your published files and folders live here. Use the eye next to a file or folder to publish; new files in a published folder are visible to everyone.",
      "account.empty.published": "Nothing published yet. Open the library and press the eye next to a file.",
      "marks.edit": "Edit",
      "marks.updated": "Mark updated",
      "marks.deleted": "Mark deleted",
      "marks.deleteConfirm": "Delete the mark “{title}”?",
      "analysis.title": "AI cell analysis",
      "analysis.subtitle": "The neural net outlines every cell and explains each one",
      "analysis.height": "Height channel",
      "analysis.second": "Second channel",
      "analysis.none": "no second channel",
      "analysis.run": "Find cells",
      "analysis.export": "Export CSV",
      "analysis.exportGeo": "Export GeoJSON",
      "analysis.deleteCell": "Delete cell",
      "analysis.undoDelete": "Undo delete",
      "analysis.deleted": "Cell removed from analysis",
      "analysis.running": "Analysing image…",
      "analysis.done": "Done",
      "analysis.failed": "Analysis failed",
      "analysis.empty": "Open a .spm file to search for cell boundaries.",
      "analysis.noCells": "No cells found: try another height channel.",
      "analysis.summary": "Cells: {cells} · alive {alive} · dead {dead}",
      "analysis.meanArea": "mean area {area} µm²",
      "analysis.monolayer": "monolayer",
      "analysis.isolated": "isolated cells",
      "analysis.cells": "Cells in the image",
      "analysis.points": "Key points",
      "analysis.rules": "Why",
      "analysis.features": "Features",
      "analysis.param.area": "Area",
      "analysis.param.axes": "Axes",
      "analysis.param.aspect": "Aspect",
      "analysis.param.circularity": "Circularity",
      "analysis.param.solidity": "Solidity",
      "analysis.param.height": "Height",
      "analysis.param.volume": "Volume",
      "analysis.param.fibers": "Fibres",
      "analysis.param.protrusions": "Protrusions",
      "analysis.param.confidence": "Confidence",
      "analysis.param.core": "Core",
      "analysis.param.spread": "Spreading",
      "report.title": "Full AI report",
      "report.reference": "Article on this cell",
      "rail.cells": "Cells",
      "analysis.alive": "alive",
      "analysis.dead": "dead",
      "analysis.field.cell": "Cell",
      "analysis.field.viability": "Alive/dead",
      "analysis.field.layer": "Layer",
      "analysis.field.cytoskeleton": "Cytoskeleton",
      "analysis.field.confidence": "Confidence",
      "analysis.fibersParallel": "parallel fibres ({value}, {angle}°)",
      "analysis.fibersDisordered": "disordered fibres ({value})",
      "analysis.hint": "Click a cell on the map or in the list to inspect it.",
      "analysis.warning.smallScan": "Scan is small (under 300 px): the neural net may find no cells. Use a larger scan or another channel.",
      "cmd.analysis": "AI cell analysis",
      "library.title": "Library",
      "library.subtitle": "Server files: open and publish",
      "library.search": "Search by name",
      "library.sort.date": "Newest first",
      "library.sort.name": "By name",
      "library.sort.size": "By size",
      "library.add": "Add file",
      "library.local": "Local folder",
      "library.saveFolder": "Save folder",
      "library.saving": "Saving {done}/{total}: {name}",
      "library.folderAdded": "Folder saved: {n} files",
      "library.folderRoot": "All files",
      "library.folderSub": "Folders",
      "library.folderEmpty": "No .spm files in this folder",
      "library.folderFiles": "{n} files",
      "library.foldersMenu": "Folders",
      "library.allFiles": "All files",
      "library.subfolders": "subfolders: {n}",
      "library.folderPublish": "Publish folder",
      "library.folderUnpublish": "Unpublish folder",
      "library.folderPublished": "Folder “{name}” published",
      "library.folderUnpublished": "Folder “{name}” unpublished",
      "library.empty": "The library is empty — add a .spm file",
      "library.notFound": "Nothing found",
      "library.count": "Files: {n}",
      "library.loading": "Loading library…",
      "library.uploading": "Uploading {done}/{total}: {name}",
      "library.added": "Files added: {n}",
      "library.onlySpm": "Choose .spm files",
      "library.publish": "Publish",
      "library.unpublish": "Unpublish",
      "library.published": "“{name}” is published",
      "library.unpublished": "“{name}” is no longer published",
      "library.publishedBadge": "Published",
      "library.deleteConfirm": "Remove “{name}” from the library?",
      "library.deleted": "“{name}” deleted",
      "library.footerHint": "The eye button publishes a file, making it visible to other users.",
      "library.authRequired": "Sign in to open the library"
    }
  };
  DICT = {
    ru: { ...RU, ...EXTRA.ru },
    be: { ...BE, ...EXTRA.be },
    en: { ...EN, ...EXTRA.en }
  };
});

// frontend/js/surface.js
function loadScript(src) {
  return new Promise((resolve, reject) => {
    const existing = document.querySelector(`script[src="${src}"]`);
    if (existing) {
      resolve();
      return;
    }
    const s = document.createElement("script");
    s.src = src;
    s.async = false;
    s.onload = () => resolve();
    s.onerror = () => reject(new Error(`Failed to load ${src}`));
    document.head.appendChild(s);
  });
}
function ensureThree() {
  if (THREE && THREE.OrbitControls)
    return Promise.resolve();
  let chain = Promise.resolve();
  if (!window.THREE) {
    chain = chain.then(() => loadScript("assets/vendor/three/three.min.js"));
  }
  return chain.then(() => {
    if (!window.THREE || !window.THREE.OrbitControls) {
      return loadScript("assets/vendor/three/OrbitControls.js");
    }
  }).then(() => {
    THREE = window.THREE;
    if (!THREE || !THREE.OrbitControls)
      throw new Error("Three.js failed to load");
  });
}

class SurfaceView {
  constructor(container, axesCanvas) {
    this.container = container;
    this.axesCanvas = axesCanvas || null;
    this.scene = new THREE.Scene;
    this.scene.background = null;
    this.camera = new THREE.PerspectiveCamera(45, 1, 0.1, 1e6);
    this.camera.position.set(0, 160, 220);
    this.camera.rotation.order = "YXZ";
    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      preserveDrawingBuffer: true,
      alpha: true
    });
    this.renderer.setClearColor(0, 0);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.localClippingEnabled = true;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(this.renderer.domElement);
    this.controls = new THREE.OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.mouseButtons = {
      LEFT: THREE.MOUSE.ROTATE,
      MIDDLE: THREE.MOUSE.DOLLY,
      RIGHT: THREE.MOUSE.PAN
    };
    this.ambient = new THREE.AmbientLight(16777215, 0.4);
    this.scene.add(this.ambient);
    this.key = new THREE.DirectionalLight(16777215, DEFAULT_LIGHT.intensity);
    this.key.castShadow = true;
    this.key.shadow.mapSize.set(2048, 2048);
    this.key.shadow.bias = -0.0009;
    this.scene.add(this.key);
    this.scene.add(this.key.target);
    this.fill = new THREE.DirectionalLight(14675967, 0.18);
    this.fill.position.set(160, 130, -160);
    this.scene.add(this.fill);
    this.ground = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShadowMaterial({ opacity: 0.3, transparent: true }));
    this.ground.rotation.x = -Math.PI / 2;
    this.ground.position.y = -0.05;
    this.ground.receiveShadow = true;
    this.scene.add(this.ground);
    this.grid = null;
    this.span = 200;
    this.isDark = true;
    this.maxSide = 512;
    this.zFactor = 1;
    this.yScale = 1;
    this.axesMode = "extent";
    this.gridVisible = true;
    this.nmPerPixel = 0;
    this.unit = "nm";
    this.lightSettings = { ...DEFAULT_LIGHT };
    this.mesh = null;
    this.wallMesh = null;
    this.rows = 0;
    this.cols = 0;
    this.min = 0;
    this.max = 1;
    this.heightScale = 1;
    this.step = 1;
    this.gridRows = 0;
    this.gridCols = 0;
    this.sampled = null;
    this.colorValues = null;
    this.colorFn = null;
    this.clipPlane = null;
    this.cutLine = null;
    this.part1Visible = true;
    this.part2Visible = true;
    this.annotations = [];
    this.annotationGroup = new THREE.Group;
    this.scene.add(this.annotationGroup);
    this.markers = [];
    this.selectedMarker = -1;
    this.markerGroup = new THREE.Group;
    this.scene.add(this.markerGroup);
    this.onMarkerClick = null;
    this.accentColors = null;
    this.onAnnotationClick = null;
    this._markClick = null;
    this._onMarkDown = (event) => {
      this._markClick = { x: event.clientX, y: event.clientY };
    };
    this._onMarkUp = (event) => {
      const down = this._markClick;
      this._markClick = null;
      if (!down || this.fly || !this.annotations.length && !this.markers.length)
        return;
      if (Math.hypot(event.clientX - down.x, event.clientY - down.y) > 5)
        return;
      const hit = this._markAt(event);
      if (hit) {
        this.onAnnotationClick?.(hit.object.userData.annotation);
        return;
      }
      const marker = this._pick(event, this.markerGroup)[0];
      if (marker?.object?.userData) {
        this.selectedMarker = marker.object.userData.markerIndex;
        this._rebuildMarkers();
        this.onMarkerClick?.(marker.object.userData.marker, marker.object.userData.markerIndex);
      }
    };
    this._onMarkMove = (event) => {
      const hit = !this.fly && !event.buttons && (this._markAt(event) || this._pick(event, this.markerGroup).length > 0);
      this._setMarkCursor(Boolean(hit));
    };
    this._onMarkLeave = () => this._setMarkCursor(false);
    this.renderer.domElement.addEventListener("pointerdown", this._onMarkDown);
    this.renderer.domElement.addEventListener("pointerup", this._onMarkUp);
    this.renderer.domElement.addEventListener("pointermove", this._onMarkMove);
    this.renderer.domElement.addEventListener("pointerleave", this._onMarkLeave);
    this.fly = false;
    this._flyKeys = new Set;
    this._flyDrag = null;
    this._yaw = 0;
    this._pitch = 0;
    this._clock = new THREE.Clock;
    this._rebuildGrid();
    this._resize();
    new ResizeObserver(() => this._resize()).observe(container);
    this.renderer.setAnimationLoop(() => this._frame());
    this._applyLight();
  }
  _frame() {
    const delta = Math.min(0.1, this._clock.getDelta());
    if (this.fly)
      this._flyStep(delta);
    else
      this.controls.update();
    this.renderer.render(this.scene, this.camera);
    if (this.axesMode !== "off" && this.mesh)
      this.drawAxes();
  }
  _pick(event, group) {
    const rect = this.renderer.domElement.getBoundingClientRect();
    if (!rect.width || !rect.height || !group)
      return [];
    const pointer = new THREE.Vector2((event.clientX - rect.left) / rect.width * 2 - 1, -((event.clientY - rect.top) / rect.height) * 2 + 1);
    const raycaster = new THREE.Raycaster;
    raycaster.setFromCamera(pointer, this.camera);
    const hits = raycaster.intersectObjects(group.children, false);
    hits.sort((a, b) => (b.object.renderOrder || 0) - (a.object.renderOrder || 0) || a.distance - b.distance);
    return hits;
  }
  _markAt(event) {
    const hits = this._pick(event, this.annotationGroup);
    return hits.find((entry) => entry.object?.userData?.annotation) || null;
  }
  _setMarkCursor(active) {
    const next = active ? "pointer" : "";
    const el = this.renderer.domElement;
    if (el.style.cursor !== next)
      el.style.cursor = next;
  }
  _resize() {
    const width = this.container.clientWidth;
    const height = this.container.clientHeight;
    if (!width || !height)
      return;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height, false);
    if (this.axesCanvas)
      this.drawAxes();
  }
  dispose() {
    if (this.mesh) {
      this.scene.remove(this.mesh);
      this.mesh.geometry.dispose();
      this.mesh.material.dispose();
      this.mesh = null;
    }
    this._disposeWall();
  }
  setTheme(isDark) {
    this.isDark = true;
    this._rebuildGrid();
    this._applyLight();
  }
  _rebuildGrid() {
    if (this.grid) {
      this.scene.remove(this.grid);
      this.grid.geometry.dispose();
      this.grid.material.dispose();
    }
    const colors = this.isDark ? [3949105, 2369307] : [9414333, 13358818];
    this.grid = new THREE.GridHelper(this.span * 2.4, 20, colors[0], colors[1]);
    this.grid.position.y = -0.06;
    this.grid.material.transparent = true;
    this.grid.material.opacity = this.isDark ? 0.5 : 0.8;
    this.grid.visible = this.gridVisible;
    this.scene.add(this.grid);
  }
  setLight(partial) {
    this.lightSettings = { ...this.lightSettings, ...partial };
    this._applyLight();
  }
  _applyLight() {
    const { azimuth, elevation, intensity, shadows } = this.lightSettings;
    const radius = Math.max(50, this.span * 1.8);
    const az = THREE.MathUtils.degToRad(azimuth);
    const el = THREE.MathUtils.degToRad(elevation);
    this.key.position.set(radius * Math.cos(el) * Math.cos(az), radius * Math.sin(el), radius * Math.cos(el) * Math.sin(az));
    this.key.intensity = intensity;
    this.ambient.intensity = 0.26 + 0.24 * (1 - Math.min(1, intensity));
    this.renderer.shadowMap.enabled = Boolean(shadows);
    this.key.castShadow = Boolean(shadows);
    this.ground.visible = Boolean(shadows);
    if (this.mesh)
      this.mesh.material.needsUpdate = true;
  }
  setGridVisible(visible) {
    this.gridVisible = Boolean(visible);
    this.grid.visible = this.gridVisible;
  }
  setAxesMode(mode) {
    this.axesMode = ["off", "extent", "ticks"].includes(mode) ? mode : "extent";
    if (this.axesCanvas) {
      const ctx = this.axesCanvas.getContext("2d");
      const rect = this.axesCanvas.getBoundingClientRect();
      ctx.clearRect(0, 0, rect.width, rect.height);
    }
    this.drawAxes();
  }
  setScale(nmPerPixel, unit) {
    this.nmPerPixel = Number.isFinite(nmPerPixel) ? nmPerPixel : 0;
    if (unit)
      this.unit = unit;
  }
  setDetail(side) {
    const next = Math.max(64, Math.min(1024, Math.round(Number(side) || 512)));
    const changed = next !== this.maxSide;
    this.maxSide = next;
    return changed;
  }
  setZScale(factor) {
    this.zFactor = Math.max(0.1, Math.min(6, Number(factor) || 1));
    this._applyHeights();
    if (this.cutLine)
      this.buildWall(this.cutLine);
  }
  setAspect(yScale) {
    this.yScale = Math.max(0.2, Math.min(3, Number(yScale) || 1));
    if (this.mesh) {
      this.mesh.scale.x = this.yScale;
      this.mesh.scale.z = this.yScale;
    }
    if (this.cutLine) {
      const [first, second] = [this.part1Visible, this.part2Visible];
      this.splitData(this.cutLine);
      this.part1Visible = first;
      this.part2Visible = second;
      this._updateClipping();
    }
    this._rebuildAnnotations();
    this.controls.target.set(0, (this.max - this.min) * this.heightScale / 2, 0);
  }
  build(heights, rows, cols, min, max) {
    this.dispose();
    if (heights.length !== rows * cols) {
      throw new Error(t("surface.badLength", { got: heights.length, rows, cols }));
    }
    this.rows = rows;
    this.cols = cols;
    this.min = min;
    this.max = max;
    this.colorValues = heights;
    const step = Math.max(1, Math.ceil(Math.max(rows, cols) / this.maxSide));
    const gridRows = Math.max(2, Math.floor(rows / step));
    const gridCols = Math.max(2, Math.floor(cols / step));
    this.step = step;
    const sampled = new Float32Array(gridRows * gridCols);
    for (let r = 0;r < gridRows; r += 1) {
      const rowStart = r * step;
      const rowEnd = Math.min(rows, rowStart + step);
      for (let c = 0;c < gridCols; c += 1) {
        const colStart = c * step;
        const colEnd = Math.min(cols, colStart + step);
        let sum = 0;
        let count = 0;
        for (let rr = rowStart;rr < rowEnd; rr += 1) {
          const base = rr * cols;
          for (let cc = colStart;cc < colEnd; cc += 1) {
            const v = heights[base + cc];
            if (Number.isFinite(v)) {
              sum += v;
              count += 1;
            }
          }
        }
        sampled[r * gridCols + c] = count > 0 ? sum / count : min;
      }
    }
    this.sampled = sampled;
    this.gridRows = gridRows;
    this.gridCols = gridCols;
    const geometry = new THREE.PlaneGeometry(gridCols - 1, gridRows - 1, gridCols - 1, gridRows - 1);
    geometry.rotateX(-Math.PI / 2);
    const span = Math.max(gridRows, gridCols);
    this.span = span;
    const range = max - min;
    this.heightScale = range > 0 ? span * 0.2 / range : 1;
    geometry.setAttribute("color", new THREE.BufferAttribute(new Float32Array(sampled.length * 3), 3));
    geometry.computeVertexNormals();
    const material = new THREE.MeshPhongMaterial({
      vertexColors: true,
      side: THREE.DoubleSide,
      shininess: 6,
      specular: 725012,
      clippingPlanes: []
    });
    this.mesh = new THREE.Mesh(geometry, material);
    this.mesh.castShadow = true;
    this.mesh.receiveShadow = true;
    this.mesh.scale.x = this.yScale;
    this.mesh.scale.z = this.yScale;
    this.scene.add(this.mesh);
    this._applyHeights();
    geometry.computeBoundingSphere();
    this.grid.scale.setScalar(Math.max(1, span / 400));
    this.ground.scale.set(span * 3, span * 3, 1);
    this.ground.position.y = -0.06;
    const shadowCamera = this.key.shadow.camera;
    shadowCamera.left = -span * 1.1;
    shadowCamera.right = span * 1.1;
    shadowCamera.top = span * 1.1;
    shadowCamera.bottom = -span * 1.1;
    shadowCamera.near = 0.1;
    shadowCamera.far = span * 6;
    shadowCamera.updateProjectionMatrix();
    this._applyLight();
    this.controls.target.set(0, range * this.heightScale / 2, 0);
    const distance = this._fitDistance(span);
    this.camera.near = Math.max(0.1, span / 5000);
    this.camera.far = span * 120;
    this.camera.position.set(distance * 0.75, distance * 0.85, distance * 1);
    this.camera.updateProjectionMatrix();
    this.controls.update();
    this.resetCut();
    this.drawAxes();
    this._rebuildAnnotations();
    this._rebuildMarkers();
  }
  _applyHeights() {
    if (!this.mesh || !this.sampled)
      return;
    const position = this.mesh.geometry.attributes.position;
    const scale = this.heightScale * this.zFactor;
    if (position.count !== this.sampled.length)
      return;
    for (let i = 0;i < this.sampled.length; i += 1) {
      position.setY(i, (this.sampled[i] - this.min) * scale);
    }
    position.needsUpdate = true;
    this.mesh.geometry.computeVertexNormals();
    this.mesh.geometry.computeBoundingSphere();
  }
  recolor(colorValues, colorFn) {
    this.colorFn = colorFn;
    if (colorValues)
      this.colorValues = colorValues;
    if (!this.mesh || !this.sampled)
      return;
    const attr = this.mesh.geometry.attributes.color;
    const step = this.step || 1;
    const { gridRows, gridCols, rows, cols } = this;
    for (let r = 0;r < gridRows; r += 1) {
      const rowStart = r * step;
      const rowEnd = Math.min(rows, rowStart + step);
      for (let c = 0;c < gridCols; c += 1) {
        const colStart = c * step;
        const colEnd = Math.min(cols, colStart + step);
        let sum = 0;
        let count = 0;
        for (let rr = rowStart;rr < rowEnd; rr += 1) {
          const base = rr * cols;
          for (let cc = colStart;cc < colEnd; cc += 1) {
            const v = colorValues ? colorValues[base + cc] : this.sampled[r * gridCols + c];
            if (Number.isFinite(v)) {
              sum += v;
              count += 1;
            }
          }
        }
        const value = count > 0 ? sum / count : this.min;
        const { r: cr, g: cg, b: cb } = colorFn(value);
        attr.setXYZ(r * gridCols + c, cr, cg, cb);
      }
    }
    attr.needsUpdate = true;
    if (this.cutLine)
      this.buildWall(this.cutLine);
  }
  _halfExtents() {
    return {
      halfW: (this.gridCols - 1) / 2 * this.yScale,
      halfH: (this.gridRows - 1) / 2 * this.yScale
    };
  }
  _dataToWorld(col, row) {
    const step = this.step || 1;
    return {
      x: (col / step - (this.gridCols - 1) / 2) * this.yScale,
      z: (row / step - (this.gridRows - 1) / 2) * this.yScale
    };
  }
  _sampleHeight(col, row) {
    const step = this.step || 1;
    const W = this.gridCols;
    const gc = Math.min(this.gridCols - 1, Math.max(0, col / step));
    const gr = Math.min(this.gridRows - 1, Math.max(0, row / step));
    const c0 = Math.floor(gc);
    const r0 = Math.floor(gr);
    const c1 = Math.min(this.gridCols - 1, c0 + 1);
    const r1 = Math.min(this.gridRows - 1, r0 + 1);
    const fc = gc - c0;
    const fr = gr - r0;
    const s = this.sampled;
    const v00 = s[r0 * W + c0];
    const v10 = s[r0 * W + c1];
    const v01 = s[r1 * W + c0];
    const v11 = s[r1 * W + c1];
    return (1 - fc) * (1 - fr) * v00 + fc * (1 - fr) * v10 + (1 - fc) * fr * v01 + fc * fr * v11;
  }
  _sampleColorValue(col, row) {
    const src = this.colorValues;
    if (!src || src === this.sampled)
      return this._sampleHeight(col, row);
    const W = this.cols;
    const c = Math.min(this.cols - 1, Math.max(0, col));
    const r = Math.min(this.rows - 1, Math.max(0, row));
    const c0 = Math.floor(c);
    const r0 = Math.floor(r);
    const c1 = Math.min(this.cols - 1, c0 + 1);
    const r1 = Math.min(this.rows - 1, r0 + 1);
    const fc = c - c0;
    const fr = r - r0;
    const v00 = src[r0 * W + c0];
    const v10 = src[r0 * W + c1];
    const v01 = src[r1 * W + c0];
    const v11 = src[r1 * W + c1];
    return (1 - fc) * (1 - fr) * v00 + fc * (1 - fr) * v10 + (1 - fc) * fr * v01 + fc * fr * v11;
  }
  _disposeWall() {
    if (!this.wallMesh)
      return;
    this.scene.remove(this.wallMesh);
    this.wallMesh.geometry.dispose();
    this.wallMesh.material.dispose();
    this.wallMesh = null;
  }
  splitData(line) {
    if (!this.mesh || !line)
      return;
    const A = this._dataToWorld(line.a.col, line.a.row);
    const B = this._dataToWorld(line.b.col, line.b.row);
    let dx = B.x - A.x;
    let dz = B.z - A.z;
    const len = Math.hypot(dx, dz);
    if (len < 0.000001)
      return;
    dx /= len;
    dz /= len;
    const plane = new THREE.Plane(new THREE.Vector3(-dz, 0, dx), 0).translate(new THREE.Vector3(A.x, 0, A.z));
    this.clipPlane = plane;
    this.cutLine = line;
    this.part1Visible = true;
    this.part2Visible = true;
    this.buildWall(line);
    this._updateClipping();
    this._updateWall();
  }
  buildWall(line) {
    this._disposeWall();
    if (!line || !this.sampled || !this.mesh)
      return;
    const A = this._dataToWorld(line.a.col, line.a.row);
    const B = this._dataToWorld(line.b.col, line.b.row);
    let dx = B.x - A.x;
    let dz = B.z - A.z;
    const len = Math.hypot(dx, dz);
    if (len < 0.000001)
      return;
    dx /= len;
    dz /= len;
    const { gridRows, gridCols, sampled, yScale } = this;
    const halfC = (gridCols - 1) / 2;
    const halfR = (gridRows - 1) / 2;
    const yScaleFactor = this.heightScale * this.zFactor;
    const cacheKey = `${A.x.toFixed(5)}|${A.z.toFixed(5)}|${dx.toFixed(5)}|${dz.toFixed(5)}|${gridCols}|${gridRows}|${yScale}`;
    let rim = null;
    if (this._wallCache && this._wallCache.key === cacheKey && this._wallCache.sampled === sampled) {
      rim = this._wallCache.rim;
    } else {
      rim = this._wallRim(A, dx, dz);
      if (!rim)
        return;
      this._wallCache = { key: cacheKey, sampled, rim };
    }
    const positions = [];
    const colors = [];
    const indices = [];
    for (const point of rim) {
      const y = (point.value - this.min) * yScaleFactor;
      const col = (point.x / yScale + halfC) * this.step;
      const row = (point.z / yScale + halfR) * this.step;
      const colorValue = this._sampleColorValue(col, row);
      const c = this.colorFn ? this.colorFn(colorValue) : { r: 0.6, g: 0.6, b: 0.6 };
      positions.push(point.x, -0.01, point.z);
      positions.push(point.x, y, point.z);
      colors.push(c.r * 0.28, c.g * 0.28, c.b * 0.28);
      colors.push(c.r, c.g, c.b);
    }
    for (let k = 0;k < rim.length - 1; k += 1) {
      const b = k * 2;
      indices.push(b, b + 1, b + 2);
      indices.push(b + 1, b + 3, b + 2);
    }
    this._addWallGeometry(positions, colors, indices);
  }
  _wallRim(A, dx, dz) {
    const { gridRows, gridCols, sampled, yScale } = this;
    const halfC = (gridCols - 1) / 2;
    const halfR = (gridRows - 1) / 2;
    const worldX = (i) => (i - halfC) * yScale;
    const worldZ = (j) => (j - halfR) * yScale;
    const distances = new Float32Array(gridCols * gridRows);
    for (let j = 0;j < gridRows; j += 1) {
      const dz0 = worldZ(j) - A.z;
      const base = j * gridCols;
      for (let i = 0;i < gridCols; i += 1) {
        distances[base + i] = -dz * (worldX(i) - A.x) + dx * dz0;
      }
    }
    const points = [];
    const addEdge = (i0, j0, i1, j1) => {
      const s0 = distances[j0 * gridCols + i0];
      const s1 = distances[j1 * gridCols + i1];
      if (s0 > 0 && s1 > 0 || s0 < 0 && s1 < 0)
        return;
      if (s0 === 0 && s1 === 0)
        return;
      const f = s0 === s1 ? 0 : s0 / (s0 - s1);
      const i = i0 + (i1 - i0) * f;
      const j = j0 + (j1 - j0) * f;
      const h0 = sampled[j0 * gridCols + i0];
      const h1 = sampled[j1 * gridCols + i1];
      const value = h0 + (h1 - h0) * Math.min(1, Math.max(0, f));
      const x = worldX(i);
      const z = worldZ(j);
      points.push({ t: (x - A.x) * dx + (z - A.z) * dz, x, z, value });
    };
    for (let j = 0;j < gridRows - 1; j += 1) {
      for (let i = 0;i < gridCols - 1; i += 1) {
        const s00 = distances[j * gridCols + i];
        const s01 = distances[(j + 1) * gridCols + i];
        const s11 = distances[(j + 1) * gridCols + i + 1];
        const s10 = distances[j * gridCols + i + 1];
        const positive = s00 > 0;
        if (positive === s01 > 0 && positive === s11 > 0 && positive === s10 > 0 && s00 !== 0 && s01 !== 0 && s11 !== 0 && s10 !== 0) {
          continue;
        }
        addEdge(i, j, i, j + 1);
        addEdge(i, j + 1, i + 1, j + 1);
        addEdge(i + 1, j, i, j);
        addEdge(i, j + 1, i + 1, j);
        addEdge(i + 1, j + 1, i + 1, j);
      }
    }
    if (points.length < 2)
      return null;
    points.sort((p, q) => p.t - q.t);
    const rim = [];
    for (const point of points) {
      if (rim.length && Math.abs(point.t - rim[rim.length - 1].t) < 0.0001)
        continue;
      rim.push(point);
    }
    if (rim.length < 2)
      return null;
    const first = rim[0];
    const last = rim[rim.length - 1];
    const margin = 0.5;
    rim.unshift({ x: first.x - dx * margin, z: first.z - dz * margin, value: first.value });
    rim.push({ x: last.x + dx * margin, z: last.z + dz * margin, value: last.value });
    return rim;
  }
  _addWallGeometry(positions, colors, indices) {
    const geometry = new THREE.BufferGeometry;
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    const material = new THREE.MeshPhongMaterial({
      vertexColors: true,
      side: THREE.DoubleSide,
      shininess: 4,
      specular: 659218
    });
    this.wallMesh = new THREE.Mesh(geometry, material);
    this.wallMesh.castShadow = true;
    this.wallMesh.receiveShadow = true;
    this.scene.add(this.wallMesh);
    this._updateWall();
  }
  _updateWall() {
    if (!this.wallMesh)
      return;
    this.wallMesh.visible = Boolean(this.cutLine) && !(this.part1Visible && this.part2Visible);
  }
  _updateClipping() {
    if (!this.mesh)
      return;
    const planes = [];
    if (this.clipPlane) {
      if (!this.part2Visible)
        planes.push(this.clipPlane.clone());
      if (!this.part1Visible)
        planes.push(this.clipPlane.clone().negate());
    }
    this.mesh.material.clippingPlanes = planes;
    this.mesh.material.needsUpdate = true;
    this._updateWall();
  }
  togglePart(side) {
    if (!this.cutLine)
      return;
    const next1 = side === 1 ? !this.part1Visible : this.part1Visible;
    const next2 = side === 2 ? !this.part2Visible : this.part2Visible;
    if (!next1 && !next2)
      return;
    this.part1Visible = next1;
    this.part2Visible = next2;
    this._updateClipping();
  }
  resetCut() {
    this.clipPlane = null;
    this.cutLine = null;
    this.part1Visible = true;
    this.part2Visible = true;
    this._disposeWall();
    if (this.mesh) {
      this.mesh.material.clippingPlanes = [];
      this.mesh.material.needsUpdate = true;
    }
  }
  isCutActive() {
    return Boolean(this.cutLine);
  }
  _fitDistance(span) {
    const aspect = Math.max(0.15, this.camera.aspect || 1);
    return span * 1.45 * Math.max(1, 1 / aspect);
  }
  resetView() {
    if (!this.mesh)
      return;
    const span = Math.max(this.gridRows, this.gridCols);
    const distance = this._fitDistance(span);
    this.camera.position.set(distance * 0.75, distance * 0.85, distance * 1);
    this.camera.lookAt(0, (this.max - this.min) * this.heightScale / 2, 0);
    this.controls.target.set(0, (this.max - this.min) * this.heightScale / 2, 0);
    this.controls.update();
    this.drawAxes();
  }
  get isFlying() {
    return this.fly;
  }
  setFly(enabled) {
    const next = Boolean(enabled);
    if (next === this.fly)
      return;
    this.fly = next;
    this._setMarkCursor(false);
    this.controls.enabled = !next;
    if (next) {
      const direction = new THREE.Vector3;
      this.camera.getWorldDirection(direction);
      this._yaw = Math.atan2(-direction.x, -direction.z);
      this._pitch = Math.asin(THREE.MathUtils.clamp(direction.y, -1, 1));
      this._applyFlyRotation();
      this._onFlyKeyDown = (event) => {
        const codeMap = {
          KeyW: "w",
          KeyA: "a",
          KeyS: "s",
          KeyD: "d",
          KeyQ: "q",
          KeyE: "e",
          ShiftLeft: "shift",
          ShiftRight: "shift",
          ArrowUp: "arrowup",
          ArrowDown: "arrowdown",
          ArrowLeft: "arrowleft",
          ArrowRight: "arrowright"
        };
        const key = codeMap[event.code] || event.key.toLowerCase();
        if (["w", "a", "s", "d", "q", "e", "shift", "arrowup", "arrowdown", "arrowleft", "arrowright"].includes(key)) {
          if (event.target.matches?.("input, select, textarea"))
            return;
          event.preventDefault();
          this._flyKeys.add(key);
        }
      };
      this._onFlyKeyUp = (event) => {
        const codeMap = { KeyW: "w", KeyA: "a", KeyS: "s", KeyD: "d", KeyQ: "q", KeyE: "e", ShiftLeft: "shift", ShiftRight: "shift", ArrowUp: "arrowup", ArrowDown: "arrowdown", ArrowLeft: "arrowleft", ArrowRight: "arrowright" };
        this._flyKeys.delete(codeMap[event.code] || event.key.toLowerCase());
      };
      this._onFlyPointerDown = (event) => {
        this._flyDrag = { x: event.clientX, y: event.clientY };
        try {
          this.renderer.domElement.setPointerCapture(event.pointerId);
        } catch (err) {}
      };
      this._onFlyPointerMove = (event) => {
        if (!this._flyDrag)
          return;
        const dx = event.clientX - this._flyDrag.x;
        const dy = event.clientY - this._flyDrag.y;
        this._flyDrag = { x: event.clientX, y: event.clientY };
        this._yaw -= dx * 0.0032;
        this._pitch = THREE.MathUtils.clamp(this._pitch - dy * 0.0032, -1.45, 1.45);
        this._applyFlyRotation();
      };
      this._onFlyPointerUp = () => {
        this._flyDrag = null;
      };
      window.addEventListener("keydown", this._onFlyKeyDown);
      window.addEventListener("keyup", this._onFlyKeyUp);
      this.renderer.domElement.addEventListener("pointerdown", this._onFlyPointerDown);
      this.renderer.domElement.addEventListener("pointermove", this._onFlyPointerMove);
      this.renderer.domElement.addEventListener("pointerup", this._onFlyPointerUp);
    } else {
      window.removeEventListener("keydown", this._onFlyKeyDown);
      window.removeEventListener("keyup", this._onFlyKeyUp);
      this.renderer.domElement.removeEventListener("pointerdown", this._onFlyPointerDown);
      this.renderer.domElement.removeEventListener("pointermove", this._onFlyPointerMove);
      this.renderer.domElement.removeEventListener("pointerup", this._onFlyPointerUp);
      this._flyKeys.clear();
      this._flyDrag = null;
      this.controls.target.set(0, (this.max - this.min) * this.heightScale / 2, 0);
      this.controls.update();
    }
    if (this.onFlyChange)
      this.onFlyChange(this.fly);
  }
  _applyFlyRotation() {
    this.camera.quaternion.setFromEuler(new THREE.Euler(this._pitch, this._yaw, 0, "YXZ"));
  }
  _flyStep(delta) {
    const keys = this._flyKeys;
    const speed = Math.max(20, this.span * 0.55) * delta * (keys.has("shift") ? 3 : 1);
    const forward = new THREE.Vector3(-Math.sin(this._yaw) * Math.cos(this._pitch), Math.sin(this._pitch), -Math.cos(this._yaw) * Math.cos(this._pitch));
    const right = new THREE.Vector3(Math.cos(this._yaw), 0, -Math.sin(this._yaw));
    if (keys.has("w") || keys.has("arrowup"))
      this.camera.position.addScaledVector(forward, speed);
    if (keys.has("s") || keys.has("arrowdown"))
      this.camera.position.addScaledVector(forward, -speed);
    if (keys.has("d") || keys.has("arrowright"))
      this.camera.position.addScaledVector(right, speed);
    if (keys.has("a") || keys.has("arrowleft"))
      this.camera.position.addScaledVector(right, -speed);
    if (keys.has("e"))
      this.camera.position.y += speed;
    if (keys.has("q"))
      this.camera.position.y -= speed;
  }
  drawAxes() {
    const canvas = this.axesCanvas;
    if (!canvas)
      return;
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height)
      return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = Math.round(rect.width * dpr);
    const height = Math.round(rect.height * dpr);
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    const ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, rect.width, rect.height);
    if (!this.mesh || this.axesMode === "off" || !canvas.offsetParent)
      return;
    const { halfW, halfH } = this._halfExtents();
    const topY = (this.max - this.min) * this.heightScale * this.zFactor;
    const project = (x, y, z) => {
      const vector = new THREE.Vector3(x, y, z).project(this.camera);
      return { x: (vector.x * 0.5 + 0.5) * rect.width, y: (-vector.y * 0.5 + 0.5) * rect.height };
    };
    const lineColor = this.isDark ? "rgba(233, 228, 214, 0.72)" : "rgba(32, 48, 68, 0.75)";
    const accent = this.isDark ? "#c9974f" : "#0f9c85";
    const labelColor = this.isDark ? "rgba(240, 236, 224, 0.94)" : "rgba(15, 23, 42, 0.9)";
    const font = '600 10px "JetBrains Mono", ui-monospace, monospace';
    const xLenNm = (this.gridCols - 1) * (this.step || 1) * (this.nmPerPixel || 0);
    const yLenNm = (this.gridRows - 1) * (this.step || 1) * (this.nmPerPixel || 0);
    const center = project(0, 0, 0);
    const visible = (x, y) => x > 26 && y > 26 && x < rect.width - 26 && y < rect.height - 96;
    const occupied = [];
    const drawAxis = (from, to, lengthNm, ticks, values, label, showTickLabels = true) => {
      const a = project(from[0], from[1], from[2]);
      const b = project(to[0], to[1], to[2]);
      const midPoint = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      const outLength = Math.hypot(midPoint.x - center.x, midPoint.y - center.y) || 1;
      const outward = {
        x: (midPoint.x - center.x) / outLength * 16,
        y: (midPoint.y - center.y) / outLength * 16
      };
      ctx.strokeStyle = lineColor;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
      const drawLabel = (x, y, text, align) => {
        ctx.font = font;
        const metrics = ctx.measureText(text);
        const padding = 4;
        const boxW = metrics.width + padding * 2;
        const boxH = 15;
        const boxX = align === "right" ? x - boxW : align === "center" ? x - boxW / 2 : x;
        const boxY = y - boxH / 2;
        if (boxX < 4 || boxX + boxW > rect.width - 4)
          return;
        if (boxY < 4 || boxY + boxH > rect.height - 4)
          return;
        const box = { x1: boxX - 2, y1: boxY - 2, x2: boxX + boxW + 2, y2: boxY + boxH + 2 };
        const clashes = occupied.some((other) => !(box.x2 < other.x1 || box.x1 > other.x2 || box.y2 < other.y1 || box.y1 > other.y2));
        if (clashes)
          return;
        occupied.push(box);
        ctx.fillStyle = this.isDark ? "rgba(11, 12, 9, 0.78)" : "rgba(255, 255, 255, 0.82)";
        roundRect2(ctx, boxX, boxY, boxW, boxH, 4);
        ctx.fill();
        ctx.fillStyle = labelColor;
        ctx.textAlign = "left";
        ctx.textBaseline = "middle";
        ctx.fillText(text, boxX + padding, y + 0.5);
      };
      if (this.axesMode === "extent") {
        const point = { x: midPoint.x + outward.x * 1.5, y: midPoint.y + outward.y * 1.5 };
        if (visible(point.x, point.y))
          drawLabel(point.x, point.y, label, "center");
        ctx.fillStyle = accent;
        for (const point of [a, b]) {
          ctx.beginPath();
          ctx.arc(point.x, point.y, 2.2, 0, Math.PI * 2);
          ctx.fill();
        }
        return;
      }
      const steps = ticks;
      for (let index = 0;index <= steps; index += 1) {
        const t = index / steps;
        const x = a.x + (b.x - a.x) * t;
        const y = a.y + (b.y - a.y) * t;
        const nx = (b.y - a.y) / Math.max(0.000001, Math.hypot(b.x - a.x, b.y - a.y));
        const ny = -(b.x - a.x) / Math.max(0.000001, Math.hypot(b.x - a.x, b.y - a.y));
        ctx.strokeStyle = lineColor;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + nx * 5, y + ny * 5);
        ctx.stroke();
        const tickX = x + outward.x;
        const tickY = y + outward.y;
        if (showTickLabels && index > 0 && index < steps && visible(tickX, tickY)) {
          drawLabel(tickX, tickY, formatAxisValue(values[index], lengthNm), "center");
        }
      }
      const endPoint = { x: b.x + outward.x * 1.8, y: b.y + outward.y * 1.8 };
      if (visible(endPoint.x, endPoint.y))
        drawLabel(endPoint.x, endPoint.y, label, "center");
    };
    const xValues = Array.from({ length: 5 }, (_, index) => index / 4);
    const yValues = Array.from({ length: 5 }, (_, index) => index / 4);
    drawAxis([-halfW, 0, halfH], [halfW, 0, halfH], xLenNm, 4, xValues, formatLength2(xLenNm), true);
    drawAxis([-halfW, 0, -halfH], [-halfW, 0, halfH], yLenNm, 4, yValues, formatLength2(yLenNm), false);
    const zA = project(halfW, 0, halfH);
    const zB = project(halfW, topY, halfH);
    ctx.strokeStyle = lineColor;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(zA.x, zA.y);
    ctx.lineTo(zB.x, zB.y);
    ctx.stroke();
    const tallEnough = Math.abs(zA.y - zB.y) > 74;
    const zValues = this.axesMode === "ticks" ? tallEnough ? [1, 0.5, 0] : [1, 0] : [0.5];
    for (const fraction of zValues) {
      const y = zA.y + (zB.y - zA.y) * fraction;
      ctx.beginPath();
      ctx.moveTo(zA.x, y);
      ctx.lineTo(zA.x + 5, y);
      ctx.stroke();
      const value = this.min + (this.max - this.min) * fraction;
      const text = `${formatHeight(value)} ${this.unit}`.trim();
      ctx.font = font;
      const boxW = ctx.measureText(text).width + 8;
      const boxX = zA.x + 9;
      if (boxX + boxW > rect.width - 8)
        continue;
      ctx.fillStyle = this.isDark ? "rgba(11, 12, 9, 0.78)" : "rgba(255, 255, 255, 0.82)";
      roundRect2(ctx, boxX, y - 7.5, boxW, 15, 4);
      ctx.fill();
      ctx.fillStyle = labelColor;
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillText(text, boxX + 4, y + 0.5);
    }
  }
  setAnnotations(list) {
    this.annotations = Array.isArray(list) ? list : [];
    this._rebuildAnnotations();
    this._setMarkCursor(false);
  }
  setMarkers(list) {
    this.markers = Array.isArray(list) ? list : [];
    this.selectedMarker = -1;
    this._rebuildMarkers();
  }
  setSelectedMarker(index) {
    this.selectedMarker = Number.isInteger(index) ? index : -1;
    this._rebuildMarkers();
  }
  setAccentColors(colors) {
    const next = colors && colors.main ? colors : null;
    const prev = this.accentColors;
    this.accentColors = next;
    if (prev && next && prev.main === next.main && prev.alt === next.alt)
      return;
    if (!prev && !next)
      return;
    this._rebuildMarkers();
    this._rebuildAnnotations();
  }
  _heightAt(col, row) {
    if (!this.rows || !this.cols)
      return 0;
    const c = Math.max(0, Math.min(this.cols - 1, col));
    const r = Math.max(0, Math.min(this.rows - 1, row));
    const c0 = Math.floor(c), r0 = Math.floor(r);
    const c1 = Math.min(this.cols - 1, c0 + 1);
    const r1 = Math.min(this.rows - 1, r0 + 1);
    const fc = c - c0, fr = r - r0;
    const src = this.colorValues || this.sampled;
    const v00 = src ? src[r0 * this.cols + c0] ?? 0 : 0;
    const v01 = src ? src[r0 * this.cols + c1] ?? 0 : 0;
    const v10 = src ? src[r1 * this.cols + c0] ?? 0 : 0;
    const v11 = src ? src[r1 * this.cols + c1] ?? 0 : 0;
    return v00 * (1 - fr) * (1 - fc) + v01 * (1 - fr) * fc + v10 * fr * (1 - fc) + v11 * fr * fc;
  }
  _rebuildMarkers() {
    while (this.markerGroup.children.length) {
      const child = this.markerGroup.children.pop();
      if (child.material) {
        if (child.material.map)
          child.material.map.dispose();
        child.material.dispose();
      }
      if (child.geometry)
        child.geometry.dispose();
    }
    if (!this.mesh || !this.markers.length || !this.rows || !this.cols)
      return;
    const planeScale = this.yScale;
    const halfW = (this.cols - 1) * this.step / 2 * planeScale;
    const halfH = (this.rows - 1) * this.step / 2 * planeScale;
    const scale = this.heightScale * this.zFactor;
    const span = Math.max(halfW * 2, halfH * 2, 0.000001);
    const markerSize = Math.max(span * 0.05, 0.4);
    const accents = this.accentColors || {};
    const mainRing = accents.main || "#9fce94";
    const altRing = accents.alt || "#e7bb70";
    this.markers.forEach((mark, index) => {
      if (!Number.isFinite(mark.col) || !Number.isFinite(mark.row))
        return;
      const col = Math.max(0, Math.min(this.cols - 1, mark.col));
      const row = Math.max(0, Math.min(this.rows - 1, mark.row));
      const h = this._heightAt(col, row);
      const x = col * this.step * planeScale - halfW;
      const z = row * this.step * planeScale - halfH;
      const y = (h - this.min) * scale + markerSize * 0.7;
      const canvas = document.createElement("canvas");
      canvas.width = 64;
      canvas.height = 64;
      const ctx = canvas.getContext("2d");
      const isSelected = index === this.selectedMarker;
      ctx.beginPath();
      ctx.arc(32, 32, 26, 0, Math.PI * 2);
      ctx.fillStyle = isSelected ? "rgba(13, 17, 23, 0.92)" : "rgba(13, 17, 23, 0.78)";
      ctx.fill();
      ctx.lineWidth = isSelected ? 5 : 3;
      const ring = (mark.key || mark.type) === "protrusion" ? altRing : mainRing;
      ctx.strokeStyle = ring;
      ctx.stroke();
      ctx.fillStyle = isSelected ? ring : "#e8d5ae";
      ctx.font = "600 12px ui-monospace, monospace";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(String(index + 1), 32, 32.5);
      const texture = new THREE.CanvasTexture(canvas);
      const material = new THREE.SpriteMaterial({ map: texture, depthTest: false });
      const sprite = new THREE.Sprite(material);
      sprite.position.set(x, y, z);
      sprite.scale.set(markerSize, markerSize, 1);
      sprite.userData = { marker: mark, markerIndex: index };
      sprite.renderOrder = 6;
      this.markerGroup.add(sprite);
    });
  }
  _rebuildAnnotations() {
    while (this.annotationGroup.children.length) {
      const child = this.annotationGroup.children.pop();
      if (child.material) {
        if (child.material.map)
          child.material.map.dispose();
        child.material.dispose();
      }
      if (child.geometry)
        child.geometry.dispose();
    }
    if (!this.mesh || !this.annotations.length || !this.rows || !this.cols)
      return;
    const planeScale = this.yScale;
    const halfW = (this.cols - 1) * this.step / 2 * planeScale;
    const halfH = (this.rows - 1) * this.step / 2 * planeScale;
    const scale = this.heightScale * this.zFactor;
    const span = Math.max(halfW * 2, halfH * 2, 0.000001);
    const markerSize = Math.max(span * 0.045, 0.35);
    const accents = this.accentColors || {};
    const accentHex = accents.main || "#c08a3e";
    const accentNumber = /^#[0-9a-f]{6}$/i.test(accentHex) ? parseInt(accentHex.slice(1), 16) : 11105839;
    this.annotations.forEach((mark, index) => {
      if (!Number.isFinite(mark.col) || !Number.isFinite(mark.row))
        return;
      const col = Math.max(0, Math.min(this.cols - 1, mark.col));
      const row = Math.max(0, Math.min(this.rows - 1, mark.row));
      const r0 = Math.floor(row), c0 = Math.floor(col);
      const r1 = Math.min(this.rows - 1, r0 + 1), c1 = Math.min(this.cols - 1, c0 + 1);
      const fr = row - r0, fc = col - c0;
      const v00 = this.colorValues ? this.colorValues[r0 * this.cols + c0] : 0;
      const v01 = this.colorValues ? this.colorValues[r0 * this.cols + c1] : 0;
      const v10 = this.colorValues ? this.colorValues[r1 * this.cols + c0] : 0;
      const v11 = this.colorValues ? this.colorValues[r1 * this.cols + c1] : 0;
      const h = v00 * (1 - fr) * (1 - fc) + v01 * (1 - fr) * fc + v10 * fr * (1 - fc) + v11 * fr * fc || 0;
      const x = col * this.step * planeScale - halfW;
      const z = row * this.step * planeScale - halfH;
      const y = (h - this.min) * scale + markerSize * 0.7;
      const areaWidth = Number(mark.width) || 0;
      const areaHeight = Number(mark.height) || 0;
      if (areaWidth > 0 && areaHeight > 0) {
        const planeW = areaWidth * this.step * planeScale;
        const planeH = areaHeight * this.step * planeScale;
        const geometry = new THREE.PlaneGeometry(planeW, planeH);
        const material = new THREE.MeshBasicMaterial({
          color: accentNumber,
          transparent: true,
          opacity: 0.26,
          side: THREE.DoubleSide,
          depthWrite: false,
          depthTest: false
        });
        const plane = new THREE.Mesh(geometry, material);
        plane.rotation.x = -Math.PI / 2;
        plane.position.set(x, y + markerSize * 0.25, z);
        plane.renderOrder = 2;
        plane.userData.annotation = mark;
        this.annotationGroup.add(plane);
        const edgeGeometry = new THREE.EdgesGeometry(geometry);
        const edgeMaterial = new THREE.LineBasicMaterial({
          color: accentNumber,
          transparent: true,
          opacity: 0.9,
          depthTest: false
        });
        const edges = new THREE.LineSegments(edgeGeometry, edgeMaterial);
        edges.rotation.x = -Math.PI / 2;
        edges.position.copy(plane.position);
        edges.renderOrder = 3;
        edges.userData.annotation = mark;
        this.annotationGroup.add(edges);
      }
      const canvas = document.createElement("canvas");
      canvas.width = 64;
      canvas.height = 64;
      const ctx = canvas.getContext("2d");
      ctx.beginPath();
      ctx.arc(32, 32, 9, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(13, 17, 23, 0.82)";
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = accentHex;
      ctx.stroke();
      ctx.fillStyle = "#e8d5ae";
      ctx.font = "600 11px ui-monospace, monospace";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(String(index + 1), 32, 32.5);
      const texture = new THREE.CanvasTexture(canvas);
      const material = new THREE.SpriteMaterial({ map: texture, depthTest: false });
      const sprite = new THREE.Sprite(material);
      sprite.position.set(x, y, z);
      sprite.scale.set(markerSize, markerSize, 1);
      sprite.userData.annotation = mark;
      sprite.renderOrder = 4;
      this.annotationGroup.add(sprite);
    });
  }
  screenshotCanvas(scale = 2) {
    if (!this.mesh)
      return null;
    const width = this.container.clientWidth;
    const height = this.container.clientHeight;
    if (!width || !height)
      return null;
    const pixelRatio = this.renderer.getPixelRatio();
    const previousBackground = this.scene.background;
    const previousSize = new THREE.Vector2;
    this.renderer.getSize(previousSize);
    try {
      this.renderer.setPixelRatio(1);
      this.renderer.setSize(width * scale, height * scale, false);
      this.scene.background = new THREE.Color(this.isDark ? 658963 : 15659767);
      this.renderer.render(this.scene, this.camera);
      const output = document.createElement("canvas");
      output.width = this.renderer.domElement.width;
      output.height = this.renderer.domElement.height;
      const ctx = output.getContext("2d");
      ctx.drawImage(this.renderer.domElement, 0, 0);
      if (this.axesMode !== "off" && this.axesCanvas && this.axesCanvas.width) {
        ctx.drawImage(this.axesCanvas, 0, 0, output.width, output.height);
      }
      return output;
    } finally {
      this.scene.background = previousBackground;
      this.renderer.setPixelRatio(pixelRatio);
      this.renderer.setSize(previousSize.x, previousSize.y, false);
      this.renderer.render(this.scene, this.camera);
    }
  }
}
function roundRect2(ctx, x, y, width, height, radius) {
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + width - radius, y);
  ctx.quadraticCurveTo(x + width, y, x + width, y + radius);
  ctx.lineTo(x + width, y + height - radius);
  ctx.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
  ctx.lineTo(x + radius, y + height);
  ctx.quadraticCurveTo(x, y + height, x, y + height - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}
function formatLength2(nm) {
  if (!Number.isFinite(nm) || nm <= 0)
    return "—";
  if (nm >= 1000)
    return `${(nm / 1000).toFixed(2)} µm`;
  if (nm >= 10)
    return `${nm.toFixed(0)} nm`;
  return `${nm.toFixed(1)} nm`;
}
function formatAxisValue(fraction, totalNm) {
  if (!Number.isFinite(totalNm) || totalNm <= 0)
    return "—";
  const value = fraction * totalNm;
  if (value >= 1000)
    return `${(value / 1000).toFixed(2)}`;
  return `${value.toFixed(0)}`;
}
function formatHeight(value) {
  const abs = Math.abs(value);
  if (abs >= 1000)
    return `${(value / 1000).toFixed(2)}k`;
  if (abs >= 10)
    return value.toFixed(0);
  return value.toFixed(2);
}
var THREE, DEFAULT_LIGHT;
var init_surface = __esm(() => {
  init_i18n();
  THREE = window.THREE;
  DEFAULT_LIGHT = { azimuth: 140, elevation: 42, intensity: 0.85, shadows: true };
});

// frontend/js/api.js
init_i18n();
var DEFAULT_BACKEND = "http://127.0.0.1:8000";
var PROBE_TIMEOUT_MS = 2500;
var resolvedBase = null;
var resolving = null;
function withTimeout(promise, ms) {
  return Promise.race([
    promise,
    new Promise((_, reject) => setTimeout(() => reject(new Error("timeout")), ms))
  ]);
}
async function probe(base) {
  const url = base ? `${base}/api/health` : "/api/health";
  const response = await withTimeout(fetch(url, { method: "GET", cache: "no-store" }), PROBE_TIMEOUT_MS);
  if (!response.ok)
    throw new Error(`HTTP ${response.status}`);
  const body = await response.json();
  if (!body || body.status !== "ok")
    throw new Error("bad health payload");
}
function configuredApiBase() {
  try {
    const fromWindow = typeof window.STARVIEW_API_BASE === "string" ? window.STARVIEW_API_BASE.trim() : "";
    const fromMeta = document.querySelector('meta[name="starview-api-base"]')?.content?.trim() || "";
    const fromQuery = new URLSearchParams(window.location.search).get("api")?.trim() || "";
    const fromStorage = localStorage.getItem("starviewApiBase")?.trim() || "";
    const base = fromWindow || fromMeta || fromQuery || fromStorage;
    if (fromQuery)
      localStorage.setItem("starviewApiBase", fromQuery);
    return base.replace(/\/$/, "");
  } catch (err) {
    return "";
  }
}
async function apiBase() {
  if (resolvedBase !== null)
    return resolvedBase;
  if (resolving)
    return resolving;
  resolving = (async () => {
    const configured = configuredApiBase();
    if (configured) {
      try {
        await probe(configured);
        resolvedBase = configured;
        return resolvedBase;
      } catch (err) {}
    }
    const sameOrigin = window.location.protocol.startsWith("http");
    const isLocalOrigin = location.hostname === "localhost" || location.hostname === "127.0.0.1" || location.hostname === "" || location.protocol === "file:";
    if (sameOrigin) {
      try {
        await probe("");
        resolvedBase = "";
        return resolvedBase;
      } catch (err) {}
    }
    if (!isLocalOrigin) {
      resolvedBase = "";
      return resolvedBase;
    }
    try {
      await probe(DEFAULT_BACKEND);
      resolvedBase = DEFAULT_BACKEND;
      return resolvedBase;
    } catch (err) {
      resolvedBase = "";
      return resolvedBase;
    }
  })();
  try {
    return await resolving;
  } finally {
    resolving = null;
  }
}
function resetApiBase() {
  resolvedBase = null;
}
async function checkApiBase(base = "") {
  const target = String(base || "").trim().replace(/\/+$/, "");
  const url = target ? `${target}/api/health` : "/api/health";
  const started = performance.now();
  try {
    const response = await withTimeout(fetch(url, { method: "GET", cache: "no-store" }), PROBE_TIMEOUT_MS);
    const latency = Math.round(performance.now() - started);
    const body = await response.json().catch(() => null);
    if (!response.ok || !body || body.status !== "ok") {
      throw new Error(body?.detail || `HTTP ${response.status}`);
    }
    return { ok: true, base: target || window.location.origin, version: body.version, latency };
  } catch (error) {
    return { ok: false, base: target || window.location.origin, error: error.message, latency: Math.round(performance.now() - started) };
  }
}
var REQUEST_TIMEOUT_MS = 120000;
async function request(path, options = {}) {
  const base = await apiBase();
  const url = `${base}${path}`;
  const controller = new AbortController;
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  let response;
  try {
    response = await fetch(url, { ...options, signal: controller.signal });
  } catch (error) {
    if (error?.name === "AbortError") {
      throw new Error(t("api.timeout", { origin: base || location.origin }));
    }
    throw new Error(t("api.connectionFailed", { origin: base || location.origin }));
  } finally {
    clearTimeout(timeout);
  }
  const payload = await response.json().catch(() => null);
  if (!response.ok) {
    const detail = payload && payload.detail ? payload.detail : `HTTP ${response.status}`;
    const err = new Error(typeof detail === "string" ? detail : t("api.serverError"));
    err.status = response.status;
    throw err;
  }
  return payload;
}
function postJson(path, payload) {
  return request(path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload)
  });
}
async function uploadSpm(file) {
  const form = new FormData;
  form.append("file", file);
  return request("/api/upload", { method: "POST", body: form });
}
async function previewSpm(file) {
  const form = new FormData;
  form.append("file", file);
  return request("/api/preview", { method: "POST", body: form });
}
async function fetchChannel(sessionId, channel) {
  return request(`/api/files/${encodeURIComponent(sessionId)}/channel/${encodeURIComponent(channel)}`);
}
async function requestRoughness(payload) {
  return postJson("/api/roughness", payload);
}
async function requestProcessing(payload) {
  return postJson("/api/processing", payload);
}
async function requestProfile(payload) {
  return postJson("/api/profile", payload);
}
async function requestDistance(payload) {
  return postJson("/api/distance", payload);
}
function decodeFloat32(base64, rows, cols) {
  if (typeof base64 !== "string" || !base64) {
    throw new Error(t("api.emptyHeights"));
  }
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0;i < binary.length; i += 1)
    bytes[i] = binary.charCodeAt(i);
  if (bytes.byteLength % 4 !== 0) {
    throw new Error(t("api.badLength", { bytes: bytes.byteLength }));
  }
  const expected = rows * cols * 4;
  if (bytes.byteLength !== expected) {
    throw new Error(t("api.sizeMismatch", { bytes: bytes.byteLength, rows, cols, expected }));
  }
  return new Float32Array(bytes.buffer, bytes.byteOffset, rows * cols);
}

// frontend/js/palette.js
var clamp01 = (v) => v < 0 ? 0 : v > 1 ? 1 : v;
function fromStops(stops, t) {
  const x = clamp01(t);
  for (let i = 1;i < stops.length; i += 1) {
    if (x <= stops[i][0] || i === stops.length - 1) {
      const [t0, r0, g0, b0] = stops[i - 1];
      const [t1, r1, g1, b1] = stops[i];
      const f = t1 > t0 ? (x - t0) / (t1 - t0) : 0;
      return { r: r0 + (r1 - r0) * f, g: g0 + (g1 - g0) * f, b: b0 + (b1 - b0) * f };
    }
  }
  const last = stops[stops.length - 1];
  return { r: last[1], g: last[2], b: last[3] };
}
var STOPS = {
  viridis: [
    [0, 0.267, 0.005, 0.329],
    [0.25, 0.229, 0.322, 0.545],
    [0.5, 0.128, 0.567, 0.551],
    [0.75, 0.369, 0.789, 0.383],
    [1, 0.993, 0.906, 0.144]
  ],
  plasma: [
    [0, 0.05, 0.03, 0.528],
    [0.25, 0.494, 0.011, 0.658],
    [0.5, 0.798, 0.28, 0.47],
    [0.75, 0.973, 0.585, 0.251],
    [1, 0.94, 0.975, 0.131]
  ],
  inferno: [
    [0, 0.001, 0, 0.014],
    [0.25, 0.341, 0.062, 0.429],
    [0.5, 0.735, 0.215, 0.33],
    [0.75, 0.978, 0.557, 0.035],
    [1, 0.988, 0.998, 0.645]
  ],
  magma: [
    [0, 0.001, 0, 0.014],
    [0.25, 0.316, 0.071, 0.485],
    [0.5, 0.716, 0.215, 0.475],
    [0.75, 0.967, 0.547, 0.463],
    [1, 0.987, 0.991, 0.75]
  ],
  cividis: [
    [0, 0, 0.135, 0.305],
    [0.25, 0.233, 0.277, 0.482],
    [0.5, 0.489, 0.485, 0.471],
    [0.75, 0.757, 0.673, 0.365],
    [1, 0.996, 0.909, 0.218]
  ],
  rainbow: [
    [0, 0.2, 0, 0.7],
    [0.25, 0, 0.6, 1],
    [0.5, 0, 0.85, 0.3],
    [0.75, 1, 0.85, 0],
    [1, 0.9, 0.1, 0]
  ]
};
var PALETTES = {
  copper: (t) => ({ r: 0.5 + 0.5 * t, g: 0.3 + 0.7 * t, b: 0.1 + 0.9 * t }),
  gray: (t) => ({ r: 0.2 + 0.8 * t, g: 0.2 + 0.8 * t, b: 0.2 + 0.8 * t }),
  terrain: (t) => {
    if (t < 0.33)
      return { r: 0.1, g: 0.4 + 0.6 * t, b: 0.1 };
    if (t < 0.66)
      return { r: 0.3 + 0.3 * (t - 0.33), g: 0.5 + 0.3 * (t - 0.33), b: 0.1 };
    return { r: 0.6 + 0.4 * (t - 0.66), g: 0.4 + 0.4 * (t - 0.66), b: 0.2 };
  },
  viridis: (t) => fromStops(STOPS.viridis, t),
  plasma: (t) => fromStops(STOPS.plasma, t),
  inferno: (t) => fromStops(STOPS.inferno, t),
  magma: (t) => fromStops(STOPS.magma, t),
  cividis: (t) => fromStops(STOPS.cividis, t),
  rainbow: (t) => fromStops(STOPS.rainbow, t),
  coolwarm: (t) => ({ r: t, g: 0.5 + 0.5 * (1 - 2 * Math.abs(t - 0.5)), b: 1 - t }),
  seismic: (t) => t < 0.5 ? { r: 0, g: 2 * t, b: 1 } : { r: 1, g: 1 - 2 * (t - 0.5), b: 0 }
};
var PALETTE_NAMES = Object.keys(PALETTES);
function palette(name) {
  return PALETTES[name] || PALETTES.copper;
}
function sampleColor(paletteFn, value, min, max, contrast = 0, offset = 0) {
  const range = max - min;
  let t = range > 0 ? (value - min) / range : 0.5;
  t = (t - 0.5) * (1 + contrast) + 0.5 + offset * 0.5;
  return paletteFn(clamp01(t));
}
function gradientCss(paletteFn, steps = 12) {
  const stops = [];
  for (let i = 0;i < steps; i += 1) {
    const t = i / (steps - 1);
    const { r, g, b } = paletteFn(t);
    const hex = [r, g, b].map((c) => Math.round(clamp01(c) * 255).toString(16).padStart(2, "0")).join("");
    stops.push(`#${hex} ${(t * 100).toFixed(1)}%`);
  }
  return `linear-gradient(to top, ${stops.join(", ")})`;
}
function rgbToCss({ r, g, b }, alpha = null) {
  const channel = (c) => Math.round(clamp01(c) * 255);
  return alpha === null ? `#${[r, g, b].map((c) => channel(c).toString(16).padStart(2, "0")).join("")}` : `rgba(${channel(r)}, ${channel(g)}, ${channel(b)}, ${alpha})`;
}
function paletteAccents(name) {
  const fn = palette(name);
  const mid = fn(0.5);
  const distance = (a, b) => Math.hypot(a.r - b.r, a.g - b.g, a.b - b.b);
  const candidates = [0, 0.07, 0.14, 0.86, 0.93, 1].map((t) => fn(t));
  let main = candidates[0];
  let best = -1;
  for (const color of candidates) {
    const score = distance(color, mid);
    if (score > best) {
      best = score;
      main = color;
    }
  }
  let alt = candidates[candidates.length - 1];
  let bestAlt = -1;
  for (const color of candidates) {
    if (color === main)
      continue;
    const score = distance(color, main) + 0.5 * distance(color, mid);
    if (score > bestAlt) {
      bestAlt = score;
      alt = color;
    }
  }
  return { main: rgbToCss(main), alt: rgbToCss(alt) };
}

// frontend/js/map.js
init_i18n();

// frontend/js/profile.js
init_i18n();

class ProfilePanel {
  constructor({ panel, canvas, metricsEl, closeEl, onClose, emptyText }) {
    this.panel = panel;
    this.canvas = canvas;
    this.metricsEl = metricsEl;
    this.emptyText = emptyText || "";
    this.data = null;
    this.hover = null;
    if (closeEl)
      closeEl.addEventListener("click", () => this.hide());
    if (onClose)
      this.onClose = onClose;
    canvas.addEventListener("pointermove", (event) => {
      if (!this.data)
        return;
      const rect = canvas.getBoundingClientRect();
      const plot = this._plot(rect);
      const x = event.clientX - rect.left;
      const ratio = (x - plot.left) / Math.max(1, plot.width);
      const index = Math.round(Math.min(1, Math.max(0, ratio)) * (this.data.heights.length - 1));
      this.hover = index;
      this.redraw();
    });
    canvas.addEventListener("pointerleave", () => {
      this.hover = null;
      this.redraw();
    });
    new ResizeObserver(() => this.redraw()).observe(canvas);
  }
  get isOpen() {
    return !this.panel.hidden && Boolean(this.data);
  }
  setEmptyText(text) {
    this.emptyText = text;
    this.redraw();
  }
  refresh() {
    if (this.data)
      this._updateMetrics();
    this.redraw();
  }
  show(payload) {
    this.data = payload;
    this.panel.hidden = false;
    this._updateMetrics();
    this.redraw();
  }
  hide() {
    this.panel.hidden = true;
    if (this.onClose)
      this.onClose();
  }
  clear() {
    this.data = null;
    this.panel.hidden = true;
    this.metricsEl.textContent = "—";
  }
  _updateMetrics() {
    const data = this.data;
    if (!data)
      return;
    const unit = data.unit || "";
    const length = data.scale_nm_per_pixel > 0 ? formatLength(data.length_nm) : `${formatValue(data.length_px)} ${t("unit.px")}`;
    this.metricsEl.textContent = [
      `L ${length}`,
      `ΔZ ${formatValue(data.dz)} ${unit}`.trim(),
      `Ra ${formatValue(data.ra)} ${unit}`.trim(),
      `Rq ${formatValue(data.rq)} ${unit}`.trim()
    ].join(" · ");
  }
  _plot(rect) {
    const width = Math.max(40, rect.width);
    const height = Math.max(30, rect.height);
    const left = 52;
    const right = 12;
    const top = 10;
    const bottom = 22;
    return { left, top, width: width - left - right, height: height - top - bottom, cssWidth: width, cssHeight: height };
  }
  redraw() {
    const canvas = this.canvas;
    if (!canvas)
      return;
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height)
      return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (canvas.width !== Math.round(rect.width * dpr) || canvas.height !== Math.round(rect.height * dpr)) {
      canvas.width = Math.round(rect.width * dpr);
      canvas.height = Math.round(rect.height * dpr);
    }
    const ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, rect.width, rect.height);
    if (!this.data) {
      ctx.fillStyle = cssVar("--muted", "#7f8a9c");
      ctx.font = '12px "Inter", system-ui, sans-serif';
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(this.emptyText, rect.width / 2, rect.height / 2);
      return;
    }
    const data = this.data;
    const plot = this._plot(rect);
    const values = data.heights;
    const scaled = data.scale_nm_per_pixel > 0;
    const distances = scaled ? data.distances_nm : pixelDistances(data);
    const totalX = distances.length ? distances[distances.length - 1] : scaled ? data.length_nm : data.length_px;
    const xLabel = scaled ? (value) => formatLength(value) : (value) => `${formatValue(value)} ${t("unit.px")}`;
    let lo = Math.min(...values);
    let hi = Math.max(...values);
    if (!Number.isFinite(lo) || !Number.isFinite(hi))
      return;
    if (hi - lo < 0.000000001) {
      lo -= 0.5;
      hi += 0.5;
    }
    const pad = (hi - lo) * 0.08;
    lo -= pad;
    hi += pad;
    const xOf = (index) => plot.left + index / Math.max(1, values.length - 1) * plot.width;
    const yOf = (value) => plot.top + plot.height - (value - lo) / (hi - lo) * plot.height;
    const accent = cssVar("--accent", "#5ee9c6");
    const line = cssVar("--line", "rgba(255,255,255,0.08)");
    const muted = cssVar("--muted", "#7f8a9c");
    const text = cssVar("--text-2", "#b4becd");
    ctx.font = '10px "JetBrains Mono", ui-monospace, monospace';
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    for (let step = 0;step <= 4; step += 1) {
      const value = lo + (hi - lo) * step / 4;
      const y = yOf(value);
      ctx.strokeStyle = line;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(plot.left, y);
      ctx.lineTo(plot.left + plot.width, y);
      ctx.stroke();
      ctx.fillStyle = muted;
      ctx.fillText(formatValue(value), plot.left - 8, y);
    }
    const gradient = ctx.createLinearGradient(0, plot.top, 0, plot.top + plot.height);
    gradient.addColorStop(0, hexToRgba(accent, 0.32));
    gradient.addColorStop(1, hexToRgba(accent, 0.02));
    ctx.beginPath();
    values.forEach((value, index) => {
      const x = xOf(index);
      const y = yOf(value);
      if (index === 0)
        ctx.moveTo(x, y);
      else
        ctx.lineTo(x, y);
    });
    ctx.lineTo(plot.left + plot.width, plot.top + plot.height);
    ctx.lineTo(plot.left, plot.top + plot.height);
    ctx.closePath();
    ctx.fillStyle = gradient;
    ctx.fill();
    ctx.beginPath();
    values.forEach((value, index) => {
      const x = xOf(index);
      const y = yOf(value);
      if (index === 0)
        ctx.moveTo(x, y);
      else
        ctx.lineTo(x, y);
    });
    ctx.strokeStyle = accent;
    ctx.lineWidth = 1.6;
    ctx.lineJoin = "round";
    ctx.stroke();
    const mean = values.reduce((sum, value) => sum + value, 0) / values.length;
    ctx.setLineDash([4, 4]);
    ctx.strokeStyle = hexToRgba(muted, 0.7);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(plot.left, yOf(mean));
    ctx.lineTo(plot.left + plot.width, yOf(mean));
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    ctx.fillStyle = muted;
    for (let step = 0;step <= 4; step += 1) {
      const value = totalX * step / 4;
      const x = plot.left + plot.width * step / 4;
      ctx.beginPath();
      ctx.strokeStyle = line;
      ctx.moveTo(x, plot.top + plot.height);
      ctx.lineTo(x, plot.top + plot.height + 4);
      ctx.stroke();
      ctx.fillText(xLabel(value), x, plot.top + plot.height + 7);
    }
    if (this.hover !== null && this.hover >= 0 && this.hover < values.length) {
      const x = xOf(this.hover);
      ctx.strokeStyle = hexToRgba(text, 0.45);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x, plot.top);
      ctx.lineTo(x, plot.top + plot.height);
      ctx.stroke();
      const label = `${xLabel(distances[this.hover] || 0)} · ${formatValue(values[this.hover])} ${data.unit || ""}`.trim();
      ctx.font = '10px "JetBrains Mono", ui-monospace, monospace';
      const width = ctx.measureText(label).width + 12;
      const boxX = Math.min(plot.left + plot.width - width, Math.max(plot.left, x - width / 2));
      ctx.fillStyle = hexToRgba(cssVar("--surface", "#0d1016"), 0.92);
      roundedRect(ctx, boxX, plot.top + 2, width, 18, 5);
      ctx.fill();
      ctx.strokeStyle = hexToRgba(accent, 0.5);
      ctx.stroke();
      ctx.fillStyle = text;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(label, boxX + width / 2, plot.top + 11);
    }
  }
}
function cssVar(name, fallback) {
  const value = getComputedStyle(document.body).getPropertyValue(name).trim();
  return value || fallback;
}
function roundedRect(ctx, x, y, width, height, radius) {
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + width - radius, y);
  ctx.quadraticCurveTo(x + width, y, x + width, y + radius);
  ctx.lineTo(x + width, y + height - radius);
  ctx.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
  ctx.lineTo(x + radius, y + height);
  ctx.quadraticCurveTo(x, y + height, x, y + height - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}
function hexToRgba(color, alpha) {
  const ctx = hexToRgba.ctx || (hexToRgba.ctx = document.createElement("canvas").getContext("2d"));
  ctx.fillStyle = color;
  const value = ctx.fillStyle;
  if (value.startsWith("#")) {
    const hex = value.slice(1);
    const full = hex.length === 3 ? hex.split("").map((c) => c + c).join("") : hex;
    const r = parseInt(full.slice(0, 2), 16);
    const g = parseInt(full.slice(2, 4), 16);
    const b = parseInt(full.slice(4, 6), 16);
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }
  if (value.startsWith("rgb")) {
    return value.replace("rgb(", "rgba(").replace(")", `, ${alpha})`);
  }
  return `rgba(94, 233, 198, ${alpha})`;
}
function formatValue(value) {
  const abs = Math.abs(value);
  if (!Number.isFinite(value))
    return "—";
  if (abs !== 0 && (abs >= 1e4 || abs < 0.01))
    return value.toExponential(2);
  if (abs >= 100)
    return value.toFixed(0);
  if (abs >= 10)
    return value.toFixed(1);
  return value.toFixed(3);
}
function pixelDistances(data) {
  const count = data.heights.length;
  const total = Number(data.length_px) || 0;
  return data.heights.map((_, index) => count > 1 ? index / (count - 1) * total : 0);
}
function formatLength(nm) {
  if (!Number.isFinite(nm))
    return "—";
  if (Math.abs(nm) >= 1000)
    return `${(nm / 1000).toFixed(2)} ${t("unit.um")}`;
  return `${nm.toFixed(Math.abs(nm) >= 1 ? 1 : 2)} ${t("unit.nm")}`;
}

// frontend/js/map.js
var MAX_CANVAS_SIDE = 1024;
var SELECT_MODES = ["rect", "lasso"];

class MapView {
  constructor(canvas, overlay, emptyEl, wrap) {
    this.canvas = canvas;
    this.overlay = overlay;
    this.wrap = wrap || null;
    this.overlayCtx = overlay ? overlay.getContext("2d") : null;
    this.emptyEl = emptyEl;
    this.rows = 0;
    this.cols = 0;
    this.values = null;
    this.colorFn = null;
    this.ratio = 1;
    this.nmPerPixel = 0;
    this.unit = "nm";
    this.mode = null;
    this.selectShape = "rect";
    this.cutA = null;
    this.cutB = null;
    this.cutLine = null;
    this.part1Visible = true;
    this.part2Visible = true;
    this.mousePos = null;
    this.rect = null;
    this.selecting = false;
    this.lasso = null;
    this.measure = null;
    this.measureResult = null;
    this.zoom = 1;
    this.annotations = [];
    this.markers = [];
    this.selectedMarker = -1;
    this.accentColors = null;
    this.onMarkerClick = null;
    this.cells = [];
    this.selectedCell = -1;
    this.onCellPick = null;
    this.onAnnotate = null;
    this.onAnnotationClick = null;
    this.annotating = false;
    this.annotateStart = null;
    this.annotateRect = null;
    this.onRoughness = null;
    this.onCut = null;
    this.onCutCleared = null;
    this.onTogglePart = null;
    this.onHint = null;
    this.onReset = null;
    this.onDistance = null;
    this._bindEvents();
    if (this.wrap && typeof ResizeObserver !== "undefined") {
      new ResizeObserver(() => this.fit()).observe(this.wrap);
    }
  }
  fit() {
    if (!this.wrap || !this.values)
      return;
    const boxWidth = this.wrap.clientWidth;
    const boxHeight = this.wrap.clientHeight;
    if (!boxWidth || !boxHeight)
      return;
    const aspect = this.cols / this.rows;
    let width = boxWidth;
    let height = width / aspect;
    if (height > boxHeight) {
      height = boxHeight;
      width = height * aspect;
    }
    this.canvas.style.width = `${Math.max(1, Math.floor(width * this.zoom))}px`;
    this.canvas.style.height = `${Math.max(1, Math.floor(height * this.zoom))}px`;
    this.drawOverlay();
  }
  _bindEvents() {
    this.canvas.addEventListener("pointerdown", (event) => this._pointerDown(event));
    this.canvas.addEventListener("pointermove", (event) => this._pointerMove(event));
    this.canvas.addEventListener("pointerup", () => this._pointerUp());
    this.canvas.addEventListener("pointercancel", () => {
      this.selecting = false;
    });
    this.canvas.addEventListener("dblclick", () => {
      if (this.onReset)
        this.onReset();
      else
        this.reset();
    });
    this.canvas.addEventListener("pointerleave", () => {
      this._setHoverCursor(false);
      if (this.mode === "cut" && this.cutA && !this.cutB) {
        this.mousePos = null;
        this.drawOverlay();
      }
    });
    const wheelTarget = this.wrap || this.canvas;
    wheelTarget.addEventListener("wheel", (event) => {
      if (!this.values)
        return;
      event.preventDefault();
      this.zoomAt(event.clientX, event.clientY, event.deltaY < 0 ? 1.2 : 1 / 1.2);
    }, { passive: false });
    wheelTarget.addEventListener("scroll", () => this.drawOverlay());
  }
  zoomAt(clientX, clientY, factor) {
    if (!this.wrap || !this.values)
      return;
    const rect = this.canvas.getBoundingClientRect();
    const relX = (clientX - rect.left) / Math.max(1, rect.width);
    const relY = (clientY - rect.top) / Math.max(1, rect.height);
    const before = this.zoom;
    this.zoom = Math.min(16, Math.max(1, this.zoom * factor));
    if (this.zoom === before)
      return;
    this.fit();
    const after = this.canvas.getBoundingClientRect();
    const wrapRect = this.wrap.getBoundingClientRect();
    this.wrap.scrollLeft += after.left + relX * after.width - (wrapRect.left + this.wrap.clientWidth / 2);
    this.wrap.scrollTop += after.top + relY * after.height - (wrapRect.top + this.wrap.clientHeight / 2);
    this.drawOverlay();
  }
  setZoom(value) {
    this.zoom = Math.min(16, Math.max(1, Number(value) || 1));
    this.fit();
    this.drawOverlay();
  }
  resetZoom() {
    if (this.wrap) {
      this.wrap.scrollLeft = 0;
      this.wrap.scrollTop = 0;
    }
    this.setZoom(1);
  }
  setAnnotations(list) {
    this.annotations = Array.isArray(list) ? list : [];
    this._setHoverCursor(false);
    this.drawOverlay();
  }
  setMarkers(list) {
    this.markers = Array.isArray(list) ? list : [];
    this.selectedMarker = -1;
    this.drawOverlay();
  }
  setSelectedMarker(index) {
    this.selectedMarker = Number.isInteger(index) ? index : -1;
    this.drawOverlay();
  }
  setAccentColors(colors) {
    this.accentColors = colors && colors.main ? colors : null;
    this.drawOverlay();
  }
  _markerAt(point) {
    if (!this.markers.length)
      return -1;
    const tolerance = 11 / Math.max(1, this._box().width) * Math.max(1, this.cols);
    let best = -1;
    let bestDistance = tolerance;
    for (let i = this.markers.length - 1;i >= 0; i -= 1) {
      const mark = this.markers[i];
      if (!Number.isFinite(mark.col) || !Number.isFinite(mark.row))
        continue;
      const distance = Math.hypot(point.col - mark.col, point.row - mark.row);
      if (distance <= bestDistance) {
        bestDistance = distance;
        best = i;
      }
    }
    return best;
  }
  setCells(list) {
    this.cells = Array.isArray(list) ? list : [];
    this.selectedCell = this.cells.length ? 0 : -1;
    this.drawOverlay();
  }
  setSelectedCell(index) {
    if (!this.cells.length) {
      this.selectedCell = -1;
      return;
    }
    this.selectedCell = Math.max(0, Math.min(index, this.cells.length - 1));
    this.drawOverlay();
  }
  _setHoverCursor(active) {
    const next = active ? "pointer" : "";
    if (this.canvas.style.cursor !== next)
      this.canvas.style.cursor = next;
  }
  setData(values, rows, cols) {
    this.values = values;
    this.rows = rows;
    this.cols = cols;
    const ratio = Math.min(1, MAX_CANVAS_SIDE / Math.max(rows, cols));
    this.canvas.width = Math.max(1, Math.round(cols * ratio));
    this.canvas.height = Math.max(1, Math.round(rows * ratio));
    this.ratio = ratio;
    this.zoom = 1;
    if (this.emptyEl)
      this.emptyEl.classList.add("hidden");
    this.fit();
    this.drawOverlay();
  }
  setColorFn(colorFn) {
    this.colorFn = colorFn;
  }
  setScale(nmPerPixel, unit) {
    this.nmPerPixel = Number.isFinite(nmPerPixel) ? nmPerPixel : 0;
    if (unit)
      this.unit = unit;
  }
  setPartVisibility(part1Visible, part2Visible) {
    this.part1Visible = part1Visible;
    this.part2Visible = part2Visible;
    this.render();
  }
  render() {
    if (!this.values || !this.colorFn)
      return;
    const { width, height } = this.canvas;
    const image = this.contextCreate();
    const ratio = this.ratio;
    for (let y = 0;y < height; y += 1) {
      const sourceRow = Math.min(this.rows - 1, Math.floor(y / ratio));
      for (let x = 0;x < width; x += 1) {
        const sourceCol = Math.min(this.cols - 1, Math.floor(x / ratio));
        const value = this.values[sourceRow * this.cols + sourceCol];
        const { r, g, b } = this.colorFn(value);
        const i = (y * width + x) * 4;
        image.data[i] = Math.round(clamp012(r) * 255);
        image.data[i + 1] = Math.round(clamp012(g) * 255);
        image.data[i + 2] = Math.round(clamp012(b) * 255);
        image.data[i + 3] = 255;
      }
    }
    this.canvas.getContext("2d").putImageData(image, 0, 0);
    this.drawOverlay();
  }
  contextCreate() {
    const ctx = this.canvas.getContext("2d", { willReadFrequently: true });
    return ctx.createImageData(this.canvas.width, this.canvas.height);
  }
  _box() {
    const rect = this.canvas.getBoundingClientRect();
    return { width: Math.max(1, rect.width), height: Math.max(1, rect.height) };
  }
  _toCss(col, row) {
    const box = this._box();
    return {
      x: (col + 0.5) / Math.max(1, this.cols) * box.width,
      y: (row + 0.5) / Math.max(1, this.rows) * box.height
    };
  }
  _toGrid(event, clamp = true) {
    const rect = this.canvas.getBoundingClientRect();
    const col = (event.clientX - rect.left) / Math.max(1, rect.width) * this.cols - 0.5;
    const row = (event.clientY - rect.top) / Math.max(1, rect.height) * this.rows - 0.5;
    if (!clamp)
      return { col, row };
    return {
      col: Math.min(this.cols - 1, Math.max(0, col)),
      row: Math.min(this.rows - 1, Math.max(0, row))
    };
  }
  drawOverlay() {
    const overlay = this.overlay;
    if (!overlay || !this.overlayCtx)
      return;
    const parent = overlay.offsetParent;
    const rect = this.canvas.getBoundingClientRect();
    if (parent) {
      const parentRect = parent.getBoundingClientRect();
      overlay.style.left = `${rect.left - parentRect.left}px`;
      overlay.style.top = `${rect.top - parentRect.top}px`;
      overlay.style.width = `${rect.width}px`;
      overlay.style.height = `${rect.height}px`;
    }
    const box = this._box();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = Math.round(box.width * dpr);
    const height = Math.round(box.height * dpr);
    if (overlay.width !== width || overlay.height !== height) {
      overlay.width = width;
      overlay.height = height;
    }
    const ctx = this.overlayCtx;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, box.width, box.height);
    if (!this.values)
      return;
    const accent = this.accentColors && this.accentColors.main || cssVar2("--accent", "#5ee9c6");
    const danger = cssVar2("--danger", "#f27d7d");
    const warn = this.accentColors && this.accentColors.alt || cssVar2("--warn", "#f5b759");
    const text = cssVar2("--text", "#e8eef5");
    const surface = cssVar2("--surface", "#0d1016");
    this._drawHiddenHalves(ctx, accent, danger, warn);
    this._drawCut(ctx, { accent, surface });
    this._drawSelection(ctx, accent);
    this._drawAnnotateDraft(ctx, { accent });
    this._drawMeasure(ctx, { accent, surface, text });
    this._drawScaleBar(ctx, { accent, surface, text });
    this._drawAnnotations(ctx, { accent });
    this._drawMarkers(ctx, { accent, warn });
    this._drawCells(ctx, { accent, warn, text });
  }
  _annotationAt(point) {
    if (!this.annotations.length)
      return null;
    const tolerance = 12 / Math.max(1, this._box().width) * Math.max(1, this.cols);
    let nearest = null;
    let area = null;
    for (const mark of this.annotations) {
      if (!Number.isFinite(mark.col) || !Number.isFinite(mark.row))
        continue;
      const width = Number(mark.width) || 0;
      const height = Number(mark.height) || 0;
      if (!area && width > 0 && height > 0 && Math.abs(point.col - mark.col) <= width / 2 && Math.abs(point.row - mark.row) <= height / 2) {
        area = mark;
      }
      const distance = Math.hypot(point.col - mark.col, point.row - mark.row);
      if (distance <= tolerance && (!nearest || distance < nearest.distance)) {
        nearest = { mark, distance };
      }
    }
    if (nearest)
      return nearest.mark;
    return area;
  }
  _drawAnnotations(ctx, { accent }) {
    if (!this.annotations.length)
      return;
    ctx.save();
    ctx.font = '600 7.5px ui-monospace, "Cascadia Mono", monospace';
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    this.annotations.forEach((mark, index) => {
      if (!Number.isFinite(mark.col) || !Number.isFinite(mark.row))
        return;
      const width = Number(mark.width) || 0;
      const height = Number(mark.height) || 0;
      if (width > 0 && height > 0) {
        const a = this._toCss(mark.col - width / 2, mark.row - height / 2);
        const b = this._toCss(mark.col + width / 2, mark.row + height / 2);
        ctx.fillStyle = hexToRgba2(accent, 0.14);
        ctx.fillRect(a.x, a.y, b.x - a.x, b.y - a.y);
        ctx.strokeStyle = accent;
        ctx.lineWidth = 1.4;
        ctx.strokeRect(a.x, a.y, b.x - a.x, b.y - a.y);
      }
      const point = this._toCss(mark.col, mark.row);
      ctx.fillStyle = hexToRgba2(accent, 0.18);
      ctx.beginPath();
      ctx.arc(point.x, point.y, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.arc(point.x, point.y, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = readableOn(accent);
      ctx.fillText(String(index + 1), point.x, point.y + 0.5);
    });
    ctx.restore();
  }
  _drawMarkers(ctx, { accent, warn }) {
    if (!this.markers.length)
      return;
    ctx.save();
    ctx.font = '600 7.5px ui-monospace, "Cascadia Mono", monospace';
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    this.markers.forEach((mark, index) => {
      if (!Number.isFinite(mark.col) || !Number.isFinite(mark.row))
        return;
      const point = this._toCss(mark.col, mark.row);
      const color = mark.key === "protrusion" ? warn : accent;
      if (index === this.selectedMarker) {
        ctx.fillStyle = hexToRgba2(color, 0.38);
        ctx.beginPath();
        ctx.arc(point.x, point.y, 13, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = hexToRgba2(color, 0.18);
      ctx.beginPath();
      ctx.arc(point.x, point.y, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.arc(point.x, point.y, 7, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = color;
      ctx.fillText(String(index + 1), point.x, point.y + 0.5);
    });
    ctx.restore();
  }
  _drawAnnotateDraft(ctx, { accent }) {
    if (!this.annotateRect)
      return;
    const { x1, y1, x2, y2 } = this.annotateRect;
    const a = this._toCss(x1, y1);
    const b = this._toCss(x2, y2);
    ctx.save();
    ctx.setLineDash([5, 4]);
    ctx.strokeStyle = accent;
    ctx.lineWidth = 1.6;
    ctx.fillStyle = hexToRgba2(accent, 0.12);
    ctx.fillRect(a.x, a.y, b.x - a.x, b.y - a.y);
    ctx.strokeRect(a.x, a.y, b.x - a.x, b.y - a.y);
    ctx.restore();
  }
  _drawHiddenHalves(ctx, accent, danger, warn) {
    if (!this.cutLine)
      return;
    const { a, b } = this.cutLine;
    if (this.part1Visible && this.part2Visible)
      return;
    const A = this._toCss(a.col, a.row);
    const B = this._toCss(b.col, b.row);
    let dx = B.x - A.x;
    let dy = B.y - A.y;
    const len = Math.hypot(dx, dy);
    if (len < 0.000001)
      return;
    dx /= len;
    dy /= len;
    const nx = -dy;
    const ny = dx;
    const drawHalf = (side, color, alpha) => {
      const BIG = 20000;
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(A.x - dx * BIG, A.y - dy * BIG);
      ctx.lineTo(A.x + dx * BIG, A.y + dy * BIG);
      ctx.lineTo(A.x + dx * BIG + nx * side * BIG, A.y + dy * BIG + ny * side * BIG);
      ctx.lineTo(A.x - dx * BIG + nx * side * BIG, A.y - dy * BIG + ny * side * BIG);
      ctx.closePath();
      ctx.clip();
      ctx.fillStyle = hexToRgba2(color, alpha);
      ctx.fillRect(0, 0, this._box().width, this._box().height);
      ctx.strokeStyle = hexToRgba2(color, 0.5);
      ctx.lineWidth = 1;
      for (let i = -this._box().height;i < this._box().width + this._box().height; i += 10) {
        ctx.beginPath();
        ctx.moveTo(i, 0);
        ctx.lineTo(i + this._box().height, this._box().height);
        ctx.stroke();
      }
      ctx.restore();
    };
    if (!this.part1Visible)
      drawHalf(1, danger, 0.16);
    if (!this.part2Visible)
      drawHalf(-1, warn, 0.16);
  }
  _drawCut(ctx, { accent, surface }) {
    if (!this.cutLine)
      return;
    const { a, b } = this.cutLine;
    const A = this._toCss(a.col, a.row);
    const B = this._toCss(b.col, b.row);
    ctx.save();
    ctx.lineCap = "round";
    ctx.shadowColor = hexToRgba2(accent, 0.55);
    ctx.shadowBlur = 10;
    ctx.strokeStyle = accent;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(A.x, A.y);
    ctx.lineTo(B.x, B.y);
    ctx.stroke();
    ctx.restore();
    this._drawHandle(ctx, A, "A", accent, surface);
    this._drawHandle(ctx, B, "B", accent, surface);
  }
  _drawHandle(ctx, point, label, color, surface) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(point.x, point.y, 8, 0, Math.PI * 2);
    ctx.fillStyle = hexToRgba2(surface, 0.92);
    ctx.fill();
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = color;
    ctx.font = '600 9px "JetBrains Mono", ui-monospace, monospace';
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(label, point.x, point.y + 0.5);
    ctx.restore();
  }
  _drawCells(ctx, { accent, warn, text }) {
    if (!this.cells.length)
      return;
    ctx.save();
    ctx.lineWidth = 1.6;
    ctx.font = '600 9px ui-monospace, "Cascadia Mono", monospace';
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    this.cells.forEach((cell, index) => {
      const contour = Array.isArray(cell.contour) ? cell.contour : [];
      if (!contour.length)
        return;
      const selected = index === this.selectedCell;
      const color = selected ? accent : warn;
      ctx.fillStyle = selected ? hexToRgba2(accent, 0.18) : hexToRgba2(warn, 0.12);
      ctx.strokeStyle = color;
      ctx.beginPath();
      const first = this._toCss(contour[0][0], contour[0][1]);
      ctx.moveTo(first.x, first.y);
      for (let i = 1;i < contour.length; i += 1) {
        const point = this._toCss(contour[i][0], contour[i][1]);
        ctx.lineTo(point.x, point.y);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      const centroid = Array.isArray(cell.centroid) ? cell.centroid : null;
      if (centroid) {
        const point = this._toCss(centroid[0], centroid[1]);
        ctx.fillStyle = hexToRgba2(color, 0.85);
        ctx.beginPath();
        ctx.arc(point.x, point.y, 11, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = readableOn(color);
        ctx.fillText(String(index + 1), point.x, point.y + 0.5);
      }
    });
    ctx.restore();
  }
  _cellAt(point) {
    for (let i = this.cells.length - 1;i >= 0; i -= 1) {
      const cell = this.cells[i];
      const contour = Array.isArray(cell.contour) ? cell.contour : [];
      if (contour.length < 3)
        continue;
      if (this._pointInPolygon(point, contour))
        return i;
    }
    let nearest = -1;
    let best = 2.5;
    for (let i = 0;i < this.cells.length; i += 1) {
      const centroid = this.cells[i].centroid;
      if (!Array.isArray(centroid))
        continue;
      const distance = Math.hypot(point.col - centroid[0], point.row - centroid[1]);
      if (distance < best) {
        best = distance;
        nearest = i;
      }
    }
    return nearest;
  }
  _pointInPolygon(point, polygon) {
    let inside = false;
    for (let i = 0, j = polygon.length - 1;i < polygon.length; j = i++) {
      const xi = polygon[i][0], yi = polygon[i][1];
      const xj = polygon[j][0], yj = polygon[j][1];
      const intersect = yi > point.row !== yj > point.row && point.col < (xj - xi) * (point.row - yi) / (yj - yi) + xi;
      if (intersect)
        inside = !inside;
    }
    return inside;
  }
  _drawSelection(ctx, accent) {
    if (this.rect) {
      const { x1, y1, x2, y2 } = this.rect;
      const A = this._toCss(x1, y1);
      const B = this._toCss(x2, y2);
      const width = B.x - A.x;
      const height = B.y - A.y;
      ctx.save();
      ctx.fillStyle = hexToRgba2(accent, 0.14);
      ctx.fillRect(A.x, A.y, width, height);
      ctx.strokeStyle = accent;
      ctx.lineWidth = 1.4;
      ctx.setLineDash([6, 4]);
      ctx.strokeRect(A.x + 0.5, A.y + 0.5, width, height);
      ctx.restore();
    }
    if (this.lasso && this.lasso.length > 1) {
      ctx.save();
      ctx.beginPath();
      this.lasso.forEach((point, index) => {
        const css = this._toCss(point.col, point.row);
        if (index === 0)
          ctx.moveTo(css.x, css.y);
        else
          ctx.lineTo(css.x, css.y);
      });
      ctx.closePath();
      ctx.fillStyle = hexToRgba2(accent, 0.12);
      ctx.fill();
      ctx.strokeStyle = accent;
      ctx.lineWidth = 1.4;
      ctx.setLineDash([6, 4]);
      ctx.stroke();
      ctx.restore();
    }
  }
  _drawMeasure(ctx, { accent, surface, text }) {
    if (!this.measure)
      return;
    const { a, b } = this.measure;
    const A = this._toCss(a.col, a.row);
    const B = this._toCss(b.col, b.row);
    ctx.save();
    ctx.lineCap = "round";
    ctx.shadowColor = hexToRgba2(accent, 0.5);
    ctx.shadowBlur = 8;
    ctx.strokeStyle = accent;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(A.x, A.y);
    ctx.lineTo(B.x, B.y);
    ctx.stroke();
    ctx.restore();
    for (const point of [A, B]) {
      ctx.beginPath();
      ctx.arc(point.x, point.y, 4.5, 0, Math.PI * 2);
      ctx.fillStyle = accent;
      ctx.fill();
    }
    const result = this.measureResult;
    const parts = result ? [
      `L ${this.nmPerPixel ? formatLength(result.lateral_nm) : `${formatValue(result.length_px)} ${t("unit.px")}`}`,
      `ΔZ ${formatValue(result.dz)} ${this.unit}`.trim(),
      `${result.slope_deg.toFixed(1)}°`
    ] : [
      `L ${this.nmPerPixel ? formatLength(this._lengthPx(a, b) * this.nmPerPixel) : `${formatValue(this._lengthPx(a, b))} ${t("unit.px")}`}`
    ];
    const label = parts.join(" · ");
    ctx.font = '600 10px "JetBrains Mono", ui-monospace, monospace';
    const width = ctx.measureText(label).width + 14;
    const midX = (A.x + B.x) / 2;
    const midY = (A.y + B.y) / 2;
    const boxX = Math.min(this._box().width - width - 4, Math.max(4, midX - width / 2));
    const boxY = Math.max(4, midY - 26);
    ctx.fillStyle = hexToRgba2(surface, 0.9);
    roundRect(ctx, boxX, boxY, width, 18, 5);
    ctx.fill();
    ctx.strokeStyle = hexToRgba2(accent, 0.55);
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = text;
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText(label, boxX + 7, boxY + 9.5);
  }
  _drawScaleBar(ctx, { accent, surface, text }) {
    const nmPerPixel = this.nmPerPixel;
    if (!nmPerPixel || !this.values)
      return;
    const box = this._box();
    const nmPerCss = (this.cols - 1) * nmPerPixel / box.width;
    if (!Number.isFinite(nmPerCss) || nmPerCss <= 0)
      return;
    const targetPx = 88;
    const raw = nmPerCss * targetPx;
    const nice = niceNumber(raw);
    const width = nice / nmPerCss;
    const x = 12;
    const y = box.height - 16;
    const label = formatLength(nice);
    ctx.save();
    ctx.strokeStyle = accent;
    ctx.lineWidth = 1.6;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + width, y);
    ctx.moveTo(x, y - 3);
    ctx.lineTo(x, y + 3);
    ctx.moveTo(x + width, y - 3);
    ctx.lineTo(x + width, y + 3);
    ctx.stroke();
    ctx.font = '600 10px "JetBrains Mono", ui-monospace, monospace';
    const textWidth = ctx.measureText(label).width + 10;
    ctx.fillStyle = hexToRgba2(surface, 0.78);
    roundRect(ctx, x + width / 2 - textWidth / 2, y - 20, textWidth, 14, 4);
    ctx.fill();
    ctx.fillStyle = text;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(label, x + width / 2, y - 13);
    ctx.restore();
  }
  _lengthPx(a, b) {
    return Math.hypot(b.col - a.col, b.row - a.row);
  }
  _pointerDown(event) {
    if (!this.values)
      return;
    if (!this.mode && this.markers.length) {
      const point = this._toGrid(event);
      const index = this._markerAt(point);
      if (index >= 0) {
        event.preventDefault();
        this.selectedMarker = index;
        this.drawOverlay();
        this.onMarkerClick?.(this.markers[index], index);
        return;
      }
    }
    if (!this.mode && this.cells.length) {
      const point = this._toGrid(event);
      const index = this._cellAt(point);
      if (index >= 0) {
        event.preventDefault();
        this.selectedCell = index;
        this.drawOverlay();
        this.onCellPick?.(index);
        return;
      }
    }
    if (!this.mode && this.annotations.length) {
      const mark = this._annotationAt(this._toGrid(event));
      if (mark) {
        event.preventDefault();
        this.onAnnotationClick?.(mark);
        return;
      }
    }
    if (this.cutLine && !this.mode) {
      event.preventDefault();
      const point = this._toGrid(event);
      const { a, b } = this.cutLine;
      const cross = (b.col - a.col) * (point.row - a.row) - (b.row - a.row) * (point.col - a.col);
      if (this.onTogglePart)
        this.onTogglePart(cross > 0 ? 1 : 2);
      return;
    }
    if (!this.mode)
      return;
    event.preventDefault();
    if (this.mode === "annotate") {
      event.preventDefault();
      this.annotating = true;
      this.annotateStart = this._toGrid(event);
      this.annotateRect = null;
      try {
        this.canvas.setPointerCapture(event.pointerId);
      } catch (err) {}
      this.drawOverlay();
      return;
    }
    if (this.mode === "cut") {
      const point = this._toGrid(event);
      if (!this.cutA || this.cutB) {
        if (this.cutLine) {
          this.cutLine = null;
          if (this.onCutCleared)
            this.onCutCleared();
        }
        this.cutA = point;
        this.cutB = null;
        this.mousePos = point;
        this.onHint?.("cutB");
      } else {
        this.cutB = point;
        if (this._lengthPx(this.cutA, this.cutB) < 1) {
          this.cutB = null;
          return;
        }
        const line = { a: this.cutA, b: this.cutB };
        this.cutLine = line;
        this.mode = null;
        this.mousePos = null;
        if (this.onCut)
          this.onCut(line);
      }
      this.drawOverlay();
      return;
    }
    if (this.mode === "roughness") {
      this.selecting = true;
      this.measure = null;
      this.measureResult = null;
      if (this.selectShape === "lasso") {
        this.lasso = [this._toGrid(event, false)];
        this.rect = null;
      } else {
        const anchor = this._toGrid(event);
        this.anchor = anchor;
        this.rect = { x1: anchor.col, y1: anchor.row, x2: anchor.col, y2: anchor.row };
        this.lasso = null;
      }
      try {
        this.canvas.setPointerCapture(event.pointerId);
      } catch (err) {}
      this.drawOverlay();
      return;
    }
    if (this.mode === "distance") {
      const point = this._toGrid(event);
      if (!this.measure || this.measureResult) {
        this.measure = { a: point, b: point };
        this.measureResult = null;
        this.onHint?.("distanceSecond");
      } else {
        this.measure = { a: this.measure.a, b: point };
        this.measureResult = null;
        if (this.onDistance)
          this.onDistance(this.measure);
      }
      this.drawOverlay();
    }
  }
  _pointerMove(event) {
    if (!this.values)
      return;
    const hoverPoint = this._toGrid(event);
    this._setHoverCursor(!this.mode && !this.annotating && (Boolean(this._annotationAt(hoverPoint)) || this._markerAt(hoverPoint) >= 0));
    if (this.annotating && this.annotateStart) {
      const point = this._toGrid(event);
      this.annotateRect = {
        x1: Math.min(this.annotateStart.col, point.col),
        y1: Math.min(this.annotateStart.row, point.row),
        x2: Math.max(this.annotateStart.col, point.col),
        y2: Math.max(this.annotateStart.row, point.row)
      };
      this.drawOverlay();
      return;
    }
    if (this.mode === "cut" && this.cutA && !this.cutB) {
      this.mousePos = this._toGrid(event);
      this.drawOverlay();
      return;
    }
    if (this.mode === "roughness" && this.selecting) {
      const point = this._toGrid(event, this.selectShape !== "lasso");
      if (this.selectShape === "lasso") {
        const last = this.lasso[this.lasso.length - 1];
        if (this._lengthPx(last, point) > 1.2)
          this.lasso.push(point);
      } else {
        const anchor = this.anchor;
        this.rect = {
          x1: Math.min(anchor.col, point.col),
          y1: Math.min(anchor.row, point.row),
          x2: Math.max(anchor.col, point.col),
          y2: Math.max(anchor.row, point.row)
        };
      }
      this.drawOverlay();
      return;
    }
    if (this.mode === "distance" && this.measure && !this.measureResult) {
      this.measure = { a: this.measure.a, b: this._toGrid(event) };
      this.drawOverlay();
    }
  }
  _pointerUp() {
    if (this.annotating) {
      this.annotating = false;
      const start = this.annotateStart;
      const rect = this.annotateRect;
      this.annotateStart = null;
      this.annotateRect = null;
      this.mode = null;
      this.drawOverlay();
      if (!start)
        return;
      const wide = rect && rect.x2 - rect.x1 >= 2 && rect.y2 - rect.y1 >= 2;
      this.onAnnotate?.(wide ? { rect } : start);
      return;
    }
    if (!this.selecting)
      return;
    this.selecting = false;
    if (this.selectShape === "lasso") {
      const points = this.lasso || [];
      if (points.length < 3) {
        this.onHint?.("small");
        this.lasso = null;
        this.drawOverlay();
        return;
      }
      const cols = points.map((point) => point.col);
      const rows = points.map((point) => point.row);
      if (Math.max(...cols) - Math.min(...cols) < 2 || Math.max(...rows) - Math.min(...rows) < 2) {
        this.onHint?.("small");
        return;
      }
      if (this.onRoughness) {
        this.onRoughness({
          polygon: points.map((point) => [Number(point.col.toFixed(2)), Number(point.row.toFixed(2))])
        });
      }
      return;
    }
    const rect = this.rect;
    if (!rect || rect.x2 - rect.x1 < 2 || rect.y2 - rect.y1 < 2) {
      this.onHint?.("small");
      return;
    }
    if (this.onRoughness)
      this.onRoughness({ rect });
  }
  setMode(mode) {
    const previous = this.mode;
    this.mode = mode;
    this._setHoverCursor(false);
    if (mode !== "roughness") {
      this.rect = null;
      this.lasso = null;
      this.selecting = false;
    }
    if (mode !== "annotate") {
      this.annotating = false;
      this.annotateStart = null;
      this.annotateRect = null;
    }
    if (mode !== "distance" && previous === "distance") {
      this.measure = null;
      this.measureResult = null;
    }
    if (mode === "cut") {
      this.measure = null;
      this.measureResult = null;
      this.cutA = null;
      this.cutB = null;
      this.mousePos = null;
    }
    if (mode === "roughness" || mode === "distance") {
      this.cutA = null;
      this.cutB = null;
      this.mousePos = null;
    }
    this.drawOverlay();
  }
  setSelectShape(shape) {
    this.selectShape = SELECT_MODES.includes(shape) ? shape : "rect";
    this.rect = null;
    this.lasso = null;
    this.selecting = false;
    this.drawOverlay();
  }
  setDistanceResult(result) {
    this.measureResult = result;
    this.drawOverlay();
  }
  clearSelection() {
    this.rect = null;
    this.lasso = null;
    this.selecting = false;
    this.drawOverlay();
  }
  clearCut() {
    this.cutLine = null;
    this.cutA = null;
    this.cutB = null;
    this.mousePos = null;
    this.part1Visible = true;
    this.part2Visible = true;
    this.drawOverlay();
  }
  reset() {
    this.mode = null;
    this.cutA = null;
    this.cutB = null;
    this.cutLine = null;
    this.mousePos = null;
    this.rect = null;
    this.lasso = null;
    this.selecting = false;
    this.measure = null;
    this.measureResult = null;
    this.part1Visible = true;
    this.part2Visible = true;
    this.drawOverlay();
  }
}
function clamp012(value) {
  return value < 0 ? 0 : value > 1 ? 1 : value;
}
function cssVar2(name, fallback) {
  const value = getComputedStyle(document.body).getPropertyValue(name).trim();
  return value || fallback;
}
function readableOn(color) {
  const match = /^#([0-9a-f]{6})$/i.exec(String(color).trim());
  if (!match)
    return "#0d1117";
  const value = parseInt(match[1], 16);
  const r = value >> 16 & 255;
  const g = value >> 8 & 255;
  const b = value & 255;
  const luminance = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
  return luminance > 0.6 ? "#0d1117" : "#f5f0e6";
}
function hexToRgba2(color, alpha) {
  const ctx = hexToRgba2.ctx || (hexToRgba2.ctx = document.createElement("canvas").getContext("2d"));
  ctx.fillStyle = color;
  const value = ctx.fillStyle;
  if (value.startsWith("#")) {
    const hex = value.slice(1);
    const full = hex.length === 3 ? hex.split("").map((c) => c + c).join("") : hex;
    return `rgba(${parseInt(full.slice(0, 2), 16)}, ${parseInt(full.slice(2, 4), 16)}, ${parseInt(full.slice(4, 6), 16)}, ${alpha})`;
  }
  if (value.startsWith("rgb")) {
    return value.replace("rgb(", "rgba(").replace(")", `, ${alpha})`);
  }
  return `rgba(94, 233, 198, ${alpha})`;
}
function roundRect(ctx, x, y, width, height, radius) {
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + width - radius, y);
  ctx.quadraticCurveTo(x + width, y, x + width, y + radius);
  ctx.lineTo(x + width, y + height - radius);
  ctx.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
  ctx.lineTo(x + radius, y + height);
  ctx.quadraticCurveTo(x, y + height, x, y + height - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}
function niceNumber(value) {
  const exponent = Math.floor(Math.log10(Math.max(0.000000001, value)));
  const base = Math.pow(10, exponent);
  const normalized = value / base;
  const step = normalized >= 5 ? 5 : normalized >= 2 ? 2 : 1;
  return step * base;
}

// frontend/js/gallery.js
init_i18n();
var CONCURRENCY = 3;

class Gallery {
  constructor({
    dialog,
    grid,
    emptyEl,
    countEl,
    titleEl,
    searchEl,
    sortEl,
    progressEl,
    onOpen,
    getColorFn,
    onError
  }) {
    this.dialog = dialog;
    this.grid = grid;
    this.emptyEl = emptyEl;
    this.countEl = countEl;
    this.titleEl = titleEl;
    this.searchEl = searchEl;
    this.sortEl = sortEl || null;
    this.progressEl = progressEl;
    this.onOpen = onOpen;
    this.getColorFn = getColorFn;
    this.onError = onError || (() => {});
    this.items = [];
    this.token = 0;
    this.sortMode = "name";
    this.searchEl.addEventListener("input", () => this.applyFilter());
    this.searchEl.addEventListener("keydown", (event) => {
      if (event.key === "Escape") {
        event.stopPropagation();
        this.close();
      }
    });
    if (this.sortEl) {
      this.sortEl.addEventListener("change", () => {
        this.sortMode = this.sortEl.value;
        this.applySort();
      });
    }
    this.grid.addEventListener("click", (event) => {
      const tile = event.target.closest(".tile");
      if (!tile)
        return;
      const item = this.items[Number(tile.dataset.index)];
      if (!item || item.status !== "ready")
        return;
      this.onOpen(item.file);
    });
    this.grid.addEventListener("dblclick", (event) => {
      const tile = event.target.closest(".tile");
      if (!tile)
        return;
      const item = this.items[Number(tile.dataset.index)];
      if (item && item.status === "ready")
        this.onOpen(item.file);
    });
  }
  get isOpen() {
    return !this.dialog.hidden;
  }
  async show(files, label = "") {
    this.token += 1;
    const token = this.token;
    const all = Array.from(files || []);
    const spm = all.filter((file) => file.name.toLowerCase().endsWith(".spm"));
    const skipped = all.length - spm.length;
    this.items = spm.map((file) => ({
      file,
      name: file.name,
      size: file.size || 0,
      date: file.lastModified || 0,
      status: "pending",
      channel: "",
      meta: "",
      scale: "",
      error: "",
      values: null,
      rows: 0,
      cols: 0,
      canvas: null,
      tile: null
    }));
    this.dialog.hidden = false;
    this.titleEl.textContent = label ? `${t("gallery.title")} · ${label}` : t("gallery.title");
    this.searchEl.placeholder = t("gallery.search");
    if (this.sortEl)
      this.sortEl.value = this.sortMode;
    this.countEl.textContent = spm.length ? `${t("gallery.files", { n: spm.length })}` + (skipped ? ` · ${t("gallery.skipped", { n: skipped })}` : "") : t("gallery.noFiles");
    this.searchEl.value = "";
    this.render();
    this.setProgress(0, spm.length);
    if (!spm.length)
      return;
    const queue = this.items.slice();
    let done = 0;
    let cursor = 0;
    const worker = async () => {
      while (true) {
        if (token !== this.token)
          return;
        const index = cursor;
        cursor += 1;
        if (index >= queue.length)
          return;
        const item = queue[index];
        try {
          const preview = await previewSpm(item.file);
          if (token !== this.token)
            return;
          this.fillTile(item, preview);
        } catch (error) {
          if (token !== this.token)
            return;
          item.status = "error";
          item.error = error.message;
          this.paintTile(item);
        }
        done += 1;
        this.setProgress(done, queue.length);
      }
    };
    await Promise.all(Array.from({ length: Math.min(CONCURRENCY, queue.length) }, () => worker()));
  }
  close() {
    this.token += 1;
    this.items = [];
    this.grid.replaceChildren();
    this.dialog.hidden = true;
  }
  fillTile(item, preview) {
    let values;
    try {
      values = decodeFloat32(preview.thumb_b64, preview.thumb_rows, preview.thumb_cols);
    } catch (error) {
      item.status = "error";
      item.error = error.message;
      this.paintTile(item);
      return;
    }
    item.status = "ready";
    item.channel = preview.label || preview.channel || "";
    item.meta = `${preview.rows}×${preview.cols}`;
    item.scale = preview.scale_nm_per_pixel ? formatScale(preview.scale_nm_per_pixel) : "";
    item.values = values;
    item.rows = preview.thumb_rows;
    item.cols = preview.thumb_cols;
    item.unit = preview.unit || "";
    item.canvas = drawThumb(values, preview.thumb_rows, preview.thumb_cols, this.getColorFn());
    this.paintTile(item);
  }
  thumbCanvas(name, side = 30) {
    const item = this.items.find((entry) => entry.name === name && entry.values);
    if (!item)
      return null;
    return drawThumb(item.values, item.rows, item.cols, this.getColorFn(), side);
  }
  render() {
    this.grid.replaceChildren();
    this.emptyEl.hidden = this.items.length > 0;
    this.items.forEach((item, index) => {
      const tile = document.createElement("button");
      tile.type = "button";
      tile.className = "tile";
      tile.dataset.index = String(index);
      tile.title = item.name;
      const thumb = document.createElement("span");
      thumb.className = "tile-thumb";
      const spinner = document.createElement("span");
      spinner.className = "tile-spinner";
      const errorMark = document.createElement("span");
      errorMark.className = "tile-error-mark";
      thumb.append(spinner, errorMark);
      const name = document.createElement("span");
      name.className = "tile-name";
      name.textContent = item.name;
      const meta = document.createElement("span");
      meta.className = "tile-meta";
      const channel = document.createElement("span");
      channel.className = "tile-channel";
      channel.textContent = "…";
      const size = document.createElement("span");
      size.className = "tile-size";
      size.textContent = formatBytes(item.size);
      meta.append(channel, size);
      const detail = document.createElement("span");
      detail.className = "tile-detail";
      detail.textContent = "";
      tile.append(thumb, name, meta, detail);
      item.tile = tile;
      this.grid.append(tile);
    });
    this.applySort();
    this.applyFilter();
  }
  paintTile(item) {
    if (!item.tile)
      return;
    const ready = item.status === "ready";
    item.tile.classList.toggle("ready", ready);
    item.tile.classList.toggle("error", item.status === "error");
    const thumb = item.tile.querySelector(".tile-thumb");
    const channel = item.tile.querySelector(".tile-channel");
    const size = item.tile.querySelector(".tile-size");
    const detail = item.tile.querySelector(".tile-detail");
    const errorMark = item.tile.querySelector(".tile-error-mark");
    if (ready && item.canvas && thumb) {
      thumb.querySelector("canvas")?.remove();
      thumb.append(item.canvas);
      item.canvas = null;
    }
    if (channel)
      channel.textContent = ready ? item.channel || item.meta : "";
    if (size)
      size.textContent = ready ? item.meta : formatBytes(item.size);
    if (detail) {
      detail.textContent = ready ? [item.scale, item.unit ? `Z ${item.unit}` : ""].filter(Boolean).join(" · ") : "";
    }
    if (errorMark && item.status === "error") {
      errorMark.textContent = item.error || "—";
      item.tile.title = `${item.name}
${item.error}`;
    }
  }
  applySort() {
    const mode = this.sortMode;
    const sorted = [...this.items].sort((a, b) => {
      if (mode === "size")
        return b.size - a.size;
      if (mode === "date")
        return b.date - a.date;
      return a.name.localeCompare(b.name, "ru", { numeric: true, sensitivity: "base" });
    });
    sorted.forEach((item, index) => {
      if (!item.tile)
        return;
      item.tile.dataset.index = String(index);
      this.grid.append(item.tile);
    });
    this.items = sorted;
  }
  applyFilter() {
    const query = this.searchEl.value.trim().toLowerCase();
    for (const item of this.items) {
      if (!item.tile)
        continue;
      item.tile.hidden = Boolean(query) && !item.name.toLowerCase().includes(query);
    }
  }
  setProgress(done, total) {
    if (!total) {
      this.progressEl.textContent = t("gallery.none");
      return;
    }
    this.progressEl.textContent = done >= total ? t("gallery.done", { n: total }) : t("gallery.progress", { done, total });
  }
}
function drawThumb(values, rows, cols, colorFn, side = 0) {
  const canvas = document.createElement("canvas");
  canvas.width = side || cols;
  canvas.height = side || rows;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  const image = context.createImageData(canvas.width, canvas.height);
  const sorted = Float32Array.from(values).sort();
  const lo = sorted[Math.floor(sorted.length * 0.02)] ?? 0;
  const hi = sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.98))] ?? 1;
  for (let y = 0;y < canvas.height; y += 1) {
    const sourceRow = Math.min(rows - 1, Math.floor(y / canvas.height * rows));
    for (let x = 0;x < canvas.width; x += 1) {
      const sourceCol = Math.min(cols - 1, Math.floor(x / canvas.width * cols));
      const { r, g, b } = colorFn(values[sourceRow * cols + sourceCol], lo, hi);
      const offset = (y * canvas.width + x) * 4;
      image.data[offset] = Math.round(clamp013(r) * 255);
      image.data[offset + 1] = Math.round(clamp013(g) * 255);
      image.data[offset + 2] = Math.round(clamp013(b) * 255);
      image.data[offset + 3] = 255;
    }
  }
  context.putImageData(image, 0, 0);
  return canvas;
}
var clamp013 = (value) => value < 0 ? 0 : value > 1 ? 1 : value;
function formatBytes(bytes) {
  if (!bytes)
    return `0 ${t("unit.bytes")}`;
  const units = [t("unit.bytes"), t("unit.kb"), t("unit.mb"), t("unit.gb")];
  let value = bytes;
  let index = 0;
  while (value >= 1024 && index < units.length - 1) {
    value /= 1024;
    index += 1;
  }
  return `${value.toFixed(value >= 10 || index === 0 ? 0 : 1)} ${units[index]}`;
}
function formatScale(value) {
  const unit = t("unit.nmPerPx");
  if (value >= 10)
    return `${value.toFixed(0)} ${unit}`;
  if (value >= 1)
    return `${value.toFixed(1)} ${unit}`;
  return `${value.toFixed(2)} ${unit}`;
}

// frontend/js/library.js
init_i18n();

// frontend/js/icons.js
var ICONS = {
  trash: '<path d="M4.8 7.4h14.4"/>' + '<path d="M9.4 7.4V5.3a1.4 1.4 0 0 1 1.4-1.4h2.4a1.4 1.4 0 0 1 1.4 1.4v2.1"/>' + '<path d="M6.7 7.4l.75 11.1a1.8 1.8 0 0 0 1.8 1.7h5.5a1.8 1.8 0 0 0 1.8-1.7l.75-11.1"/>' + '<path d="M10.5 10.9v5.8M13.5 10.9v5.8"/>',
  star: '<path d="M12 4.1l2.42 4.9 5.4.79-3.91 3.81.92 5.38L12 16.44l-4.83 2.54.92-5.38-3.91-3.81 5.4-.79z"/>',
  starFilled: '<path d="M12 4.1l2.42 4.9 5.4.79-3.91 3.81.92 5.38L12 16.44l-4.83 2.54.92-5.38-3.91-3.81 5.4-.79z" fill="currentColor"/>',
  eye: '<path d="M2.8 12s3.8-6.1 9.2-6.1S21.2 12 21.2 12s-3.8 6.1-9.2 6.1S2.8 12 2.8 12z"/>' + '<circle cx="12" cy="12" r="2.9"/>',
  eyeOff: '<path d="M2.8 12s3.8-6.1 9.2-6.1S21.2 12 21.2 12s-3.8 6.1-9.2 6.1S2.8 12 2.8 12z"/>' + '<circle cx="12" cy="12" r="2.9"/>' + '<path d="M4.6 4.6l14.8 14.8"/>',
  check: '<path d="M5.2 12.9l4.4 4.3L18.8 7.4"/>',
  copy: '<rect x="8.6" y="8.6" width="10.8" height="10.8" rx="1.8"/>' + '<path d="M15.4 8.6V6.4a1.8 1.8 0 0 0-1.8-1.8H6.4a1.8 1.8 0 0 0-1.8 1.8v7.2a1.8 1.8 0 0 0 1.8 1.8h2.2"/>',
  close: '<path d="M6.6 6.6l10.8 10.8M17.4 6.6L6.6 17.4"/>'
};
function icon(name) {
  const body = ICONS[name];
  if (!body)
    return "";
  return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"' + ' stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">' + body + "</svg>";
}

// frontend/js/library.js
function node(tag, className, text) {
  const element = document.createElement(tag);
  if (className)
    element.className = className;
  if (text !== undefined && text !== null)
    element.textContent = text;
  return element;
}
function folderGlyph(className = "folder-glyph") {
  return `<svg class="${className}" viewBox="0 0 24 24" fill="none" stroke="currentColor"` + ' stroke-width="1.25" stroke-linejoin="round" aria-hidden="true" focusable="false">' + '<path d="M2.9 7.6c0-.9.7-1.6 1.6-1.6h4.3l1.7 2h9c.9 0 1.6.7 1.6 1.6v8.5c0 .9-.7 1.6-1.6 1.6H4.5c-.9 0-1.6-.7-1.6-1.6z"/>' + '<path d="M3.1 10.6h17.8" opacity="0.5"/>' + '<path d="M19.2 1.4c.22 1.42.22 1.42 1.65 1.65-1.42.22-1.42.22-1.65 1.65-.22-1.42-.22-1.42-1.65-1.65 1.42-.22 1.42-.22 1.65-1.65z" fill="#e7bb70" stroke="none"/>' + "</svg>";
}

class LibraryDialog {
  constructor({
    dialog,
    grid,
    empty,
    count,
    search,
    sort,
    addBtn,
    localBtn,
    folderBtn,
    folderInput,
    foldersEl,
    foldersList,
    foldersCount,
    crumbsEl,
    barEl,
    closeBtn,
    input,
    status,
    request,
    onOpen,
    onLocal,
    toast,
    getColor
  }) {
    this.dialog = dialog;
    this.grid = grid;
    this.empty = empty;
    this.countEl = count;
    this.searchEl = search;
    this.sortEl = sort;
    this.addBtn = addBtn;
    this.localBtn = localBtn;
    this.folderBtn = folderBtn;
    this.folderInput = folderInput;
    this.foldersEl = foldersEl;
    this.foldersList = foldersList || foldersEl;
    this.foldersCount = foldersCount || null;
    this.crumbsEl = crumbsEl || null;
    this.barEl = barEl || null;
    this.closeBtn = closeBtn;
    this.input = input;
    this.statusEl = status;
    this.request = request;
    this.onOpen = onOpen || (() => {});
    this.onLocal = onLocal || (() => {});
    this.toast = toast || (() => {});
    this.getColor = getColor || (() => palette("copper"));
    this.items = [];
    this.folders = [];
    this.sortMode = "date";
    this.busy = false;
    this.currentFolder = "";
    this.closeBtn?.addEventListener("click", () => this.close());
    this.dialog?.addEventListener("click", (event) => {
      if (event.target === this.dialog)
        this.close();
    });
    this.addBtn?.addEventListener("click", () => this.input?.click());
    this.input?.addEventListener("change", () => {
      const files = Array.from(this.input.files || []);
      this.input.value = "";
      if (files.length)
        this.addFiles(files);
    });
    this.localBtn?.addEventListener("click", () => {
      this.close();
      this.onLocal();
    });
    this.folderBtn?.addEventListener("click", () => this.folderInput?.click());
    this.folderInput?.addEventListener("change", () => {
      const files = Array.from(this.folderInput.files || []);
      this.folderInput.value = "";
      if (files.length)
        this.addFolder(files);
    });
    this.searchEl?.addEventListener("input", () => this.render());
    this.searchEl?.addEventListener("keydown", (event) => {
      if (event.key === "Escape") {
        event.stopPropagation();
        this.close();
      }
    });
    this.sortEl?.addEventListener("change", () => {
      this.sortMode = this.sortEl.value;
      this.render();
    });
  }
  get isOpen() {
    return Boolean(this.dialog && !this.dialog.hidden);
  }
  show() {
    if (!this.dialog)
      return;
    this.dialog.hidden = false;
    this.currentFolder = "";
    this.searchEl.value = "";
    this.statusEl.textContent = "";
    this.load();
    setTimeout(() => this.searchEl?.focus(), 40);
  }
  close() {
    if (!this.dialog)
      return;
    this.dialog.hidden = true;
    this.input.value = "";
  }
  async load() {
    this.statusEl.textContent = t("library.loading");
    try {
      const [items, folders] = await Promise.all([
        this.request("/api/library?scope=mine"),
        this.request("/api/folders?scope=mine")
      ]);
      this.items = items || [];
      this.folders = folders || [];
    } catch (error) {
      this.items = [];
      this.folders = [];
      this.statusEl.textContent = error.message;
      this.toast(error.message, "error");
    }
    this.render();
  }
  render() {
    if (!this.grid)
      return;
    const query = (this.searchEl?.value || "").trim().toLowerCase();
    const visible = this.sorted().filter((item) => {
      if (query)
        return String(item.filename || "").toLowerCase().includes(query);
      return (item.folder || "") === this.currentFolder;
    });
    const children = query ? [] : this.folderChildren(this.currentFolder);
    this.renderMenu(query);
    this.renderCrumbs(query);
    this.grid.replaceChildren();
    for (const child of children)
      this.grid.append(this.folderCard(child));
    for (const item of visible)
      this.grid.append(this.card(item));
    const prefix = this.currentFolder ? `${this.currentFolder}/` : "";
    const nestedFiles = this.folders.some((folder) => folder.files > 0 && (!this.currentFolder || folder.path.startsWith(prefix)));
    const rootWithFiles = !query && !this.currentFolder && this.items.length > 0;
    this.empty.hidden = visible.length > 0 || nestedFiles || rootWithFiles;
    this.empty.textContent = query ? t("library.notFound") : this.items.length ? t("library.folderEmpty") : t("library.empty");
    this.countEl.textContent = visible.length ? t("library.count", { n: visible.length }) : this.items.length ? this.currentFolder ? t("library.folderFiles", { n: 0 }) : t("library.count", { n: this.items.length }) : t("library.subtitle");
    if (!this.statusEl.textContent || this.statusEl.textContent === t("library.loading")) {
      this.statusEl.textContent = "";
    }
  }
  folderChildren(path) {
    const parent = path || "";
    return this.sortedFolders().filter((folder) => folder.parent === parent && folder.path !== parent);
  }
  sortedFolders() {
    return [...this.folders].sort((a, b) => String(a.path).localeCompare(String(b.path), "ru", { numeric: true, sensitivity: "base" }));
  }
  renderMenu(query) {
    if (!this.foldersEl)
      return;
    const show = !query && this.folders.length > 0;
    this.foldersEl.hidden = !show;
    if (!show) {
      this.foldersList.replaceChildren();
      return;
    }
    if (this.foldersCount)
      this.foldersCount.textContent = String(this.folders.length);
    this.foldersList.replaceChildren();
    const rootRow = node("div", "library-folder-row");
    const rootButton = node("button", "library-folder-entry");
    rootButton.type = "button";
    rootButton.innerHTML = folderGlyph("folder-glyph small");
    rootButton.append(node("span", "library-folder-name", t("library.allFiles")));
    rootButton.append(node("span", "library-folder-count", String(this.items.length)));
    rootButton.classList.toggle("current", !this.currentFolder);
    rootButton.addEventListener("click", () => this.enterFolder(""));
    rootRow.append(rootButton);
    this.foldersList.append(rootRow);
    for (const folder of this.sortedFolders()) {
      const row = node("div", "library-folder-row");
      row.style.setProperty("--depth", String(folder.depth || 0));
      const entry = node("button", "library-folder-entry");
      entry.type = "button";
      entry.title = folder.path;
      entry.innerHTML = folderGlyph("folder-glyph small");
      entry.append(node("span", "library-folder-name", folder.name));
      entry.append(node("span", "library-folder-count", String(folder.files || 0)));
      entry.classList.toggle("current", folder.path === this.currentFolder);
      entry.addEventListener("click", () => this.enterFolder(folder.path));
      const eye = node("button", "library-folder-eye");
      eye.type = "button";
      eye.title = t(folder.is_public ? "library.folderUnpublish" : "library.folderPublish");
      eye.innerHTML = icon(folder.is_public ? "eye" : "eyeOff");
      eye.classList.toggle("on", Boolean(folder.is_public));
      eye.addEventListener("click", () => this.toggleFolder(folder));
      row.append(entry, eye);
      this.foldersList.append(row);
    }
  }
  renderCrumbs(query) {
    if (!this.crumbsEl || !this.barEl)
      return;
    const show = !query && Boolean(this.currentFolder);
    this.barEl.hidden = !show;
    if (!show) {
      this.crumbsEl.replaceChildren();
      return;
    }
    this.crumbsEl.replaceChildren();
    const root = node("button", "library-crumb", t("library.folderRoot"));
    root.type = "button";
    root.addEventListener("click", () => this.enterFolder(""));
    this.crumbsEl.append(root);
    const segments = this.currentFolder.split("/");
    segments.forEach((segment, index) => {
      this.crumbsEl.append(node("span", "library-crumb-sep", "/"));
      const path = segments.slice(0, index + 1).join("/");
      const last = index === segments.length - 1;
      const button = node("button", "library-crumb", segment);
      button.type = "button";
      button.classList.toggle("current", last);
      if (!last)
        button.addEventListener("click", () => this.enterFolder(path));
      this.crumbsEl.append(button);
    });
  }
  folderCard(folder) {
    const card = node("button", "library-card folder-card");
    card.type = "button";
    card.title = folder.path;
    const thumb = node("div", "library-thumb folder-thumb");
    thumb.innerHTML = folderGlyph();
    const body = node("div", "library-card-body");
    body.append(node("strong", "library-title", folder.name));
    const meta = node("div", "library-meta");
    meta.append(node("span", null, t("library.folderFiles", { n: folder.files || 0 })));
    const subfolders = this.folderChildren(folder.path).length;
    if (subfolders)
      meta.append(node("span", null, t("library.subfolders", { n: subfolders })));
    if (folder.is_public)
      meta.append(node("span", "badge", t("library.publishedBadge")));
    body.append(meta);
    card.append(thumb, body);
    card.addEventListener("click", () => this.enterFolder(folder.path));
    return card;
  }
  async toggleFolder(folder) {
    const value = !folder.is_public;
    try {
      await this.request(`/api/folders/${folder.id}`, {
        method: "PATCH",
        body: { is_public: value }
      });
      await this.load();
      this.toast(t(value ? "library.folderPublished" : "library.folderUnpublished", {
        name: folder.name
      }), "success");
    } catch (error) {
      this.toast(error.message, "error");
    }
  }
  enterFolder(path) {
    this.currentFolder = path || "";
    this.render();
  }
  sorted() {
    const mode = this.sortMode;
    return [...this.items].sort((a, b) => {
      if (mode === "name") {
        return String(a.filename).localeCompare(String(b.filename), "ru", {
          numeric: true,
          sensitivity: "base"
        });
      }
      if (mode === "size")
        return Number(b.size_bytes || 0) - Number(a.size_bytes || 0);
      return String(b.created_at || "").localeCompare(String(a.created_at || ""));
    });
  }
  card(item) {
    const card = node("article", "library-card");
    const thumb = node("canvas", "library-thumb");
    thumb.width = 168;
    thumb.height = 112;
    this.paintThumb(thumb, item.thumb);
    const body = node("div", "library-card-body");
    const title = node("strong", "library-title", item.filename);
    title.title = item.filename;
    const meta = node("div", "library-meta");
    meta.append(node("span", null, `${item.rows}×${item.cols}`), node("span", null, sizeText(item.size_bytes)), node("span", null, item.unit || ""));
    if (item.is_public)
      meta.append(node("span", "badge", t("library.publishedBadge")));
    if (item.folder && (this.searchEl?.value || "").trim()) {
      meta.append(node("span", "muted", item.folder));
    }
    const actions = node("div", "card-actions");
    const open = node("button", "btn small primary", t("account.open"));
    open.type = "button";
    open.addEventListener("click", () => this.onOpen(item));
    actions.append(open);
    const pub = document.createElement("button");
    pub.type = "button";
    pub.className = "btn small icon";
    pub.title = t(item.is_public ? "library.unpublish" : "library.publish");
    pub.innerHTML = icon(item.is_public ? "eye" : "eyeOff");
    pub.addEventListener("click", () => this.setPublic(item, !item.is_public));
    actions.append(pub);
    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "btn small icon danger";
    remove.title = t("account.delete");
    remove.innerHTML = icon("trash");
    remove.addEventListener("click", () => this.remove(item));
    actions.append(remove);
    body.append(title, meta, actions);
    card.append(thumb, body);
    return card;
  }
  paintThumb(canvas, thumb) {
    if (!thumb || !thumb.data_b64) {
      canvas.classList.add("empty");
      return;
    }
    try {
      const values = decodeFloat32(thumb.data_b64, thumb.rows, thumb.cols);
      const context = canvas.getContext("2d");
      const image = context.createImageData(thumb.cols, thumb.rows);
      const fn = this.getColor();
      const lo = Number.isFinite(thumb.min) ? thumb.min : 0;
      const hi = Number.isFinite(thumb.max) ? thumb.max : 1;
      for (let i = 0;i < values.length; i += 1) {
        const { r, g, b } = sampleColor(fn, values[i], lo, hi, 0, 0);
        image.data[i * 4] = Math.round(Math.max(0, Math.min(1, r)) * 255);
        image.data[i * 4 + 1] = Math.round(Math.max(0, Math.min(1, g)) * 255);
        image.data[i * 4 + 2] = Math.round(Math.max(0, Math.min(1, b)) * 255);
        image.data[i * 4 + 3] = 255;
      }
      const buffer = document.createElement("canvas");
      buffer.width = thumb.cols;
      buffer.height = thumb.rows;
      buffer.getContext("2d").putImageData(image, 0, 0);
      const scale = Math.min(canvas.width / thumb.cols, canvas.height / thumb.rows);
      const dw = Math.max(1, Math.round(thumb.cols * scale));
      const dh = Math.max(1, Math.round(thumb.rows * scale));
      context.fillStyle = getComputedStyle(document.body).getPropertyValue("--paper-2").trim() || "#e6e0d0";
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.imageSmoothingEnabled = true;
      context.drawImage(buffer, Math.round((canvas.width - dw) / 2), Math.round((canvas.height - dh) / 2), dw, dh);
    } catch (error) {
      canvas.classList.add("empty");
    }
  }
  async setPublic(item, value) {
    try {
      await this.request(`/api/library/${item.id}`, {
        method: "PATCH",
        body: { is_public: Boolean(value) }
      });
      await this.load();
      this.toast(t(value ? "library.published" : "library.unpublished", { name: item.filename }), "success");
    } catch (error) {
      this.toast(error.message, "error");
    }
  }
  async remove(item) {
    if (!window.confirm(t("library.deleteConfirm", { name: item.filename })))
      return;
    try {
      await this.request(`/api/library/${item.id}`, { method: "DELETE" });
      await this.load();
      this.toast(t("library.deleted", { name: item.filename }), "success");
    } catch (error) {
      this.toast(error.message, "error");
    }
  }
  async addFiles(files) {
    if (this.busy)
      return;
    const spm = files.filter((file) => file.name.toLowerCase().endsWith(".spm"));
    if (!spm.length) {
      this.toast(t("library.onlySpm"), "error");
      return;
    }
    this.busy = true;
    if (this.addBtn)
      this.addBtn.disabled = true;
    let saved = 0;
    try {
      for (const [index, file] of spm.entries()) {
        this.statusEl.textContent = t("library.uploading", {
          done: index + 1,
          total: spm.length,
          name: file.name
        });
        const session = await uploadSpm(file);
        await this.request(`/api/library/from-session/${session.session_id}`, {
          method: "POST",
          body: { is_public: false }
        });
        saved += 1;
      }
      await this.load();
      this.toast(t("library.added", { n: saved }), "success");
    } catch (error) {
      this.toast(error.message, "error");
      await this.load();
    } finally {
      this.busy = false;
      if (this.addBtn)
        this.addBtn.disabled = false;
    }
  }
  async addFolder(files) {
    if (this.busy)
      return;
    const spm = files.filter((file) => file.name.toLowerCase().endsWith(".spm"));
    if (!spm.length) {
      this.toast(t("library.onlySpm"), "error");
      return;
    }
    this.busy = true;
    for (const button of [this.addBtn, this.folderBtn])
      if (button)
        button.disabled = true;
    let saved = 0;
    let rootFolder = "";
    try {
      for (const [index, file] of spm.entries()) {
        this.statusEl.textContent = t("library.saving", {
          done: index + 1,
          total: spm.length,
          name: file.name
        });
        const relative = file.webkitRelativePath || file.name;
        const parts = relative.split("/");
        const folder = parts.slice(0, -1).join("/");
        if (!rootFolder && parts.length > 1)
          rootFolder = parts[0];
        const session = await uploadSpm(file);
        await this.request(`/api/library/from-session/${session.session_id}`, {
          method: "POST",
          body: { is_public: false, folder }
        });
        saved += 1;
      }
      await this.load();
      if (rootFolder)
        this.enterFolder(rootFolder);
      this.toast(t("library.folderAdded", { n: saved }), "success");
    } catch (error) {
      this.toast(error.message, "error");
      await this.load();
    } finally {
      this.busy = false;
      for (const button of [this.addBtn, this.folderBtn])
        if (button)
          button.disabled = false;
    }
  }
  reload() {
    if (this.isOpen)
      this.load();
  }
}
function sizeText(bytes) {
  const value = Number(bytes) || 0;
  if (!value)
    return "0 B";
  const units = ["B", "KB", "MB", "GB"];
  let size = value;
  let index = 0;
  while (size >= 1024 && index < units.length - 1) {
    size /= 1024;
    index += 1;
  }
  return `${size.toFixed(size >= 10 || index === 0 ? 0 : 1)} ${units[index]}`;
}

// frontend/js/analysis.js
init_i18n();
function node2(tag, className, text) {
  const element = document.createElement(tag);
  if (className)
    element.className = className;
  if (text !== undefined && text !== null)
    element.textContent = text;
  return element;
}

class AnalysisPanel {
  constructor({
    dialog,
    closeBtn,
    heightSelect,
    secondSelect,
    runBtn,
    exportBtn,
    geoBtn,
    deleteBtn,
    undoBtn,
    spinner,
    body,
    status,
    request,
    getContext,
    onPoints,
    onCells,
    onSelect,
    toast
  }) {
    this.dialog = dialog;
    this.closeBtn = closeBtn;
    this.heightSelect = heightSelect;
    this.secondSelect = secondSelect;
    this.runBtn = runBtn;
    this.exportBtn = exportBtn;
    this.geoBtn = geoBtn;
    this.deleteBtn = deleteBtn;
    this.undoBtn = undoBtn;
    this.spinner = spinner;
    this.body = body;
    this.statusEl = status;
    this.request = request;
    this.getContext = getContext;
    this.onPoints = onPoints || (() => {});
    this.onCells = onCells || (() => {});
    this.onSelect = onSelect || (() => {});
    this.toast = toast || (() => {});
    this.result = null;
    this.lastSessionId = null;
    this.selected = 0;
    this.selectedPoint = -1;
    this.onPointSelect = null;
    this.busy = false;
    this.deleted = [];
    this.closeBtn?.addEventListener("click", () => this.close());
    this.dialog?.addEventListener("click", (event) => {
      if (event.target === this.dialog)
        this.close();
    });
    this.runBtn?.addEventListener("click", () => this.run());
    this.exportBtn?.addEventListener("click", () => this.exportCsv());
    this.geoBtn?.addEventListener("click", () => this.exportGeoJson());
    this.deleteBtn?.addEventListener("click", () => this.deleteSelected());
    this.undoBtn?.addEventListener("click", () => this.undoDelete());
    this.heightSelect?.addEventListener("change", () => this.run());
    this.secondSelect?.addEventListener("change", () => this.run());
  }
  get isOpen() {
    return Boolean(this.dialog && !this.dialog.hidden);
  }
  toggle() {
    if (this.isOpen)
      this.close();
    else
      this.open();
  }
  open() {
    if (!this.dialog)
      return;
    this.dialog.hidden = false;
    const context = this.getContext?.() || {};
    this._fillChannels(context);
    if (this.runBtn)
      this.runBtn.disabled = !context.sessionId;
    if (this.exportBtn)
      this.exportBtn.disabled = !this.result?.cells?.length;
    if (this.geoBtn)
      this.geoBtn.disabled = !this.result?.cells?.length;
    if (this.deleteBtn)
      this.deleteBtn.disabled = !this.result?.cells?.length;
    if (!context.sessionId) {
      this._message(t("analysis.empty"));
      return;
    }
    if (this.result && this.lastSessionId === context.sessionId) {
      this.render();
      this._syncButtons();
      return;
    }
    this._loadCached(context).then((loaded) => {
      if (loaded) {
        this.render();
        this._syncButtons();
      } else {
        this.run();
      }
    });
  }
  close() {
    if (!this.dialog)
      return;
    this.dialog.hidden = true;
  }
  _fillChannels(context) {
    const channels = context.channels || [];
    const labels = context.labels || {};
    const fill = (select, withEmpty) => {
      if (!select)
        return;
      select.replaceChildren();
      if (withEmpty)
        select.append(new Option(t("analysis.none"), ""));
      for (const name of channels) {
        select.append(new Option(labels[name] || name, name));
      }
      select.disabled = !channels.length;
    };
    fill(this.heightSelect, false);
    fill(this.secondSelect, true);
    if (this.heightSelect && context.height)
      this.heightSelect.value = context.height;
    if (this.secondSelect)
      this.secondSelect.value = context.second || "";
  }
  _message(text) {
    if (!this.body)
      return;
    this.body.replaceChildren(node2("p", "analysis-empty", text));
  }
  async _loadCached(context) {
    try {
      const response = await this.request(`/api/files/${context.sessionId}/cells`);
      const result = response?.result;
      if (!result)
        return false;
      const params = response?.params || [];
      const height = this.heightSelect?.value || context.height;
      const second = this.secondSelect?.value || "";
      if (params[0] !== height || (params[1] || "") !== (second || ""))
        return false;
      this.result = result;
      this.lastSessionId = context.sessionId;
      this.selected = 0;
      this.deleted = [];
      this.onCells(result.cells || []);
      this.onSelect(0);
      return true;
    } catch (error) {
      return false;
    }
  }
  _syncButtons() {
    const has = !!this.result?.cells?.length;
    if (this.exportBtn)
      this.exportBtn.disabled = !has;
    if (this.geoBtn)
      this.geoBtn.disabled = !has;
    if (this.deleteBtn)
      this.deleteBtn.disabled = !has;
    if (this.undoBtn)
      this.undoBtn.hidden = !this.deleted.length;
  }
  async run() {
    if (this.busy)
      return;
    const context = this.getContext?.() || {};
    if (!context.sessionId) {
      this._message(t("analysis.empty"));
      return;
    }
    this.busy = true;
    if (this.runBtn)
      this.runBtn.disabled = true;
    if (this.exportBtn)
      this.exportBtn.disabled = true;
    if (this.spinner)
      this.spinner.hidden = false;
    if (this.statusEl)
      this.statusEl.textContent = t("analysis.running");
    try {
      const result = await this.request("/api/cells/analyze", {
        method: "POST",
        body: {
          session_id: context.sessionId,
          height_channel: this.heightSelect?.value || context.height || null,
          second_channel: this.secondSelect?.value || null
        }
      });
      this.result = result;
      this.lastSessionId = context.sessionId;
      this.selected = 0;
      this.onCells(result.cells || []);
      this.onSelect(0);
      this.render();
      this._syncButtons();
      if (this.statusEl)
        this.statusEl.textContent = t("analysis.done");
    } catch (error) {
      this._message(error.message || t("analysis.failed"));
      if (this.statusEl)
        this.statusEl.textContent = "";
      this.toast(error.message || t("analysis.failed"), "error");
    } finally {
      this.busy = false;
      if (this.runBtn)
        this.runBtn.disabled = false;
      if (this.spinner)
        this.spinner.hidden = true;
    }
  }
  selectPoint(index) {
    const cells = this.result?.cells || [];
    const cell = cells[Math.min(this.selected, cells.length - 1)];
    const points = cell?.points || [];
    if (index < 0 || index >= points.length)
      return;
    this.selectedPoint = index;
    this.render();
  }
  selectCell(index) {
    if (!this.result)
      return;
    const cells = this.result.cells || [];
    if (!cells.length)
      return;
    this.selected = Math.max(0, Math.min(index, cells.length - 1));
    this.selectedPoint = -1;
    const cell = cells[this.selected];
    this.onPoints(cell.points || []);
    this.onSelect(this.selected);
    this.render();
  }
  render() {
    if (!this.body)
      return;
    const result = this.result;
    if (!result) {
      this._message(t("analysis.empty"));
      return;
    }
    const summary = result.summary || {};
    const cells = result.cells || [];
    this.body.replaceChildren();
    const head = node2("div", "analysis-summary");
    const strong = node2("strong", null, t("analysis.summary", {
      cells: summary.cells ?? 0,
      alive: summary.alive ?? 0,
      dead: summary.dead ?? 0
    }));
    head.append(strong);
    const meta = node2("div", "analysis-meta");
    meta.append(node2("span", "badge", summary.monolayer ? t("analysis.monolayer") : t("analysis.isolated")), node2("span", null, t("analysis.meanArea", { area: summary.mean_area_um2 ?? 0 })), node2("span", "muted", summary.engine || ""));
    if (summary.elapsed_ms)
      meta.append(node2("span", "muted", `${summary.elapsed_ms} мс`));
    head.append(meta);
    if (summary.warning === "scan_too_small") {
      head.append(node2("p", "analysis-warning", t("analysis.warning.smallScan")));
    }
    this.body.append(head);
    if (!cells.length) {
      this.body.append(node2("p", "analysis-empty", t("analysis.noCells")));
      this.onPoints([]);
      this.onCells([]);
      return;
    }
    const cell = cells[Math.min(this.selected, cells.length - 1)];
    this.onPoints(cell.points || []);
    const card = node2("div", "analysis-cell-card");
    const cardHead = node2("div", "analysis-card-head");
    cardHead.append(node2("span", "analysis-cell-num", String(this.selected + 1)), node2("strong", null, cell.type_label || "—"), node2("span", "badge", cell.alive ? t("analysis.alive") : t("analysis.dead")));
    card.append(cardHead);
    card.append(node2("p", "analysis-text", cell.description || ""));
    const grid = node2("div", "analysis-params");
    const params = [
      [t("analysis.param.area"), `${Number(cell.area_um2 || 0).toFixed(1)} мкм²`],
      [t("analysis.param.axes"), `${Number(cell.major_axis_um || 0).toFixed(1)} × ${Number(cell.minor_axis_um || 0).toFixed(1)} мкм`],
      [t("analysis.param.aspect"), `${Number(cell.aspect || 1).toFixed(2)}`],
      [t("analysis.param.circularity"), `${Number(cell.circularity || 0).toFixed(2)}`],
      [t("analysis.param.solidity"), `${Number(cell.solidity || 0).toFixed(2)}`],
      [t("analysis.param.height"), `${Math.round(Number(cell.mean_height_um || 0) * 1000)} нм`],
      [t("analysis.param.core"), cell.core_area_um2 ? `${Number(cell.core_area_um2).toFixed(1)} мкм² · ${Math.round(Number(cell.core_height_um || 0) * 1000)} нм` : "—"],
      [t("analysis.param.spread"), cell.spread_ratio ? `${Number(cell.spread_ratio).toFixed(1)}×` : "—"],
      [t("analysis.param.volume"), `${Number(cell.volume_um3 || 0).toFixed(0)} мкм³`],
      [t("analysis.param.fibers"), cell.fiber_coherence >= 0.4 ? `${cell.fiber_coherence.toFixed(2)} · ${Math.round(cell.fiber_angle_deg || 0)}°` : `${cell.fiber_coherence.toFixed(2)}`],
      [t("analysis.param.protrusions"), String(cell.protrusions ?? 0)],
      [t("analysis.param.confidence"), `${Math.round(Number(cell.confidence || 0) * 100)} %`]
    ];
    for (const [label, value] of params) {
      const row = node2("div", "analysis-param");
      row.append(node2("span", "analysis-key", label), node2("span", "analysis-value", value));
      grid.append(row);
    }
    card.append(grid);
    const features = Array.isArray(cell.features) ? cell.features : [];
    if (features.length) {
      const block = node2("div", "analysis-features");
      block.append(node2("span", "analysis-key", t("analysis.features")));
      for (const feature of features)
        block.append(node2("span", "analysis-chip", feature));
      card.append(block);
    }
    const points = cell.points || [];
    if (points.length) {
      const block = node2("div", "analysis-points");
      block.append(node2("span", "analysis-key", t("analysis.points")));
      for (const [index, point] of points.entries()) {
        const chip = node2("button", "analysis-point", `${index + 1}. ${point.label}${Number.isFinite(point.value) ? ` · ${point.value}` : ""}`);
        chip.type = "button";
        chip.classList.toggle("active", index === this.selectedPoint);
        chip.addEventListener("click", () => {
          this.selectedPoint = index;
          this.onPointSelect?.(index);
          this.render();
        });
        block.append(chip);
      }
      card.append(block);
    }
    if (cell.rules?.length) {
      const rules = node2("details", "analysis-rules");
      rules.append(node2("summary", null, t("analysis.rules")));
      const list = node2("ul", "analysis-rule-list");
      for (const rule of [...cell.rules, ...cell.viability_rules || []]) {
        list.append(node2("li", null, rule));
      }
      rules.append(list);
      card.append(rules);
    }
    const report = cell.report || result.report;
    if (report?.sections?.length || report?.narrative?.length) {
      card.append(this._renderReport(report));
    }
    this.body.append(card);
    if (cells.length > 1) {
      const list = node2("div", "analysis-cells");
      list.append(node2("span", "analysis-key", t("analysis.cells")));
      cells.slice(0, 80).forEach((item, index) => {
        const button = node2("button", "analysis-cell");
        button.type = "button";
        button.classList.toggle("active", index === Math.min(this.selected, cells.length - 1));
        button.append(node2("span", "analysis-cell-num", String(index + 1)), node2("span", "analysis-cell-name", item.type_label || ""), node2("span", "analysis-cell-meta", `${Number(item.area_um2 || 0).toFixed(1)} мкм² · ${item.alive ? t("analysis.alive") : t("analysis.dead")}`));
        button.addEventListener("click", () => {
          this.selected = index;
          this.selectedPoint = -1;
          this.render();
        });
        list.append(button);
      });
      this.body.append(list);
    }
  }
  _renderReport(report) {
    const box = node2("section", "cell-report");
    box.append(node2("h4", "cell-report-title", t("report.title")));
    for (const section of report.sections || []) {
      if (!section?.rows?.length)
        continue;
      const block = node2("div", "cell-report-section");
      block.append(node2("span", "analysis-key", section.title || ""));
      for (const row of section.rows) {
        const line = node2("div", "analysis-param");
        line.append(node2("span", "analysis-key", row.label || ""));
        line.append(node2("span", "analysis-value", String(row.value ?? "—")));
        block.append(line);
      }
      box.append(block);
    }
    for (const text of report.narrative || []) {
      if (text)
        box.append(node2("p", "analysis-text", text));
    }
    if (report.reference?.url) {
      const ref = node2("div", "cell-reference");
      ref.append(node2("span", "analysis-key", t("report.reference")));
      const link = node2("a", "cell-report-link", report.reference.title || report.reference.url);
      link.href = report.reference.url;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      ref.append(link);
      if (report.reference.note)
        ref.append(node2("span", "cell-report-note", report.reference.note));
      box.append(ref);
    }
    return box;
  }
  exportCsv() {
    const cells = this.result?.cells || [];
    if (!cells.length)
      return;
    const header = [
      "#",
      "Тип",
      "Живая",
      "Площадь, мкм²",
      "Большая ось, мкм",
      "Малая ось, мкм",
      "Удлинение",
      "Округлость",
      "Цельность",
      "Высота, нм",
      "Объём, мкм³",
      "Когерентность волокон",
      "Угол волокон, °",
      "Выпячивания",
      "Уверенность, %",
      "Особенности"
    ];
    const rows = cells.map((cell, index) => [
      index + 1,
      cell.type_label || "",
      cell.alive ? "живая" : "мёртвая",
      Number(cell.area_um2 || 0).toFixed(2),
      Number(cell.major_axis_um || 0).toFixed(2),
      Number(cell.minor_axis_um || 0).toFixed(2),
      Number(cell.aspect || 0).toFixed(3),
      Number(cell.circularity || 0).toFixed(3),
      Number(cell.solidity || 0).toFixed(3),
      Math.round(Number(cell.mean_height_um || 0) * 1000),
      Number(cell.volume_um3 || 0).toFixed(0),
      Number(cell.fiber_coherence || 0).toFixed(3),
      Math.round(Number(cell.fiber_angle_deg || 0)),
      cell.protrusions ?? 0,
      Math.round(Number(cell.confidence || 0) * 100),
      (cell.features || []).join("; ")
    ]);
    const csv = [header, ...rows].map((row) => row.map((value) => `"${String(value).replace(/"/g, '""')}"`).join(",")).join(`
`);
    const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `cells_${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }
  deleteSelected() {
    const cells = this.result?.cells;
    if (!cells?.length)
      return;
    const index = this.selected;
    if (index < 0 || index >= cells.length)
      return;
    const removed = cells.splice(index, 1)[0];
    this.deleted.push({ index, cell: removed });
    const summary = this.result.summary || {};
    summary.cells = cells.length;
    summary.alive = cells.filter((c) => c.alive).length;
    summary.dead = cells.length - summary.alive;
    const types = {};
    for (const c of cells)
      types[c.type_label] = (types[c.type_label] || 0) + 1;
    summary.types = types;
    this.result.summary = summary;
    this.selected = cells.length ? Math.min(index, cells.length - 1) : -1;
    this.onCells(cells);
    if (this.selected >= 0)
      this.onSelect(this.selected);
    else
      this.onPoints([]);
    this.render();
    this._syncButtons();
    this.toast?.(t("analysis.deleted"), "info");
  }
  undoDelete() {
    if (!this.deleted.length || !this.result)
      return;
    const last = this.deleted.pop();
    const cells = this.result.cells;
    const insertAt = Math.min(last.index, cells.length);
    cells.splice(insertAt, 0, last.cell);
    const summary = this.result.summary || {};
    summary.cells = cells.length;
    summary.alive = cells.filter((c) => c.alive).length;
    summary.dead = cells.length - summary.alive;
    const types = {};
    for (const c of cells)
      types[c.type_label] = (types[c.type_label] || 0) + 1;
    summary.types = types;
    this.result.summary = summary;
    this.selected = insertAt;
    this.onCells(cells);
    this.onSelect(this.selected);
    this.render();
    this._syncButtons();
  }
  exportGeoJson() {
    const cells = this.result?.cells || [];
    if (!cells.length)
      return;
    const features = [];
    for (const [index, cell] of cells.entries()) {
      const contour = Array.isArray(cell.contour) ? cell.contour : [];
      if (contour.length < 3)
        continue;
      const coords = contour.map((point) => [Number(point[0]), Number(point[1])]);
      if (coords[0][0] !== coords[coords.length - 1][0] || coords[0][1] !== coords[coords.length - 1][1]) {
        coords.push([coords[0][0], coords[0][1]]);
      }
      features.push({
        type: "Feature",
        properties: {
          id: index + 1,
          type: cell.type_label || "",
          alive: !!cell.alive,
          area_um2: cell.area_um2,
          major_axis_um: cell.major_axis_um,
          minor_axis_um: cell.minor_axis_um,
          mean_height_um: cell.mean_height_um,
          fiber_coherence: cell.fiber_coherence,
          confidence: cell.confidence
        },
        geometry: { type: "Polygon", coordinates: [coords] }
      });
    }
    const geojson = { type: "FeatureCollection", features };
    const blob = new Blob([JSON.stringify(geojson)], { type: "application/geo+json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `cells_${new Date().toISOString().slice(0, 10)}.geojson`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }
}

// frontend/js/surface-analysis.js
init_i18n();
function node3(tag, className, text) {
  const element = document.createElement(tag);
  if (className)
    element.className = className;
  if (text !== undefined && text !== null)
    element.textContent = text;
  return element;
}
function fixed(value, digits = 2) {
  const number = Number(value);
  return Number.isFinite(number) ? number.toFixed(digits) : "—";
}

class SurfaceAnalysisPanel {
  constructor({
    dialog,
    closeBtn,
    tabsEl,
    controlsEl,
    bodyEl,
    statusEl,
    spinner,
    exportBtn,
    request,
    getContext,
    toast,
    onChange
  }) {
    this.dialog = dialog;
    this.closeBtn = closeBtn;
    this.tabsEl = tabsEl;
    this.controlsEl = controlsEl;
    this.bodyEl = bodyEl;
    this.statusEl = statusEl;
    this.spinner = spinner;
    this.exportBtn = exportBtn;
    this.request = request;
    this.getContext = getContext;
    this.toast = toast || (() => {});
    this.onChange = onChange || (() => {});
    this.tab = "bearing";
    this.result = null;
    this.busy = false;
    this.sessionId = null;
    this.channel = null;
    this.params = {
      threshold: 55,
      direction: "above",
      neighborhood: 3,
      pixelsOff: 1,
      boundary: true,
      filterSigma: 3,
      qualitySigma: 3,
      depthCutoff: 1,
      depthFraction: 50
    };
    this.closeBtn?.addEventListener("click", () => this.close());
    this.dialog?.addEventListener("click", (event) => {
      if (event.target === this.dialog)
        this.close();
    });
    this.tabsEl?.addEventListener("click", (event) => {
      const button = event.target.closest("button[data-stab]");
      if (button)
        this.setTab(button.dataset.stab);
    });
    this.exportBtn?.addEventListener("click", () => this.exportCsv());
  }
  get isOpen() {
    return Boolean(this.dialog && !this.dialog.hidden);
  }
  open(tab = "bearing") {
    if (!this.dialog)
      return;
    this.dialog.hidden = false;
    this.onChange(true);
    this.setTab(tab);
  }
  close() {
    if (this.dialog)
      this.dialog.hidden = true;
    this.onChange(false);
  }
  setTab(tab) {
    this.tab = ["bearing", "depth", "psd", "particles", "quality"].includes(tab) ? tab : "bearing";
    this.tabsEl?.querySelectorAll("button[data-stab]").forEach((button) => {
      button.classList.toggle("active", button.dataset.stab === this.tab);
    });
    this.result = null;
    this._syncExport();
    this._renderControls();
    const context = this.getContext?.() || {};
    if (!context.sessionId) {
      this._message(t("surface.empty"));
      return;
    }
    if (this.tab === "bearing" || this.tab === "depth" || this.tab === "psd")
      this.run();
    else
      this._message(t("surface.hint"));
  }
  _renderControls() {
    if (!this.controlsEl)
      return;
    this.controlsEl.replaceChildren();
    const context = this.getContext?.() || {};
    const label = context.labels?.[context.channel] || context.channel || "—";
    const head = node3("div", "analysis-meta");
    head.append(node3("span", "badge", `${t("surface.channel")}: ${label}`));
    this.controlsEl.append(head);
    if (this.tab === "particles") {
      const row = node3("div", "analysis-channel-row");
      row.append(this._field(t("surface.particles.threshold"), this._range("threshold", 0, 100, 1, this.params.threshold, (value) => `${value} %`)), this._select("direction", t("surface.particles.direction"), [
        ["above", t("surface.particles.above")],
        ["below", t("surface.particles.below")]
      ], this.params.direction));
      this.controlsEl.append(row);
      const more = document.createElement("details");
      more.className = "group surface-more";
      more.append(node3("summary", "group-title", t("surface.more")));
      const moreBody = node3("div", "group-body");
      const row2 = node3("div", "analysis-channel-row");
      row2.append(this._select("neighborhood", t("surface.particles.neighborhood"), [
        ["3", "3 × 3"],
        ["5", "5 × 5"],
        ["7", "7 × 7"]
      ], String(this.params.neighborhood)), this._field(t("surface.particles.off"), this._range("pixelsOff", 1, 9, 1, this.params.pixelsOff, (value) => String(value))));
      const row3 = node3("div", "analysis-channel-row");
      row3.append(this._field(t("surface.particles.filter"), this._range("filterSigma", 0, 5, 0.5, this.params.filterSigma, (value) => `${value} σ`)), this._field(t("surface.particles.boundary"), this._check("boundary", this.params.boundary)));
      moreBody.append(row2, row3);
      more.append(moreBody);
      this.controlsEl.append(more);
      const run = node3("button", "btn primary", t("surface.run"));
      run.type = "button";
      run.addEventListener("click", () => this.run());
      this.controlsEl.append(run);
    } else if (this.tab === "depth") {
      const row = node3("div", "analysis-channel-row");
      row.append(this._field(t("surface.depth.cutoff"), this._range("depthCutoff", 0.5, 10, 0.5, this.params.depthCutoff, (value) => `${value} σ`)), this._field(t("surface.depth.fraction"), this._range("depthFraction", 10, 90, 5, this.params.depthFraction, (value) => `${value} %`)));
      const run = node3("button", "btn primary", t("surface.run"));
      run.type = "button";
      run.addEventListener("click", () => this.run());
      row.append(run);
      this.controlsEl.append(row);
    } else if (this.tab === "quality") {
      const row = node3("div", "analysis-channel-row");
      row.append(this._field(t("surface.quality.sigma"), this._range("qualitySigma", 1, 6, 0.5, this.params.qualitySigma, (value) => `${value} σ`)));
      const run = node3("button", "btn primary", t("surface.run"));
      run.type = "button";
      run.addEventListener("click", () => this.run());
      row.append(run);
      this.controlsEl.append(row);
    }
  }
  _field(label, control) {
    const wrapper = node3("label", "field");
    wrapper.append(node3("span", null, label), control);
    return wrapper;
  }
  _range(key, min, max, step, value, format) {
    const wrapper = node3("div", "slider-inline");
    const input = document.createElement("input");
    input.type = "range";
    input.min = String(min);
    input.max = String(max);
    input.step = String(step);
    input.value = String(value);
    const output = node3("output", null, format(value));
    input.addEventListener("input", () => {
      this.params[key] = Number(input.value);
      output.textContent = format(input.value);
    });
    wrapper.append(input, output);
    return wrapper;
  }
  _select(key, label, options, value) {
    const select = document.createElement("select");
    for (const [optionValue, optionLabel] of options) {
      select.append(new Option(optionLabel, optionValue));
    }
    select.value = value;
    select.addEventListener("change", () => {
      this.params[key] = key === "neighborhood" ? Number(select.value) : select.value;
    });
    return this._field(label, select);
  }
  _check(key, checked) {
    const input = document.createElement("input");
    input.type = "checkbox";
    input.checked = Boolean(checked);
    input.addEventListener("change", () => {
      this.params[key] = input.checked;
    });
    return input;
  }
  _message(text) {
    if (!this.bodyEl)
      return;
    this.bodyEl.replaceChildren(node3("p", "analysis-empty", text));
  }
  _syncExport() {
    if (this.exportBtn)
      this.exportBtn.disabled = !this.result;
  }
  _endpoint() {
    if (this.tab === "bearing")
      return "/api/bearing";
    if (this.tab === "depth")
      return "/api/depth";
    if (this.tab === "psd")
      return "/api/psd";
    if (this.tab === "particles")
      return "/api/particles";
    return "/api/quality";
  }
  _payload(context) {
    const payload = { session_id: context.sessionId, channel: context.channel };
    if (this.tab === "particles") {
      payload.threshold_percent = this.params.threshold;
      payload.direction = this.params.direction;
      payload.neighborhood = this.params.neighborhood;
      payload.pixels_off = this.params.pixelsOff;
      payload.include_boundary = this.params.boundary;
      payload.filter_sigma = this.params.filterSigma;
    } else if (this.tab === "depth") {
      payload.cutoff = this.params.depthCutoff;
      payload.peak_fraction = this.params.depthFraction / 100;
    } else if (this.tab === "quality") {
      payload.sigma = this.params.qualitySigma;
    }
    return payload;
  }
  async run() {
    if (this.busy)
      return;
    const context = this.getContext?.() || {};
    if (!context.sessionId) {
      this._message(t("surface.empty"));
      return;
    }
    this.busy = true;
    if (this.spinner)
      this.spinner.hidden = false;
    if (this.statusEl)
      this.statusEl.textContent = t("surface.running");
    try {
      const result = await this.request(this._endpoint(), {
        method: "POST",
        body: this._payload(context)
      });
      this.result = result;
      this.sessionId = context.sessionId;
      this.channel = context.channel;
      this.render();
      if (this.statusEl)
        this.statusEl.textContent = t("surface.done");
    } catch (error) {
      this.result = null;
      this._message(error.message || t("surface.failed"));
      if (this.statusEl)
        this.statusEl.textContent = "";
      this.toast(error.message || t("surface.failed"), "error");
    } finally {
      this.busy = false;
      if (this.spinner)
        this.spinner.hidden = true;
      this._syncExport();
    }
  }
  render() {
    if (!this.bodyEl)
      return;
    const result = this.result;
    if (!result) {
      this._message(t("surface.noData"));
      return;
    }
    this.bodyEl.replaceChildren();
    if (this.tab === "bearing")
      this._renderBearing(result);
    else if (this.tab === "depth")
      this._renderDepth(result);
    else if (this.tab === "psd")
      this._renderPsd(result);
    else if (this.tab === "particles")
      this._renderParticles(result);
    else
      this._renderQuality(result);
  }
  _summary(title, badges) {
    const head = node3("div", "analysis-summary");
    head.append(node3("strong", null, title));
    const meta = node3("div", "analysis-meta");
    for (const text of badges)
      meta.append(node3("span", "badge", text));
    head.append(meta);
    this.bodyEl.append(head);
  }
  _params(rows) {
    const grid = node3("div", "analysis-params");
    for (const [label, value] of rows) {
      const row = node3("div", "analysis-param");
      row.append(node3("span", "analysis-key", label), node3("span", "analysis-value", value));
      grid.append(row);
    }
    this.bodyEl.append(grid);
  }
  _renderBearing(result) {
    const stats = result.stats || {};
    const unit = result.unit || "";
    this._summary(t("surface.bearing.curve"), [
      `Ra ${fixed(stats.Ra, 3)} ${unit}`,
      `Rq ${fixed(stats.Rq, 3)} ${unit}`
    ]);
    this._params([
      ["Ra", `${fixed(stats.Ra, 3)} ${unit}`],
      ["Rq", `${fixed(stats.Rq, 3)} ${unit}`],
      ["Rsk", fixed(stats.Rsk, 2)],
      ["Rku", fixed(stats.Rku, 2)],
      [`Z, ${unit}`, `${fixed(stats.min, 2)} … ${fixed(stats.max, 2)}`]
    ]);
    this._chart(result.curve || [], {
      xLabel: t("surface.bearing.percent"),
      yLabel: `${t("surface.bearing.height")}, ${unit}`
    });
    const table = node3("table", "params-table");
    const head = node3("thead");
    const headRow = node3("tr");
    headRow.append(node3("th", null, t("surface.bearing.percent")), node3("th", null, `${t("surface.bearing.height")}, ${unit}`), node3("th", null, `${t("surface.bearing.depth")}, ${unit}`));
    head.append(headRow);
    const body = node3("tbody");
    for (const level of result.levels || []) {
      const row = node3("tr");
      row.append(node3("td", null, `${fixed(level.percent, 0)} %`), node3("td", null, fixed(level.height, 2)), node3("td", null, fixed(level.depth, 2)));
      body.append(row);
    }
    table.append(head, body);
    this.bodyEl.append(table);
  }
  _renderDepth(result) {
    const unit = result.unit || "";
    const peaks = result.peaks || [];
    const found = peaks.length === 2 && Number.isFinite(result.depth);
    this._summary(found ? `${t("surface.depth.depth")}: ${fixed(result.depth, 2)} ${unit}` : t("surface.depth.none"), found ? [
      `${t("surface.depth.width")} ${fixed(result.width, 2)} ${unit}`,
      `${t("surface.depth.span")} ${fixed(result.span, 2)} ${unit}`
    ] : [`${t("surface.depth.span")} ${fixed(result.span, 2)} ${unit}`]);
    this._params([
      [t("surface.depth.depth"), found ? `${fixed(result.depth, 2)} ${unit}` : "—"],
      [t("surface.depth.width"), found ? `${fixed(result.width, 2)} ${unit}` : "—"],
      [t("surface.bearing.height"), `${fixed(result.bins?.[0], 2)} … ${fixed(result.bins?.[result.bins.length - 1], 2)} ${unit}`],
      [t("surface.depth.cutoff"), `${fixed(result.cutoff, 1)} σ`],
      [t("surface.depth.fraction"), `${fixed((result.peak_fraction || 0) * 100, 0)} %`]
    ]);
    if (result.bins?.length) {
      this._bars(result.bins, result.counts || [], {
        xLabel: `${t("surface.bearing.height")}, ${unit}`,
        yLabel: t("surface.depth.count")
      });
    }
    if (found) {
      const table = node3("table", "params-table");
      const head = node3("thead");
      const headRow = node3("tr");
      headRow.append(node3("th", null, t("surface.depth.peak")), node3("th", null, `${t("surface.bearing.height")}, ${unit}`), node3("th", null, t("surface.depth.count")));
      head.append(headRow);
      const body = node3("tbody");
      peaks.forEach((peak, index) => {
        const row = node3("tr");
        row.append(node3("td", null, String(index + 1)), node3("td", null, fixed(peak.height, 2)), node3("td", null, String(peak.count ?? "")));
        body.append(row);
      });
      table.append(head, body);
      this.bodyEl.append(table);
    }
    this.bodyEl.append(node3("p", "hint", t("surface.depth.hint")));
  }
  _renderPsd(result) {
    const unit = result.unit || "";
    this._summary(t("surface.psd.title"), [
      `${t("surface.psd.slope")} ${fixed(result.slope, 2)}`,
      `RMS ${fixed(result.rms, 3)}`
    ]);
    this._params([
      [t("surface.psd.slope"), fixed(result.slope, 2)],
      [t("surface.psd.rms"), fixed(result.rms, 3)],
      [t("surface.psd.freq"), `${fixed(result.freqs?.[0], 3)} … ${fixed(result.nyquist, 3)} ${unit}`]
    ]);
    const points = (result.freqs || []).map((freq, index) => [freq, result.psd[index]]);
    this._chart(points, {
      xLabel: `${t("surface.psd.freq")}, ${unit}`,
      yLabel: "PSD",
      logX: true,
      logY: true
    });
  }
  _renderParticles(result) {
    const summary = result.summary || {};
    const unit = result.unit || "";
    this._summary(`${t("surface.particles.count")}: ${summary.count ?? 0}`, [
      `${t("surface.particles.coverage")} ${fixed((summary.coverage || 0) * 100, 1)} %`,
      `${t("surface.particles.meanArea")} ${fixed(summary.mean_area_um2, 2)} мкм²`,
      `${t("surface.particles.meanDiameter")} ${fixed(summary.mean_diameter_um, 2)} мкм`
    ]);
    this._params([
      [t("surface.particles.threshold"), `${fixed(summary.threshold_percent, 0)} % · ${fixed(summary.threshold, 2)} ${unit}`],
      [t("surface.particles.meanArea"), `${fixed(summary.mean_area_um2, 2)} мкм²`],
      [t("surface.particles.meanDiameter"), `${fixed(summary.mean_diameter_um, 2)} мкм`],
      [t("surface.particles.removed"), String(summary.removed_small ?? 0)]
    ]);
    const histogram = result.histogram || {};
    if (histogram.bins?.length) {
      this._bars(histogram.bins, histogram.counts, {
        xLabel: `${t("surface.particles.area")}`,
        yLabel: t("surface.particles.count")
      });
    }
    const table = node3("table", "params-table");
    const head = node3("thead");
    const headRow = node3("tr");
    headRow.append(node3("th", null, "#"), node3("th", null, t("surface.particles.area")), node3("th", null, t("surface.particles.diameter")), node3("th", null, `${t("surface.particles.height")}, ${unit}`), node3("th", null, t("surface.particles.edge")));
    head.append(headRow);
    const body = node3("tbody");
    for (const item of (result.particles || []).slice(0, 20)) {
      const row = node3("tr");
      row.append(node3("td", null, String(item.index)), node3("td", null, fixed(item.area_um2, 2)), node3("td", null, fixed(item.diameter_um, 2)), node3("td", null, fixed(item.mean_height, 2)), node3("td", null, item.boundary ? "•" : ""));
      body.append(row);
    }
    table.append(head, body);
    this.bodyEl.append(table);
  }
  _renderQuality(result) {
    const verdictKey = `surface.quality.${result.verdict || "suspect"}`;
    this._summary(t("surface.quality.verdict"), [
      t(verdictKey),
      `${t("surface.quality.spikes")}: ${result.spikes ?? 0}`,
      `${t("surface.quality.rows")}: ${(result.bad_rows || []).length}`
    ]);
    this._params([
      [t("surface.quality.spikes"), `${result.spikes ?? 0} (${fixed((result.spike_share || 0) * 100, 2)} %)`],
      [t("surface.quality.rows"), (result.bad_rows || []).join(", ") || t("surface.quality.none")]
    ]);
    this.bodyEl.append(node3("p", "hint", t("surface.quality.hint")));
  }
  _chart(points, { xLabel = "", yLabel = "", logX = false, logY = false, invertX = false } = {}) {
    const canvas = document.createElement("canvas");
    canvas.className = "surface-chart";
    const cssW = 760;
    const cssH = 300;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(cssW * dpr);
    canvas.height = Math.round(cssH * dpr);
    this.bodyEl.append(canvas);
    const context = canvas.getContext("2d");
    context.setTransform(dpr, 0, 0, dpr, 0, 0);
    const width = cssW;
    const height = cssH;
    const pad = { left: 64, right: 16, top: 16, bottom: 40 };
    const clean = points.filter((point) => Number.isFinite(point[0]) && Number.isFinite(point[1]) && point[1] > 0);
    if (!clean.length)
      return;
    const tx = (value) => logX ? Math.log10(Math.max(value, 0.000000000001)) : value;
    const ty = (value) => logY ? Math.log10(Math.max(value, 0.000000000001)) : value;
    const xs = clean.map((point) => tx(point[0]));
    const ys = clean.map((point) => ty(point[1]));
    let xMin = Math.min(...xs);
    let xMax = Math.max(...xs);
    let yMin = Math.min(...ys);
    let yMax = Math.max(...ys);
    if (xMax - xMin < 0.000000001)
      xMax = xMin + 1;
    if (yMax - yMin < 0.000000001)
      yMax = yMin + 1;
    const xTicks = this._axisTicks(xMin, xMax, 5, logX);
    const yTicks = this._axisTicks(yMin, yMax, 5, logY);
    xMin = xTicks.min;
    xMax = xTicks.max;
    yMin = yTicks.min;
    yMax = yTicks.max;
    const px = (value) => {
      const ratio = (tx(value) - xMin) / (xMax - xMin);
      const flipped = invertX ? 1 - ratio : ratio;
      return pad.left + flipped * (width - pad.left - pad.right);
    };
    const py = (value) => height - pad.bottom - (ty(value) - yMin) / (yMax - yMin) * (height - pad.top - pad.bottom);
    const styles = getComputedStyle(document.body);
    const ink = styles.getPropertyValue("--muted").trim() || "#8a8f86";
    const grid = styles.getPropertyValue("--line-2").trim() || ink;
    const accent = styles.getPropertyValue("--moss").trim() || "#7fae7a";
    context.clearRect(0, 0, width, height);
    context.strokeStyle = grid;
    context.lineWidth = 1;
    context.fillStyle = ink;
    context.font = "10.5px 'IBM Plex Mono', monospace";
    context.textAlign = "right";
    context.textBaseline = "middle";
    for (const tick of yTicks.values) {
      const y = py(logY ? Math.pow(10, tick) : tick);
      context.beginPath();
      context.moveTo(pad.left, y);
      context.lineTo(width - pad.right, y);
      context.stroke();
      const label = logY ? this._tick(Math.pow(10, tick)) : this._tick(tick);
      context.fillText(label, pad.left - 6, y);
    }
    context.textAlign = "center";
    context.textBaseline = "top";
    for (const tick of xTicks.values) {
      const x = px(logX ? Math.pow(10, tick) : tick);
      context.beginPath();
      context.moveTo(x, pad.top);
      context.lineTo(x, height - pad.bottom);
      context.stroke();
      const label = logX ? this._tick(Math.pow(10, tick)) : this._tick(tick);
      context.fillText(label, x, height - pad.bottom + 6);
    }
    context.strokeStyle = ink;
    context.lineWidth = 1.2;
    context.beginPath();
    context.moveTo(pad.left, pad.top);
    context.lineTo(pad.left, height - pad.bottom);
    context.lineTo(width - pad.right, height - pad.bottom);
    context.stroke();
    context.strokeStyle = accent;
    context.lineWidth = 2;
    context.beginPath();
    clean.forEach((point, index) => {
      const x = px(point[0]);
      const y = py(point[1]);
      if (index === 0)
        context.moveTo(x, y);
      else
        context.lineTo(x, y);
    });
    context.stroke();
    context.fillStyle = ink;
    context.font = "11px 'IBM Plex Mono', monospace";
    context.textAlign = "center";
    context.textBaseline = "alphabetic";
    context.fillText(xLabel, width / 2, height - 6);
    context.save();
    context.translate(14, height / 2);
    context.rotate(-Math.PI / 2);
    context.textAlign = "center";
    context.fillText(yLabel, 0, 0);
    context.restore();
  }
  _bars(bins, counts, { xLabel = "", yLabel = "" } = {}) {
    const canvas = document.createElement("canvas");
    canvas.className = "surface-chart";
    const cssW = 760;
    const cssH = 240;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(cssW * dpr);
    canvas.height = Math.round(cssH * dpr);
    this.bodyEl.append(canvas);
    const context = canvas.getContext("2d");
    context.setTransform(dpr, 0, 0, dpr, 0, 0);
    const width = cssW;
    const height = cssH;
    const pad = { left: 52, right: 16, top: 16, bottom: 40 };
    const max = Math.max(1, ...counts);
    const styles = getComputedStyle(document.body);
    const accent = styles.getPropertyValue("--moss").trim() || "#7fae7a";
    const ink = styles.getPropertyValue("--muted").trim() || "#8a8f86";
    const grid = styles.getPropertyValue("--line-2").trim() || ink;
    context.clearRect(0, 0, width, height);
    context.strokeStyle = grid;
    context.lineWidth = 1;
    context.fillStyle = ink;
    context.font = "10.5px 'IBM Plex Mono', monospace";
    context.textAlign = "right";
    context.textBaseline = "middle";
    const yTicks = this._axisTicks(0, max, 4, false);
    for (const tick of yTicks.values) {
      const y = height - pad.bottom - tick / (yTicks.max || 1) * (height - pad.top - pad.bottom);
      context.beginPath();
      context.moveTo(pad.left, y);
      context.lineTo(width - pad.right, y);
      context.stroke();
      context.fillText(this._tick(tick), pad.left - 6, y);
    }
    context.strokeStyle = ink;
    context.lineWidth = 1.2;
    context.beginPath();
    context.moveTo(pad.left, pad.top);
    context.lineTo(pad.left, height - pad.bottom);
    context.lineTo(width - pad.right, height - pad.bottom);
    context.stroke();
    context.fillStyle = accent;
    const barWidth = (width - pad.left - pad.right) / Math.max(1, counts.length);
    counts.forEach((count, index) => {
      const barHeight = count / max * (height - pad.top - pad.bottom);
      context.fillRect(pad.left + index * barWidth + 1, height - pad.bottom - barHeight, Math.max(1, barWidth - 2), barHeight);
    });
    context.fillStyle = ink;
    context.font = "10.5px 'IBM Plex Mono', monospace";
    context.textAlign = "center";
    context.textBaseline = "top";
    const step = Math.max(1, Math.ceil(counts.length / 6));
    bins.forEach((bin, index) => {
      if (index % step !== 0)
        return;
      const x = pad.left + (index + 0.5) * barWidth;
      context.fillText(this._tick(bin), x, height - pad.bottom + 6);
    });
    context.font = "11px 'IBM Plex Mono', monospace";
    context.textAlign = "center";
    context.textBaseline = "alphabetic";
    context.fillText(xLabel, width / 2, height - 6);
    context.save();
    context.translate(14, height / 2);
    context.rotate(-Math.PI / 2);
    context.fillText(yLabel, 0, 0);
    context.restore();
  }
  _tick(value) {
    if (!Number.isFinite(value))
      return "";
    const abs = Math.abs(value);
    if (abs === 0)
      return "0";
    if (abs >= 1000)
      return value.toExponential(1);
    if (abs >= 100)
      return value.toFixed(0);
    if (abs >= 10)
      return value.toFixed(1);
    if (abs >= 1)
      return value.toFixed(2).replace(/\.?0+$/, "");
    if (abs >= 0.01)
      return value.toFixed(3).replace(/\.?0+$/, "");
    return value.toExponential(1);
  }
  _axisTicks(min, max, count = 5, log = false) {
    const lo = log ? Math.log10(Math.max(min, 0.000000000001)) : min;
    const hi = log ? Math.log10(Math.max(max, 0.000000000001)) : max;
    if (hi - lo < 0.000000000001) {
      const v = lo;
      return { min: v, max: v + 1, values: [v] };
    }
    const range = hi - lo;
    const rough = range / Math.max(2, count);
    const mag = Math.pow(10, Math.floor(Math.log10(rough)));
    const norm = rough / mag;
    let step;
    if (norm <= 1.5)
      step = 1 * mag;
    else if (norm <= 3)
      step = 2 * mag;
    else if (norm <= 7)
      step = 5 * mag;
    else
      step = 10 * mag;
    const niceMin = Math.floor(lo / step) * step;
    const niceMax = Math.ceil(hi / step) * step;
    const values = [];
    for (let v = niceMin;v <= niceMax + step * 0.5; v += step) {
      values.push(Number(v.toFixed(12)));
    }
    return { min: niceMin, max: niceMax, values };
  }
  exportCsv() {
    if (!this.result)
      return;
    let rows = [];
    if (this.tab === "bearing") {
      rows = [["Доля площади, %", "Высота", "Глубина"]];
      for (const level of this.result.levels || []) {
        rows.push([level.percent, level.height, level.depth]);
      }
      rows.push([]);
      rows.push(["Доля площади, %", "Высота"]);
      for (const point of this.result.curve || [])
        rows.push(point);
    } else if (this.tab === "psd") {
      rows = [["Частота", "PSD"]];
      (this.result.freqs || []).forEach((freq, index) => {
        rows.push([freq, this.result.psd[index]]);
      });
    } else if (this.tab === "depth") {
      rows = [["Высота", "Точек"]];
      (this.result.bins || []).forEach((center, index) => {
        rows.push([center, this.result.counts?.[index] ?? 0]);
      });
      rows.push([]);
      rows.push(["Глубина", this.result.depth ?? ""]);
      rows.push(["Ширина", this.result.width ?? ""]);
      for (const peak of this.result.peaks || [])
        rows.push(["Пик", peak.height, peak.count]);
    } else if (this.tab === "particles") {
      rows = [["#", "Площадь, мкм²", "Диаметр, мкм", "Средняя высота", "Максимум", "Край"]];
      for (const item of this.result.particles || []) {
        rows.push([item.index, item.area_um2, item.diameter_um, item.mean_height, item.max_height, item.boundary ? 1 : 0]);
      }
    } else {
      rows = [["Спайки", this.result.spikes], ["Сбойные строки", (this.result.bad_rows || []).join(" ")]];
    }
    const csv = rows.map((row) => row.map((value) => `"${String(value ?? "").replace(/"/g, '""')}"`).join(",")).join(`
`);
    const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `surface_${this.tab}_${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }
}

// frontend/js/app.js
init_i18n();

// frontend/js/help.ru.js
var RU2 = {
  intro: "Руководство по разделам: откройте пункт слева — справа появится статья.",
  groups: [
    {
      id: "start",
      title: "Начало работы",
      items: [
        {
          id: "start.open",
          title: "Как открыть файл",
          body: [
            "Файл открывается тремя способами: кнопкой «Открыть .spm» в шапке, перетаскиванием файла в любое место окна и из библиотеки. Перетаскивание принимает и несколько файлов сразу — тогда открывается сетка превью, где можно выбрать нужный скан.",
            "Библиотека — это папка на сервере. Её иконка стоит в шапке рядом со справкой: там лежат сохранённые материалы, оттуда файл открывается без повторной загрузки и публикуется для других пользователей. Кнопка «Добавить файл» загружает .spm прямо в библиотеку, «Локальная папка» открывает менеджер превью на диске.",
            "Локальная папка показывает миниатюры всех .spm в каталоге, ищет по имени и сортирует по размеру или дате. Миниатюры строит сервер: браузер не умеет читать формат Bruker, поэтому каждый файл разбирается на стороне backend и возвращается уже уменьшенным каналом.",
            "В сцену попадает только выбранный канал, остальные подгружаются при переключении. Поэтому большой скан открывается заметно дольше, чем переключается канал уже открытого файла: первый запрос читает заголовок и матрицу целиком.",
            "Ограничения простые: расширение .spm обязательно, пустой файл отклоняется, слишком большой — тоже (лимит задаётся на сервере, по умолчанию 512 МБ). Повреждённый файл вернёт ошибку разбора, и в список он не попадёт.",
            "Если открыть не удалось, посмотрите строку состояния внизу: там текст ошибки сервера. Когда backend не запущен, адрес API задаётся в «Настройках» или параметром ?api= в адресной строке."
          ]
        },
        {
          id: "start.layout",
          title: "Из чего состоит окно",
          body: [
            "Слева панель «Данные»: файлы текущей сессии, каналы и палитры. Список файлов хранит миниатюры открытых сканов, поэтому переключение между ними не требует повторной загрузки.",
            "В центре сцена 3D/2D/Split. Над ней метрики: параметры ISO, Ra, Rq, ΔZ, размер скана и число точек. Клик по «Параметрам» открывает вкладку «Данные» инспектора и, если нужно, сразу считает шероховатость по всему скану.",
            "Справа инспектор с тремя вкладками. «Вид» — слои, рельеф, свет, детализация, масштабы и оси. «Анализ» — форма выделения и обработка. «Данные» — таблица параметров ISO и сведения о файле.",
            "Левый рейл — инструменты: разрез, Ra/Rq, длина, пометка и сброс. Активный инструмент подсвечен, повторный клик выключает его. Всё то же доступно из командной палитры по Ctrl+K: искать можно по названию действия.",
            "В шапке: «Открыть .spm», аккаунт, задание (появляется только при наличии задания), библиотека, справка и настройки. Внизу — строка состояния с подсказками, результатами измерений и ошибками.",
            "Панели растягиваются за перегородки, двойной клик по перегородке возвращает стандартную ширину. «Сбросить раскладку» в настройках делает то же для всех панелей сразу. На узком экране «Данные» и «Свойства» становятся двумя вкладками под сценой."
          ]
        },
        {
          id: "start.first",
          title: "Первые числа за минуту",
          body: [
            "Короткий порядок: открыть файл → выбрать канал Height → осмотреть рельеф в 3D → при необходимости усилить масштаб Z → провести разрез → снять Ra/Rq по области.",
            "Начните с метрик. Размер скана и ΔZ сразу показывают, что файл прочитан верно: ΔZ не должен быть нулевым или абсурдно большим, а размер — соответствовать ожидаемому (например, 10×10 мкм).",
            "Перед измерением шероховатости выровняйте плоскость. Наклон столика добавляет к рельефу линейный тренд, и Ra начинает описывать не образец, а геометрию скана; после выравнивания значения могут упасть в разы.",
            "Для учебной работы удобно так: разрез через характерную ступень, профиль внизу, затем Ra/Rq по однородному участку без дефектов. Сравнивайте только участки одинакового размера и с одинаковой обработкой.",
            "Следите за единицами. Если в файле нет размера пикселя, длины показываются в пикселях и появляется предупреждение; такие числа нельзя сравнивать с другими файлами, пока масштаб не станет известен.",
            "Любой шаг обработки отменяется Ctrl+Z, «Вернуть оригинал» перечитывает файл и сбрасывает всю цепочку. Пометки и положение вида сохраняются: вид — в настройках браузера, пометки — в библиотеке вместе с файлом."
          ]
        }
      ]
    },
    {
      id: "data",
      title: "Данные и каналы",
      items: [
        {
          id: "data.channels",
          title: "Каналы .spm",
          body: [
            "Height — топография в нанометрах. Именно по ней строятся рельеф, профиль и параметры шероховатости, и именно её стоит выбирать для учебных измерений.",
            "Остальные каналы — другие сигналы зонда: Height Sensor, Peak Force Error, Adhesion, Deformation, Dissipation и логарифм модуля. Ra по ним посчитать можно, но это статистика сигнала, а не геометрия поверхности, и интерпретировать её нужно иначе.",
            "Все каналы читаются из одного и того же файла, поэтому переключение не требует повторной загрузки. «Наложение» позволяет взять геометрию из Height, а цвет — из другого канала: так видно, где именно на рельефе проявляется, например, адгезия.",
            "Пиксели со значением 0 считаются отсутствием данных. Они не входят ни в среднее, ни в Ra/Rq, ни в размах, поэтому «дыры» в скане не завышают шероховатость.",
            "Если каналы различаются по размеру матрицы, наложение сбрасывается с предупреждением: иначе цвет и высота относились бы к разным пикселям. Проверить размеры можно в сведениях о файле.",
            "Имя канала в файле может отличаться от подписи в приложении: подпись человекочитаемая, а исходное имя видно в списке превью папки и в сведениях о файле."
          ]
        },
        {
          id: "data.palette",
          title: "Палитры и контраст",
          body: [
            "Палитра меняет только цвета. Серые шкалы удобны для печати и строгого сравнения, тепловые (copper, afmhot) привычны для СЗМ, спектральные сильнее подчёркивают перепады высот.",
            "«Диапазон и контраст» задаёт окно отображения: ползунки минимума и максимума отсекают края распределения, контраст и смещение меняют гамму. Обрезка краёв помогает увидеть мелкие детали, но скрывает высокие пики.",
            "Гистограмма показывает распределение высот и линии границ. Два горба часто означают плёнку и подложку, длинный хвост — выбросы или загрязнение; по ней удобно выбирать окно вручную.",
            "«Авто» берёт 2–98 перцентили: одиночные выбросы перестают «съедать» весь диапазон и картинка становится читаемой. «Сбросить» возвращает полный диапазон.",
            "Отображение не влияет на измерения: Ra, Rq, ΔZ и параметры ISO считаются по исходным значениям канала, а не по экранной картинке. Поэтому можно смело менять палитру перед измерениями.",
            "Выбранная палитра сохраняется в настройках браузера и применяется к новым файлам, а также к миниатюрам в библиотеке и в списке файлов."
          ]
        },
        {
          id: "data.units",
          title: "Единицы и масштаб",
          body: [
            "Размер пикселя берётся из заголовка файла (нм/px). По нему расстояния, профили, длина по поверхности и Sdr переводятся в физические единицы — нанометры и микрометры.",
            "Размер скана и число точек показаны в метриках над сценой. Сверяйте их с ожидаемыми: если заявлено 10×10 мкм, а программа показывает другое, скорее всего файл записан с другим полем сканирования.",
            "Когда масштаб не указан, длины показываются в пикселях, Sdr не считается, а в строке состояния появляется предупреждение. Такие результаты нельзя сравнивать с другими файлами.",
            "Оси в 3D и масштабная линейка на 2D используют тот же коэффициент. При неверном нм/px они тоже будут неверными, поэтому метрика размера — первое, что стоит проверить.",
            "Единицы канала подставляются в подписи: для Height это нм, для сигнальных каналов — мВ, градусы или безразмерные единицы. «Шероховатость» по не-высотному каналу — это разброс сигнала.",
            "Для сравнения нескольких сканов приводите их к одной площади и одинаковой обработке: масштаб, фильтры и размер области влияют на Ra сильнее, чем кажется."
          ]
        }
      ]
    },
    {
      id: "scene",
      title: "Сцена",
      items: [
        {
          id: "scene.views",
          title: "3D, 2D и Split",
          body: [
            "Переключатель слева внизу меняет режим: 3D — рельеф с освещением и тенями, 2D — карта высот с инструментами и масштабной линейкой, Split — два окна одновременно с перетаскиваемой границей.",
            "Клавиши 1, 2 и 3 переключают режимы с клавиатуры. Выбранный режим сохраняется и восстанавливается при следующем открытии приложения.",
            "Инструменты работают во всех трёх режимах: разрез и расстояние строятся и на 3D-поверхности, и на карте, а пометки видны в обоих окнах. Точнее всего ставить точки и рамки на 2D: там нет перспективных искажений.",
            "В Split границу можно тянуть мышью; двойной клик по перегородке возвращает стандартное соотношение. На узком экране окна складываются вертикально.",
            "При смене режима 3D сохраняет ракурс камеры, а 2D — свой зум и позицию. «Сбросить вид» (R) возвращает исходный ракурс, «Сбросить масштаб 2D» (0) — исходный зум карты.",
            "Скриншот учитывает текущий режим: в 2D сохраняется карта, в Split — сцена и карта рядом, в 3D — только рельеф с осями."
          ]
        },
        {
          id: "scene.camera",
          title: "Камера и полёт",
          body: [
            "Левая кнопка мыши вращает сцену, колесо меняет масштаб, правая кнопка сдвигает кадр. Клавиша R возвращает исходный вид, кнопка с круговой стрелкой делает то же самое.",
            "F включает свободный полёт: WASD — движение, Q и E — вниз и вверх, мышь — обзор. В полёте горячие клавиши инструментов отключены, чтобы нажатия не переключали режимы во время движения.",
            "Двойной клик по 2D-карте сбрасывает активный инструмент: удобно, если выделение уже сделано и нужно вернуться к обычному просмотру.",
            "Камера учитывает форму панели: в узком вертикальном окне горизонтальный угол обзора меньше, поэтому дистанция подбирается так, чтобы поверхность не вылезала за края. При изменении размера панели кадр пересчитывается автоматически.",
            "Оси рисуются на отдельном слое поверх сцены, поэтому подписи остаются читаемыми при любом ракурсе и попадают в скриншот.",
            "Если сцена пустая после смены детализации или канала, дождитесь окончания перестройки: она выполняется в основном потоке, и на больших сканах занимает заметное время."
          ]
        },
        {
          id: "scene.relief",
          title: "Рельеф, пропорции и свет",
          body: [
            "«Масштаб Z» усиливает вертикальный размах (0.2–4×). Он не меняет числа и измерения — только вид, поэтому им удобно подчёркивать мелкие ступени.",
            "«Масштаб X·Y» увеличивает или уменьшает план целиком: коэффициент применяется и к X, и к Y, поэтому пропорции скана сохраняются. Раньше по Y тянулась только одна ось и поверхность вытягивалась; теперь точка пометки и разрез остаются на том же месте рельефа.",
            "«Детализация» задаёт число полигонов: 256 — быстро, 1024 — точно. Прореживание идёт усреднением по блоку, поэтому высокочастотный шум не превращается в «колючки», а мелкие ступени сохраняются.",
            "«Сбросить пропорции 1:1» возвращает масштаб Z и X·Y к единице. Это же стоит сделать, если наклон в измерении кажется странным: завышенный Z часто даёт «горы» там, где на самом деле плоскость.",
            "Свет задаётся азимутом и высотой источника, яркость регулирует контраст блика. Тени подчёркивают мелкий рельеф и границы зёрен, но замедляют отрисовку; на слабой видеокарте их лучше выключить.",
            "Свет и пропорции сохраняются в настройках и применяются к каждому новому файлу, поэтому вид не приходится настраивать заново."
          ]
        },
        {
          id: "scene.axes",
          title: "Оси и отметки",
          body: [
            "Оси можно скрыть, показать только длину скана или полные отметки с единицами и масштабной линейкой. Режим переключается в инспекторе «Вид» и кнопкой в доке сцены.",
            "Подписи берут масштаб из файла. При неверном нм/px они тоже будут неверными — сначала проверьте метрику размера скана, потом доверяйте осям.",
            "Сетка — отдельный переключатель. Она помогает оценить плоскость, наклон и масштаб, но на мелком рельефе может мешать; её можно выключить, не трогая оси.",
            "Оси и подписи рисуются на отдельном canvas поверх сцены: они не искажаются перспективой и попадают в скриншот вместе с рельефом.",
            "В 2D масштабная линейка появляется автоматически, если известен размер пикселя; без масштаба она не рисуется, чтобы не показывать вымышленные единицы.",
            "Режим осей сохраняется в настройках браузера. Кнопка в доке переключает три режима по кругу — удобно, когда нужно быстро убрать подписи перед показом."
          ]
        }
      ]
    },
    {
      id: "measure",
      title: "Измерения",
      items: [
        {
          id: "measure.cut",
          title: "Разрез и профиль",
          body: [
            "Инструмент «Разрез»: первая точка A, вторая точка B на карте или на поверхности. Линия режет рельеф, клик по любой стороне линии скрывает эту половину, чтобы видеть сечение; хотя бы одна половина всегда остаётся видимой.",
            "Внизу появляется профиль вдоль линии: расстояние в микронах или нанометрах, перепад высот и Ra/Rq самого профиля. Профиль считается на сервере билинейной выборкой по исходным данным, а не по экранным пикселям, поэтому палитра и зум на него не влияют.",
            "«Сброс разреза» убирает линию, профиль, вертикальную стенку и скрытую половину. Перестройка поверхности (смена детализации, канала или пропорций) тоже сбрасывает разрез, чтобы линия не висела без профиля.",
            "Вертикальная стенка вдоль линии строится только тогда, когда одна половина скрыта: она показывает, как выглядит сечение в разрыве. Цвет стенки берётся из палитры, поэтому он совпадает с рельефом.",
            "Если размер пикселя неизвестен, длина показывается в пикселях; помните, что такие числа нельзя переводить в микроны без масштаба.",
            "Профиль удобно использовать вместе с Ra/Rq: разрез показывает форму ступени, а параметры области дают числа для отчёта. Положение вида после разреза сохраняется в настройках."
          ]
        },
        {
          id: "measure.roughness",
          title: "Ra / Rq по области",
          body: [
            "Ra — среднее абсолютное отклонение от средней линии, Rq — среднеквадратичное. Оба параметра есть в ISO 4287 для профиля и в ISO 25178 для площади; в приложении они считаются по набору пикселей внутри выделения.",
            "В таблицу параметров также попадают Rz (среднее пяти размахов), Rt (полный размах), Rp и Rv (пик и впадина), Rsk и Rku (асимметрия и островершинность), Sdr (приращение площади поверхности в процентах).",
            "Выделение бывает прямоугольным и свободным (обводка). Расчёт идёт по исходным значениям канала внутри маски, нули исключаются как «нет данных». Слишком маленькая область (меньше десяти пикселей) даёт ошибку: статистика на десятке точек бессмысленна.",
            "Правильный порядок: выровнять плоскость → при необходимости убрать шум и сгладить → выделить однородный участок без дефектов → снять Ra/Rq. Сравнивать значения можно только при одинаковой обработке и одинаковом размере области.",
            "«Посчитать по всему скану» считает параметры по всей площади и сразу показывает их в таблице и в метриках. Это удобно для быстрой оценки, но для отчёта лучше выбрать репрезентативный участок.",
            "Границы прямоугольника включительные: рамка от x1 до x2 включает последний столбец и строку, поэтому область 5×5 даёт ровно 25 пикселей. Рамку можно поправить, повторив выделение."
          ]
        },
        {
          id: "measure.distance",
          title: "Расстояние и наклон",
          body: [
            "Две точки на карте дают расстояние по плоскости, разницу высот, наклон в градусах и длину по поверхности. Длина по поверхности всегда больше плоской из-за рельефа; на гладком участке они почти совпадают.",
            "Наклон считается как atan2(ΔZ, L) и полезен для оценки ступеней, наклона подложки и проверки масштаба Z. Наклон больше 45° обычно означает ошибку масштаба или пропорций, а не реальную геометрию образца.",
            "Точки можно ставить и на 2D-карте, и на 3D-поверхности: координаты пересчитываются в пиксели канала, а высоты берутся билинейно, поэтому результат не зависит от того, где именно вы кликнули.",
            "Единицы — нанометры и микрометры при известном масштабе, иначе пиксели. В строке состояния показываются все четыре числа сразу: длина по плоскости, ΔZ, наклон и длина по поверхности.",
            "Инструмент ничего не меняет в данных, поэтому Ctrl+Z его не отменяет. Чтобы убрать результат, выключите инструмент повторным кликом или нажмите Esc, либо начните новое измерение.",
            "Если точки стоят на краю скана, координаты обрезаются по последнему пикселю: длина не считается до несуществующей точки. Для аккуратных измерений ставьте точки внутри поля."
          ]
        },
        {
          id: "measure.marks",
          title: "Пометки преподавателя",
          body: [
            "Пометка ставится точкой (клик) или областью (протяжка) и содержит короткий заголовок и пояснение. Так преподаватель отмечает дефект, зерно или удачный участок прямо на скане.",
            "На 2D-карте пометка — компактный значок с номером, на 3D — маленькое кольцо с номером над рельефом; область показывается полупрозрачной рамкой. Значок специально меньше области, чтобы не закрывать то, что он отмечает.",
            "Клик по пометке открывает карточку с текстом, координатами и автором. Преподаватель в режиме просмотра может изменить заголовок и текст или удалить пометку прямо из карточки — без перехода в личный кабинет.",
            "Пометки сохраняются в библиотеке вместе с файлом и восстанавливаются при открытии. Они не теряются при смене канала и обработки; координаты привязаны к пикселям скана.",
            "Студент видит пометки, но не может их создавать, менять или удалять: кнопка инструмента у него скрыта, а сервер дополнительно проверяет роль.",
            "Для области координаты задают центр и размеры. При изменении масштаба X·Y пометка остаётся на том же месте рельефа, потому что сцена масштабирует план целиком."
          ]
        }
      ]
    },
    {
      id: "process",
      title: "Обработка",
      items: [
        {
          id: "process.plane",
          title: "Выравнивание плоскости",
          body: [
            "«Выровнять плоскость» вычитает наклон ax+by+c, подобранный методом наименьших квадратов по всем точкам, кроме нулей. Это первое, что нужно сделать перед измерением шероховатости.",
            "Без выравнивания Ra и Rq описывают наклон столика, а не рельеф образца: на сильно заваленном скане значения могут вырасти в разы. После операции коэффициенты a и b показываются в строке состояния.",
            "Операция отменяется Ctrl+Z, а «Вернуть оригинал» перечитывает файл и сбрасывает всю цепочку обработки. Исходный файл на диске не меняется — все фильтры живут в сессии.",
            "Не применяйте выравнивание повторно без необходимости: после первого прохода остаточный наклон должен быть близок к нулю. Если он остался, проверьте, нет ли в скане большой ступени, которая смещает подгонку.",
            "Плоскость не убирает полосы построчного сканирования и не исправляет «скелет» — для этого есть шум и сглаживание. Но именно она делает эти фильтры осмысленными.",
            "Для учебных работ фиксируйте, было ли применено выравнивание: два одинаковых скана с разной обработкой дают разные Ra, и это не ошибка прибора."
          ]
        },
        {
          id: "process.noise",
          title: "Шум и сглаживание",
          body: [
            "«Очистить шум» — медианный фильтр 3×3. Он убирает одиночные выбросы и «битые» пиксели, сохраняя края ступеней лучше, чем простое усреднение.",
            "«Сгладить» — мягкое усреднение 1-2-1 вдоль строк и 3×3 по площади. Оно снижает высокочастотный шум, но заодно уменьшает Ra, поэтому после сглаживания числа нельзя сравнивать с необработанными.",
            "Порядок операций важен: сначала выравнивание плоскости, затем шум, затем сглаживание. Между шагами можно отменять и повторять — история живёт в пределах сессии.",
            "Не злоупотребляйте фильтрами: сильное сглаживание «пластилинит» рельеф, стирает мелкие зёрна и занижает шероховатость. Если результат нужен для отчёта, применяйте минимально необходимую обработку.",
            "Каждая операция меняет данные канала в текущей сессии; файл на диске не затрагивается. «Вернуть оригинал» перечитывает его и сбрасывает все фильтры сразу.",
            "Сравнивайте Ra только при одинаковой цепочке фильтров: иначе разница будет описывать обработку, а не образец. Это же правило действует для разных каналов одного файла."
          ]
        },
        {
          id: "process.surface",
          title: "Анализ поверхности",
          body: [
            "Окно «Анализ поверхности» открывается кнопкой «Поверхность» в левом рейле или сочетанием Ctrl+Shift+S. Внутри пять вкладок: опорная кривая, глубина и ширина, спектр, частицы и качество. Все числа считает сервер по текущему каналу.",
            "«Опорная кривая» (Bearing) показывает, какая доля площади лежит выше плоскости z, и глубину на уровнях 10–90 %. По ней видно, какую часть поверхности занимает плёнка, а какую — поры.",
            "«Глубина и ширина» берёт гистограмму высот, сглаживает её и находит два самых сильных пика. Глубина — расстояние между центрами пиков, ширина — по внешним краям на выбранной доле пика. Два горба обычно означают два уровня: плёнку и подложку.",
            "«Спектр» — спектральная плотность мощности: наклон log–log и RMS. Ровная линия в двойном логарифме говорит о шероховатости без выраженных частот, горб — о строчном шуме или наводке.",
            "«Частицы» повторяют Particle Analysis Bruker: порог в процентах диапазона, направление выше или ниже порога, count-based морфология, отсев мелких объектов и таблица с площадью, диаметром и высотой. «Качество» ищет спайки и сбойные строки до измерений.",
            "Порог и настройки стоят в одном месте — в строке управления под вкладками. Результат выгружается в CSV кнопкой в подвале окна. Вкладки только читают данные канала, поэтому Ctrl+Z для них не нужен."
          ]
        },
        {
          id: "process.standards",
          title: "ISO 4287 и 25178",
          body: [
            "ISO 4287 описывает профильные параметры (линия, разрез), ISO 25178 — площадные (вся область скана). Ra и Rq есть в обоих стандартах, но считаются по разным наборам данных.",
            "В профиле параметры берутся вдоль линии, в площади — по маске выделения. Поэтому Ra разреза и Ra области на одном и том же скане могут отличаться: это нормально, если области разные.",
            "Rz по ISO 4287 — среднее пяти размахов на пяти равных участках; Rt — полный размах; Sdr — отношение площади поверхности к площади проекции в процентах. Sdr растёт с шероховатостью и наклоном.",
            "Для корректного сравнения нужны одинаковые область, масштаб и обработка. Значения из разных файлов сравнимы только тогда, когда совпадают все три условия.",
            "Нули исключаются из расчёта, поэтому области с пропусками могут дать смещённую статистику. Выбирайте участок без «дыр» и без краевых артефактов сканирования.",
            "«Вернуть оригинал» сбрасывает обработку, но не пометки и не положение вида. Параметры после сброса нужно пересчитать заново — они не хранятся вместе с файлом."
          ]
        }
      ]
    },
    {
      id: "account",
      title: "Учёт и классы",
      items: [
        {
          id: "account.library",
          title: "Библиотека и публикация",
          body: [
            "Библиотека — серверное хранилище .spm. Она открывается иконкой папки в шапке рядом со справкой; там же кнопка «Добавить файл» и переход к локальной папке.",
            "«Добавить файл» загружает один или несколько .spm прямо в библиотеку. Файл сохраняется на сервере вместе с каналом, миниатюрой и пометками, поэтому позже открывается без повторной загрузки.",
            "Карточка показывает превью, размеры скана, размер файла, единицы и дату. «Открыть» показывает файл в сцене вместе с каналом и пометками; корзина удаляет и запись, и файл на диске — подтверждение обязательно.",
            "Кнопка с глазом публикует файл: его видят другие пользователи в общих списках и по ссылке. Повторное нажатие снимает публикацию, при этом сам файл остаётся в библиотеке.",
            "Поиск и сортировка помогают найти материал, когда файлов много. Сортировка по дате показывает свежие загрузки первыми, по имени — удобна для серий сканов.",
            "В личном кабинете на вкладке «Опубликованные файлы» собрано только то, что вы опубликовали сами. Оттуда можно открыть файл или снять публикацию, не заходя в библиотеку."
          ]
        },
        {
          id: "account.classes",
          title: "Классы и группы",
          body: [
            "Преподаватель создаёт класс, получает код и приглашает по нему студентов. Код можно обновить, если он попал не туда, и ограничить срок действия приглашения.",
            "Роли — студент, ассистент, преподаватель и наблюдатель. От роли зависят права на файлы класса, объявления и оценки; преподаватель может добавлять других преподавателей.",
            "Группы внутри класса нужны, чтобы выдать задание части потока. Участники группы видят задание, остальные — нет.",
            "Объявления видит весь класс, закреплённые материалы — тоже. Файлы добавляются в класс из личной библиотеки преподавателя.",
            "Владелец может архивировать класс, обновить код, добавить преподавателя и удалить класс. Архивный класс не пропадает, но перестаёт мешать в списке.",
            "Журнал изменений фиксирует входы, файлы, задания и оценки. Администратор сайта видит общий журнал аккаунтов на отдельной вкладке кабинета."
          ]
        },
        {
          id: "account.assignments",
          title: "Задания и сдачи",
          body: [
            "Задание содержит название, описание, дедлайн, критерии и материалы из библиотеки. Черновик виден только преподавателю, публикация рассылает уведомление классу.",
            "Студент сдаёт работу файлом из библиотеки и комментарием. Если дедлайн прошёл, задание подсвечивается как просроченное, но сдать его всё равно можно — это фиксируется в статусе.",
            "Преподаватель оценивает работу, может вернуть её на доработку и оставить комментарий. Оценка и отзыв видны студенту в карточке задания.",
            "Кнопка «Задание» в шапке появляется только тогда, когда у вас есть задание, и показывает счётчик. Через неё открывается список заданий и форма сдачи.",
            "Вкладка «Прогресс» класса собирает статусы и оценки в таблицу; преподаватель может выгрузить её в CSV для журнала.",
            "Все действия с заданиями и оценками попадают в журнал класса, поэтому историю сдачи можно восстановить даже после изменения оценки."
          ]
        }
      ]
    }
  ]
};

// frontend/js/help.be.js
var BE2 = {
  intro: "Кіраўніцтва па раздзелах: адкрыйце пункт злева — справа з'явіцца артыкул.",
  groups: [
    {
      id: "start",
      title: "Пачатак працы",
      items: [
        {
          id: "start.open",
          title: "Як адкрыць файл",
          body: [
            "Файл адкрываецца трыма спосабамі: кнопкай «Адкрыць .spm» у шапцы, перацягваннем файла ў любое месца акна і з бібліятэкі. Перацягванне прымае і некалькі файлаў адразу — тады адкрываецца сетка прэв'ю, дзе можна выбраць патрэбны скан.",
            "Бібліятэка — гэта папка на серверы. Яе значок стаіць у шапцы побач з даведкай: там ляжаць захаваныя матэрыялы, адтуль файл адкрываецца без паўторнай загрузкі і публікуецца для іншых карыстальнікаў. Кнопка «Дадаць файл» загружае .spm проста ў бібліятэку, «Лакальная папка» адкрывае менеджар прэв'ю на дыску.",
            "Лакальная папка паказвае мініяцюры ўсіх .spm у каталозе, шукае па імені і сартуе па памеры або даце. Мініяцюры будуе сервер: браўзер не ўмее чытаць фармат Bruker, таму кожны файл разбіраецца на баку backend і вяртаецца ўжо паменшаным каналам.",
            "У сцэну трапляе толькі выбраны канал, астатнія падгружаюцца пры пераключэнні. Таму вялікі скан адкрываецца прыкметна даўжэй, чым пераключаецца канал ужо адкрытага файла: першы запрос чытае загаловак і матрыцу цалкам.",
            "Абмежаванні простыя: пашырэнне .spm абавязковае, пусты файл адхіляецца, занадта вялікі — таксама (ліміт задаецца на серверы, па змаўчанні 512 МБ). Пашкоджаны файл верне памылку разбору, і ў спіс ён не трапіць.",
            "Калі адкрыць не ўдалося, паглядзіце радок стану ўнізе: там тэкст памылкі сервера. Калі backend не запушчаны, адрас API задаецца ў «Наладах» або параметрам ?api= у адрасным радку."
          ]
        },
        {
          id: "start.layout",
          title: "З чаго складаецца акно",
          body: [
            "Злева панэль «Даныя»: файлы бягучай сесіі, каналы і палітры. Спіс файлаў захоўвае мініяцюры адкрытых сканаў, таму пераключэнне паміж імі не патрабуе паўторнай загрузкі.",
            "У цэнтры сцэна 3D/2D/Split. Над ёй метрыкі: параметры ISO, Ra, Rq, ΔZ, памер скана і колькасць кропак. Клік па «Параметрах» адкрывае ўкладку «Даныя» інспектара і, калі трэба, адразу лічыць шурпатасць па ўсім скане.",
            "Справа інспектар з трыма ўкладкамі. «Выгляд» — слаі, рэльеф, святло, дэталізацыя, маштабы і восі. «Аналіз» — форма выдзялення і апрацоўка. «Даныя» — табліца параметраў ISO і звесткі пра файл.",
            "Левы рэйл — інструменты: разрэз, Ra/Rq, даўжыня, паметка і скід. Актыўны інструмент падсвечаны, паўторны клік выключае яго. Усё тое ж даступна з каманднай палітры па Ctrl+K: шукаць можна па назве дзеяння.",
            "У шапцы: «Адкрыць .spm», акаўнт, заданне (з'яўляецца толькі пры наяўнасці задання), бібліятэка, даведка і налады. Унізе — радок стану з падказкамі, вынікамі вымярэнняў і памылкамі.",
            "Панэлі расцягваюцца за перагародкі, падвойны клік па перагародцы вяртае стандартную шырыню. «Скінуць раскладку» у наладах робіць тое ж для ўсіх панэляў адразу. На вузкім экране «Даныя» і «Уласцівасці» становяцца дзвюма ўкладкамі пад сцэнай."
          ]
        },
        {
          id: "start.first",
          title: "Першыя лікі за хвіліну",
          body: [
            "Кароткі парадак: адкрыць файл → выбраць канал Height → агледзець рэльеф у 3D → пры неабходнасці ўзмацніць маштаб Z → правесці разрэз → зняць Ra/Rq па вобласці.",
            "Пачніце з метрык. Памер скана і ΔZ адразу паказваюць, што файл прачытаны правільна: ΔZ не павінен быць нулявым або абсурдна вялікім, а памер — адпавядаць чаканаму (напрыклад, 10×10 мкм).",
            "Перад вымярэннем шурпатасці выраўнайце плоскасць. Нахіл століка дадае да рэльефу лінейны трэнд, і Ra пачынае апісваць не ўзор, а геаметрыю скана; пасля выраўноўвання значэнні могуць упасці ў разы.",
            "Для навучальнай працы зручна так: разрэз праз характэрную ступень, профіль унізе, затым Ra/Rq па аднастайным участку без дэфектаў. Параўноўвайце толькі ўчасткі аднолькавага памеру і з аднолькавай апрацоўкай.",
            "Сачыце за адзінкамі. Калі ў файле няма памеру пікселя, даўжыні паказваюцца ў пікселях і з'яўляецца папярэджанне; такія лікі нельга параўноўваць з іншымі файламі, пакуль маштаб не стане вядомы.",
            "Любы крок апрацоўкі адмяняецца Ctrl+Z, «Вярнуць арыгінал» перачытвае файл і скідвае ўвесь ланцужок. Паметкі і становішча выгляду захоўваюцца: выгляд — у наладах браўзера, паметкі — у бібліятэцы разам з файлам."
          ]
        }
      ]
    },
    {
      id: "data",
      title: "Даныя і каналы",
      items: [
        {
          id: "data.channels",
          title: "Каналы .spm",
          body: [
            "Height — тапаграфія ў нанаметрах. Менавіта па ёй будуюцца рэльеф, профіль і параметры шурпатасці, і менавіта яе варта выбіраць для навучальных вымярэнняў.",
            "Астатнія каналы — іншыя сігналы зонда: Height Sensor, Peak Force Error, Adhesion, Deformation, Dissipation і лагарыфм модуля. Ra па іх палічыць можна, але гэта статыстыка сігналу, а не геаметрыя паверхні, і інтэрпрэтаваць яе трэба інакш.",
            "Усе каналы чытаюцца з аднаго і таго ж файла, таму пераключэнне не патрабуе паўторнай загрузкі. «Накладанне» дазваляе ўзяць геаметрыю з Height, а колер — з іншага канала: так бачна, дзе менавіта на рэльефе праяўляецца, напрыклад, адгезія.",
            "Пікселі са значэннем 0 лічацца адсутнасцю даных. Яны не ўваходзяць ні ў сярэдняе, ні ў Ra/Rq, ні ў размах, таму «дзіркі» ў скане не завышаюць шурпатасць.",
            "Калі каналы адрозніваюцца па памеры матрыцы, накладанне скідваецца з папярэджаннем: інакш колер і вышыня адносіліся б да розных пікселяў. Праверыць памеры можна ў звестках пра файл.",
            "Імя канала ў файле можа адрознівацца ад подпісу ў праграме: подпіс чалавекачытальны, а зыходнае імя відаць у спісе прэв'ю папкі і ў звестках пра файл."
          ]
        },
        {
          id: "data.palette",
          title: "Палітры і кантраст",
          body: [
            "Палітра мяняе толькі колеры. Шэрыя шкалы зручныя для друку і строгага параўнання, цеплавыя (copper, afmhot) прывычныя для СЗМ, спектральныя мацней падкрэсліваюць перапады вышынь.",
            "«Дыяпазон і кантраст» задае акно адлюстравання: паўзункі мінімуму і максімуму адсякаюць краі размеркавання, кантраст і зрух мяняюць гаму. Абрэзка краёў дапамагае ўбачыць дробныя дэталі, але хавае высокія пікі.",
            "Гістаграма паказвае размеркаванне вышынь і лініі межаў. Два гарбы часта азначаюць плёнку і падкладку, доўгі хвост — выкіды або забруджванне; па ёй зручна выбіраць акно ўручную.",
            "«Аўта» бярэ 2–98 перцэнтылі: адзіночныя выкіды перастаюць «з'ядаць» увесь дыяпазон і карцінка робіцца чытэльнай. «Скінуць» вяртае поўны дыяпазон.",
            "Адлюстраванне не ўплывае на вымярэнні: Ra, Rq, ΔZ і параметры ISO лічацца па зыходных значэннях канала, а не па экраннай карцінцы. Таму можна смела мяняць палітру перад вымярэннямі.",
            "Выбраная палітра захоўваецца ў наладах браўзера і прымяняецца да новых файлаў, а таксама да мініяцюр у бібліятэцы і ў спісе файлаў."
          ]
        },
        {
          id: "data.units",
          title: "Адзінкі і маштаб",
          body: [
            "Памер пікселя бярэцца з загалоўка файла (нм/px). Па ім адлегласці, профілі, даўжыня па паверхні і Sdr перакладаюцца ў фізічныя адзінкі — нанаметры і мікраметры.",
            "Памер скана і колькасць кропак паказаны ў метрыках над сцэнай. Звярайце іх з чаканымі: калі заяўлена 10×10 мкм, а праграма паказвае іншае, хутчэй за ўсё файл запісаны з іншым полем сканавання.",
            "Калі маштаб не пазначаны, даўжыні паказваюцца ў пікселях, Sdr не лічыцца, а ў радку стану з'яўляецца папярэджанне. Такія вынікі нельга параўноўваць з іншымі файламі.",
            "Восі ў 3D і маштабная лінейка на 2D выкарыстоўваюць той жа каэфіцыент. Пры няправільным нм/px яны таксама будуць няправільнымі, таму метрыка памеру — першае, што варта праверыць.",
            "Адзінкі канала падстаўляюцца ў подпісы: для Height гэта нм, для сігнальных каналаў — мВ, градусы або безразмерныя адзінкі. «Шурпатасць» па не-вышынным канале — гэта разбег сігналу.",
            "Для параўнання некалькіх сканаў прыводзьце іх да адной плошчы і аднолькавай апрацоўкі: маштаб, фільтры і памер вобласці ўплываюць на Ra мацней, чым здаецца."
          ]
        }
      ]
    },
    {
      id: "scene",
      title: "Сцэна",
      items: [
        {
          id: "scene.views",
          title: "3D, 2D і Split",
          body: [
            "Перамыкач злева ўнізе мяняе рэжым: 3D — рэльеф з асвятленнем і ценямі, 2D — карта вышынь з інструментамі і маштабнай лінейкай, Split — два акны адначасова з перацягваемай мяжой.",
            "Клавішы 1, 2 і 3 перамыкаюць рэжымы з клавіятуры. Выбраны рэжым захоўваецца і аднаўляецца пры наступным адкрыцці праграмы.",
            "Інструменты працуюць ва ўсіх трох рэжымах: разрэз і адлегласць будуюцца і на 3D-паверхні, і на карце, а паметкі відаць у абодвух вокнах. Дакладней за ўсё ставіць кропкі і рамкі на 2D: там няма перспектыўных скажэнняў.",
            "У Split мяжу можна цягнуць мышшу; падвойны клік па перагародцы вяртае стандартныя суадносіны. На вузкім экране вокны складаюцца вертыкальна.",
            "Пры змене рэжыму 3D захоўвае ракурс камеры, а 2D — свой зум і пазіцыю. «Скінуць выгляд» (R) вяртае зыходны ракурс, «Скінуць маштаб 2D» (0) — зыходны зум карты.",
            "Здымак улічвае бягучы рэжым: у 2D захоўваецца карта, у Split — сцэна і карта побач, у 3D — толькі рэльеф з восямі."
          ]
        },
        {
          id: "scene.camera",
          title: "Камера і палёт",
          body: [
            "Левая кнопка мышы круціць сцэну, кола мяняе маштаб, правая кнопка зрушвае кадр. Клавіша R вяртае зыходны выгляд, кнопка з кругавой стрэлкай робіць тое ж самае.",
            "F уключае свабодны палёт: WASD — рух, Q і E — уніз і ўверх, мыша — агляд. У палёце гарачыя клавішы інструментаў адключаны, каб націскі не перамыкалі рэжымы падчас руху.",
            "Падвойны клік па 2D-карце скідвае актыўны інструмент: зручна, калі выдзяленне ўжо зроблена і трэба вярнуцца да звычайнага прагляду.",
            "Камера ўлічвае форму панэлі: у вузкім вертыкальным акне гарызантальны кут агляду меншы, таму дыстанцыя падбіраецца так, каб паверхня не вылазіла за краі. Пры змене памеру панэлі кадр пералічваецца аўтаматычна.",
            "Восі малююцца на асобным пласце паверх сцэны, таму подпісы застаюцца чытэльнымі пры любым ракурсе і трапляюць у здымак.",
            "Калі сцэна пустая пасля змены дэталізацыі або канала, дачакайцеся заканчэння перабудовы: яна выконваецца ў асноўным патоку і на вялікіх сканах займае прыкметны час."
          ]
        },
        {
          id: "scene.relief",
          title: "Рэльеф, прапорцыі і святло",
          body: [
            "«Маштаб Z» узмацняе вертыкальны размах (0.2–4×). Ён не мяняе лікі і вымярэнні — толькі выгляд, таму ім зручна падкрэсліваць дробныя ступені.",
            "«Маштаб X·Y» павялічвае або памяняе план цалкам: каэфіцыент прымяняецца і да X, і да Y, таму прапорцыі скана захоўваюцца. Раней па Y цягнулася толькі адна вось і паверхня выцягвалася; цяпер кропка паметкі і разрэз застаюцца на тым жа месцы рэльефу.",
            "«Дэталізацыя» задае колькасць палігонаў: 256 — хутка, 1024 — дакладна. Прарэджванне ідзе ўсерадненнем па блоку, таму высокачашчынны шум не ператвараецца ў «калючкі», а дробныя ступені захоўваюцца.",
            "«Скінуць прапорцыі 1:1» вяртае маштаб Z і X·Y да адзінкі. Гэта ж варта зрабіць, калі нахіл у вымярэнні здаецца дзіўным: завышаны Z часта дае «горы» там, дзе насамрэч плоскасць.",
            "Святло задаецца азімутам і вышынёй крыніцы, яркасць рэгулюе кантраст бліку. Цені падкрэсліваюць дробны рэльеф і межы зярнят, але запавольваюць адмалёўку; на слабай відэакарце іх лепш выключыць.",
            "Святло і прапорцыі захоўваюцца ў наладах і прымяняюцца да кожнага новага файла, таму выгляд не даводзіцца наладжваць зноў."
          ]
        },
        {
          id: "scene.axes",
          title: "Восі і адзнакі",
          body: [
            "Восі можна схаваць, паказаць толькі даўжыню скана або поўныя адзнакі з адзінкамі і маштабнай лінейкай. Рэжым перамыкаецца ў інспектары «Выгляд» і кнопкай у доку сцэны.",
            "Подпісы бяруць маштаб з файла. Пры няправільным нм/px яны таксама будуць няправільнымі — спачатку праверце метрыку памеру скана, потым давярайце восям.",
            "Сетка — асобны перамыкач. Яна дапамагае ацаніць плоскасць, нахіл і маштаб, але на дробным рэльефе можа перашкаджаць; яе можна выключыць, не чапаючы восі.",
            "Восі і подпісы малююцца на асобным canvas паверх сцэны: яны не скажаюцца перспектывай і трапляюць у здымак разам з рэльефам.",
            "У 2D маштабная лінейка з'яўляецца аўтаматычна, калі вядомы памер пікселя; без маштабу яна не малюецца, каб не паказваць выдуманыя адзінкі.",
            "Рэжым восяў захоўваецца ў наладах браўзера. Кнопка ў доку перамыкае тры рэжымы па кругу — зручна, калі трэба хутка прыбраць подпісы перад паказам."
          ]
        }
      ]
    },
    {
      id: "measure",
      title: "Вымярэнні",
      items: [
        {
          id: "measure.cut",
          title: "Разрэз і профіль",
          body: [
            "Інструмент «Разрэз»: першая кропка A, другая кропка B на карце або на паверхні. Лінія разрэзае рэльеф, клік па любым баку лініі хавае гэту палову, каб бачыць сячэнне; хаця б адна палова заўсёды застаецца бачнай.",
            "Унізе з'яўляецца профіль уздоўж лініі: адлегласць у мікронах або нанаметрах, перапад вышынь і Ra/Rq самога профілю. Профіль лічыцца на серверы білінейнай выбаркай па зыходных даных, а не па экранных пікселях, таму палітра і зум на яго не ўплываюць.",
            "«Скід разрэзу» прыбірае лінію, профіль, вертыкальную сценку і схаваную палову. Перабудова паверхні (змена дэталізацыі, канала або прапорцый) таксама скідвае разрэз, каб лінія не вісела без профілю.",
            "Вертыкальная сценка ўздоўж лініі будуецца толькі тады, калі адна палова схавана: яна паказвае, як выглядае сячэнне ў разрыве. Колер сценкі бярэцца з палітры, таму ён супадае з рэльефам.",
            "Калі памер пікселя невядомы, даўжыня паказваецца ў пікселях; памятайце, што такія лікі нельга перакладаць у мікроны без маштабу.",
            "Профіль зручна выкарыстоўваць разам з Ra/Rq: разрэз паказвае форму ступені, а параметры вобласці даюць лікі для справаздачы. Становішча выгляду пасля разрэзу захоўваецца ў наладах."
          ]
        },
        {
          id: "measure.roughness",
          title: "Ra / Rq па вобласці",
          body: [
            "Ra — сярэдняе абсалютнае адхіленне ад сярэдняй лініі, Rq — сярэднеквадратычнае. Абодва параметры ёсць у ISO 4287 для профілю і ў ISO 25178 для плошчы; у праграме яны лічацца па наборы пікселяў унутры выдзялення.",
            "У табліцу параметраў таксама трапляюць Rz (сярэдняе пяці размахаў), Rt (поўны размах), Rp і Rv (пік і ўпадзіна), Rsk і Rku (асыметрыя і вастравершавасць), Sdr (прырашчэнне плошчы паверхні ў працэнтах).",
            "Выдзяленне бывае прамавугольным і свабодным (абводка). Разлік ідзе па зыходных значэннях канала ўнутры маскі, нулі выключаюцца як «няма даных». Занадта малая вобласць (менш за дзесяць пікселяў) дае памылку: статыстыка на дзесятку кропак бессэнсоўная.",
            "Правільны парадак: выраўнаваць плоскасць → пры неабходнасці прыбраць шум і згладзіць → выдзеліць аднастайны ўчастак без дэфектаў → зняць Ra/Rq. Параўноўваць значэнні можна толькі пры аднолькавай апрацоўцы і аднолькавым памеры вобласці.",
            "«Палічыць па ўсім скане» лічыць параметры па ўсёй плошчы і адразу паказвае іх у табліцы і ў метрыках. Гэта зручна для хуткай ацэнкі, але для справаздачы лепш выбраць рэпрэзентатыўны ўчастак.",
            "Межы прамавугольніка ўключальныя: рамка ад x1 да x2 уключае апошні слупок і радок, таму вобласць 5×5 дае роўна 25 пікселяў. Рамку можна паправіць, паўтарыўшы выдзяленне."
          ]
        },
        {
          id: "measure.distance",
          title: "Адлегласць і нахіл",
          body: [
            "Дзве кропкі на карце даюць адлегласць па плоскасці, розніцу вышынь, нахіл у градусах і даўжыню па паверхні. Даўжыня па паверхні заўсёды большая за плоскую з-за рэльефу; на гладкім участку яны амаль супадаюць.",
            "Нахіл лічыцца як atan2(ΔZ, L) і карысны для ацэнкі ступеней, нахілу падкладкі і праверкі маштабу Z. Нахіл больш за 45° звычайна азначае памылку маштабу або прапорцый, а не рэальную геаметрыю ўзору.",
            "Кропкі можна ставіць і на 2D-карце, і на 3D-паверхні: каардынаты пералічваюцца ў пікселі канала, а вышыні бяруцца білінейна, таму вынік не залежыць ад таго, дзе менавіта вы клікнулі.",
            "Адзінкі — нанаметры і мікраметры пры вядомым маштабе, інакш пікселі. У радку стану паказваюцца ўсе чатыры лікі адразу: даўжыня па плоскасці, ΔZ, нахіл і даўжыня па паверхні.",
            "Інструмент нічога не мяняе ў даных, таму Ctrl+Z яго не адмяняе. Каб прыбраць вынік, выключыце інструмент паўторным клікам або націсніце Esc, альбо пачніце новае вымярэнне.",
            "Калі кропкі стаяць на краі скана, каардынаты абсякаюцца па апошнім пікселі: даўжыня не лічыцца да неіснуючай кропкі. Для акуратных вымярэнняў стаўце кропкі ўнутры поля."
          ]
        },
        {
          id: "measure.marks",
          title: "Паметкі выкладчыка",
          body: [
            "Паметка ставіцца кропкай (клік) або вобласцю (працяжка) і змяшчае кароткі загаловак і тлумачэнне. Так выкладчык адзначае дэфект, зярня або ўдалы ўчастак проста на скане.",
            "На 2D-карце паметка — кампактны значок з нумарам, на 3D — маленькае кольца з нумарам над рэльефам; вобласць паказваецца паўпразрыстай рамкай. Значок спецыяльна меншы за вобласць, каб не затуляць тое, што ён адзначае.",
            "Клік па паметцы адкрывае картку з тэкстам, каардынатамі і аўтарам. Выкладчык у рэжыме прагляду можа змяніць загаловак і тэкст або выдаліць паметку проста з карткі — без пераходу ў асабісты кабінет.",
            "Паметкі захоўваюцца ў бібліятэцы разам з файлам і аднаўляюцца пры адкрыцці. Яны не губляюцца пры змене канала і апрацоўкі; каардынаты прывязаны да пікселяў скана.",
            "Студэнт бачыць паметкі, але не можа іх ствараць, мяняць або выдаляць: кнопка інструмента ў яго схавана, а сервер дадаткова правярае ролю.",
            "Для вобласці каардынаты задаюць цэнтр і памеры. Пры змене маштабу X·Y паметка застаецца на тым жа месцы рэльефу, бо сцэна маштабуе план цалкам."
          ]
        }
      ]
    },
    {
      id: "process",
      title: "Апрацоўка",
      items: [
        {
          id: "process.plane",
          title: "Выраўноўванне плоскасці",
          body: [
            "«Выраўнаваць плоскасць» адымае нахіл ax+by+c, падабраны метадам найменшых квадратаў па ўсіх кропках, акрамя нулёў. Гэта першае, што трэба зрабіць перад вымярэннем шурпатасці.",
            "Без выраўноўвання Ra і Rq апісваюць нахіл століка, а не рэльеф узору: на моцна заваленым скане значэнні могуць вырасці ў разы. Пасля аперацыі каэфіцыенты a і b паказваюцца ў радку стану.",
            "Аперацыя адмяняецца Ctrl+Z, а «Вярнуць арыгінал» перачытвае файл і скідвае ўвесь ланцужок апрацоўкі. Зыходны файл на дыску не мяняецца — усе фільтры жывуць у сесіі.",
            "Не ўжывайце выраўноўванне паўторна без патрэбы: пасля першага праходу рэшткавы нахіл павінен быць блізкі да нуля. Калі ён застаўся, праверце, ці няма ў скане вялікай ступені, якая зрушвае падгонку.",
            "Плоскасць не прыбірае палосы пабудовага сканавання і не выпраўляе «шкілет» — для гэтага ёсць шум і згладжванне. Але менавіта яна робіць гэтыя фільтры асэнсаванымі.",
            "Для навучальных прац фіксуйце, ці было ўжыта выраўноўванне: два аднолькавыя сканы з рознай апрацоўкай даюць розныя Ra, і гэта не памылка прыбора."
          ]
        },
        {
          id: "process.noise",
          title: "Шум і згладжванне",
          body: [
            "«Ачысціць шум» — медыянны фільтр 3×3. Ён прыбірае адзіночныя выкіды і «бітыя» пікселі, захоўваючы краі ступеней лепш, чым простае ўсерадненне.",
            "«Згладзіць» — мяккае ўсерадненне 1-2-1 уздоўж радкоў і 3×3 па плошчы. Яно зніжае высокачашчынны шум, але заадно памяньшае Ra, таму пасля згладжвання лікі нельга параўноўваць з неапрацаванымі.",
            "Парадак аперацый важны: спачатку выраўноўванне плоскасці, потым шум, потым згладжванне. Паміж крокамі можна адмяняць і паўтараць — гісторыя жыве ў межах сесіі.",
            "Не злоўжывайце фільтрамі: моцнае згладжванне «пластылініць» рэльеф, сцірае дробныя зярняты і заніжае шурпатасць. Калі вынік патрэбен для справаздачы, ужывайце мінімальна неабходную апрацоўку.",
            "Кожная аперацыя мяняе даныя канала ў бягучай сесіі; файл на дыску не закранаецца. «Вярнуць арыгінал» перачытвае яго і скідвае ўсе фільтры адразу.",
            "Параўноўвайце Ra толькі пры аднолькавым ланцужку фільтраў: інакш розніца будзе апісваць апрацоўку, а не ўзор. Гэта ж правіла дзейнічае для розных каналаў аднаго файла."
          ]
        },
        {
          id: "process.surface",
          title: "Аналіз паверхні",
          body: [
            "Акно «Аналіз паверхні» адчыняецца кнопкай «Паверхня» ў левым рэйле або спалучэннем Ctrl+Shift+S. Унутры пяць закладак: апорная крывая, глыбіня і шырыня, спектр, часціцы і якасць. Усе лікі лічыць сервер па бягучым канале.",
            "«Апорная крывая» (Bearing) паказвае, якая доля плошчы ляжыць вышэй плоскасці z, і глыбіню на ўзроўнях 10–90 %. Па ёй відаць, якую частку паверхні займае плёнка, а якую — поры.",
            "«Глыбіня і шырыня» бярэ гістаграму вышынь, згладжвае яе і знаходзіць два самыя моцныя пікі. Глыбіня — адлегласць паміж цэнтрамі пікаў, шырыня — па вонкавых краях на абранай долі піка. Два гарбы звычайна азначаюць два ўзроўні: плёнку і падкладку.",
            "«Спектр» — спектральная шчыльнасць магутнасці: нахіл log–log і RMS. Роўная лінія ў двайным лагарыфме кажа пра шурпатасць без выражаных частот, горб — пра радковы шум або наводку.",
            "«Часціцы» паўтараюць Particle Analysis Bruker: парог у працэнтах дыяпазону, кірунак вышэй або ніжэй парога, count-based марфалогія, адсеў дробных аб'ектаў і табліца з плошчай, дыяметрам і вышынёй. «Якасць» шукае спайкі і збойныя радкі да вымярэнняў.",
            "Парог і налады стаяць у адным месцы — у радку кіравання пад закладкамі. Вынік выгружаецца ў CSV кнопкай у падвале акна. Закладкі толькі чытаюць даныя канала, таму Ctrl+Z для іх не патрэбны."
          ]
        },
        {
          id: "process.standards",
          title: "ISO 4287 і 25178",
          body: [
            "ISO 4287 апісвае профільныя параметры (лінія, разрэз), ISO 25178 — плошчавыя (уся вобласць скана). Ra і Rq ёсць у абодвух стандартах, але лічацца па розных наборах даных.",
            "У профілі параметры бяруцца ўздоўж лініі, у плошчы — па масцы выдзялення. Таму Ra разрэзу і Ra вобласці на адным і тым жа скане могуць адрознівацца: гэта нармальна, калі вобласці розныя.",
            "Rz па ISO 4287 — сярэдняе пяці размахаў на пяці роўных участках; Rt — поўны размах; Sdr — адносіны плошчы паверхні да плошчы праекцыі ў працэнтах. Sdr расце з шурпатасцю і нахілам.",
            "Для карэктнага параўнання патрэбны аднолькавыя вобласць, маштаб і апрацоўка. Значэнні з розных файлаў параўнальныя толькі тады, калі супадаюць усе тры ўмовы.",
            "Нулі выключаюцца з разліку, таму вобласці з пропускамі могуць даць зрушаную статыстыку. Выбірайце ўчастак без «дзірак» і без краявых артэфактаў сканавання.",
            "«Вярнуць арыгінал» скідвае апрацоўку, але не паметкі і не становішча выгляду. Параметры пасля скіду трэба пералічыць нанова — яны не захоўваюцца разам з файлам."
          ]
        }
      ]
    },
    {
      id: "account",
      title: "Улік і класы",
      items: [
        {
          id: "account.library",
          title: "Бібліятэка і публікацыя",
          body: [
            "Бібліятэка — сервернае сховішча .spm. Яна адкрываецца значком папкі ў шапцы побач з даведкай; там жа кнопка «Дадаць файл» і пераход да лакальнай папкі.",
            "«Дадаць файл» загружае адзін або некалькі .spm проста ў бібліятэку. Файл захоўваецца на серверы разам з каналам, мініяцюрай і паметкамі, таму пазней адкрываецца без паўторнай загрузкі.",
            "Картка паказвае прэв'ю, памеры скана, памер файла, адзінкі і дату. «Адкрыць» паказвае файл у сцэне разам з каналам і паметкамі; кошык выдаляе і запіс, і файл на дыску — пацверджанне абавязковае.",
            "Кнопка з вокам публікуе файл: яго бачаць іншыя карыстальнікі ў агульных спісах і па спасылцы. Паўторнае націсканне знімае публікацыю, пры гэтым сам файл застаецца ў бібліятэцы.",
            "Пошук і сартаванне дапамагаюць знайсці матэрыял, калі файлаў шмат. Сартаванне па даце паказвае свежыя загрузкі першымі, па імені — зручна для серый сканаў.",
            "У асабістым кабінеце на ўкладцы «Апублікаваныя файлы» сабрана толькі тое, што вы апублікавалі самі. Адтуль можна адкрыць файл або зняць публікацыю, не заходзячы ў бібліятэку."
          ]
        },
        {
          id: "account.classes",
          title: "Класы і групы",
          body: [
            "Выкладчык стварае клас, атрымлівае код і запрашае па ім студэнтаў. Код можна абнавіць, калі ён трапіў не туды, і абмежаваць тэрмін дзеяння запрашэння.",
            "Ролі — студэнт, асістэнт, выкладчык і назіральнік. Ад ролі залежаць правы на файлы класа, аб'явы і ацэнкі; выкладчык можа дадаваць іншых выкладчыкаў.",
            "Групы ўнутры класа патрэбныя, каб выдаць заданне частцы патоку. Удзельнікі групы бачаць заданне, астатнія — не.",
            "Аб'явы бачыць увесь клас, замацаваныя матэрыялы — таксама. Файлы дадаюцца ў клас з асабістай бібліятэкі выкладчыка.",
            "Уладальнік можа архіваваць клас, абнавіць код, дадаць выкладчыка і выдаліць клас. Архіўны клас не знікае, але перастае перашкаджаць у спісе.",
            "Часопіс змен фіксуе ўваходы, файлы, заданні і ацэнкі. Адміністратар сайта бачыць агульны часопіс акаўнтаў на асобнай укладцы кабінета."
          ]
        },
        {
          id: "account.assignments",
          title: "Заданні і здачы",
          body: [
            "Заданне змяшчае назву, апісанне, дэдлайн, крытэрыі і матэрыялы з бібліятэкі. Чарнавік бачыць толькі выкладчык, публікацыя рассылае апавяшчэнне класу.",
            "Студэнт здае працу файлам з бібліятэкі і каментаром. Калі дэдлайн прайшоў, заданне падсвечваецца як пратэрмінаванае, але здаць яго ўсё роўна можна — гэта фіксуецца ў статусе.",
            "Выкладчык ацэньвае працу, можа вярнуць яе на дапрацоўку і пакінуць каментар. Ацэнка і водгук відаць студэнту ў картцы задання.",
            "Кнопка «Заданне» ў шапцы з'яўляецца толькі тады, калі ў вас ёсць заданне, і паказвае лічыльнік. Праз яе адкрываецца спіс заданняў і форма здачы.",
            "Укладка «Прагрэс» класа збірае статусы і ацэнкі ў табліцу; выкладчык можа выгрузіць яе ў CSV для часопіса.",
            "Усе дзеянні з заданнямі і ацэнкамі трапляюць у часопіс класа, таму гісторыю здачы можна аднавіць нават пасля змены ацэнкі."
          ]
        }
      ]
    }
  ]
};

// frontend/js/help.en.js
var EN2 = {
  intro: "A guide by section: pick an item on the left and the article opens on the right.",
  groups: [
    {
      id: "start",
      title: "Getting started",
      items: [
        {
          id: "start.open",
          title: "How to open a file",
          body: [
            "A file opens in three ways: the “Open .spm” button in the header, dragging a file anywhere onto the window, or from the library. Dropping several files at once opens the preview grid so you can pick the scan you need.",
            "The library is a server-side folder. Its icon sits in the header next to Help: saved materials live there, open without re-uploading and can be published for other users. “Add file” uploads .spm straight into the library, while “Local folder” opens the preview browser on your disk.",
            "The local folder shows thumbnails of every .spm in the directory, searches by name and sorts by size or date. Thumbnails are rendered by the server: the browser cannot read the Bruker format, so each file is parsed by the backend and returned as a reduced channel.",
            "Only the selected channel is sent to the scene; the rest load when you switch. That is why a large scan takes noticeably longer to open than switching channels of an already open file: the first request reads the header and the whole matrix.",
            "The limits are simple: the .spm extension is required, an empty file is rejected, and an oversized one is rejected too (the limit is set on the server, 512 MB by default). A corrupt file returns a parse error and never reaches the list.",
            "If opening fails, check the status bar at the bottom: it carries the server's error text. When the backend is not running, set the API address in Settings or with the ?api= query parameter."
          ]
        },
        {
          id: "start.layout",
          title: "What the window contains",
          body: [
            "On the left is the Data panel: files of the current session, channels and palettes. The file list keeps thumbnails of opened scans, so switching between them never re-uploads anything.",
            "In the centre is the 3D/2D/Split scene. Above it sit the metrics: ISO parameters, Ra, Rq, ΔZ, scan size and pixel count. Clicking “Parameters” opens the inspector's Data tab and calculates whole-scan roughness when needed.",
            "On the right is the inspector with three tabs. View covers layers, relief, light, detail, scales and axes. Analysis holds the selection shape and processing. Data shows the ISO table and file information.",
            "The left rail holds the tools: cut, Ra/Rq, distance, mark and reset. The active tool is highlighted and a second click turns it off. Everything is also reachable from the command palette with Ctrl+K, searchable by action name.",
            "The header contains Open .spm, the account, the assignment button (only when you have assignments), the library, Help and Settings. The bottom status bar shows hints, measurement results and errors.",
            "Panels resize by dragging the dividers; a double click restores the default width. “Reset layout” in Settings does that for all panels at once. On narrow screens Data and Properties become two tabs under the scene."
          ]
        },
        {
          id: "start.first",
          title: "First numbers in a minute",
          body: [
            "The short path: open a file → pick the Height channel → look at the relief in 3D → exaggerate Z if needed → draw a cut → take Ra/Rq over an area.",
            "Start with the metrics. Scan size and ΔZ immediately show that the file was read correctly: ΔZ must not be zero or absurdly large, and the size should match expectations (10×10 µm, for example).",
            "Level the plane before measuring roughness. A tilted stage adds a linear trend, so Ra starts describing the scan geometry rather than the sample; after levelling the values can drop several times over.",
            "For coursework a good order is: a cut across a characteristic step, the profile below it, then Ra/Rq over a uniform defect-free area. Compare only areas of the same size processed the same way.",
            "Watch the units. If the file has no pixel size, lengths are shown in pixels and a warning appears; such numbers cannot be compared with other files until the scale is known.",
            "Every processing step is undone with Ctrl+Z, and “Restore original” re-reads the file and drops the whole chain. Marks are stored in the library with the file, and the view layout is kept in browser settings."
          ]
        }
      ]
    },
    {
      id: "data",
      title: "Data and channels",
      items: [
        {
          id: "data.channels",
          title: ".spm channels",
          body: [
            "Height is topography in nanometres. The relief, profile and roughness parameters are all built from it, and it is the right choice for teaching measurements.",
            "The other channels are different probe signals: Height Sensor, Peak Force Error, Adhesion, Deformation, Dissipation and the log of the modulus. Ra can be computed on them, but it describes signal statistics rather than surface geometry and must be interpreted differently.",
            "All channels are read from the same file, so switching never re-uploads. Overlay lets you keep geometry from Height while colouring it with another channel, which shows where, for example, adhesion follows the relief.",
            "Pixels equal to zero mean “no data”. They are excluded from the mean, from Ra/Rq and from the range, so gaps in a scan do not inflate roughness.",
            "If the channels differ in matrix size, the overlay is dropped with a warning; otherwise colour and height would refer to different pixels. File information lists the sizes.",
            "A channel's name inside the file may differ from the label in the app: the label is human-readable, while the original name appears in the folder preview and file information."
          ]
        },
        {
          id: "data.palette",
          title: "Palettes and contrast",
          body: [
            "A palette changes colours only. Grey scales suit print and strict comparison, thermal scales (copper, afmhot) feel familiar for AFM, and spectral scales emphasise height differences most strongly.",
            "Range and contrast set the display window: the min and max sliders clip the tails of the distribution, while contrast and offset change gamma. Clipping helps small details appear but hides tall peaks.",
            "The histogram shows the height distribution and the boundary lines. Two humps often mean film and substrate, a long tail means outliers or contamination; it is a good place to pick the window by hand.",
            "“Auto” takes the 2–98 percentiles so single spikes no longer swallow the whole range and the image becomes readable. “Reset” restores the full range.",
            "Display never affects measurements: Ra, Rq, ΔZ and ISO parameters are computed from the channel values, not from screen pixels, so you can change palettes freely before measuring.",
            "The chosen palette is stored in browser settings and applied to new files as well as to thumbnails in the library and the file list."
          ]
        },
        {
          id: "data.units",
          title: "Units and scale",
          body: [
            "The pixel size comes from the .spm header (nm/px). Distances, profiles, surface length and Sdr are converted into physical units — nanometres and micrometres — using it.",
            "Scan size and pixel count are shown in the metrics above the scene. Check them against expectations: if the scan is declared as 10×10 µm and the app shows something else, the file was probably recorded with a different scan field.",
            "Without a scale, lengths are shown in pixels, Sdr is not computed and the status bar warns you. Such results cannot be compared with other files.",
            "The 3D axes and the 2D scale bar use the same coefficient. With a wrong nm/px they are wrong too, so the size metric is the first thing to verify.",
            "Channel units appear in labels: nanometres for Height, millivolts, degrees or arbitrary units for signal channels. “Roughness” of a non-height channel is signal spread, not geometry.",
            "To compare several scans, bring them to the same area size and the same processing: scale, filters and area size influence Ra more than one might expect."
          ]
        }
      ]
    },
    {
      id: "scene",
      title: "Scene",
      items: [
        {
          id: "scene.views",
          title: "3D, 2D and Split",
          body: [
            "The switch at the bottom left changes the mode: 3D is a lit relief with shadows, 2D is the height map with tools and a scale bar, and Split shows both with a draggable divider.",
            "Keys 1, 2 and 3 switch modes from the keyboard. The chosen mode is saved and restored the next time the app opens.",
            "Tools work in all three modes: cut and distance can be drawn on the 3D surface and on the map, and marks appear in both. Points and rectangles are most accurate on 2D, where there is no perspective distortion.",
            "In Split the divider can be dragged; a double click restores the default ratio. On narrow screens the panes stack vertically.",
            "When you switch modes, 3D keeps its camera angle and 2D keeps its zoom and position. “Reset view” (R) restores the starting angle, and “Reset 2D zoom” (0) restores the map zoom.",
            "A screenshot follows the current mode: 2D saves the map, Split saves the scene and the map side by side, and 3D saves the relief with axes only."
          ]
        },
        {
          id: "scene.camera",
          title: "Camera and flight",
          body: [
            "Left drag orbits, the wheel zooms and right drag pans. Press R to return to the starting view; the circular-arrow button does the same.",
            "F enables free flight: WASD moves, Q and E go down and up, and the mouse looks around. Tool hotkeys are disabled during flight so keystrokes do not switch modes while you move.",
            "A double click on the 2D map clears the active tool, which is handy once a selection is finished and you want plain viewing back.",
            "The camera accounts for panel shape: a narrow vertical viewport has a smaller horizontal field of view, so the distance is chosen to keep the surface inside the frame. Resizing the panel recomputes the framing.",
            "Axes are drawn on a separate layer above the scene, so labels stay readable at any angle and are included in screenshots.",
            "If the scene looks empty after changing detail or channel, wait for the rebuild to finish: it runs on the main thread and takes a noticeable moment on large scans."
          ]
        },
        {
          id: "scene.relief",
          title: "Relief, proportions and light",
          body: [
            "Z scale exaggerates the vertical range (0.2–4×). It changes the view only, never the numbers, which makes it a good way to emphasise fine steps.",
            "X·Y scale enlarges or shrinks the whole plan: the coefficient applies to both X and Y, so the scan keeps its proportions. Previously only one axis stretched and the surface was distorted; now marks and cuts stay on the same part of the relief.",
            "Detail sets the polygon count: 256 is fast, 1024 is precise. Decimation averages over blocks, so high-frequency noise does not turn into spikes while fine steps survive.",
            "“Reset proportions 1:1” returns Z and X·Y to unity. Do the same when a measured slope looks strange: an exaggerated Z often produces “mountains” where the surface is actually flat.",
            "Light is set by azimuth and elevation, and intensity controls the highlight contrast. Shadows emphasise fine relief and grain boundaries but slow rendering down; on a weak GPU turn them off.",
            "Light and proportions are saved in settings and applied to every new file, so the look does not need retuning."
          ]
        },
        {
          id: "scene.axes",
          title: "Axes and ticks",
          body: [
            "Axes can be hidden, limited to the scan extent, or shown as full ticks with units and a scale bar. The mode is switched in the View inspector and by the button in the scene dock.",
            "Labels take the scale from the file. With a wrong nm/px they are wrong too, so verify the scan size metric before trusting the axes.",
            "The grid is a separate toggle. It helps judge flatness, tilt and scale but can clutter fine relief; it can be turned off without touching the axes.",
            "Axes and labels are drawn on a separate canvas above the scene: perspective does not distort them and they are included in screenshots.",
            "In 2D the scale bar appears automatically when the pixel size is known; without a scale it is not drawn, so no invented units are shown.",
            "The axes mode is stored in browser settings. The dock button cycles the three modes, which is handy for quickly removing labels before a presentation."
          ]
        }
      ]
    },
    {
      id: "measure",
      title: "Measurements",
      items: [
        {
          id: "measure.cut",
          title: "Cut and profile",
          body: [
            "The Cut tool takes point A and point B on the map or on the surface. The line slices the relief, and clicking either side of it hides that half so the section is visible; at least one half always stays.",
            "A profile appears below the scene: distance in micrometres or nanometres, height difference and the profile's own Ra/Rq. It is computed on the server by bilinear sampling of the channel data, not from screen pixels, so palette and zoom do not affect it.",
            "“Reset cut” removes the line, the profile, the vertical wall and the hidden half. Rebuilding the surface (detail, channel or proportions) also resets the cut so a line never hangs around without its profile.",
            "The vertical wall along the line is built only while one half is hidden: it shows what the section looks like in the gap. Its colour comes from the palette, so it matches the relief.",
            "If the pixel size is unknown, length is shown in pixels; remember that such numbers cannot be converted to micrometres without a scale.",
            "Profiles pair well with Ra/Rq: the cut shows the shape of a step while area parameters give the numbers for a report. The view layout is preserved after a cut."
          ]
        },
        {
          id: "measure.roughness",
          title: "Ra / Rq over an area",
          body: [
            "Ra is the mean absolute deviation from the mean line and Rq is the root mean square. Both exist in ISO 4287 for profiles and ISO 25178 for areas; the app computes them from the pixels inside the selection.",
            "The parameter table also lists Rz (mean of five ranges), Rt (total range), Rp and Rv (peak and valley), Rsk and Rku (skewness and kurtosis) and Sdr (surface area increase in percent).",
            "Selections can be rectangular or freehand. The calculation uses the original channel values inside the mask, excluding zeros as “no data”. A region under ten pixels returns an error: statistics on a handful of points are meaningless.",
            "The correct order is: level the plane → remove noise and smooth if needed → select a uniform defect-free area → read Ra/Rq. Values are comparable only with the same processing and the same area size.",
            "“Compute over the whole scan” uses the entire area and shows the result in the table and the metrics. It is useful for a quick look; for a report pick a representative region.",
            "Rectangle bounds are inclusive: a frame from x1 to x2 includes the last column and row, so a 5×5 area yields exactly 25 pixels. Redraw the selection to adjust the frame."
          ]
        },
        {
          id: "measure.distance",
          title: "Distance and slope",
          body: [
            "Two points give the in-plane distance, the height difference, the slope in degrees and the length along the surface. Surface length is always larger than the flat distance because of the relief; on smooth areas they almost match.",
            "Slope is atan2(ΔZ, L) and helps assess steps, stage tilt and the Z scale. A slope above 45° usually means a scale or proportion error rather than real sample geometry.",
            "Points can be placed on the 2D map or the 3D surface: coordinates are converted to channel pixels and heights are sampled bilinearly, so the result does not depend on where exactly you clicked.",
            "Units are nanometres and micrometres when the scale is known, pixels otherwise. The status bar shows all four numbers at once: flat length, ΔZ, slope and surface length.",
            "The tool changes no data, so Ctrl+Z does not undo it. To clear the result, turn the tool off with a second click or press Esc, or start a new measurement.",
            "Points at the scan edge are clipped to the last pixel: length is never measured to a non-existent point. For careful work keep points inside the field."
          ]
        },
        {
          id: "measure.marks",
          title: "Teacher marks",
          body: [
            "A mark is a point (click) or an area (drag) with a short title and an explanation, so a teacher can flag a defect, a grain or a good region right on the scan.",
            "On the 2D map a mark is a compact numbered badge; in 3D it is a small ring with a number above the relief, and an area is shown as a translucent frame. The badge is deliberately smaller than the area so it does not cover what it marks.",
            "Clicking a mark opens a card with its text, coordinates and author. A teacher in view mode can edit the title and text or delete the mark straight from the card, without opening the cabinet.",
            "Marks are stored in the library with the file and restored when it opens. They survive channel changes and processing; coordinates are tied to scan pixels.",
            "Students see marks but cannot create, edit or delete them: the tool button is hidden and the server checks the role as well.",
            "For areas the coordinates define the centre and size. When the X·Y scale changes the mark stays on the same part of the relief because the scene scales the whole plan."
          ]
        }
      ]
    },
    {
      id: "process",
      title: "Processing",
      items: [
        {
          id: "process.plane",
          title: "Plane levelling",
          body: [
            "“Level plane” subtracts the tilt ax+by+c fitted by least squares over every point except zeros. It is the first thing to do before measuring roughness.",
            "Without levelling, Ra and Rq describe the stage tilt rather than the sample relief: on a badly tilted scan the values can grow several times over. The a and b coefficients are shown in the status bar after the operation.",
            "The step is undone with Ctrl+Z, and “Restore original” re-reads the file and drops the whole processing chain. The file on disk is untouched — filters live in the session only.",
            "Do not repeat levelling without need: after the first pass the residual tilt should be close to zero. If it is not, check for a large step that biases the fit.",
            "Levelling does not remove scan-line stripes or fix a “skeleton”; noise removal and smoothing do that. But levelling is what makes those filters meaningful.",
            "For coursework, record whether levelling was applied: two identical scans processed differently give different Ra, and that is not an instrument error."
          ]
        },
        {
          id: "process.noise",
          title: "Noise and smoothing",
          body: [
            "“Remove noise” is a 3×3 median filter. It removes isolated spikes and dead pixels while preserving step edges better than a plain average.",
            "“Smooth” is a gentle 1-2-1 average along rows plus 3×3 over the area. It lowers high-frequency noise but also lowers Ra, so smoothed numbers cannot be compared with raw ones.",
            "Order matters: plane first, then noise, then smoothing. Steps can be undone and repeated within the session.",
            "Do not overdo filters: heavy smoothing turns the relief into plasticine, erases fine grains and understates roughness. For a report, apply the minimum processing needed.",
            "Each operation changes channel data in the current session; the file on disk is not affected. “Restore original” re-reads it and drops every filter at once.",
            "Compare Ra only with the same filter chain, otherwise the difference describes processing rather than the sample. The same rule applies to different channels of one file."
          ]
        },
        {
          id: "process.surface",
          title: "Surface analysis",
          body: [
            "The Surface analysis window opens from the Surface button on the left rail or with Ctrl+Shift+S. It has five tabs: bearing curve, depth and width, spectrum, particles and quality. The server computes all numbers from the current channel.",
            "The bearing curve shows which share of the area lies above a plane z, and the depth at the 10–90 % levels. It shows how much of the surface is film and how much is pores.",
            "Depth and width takes the height histogram, smooths it and finds the two strongest peaks. Depth is the distance between peak centres; width is taken at the outer edges of the chosen peak fraction. Two humps usually mean two levels: film and substrate.",
            "Spectrum shows the power spectral density with the log–log slope and RMS. A straight line in log–log means roughness without distinct frequencies; a hump points to row noise or interference.",
            "Particles follows Bruker Particle Analysis: a threshold in percent of the range, a direction above or below it, count-based morphology, removal of small objects, and a table with area, diameter and height. Quality finds spikes and bad rows before measurements.",
            "The threshold and settings sit in one place, the control row under the tabs. Export CSV is in the window footer. The tabs only read channel data, so they need no Ctrl+Z step."
          ]
        },
        {
          id: "process.standards",
          title: "ISO 4287 and 25178",
          body: [
            "ISO 4287 covers profile parameters (a line, a section), while ISO 25178 covers areal parameters (the whole scan area). Ra and Rq exist in both but are computed from different data sets.",
            "A profile uses values along a line and an area uses the selection mask. Ra of a cut and Ra of an area on the same scan can therefore differ, which is normal when the regions differ.",
            "Rz under ISO 4287 is the mean of five ranges over five equal segments; Rt is the total range; Sdr is the ratio of surface area to projected area in percent. Sdr grows with roughness and slope.",
            "Correct comparison needs the same area, the same scale and the same processing. Values from different files are comparable only when all three match.",
            "Zeros are excluded, so areas with gaps can give biased statistics. Choose a region without holes and without edge scanning artefacts.",
            "“Restore original” drops processing but keeps marks and the view layout. Parameters must be recomputed afterwards; they are not stored with the file."
          ]
        }
      ]
    },
    {
      id: "account",
      title: "Account and classes",
      items: [
        {
          id: "account.library",
          title: "Library and publishing",
          body: [
            "The library is server-side .spm storage. It opens from the folder icon in the header next to Help, which also holds “Add file” and the way to a local folder.",
            "“Add file” uploads one or several .spm directly into the library. The file is stored on the server with its channel, thumbnail and marks, so it later opens without re-uploading.",
            "A card shows the preview, scan size, file size, units and date. “Open” shows the file in the scene with its channel and marks; the bin deletes both the record and the file on disk, and always asks for confirmation.",
            "The eye button publishes a file, making it visible to other users in shared lists and by link. Pressing it again unpublishes the file while keeping it in the library.",
            "Search and sorting help when there are many files. Sorting by date puts recent uploads first; sorting by name suits series of scans.",
            "The cabinet's “Published files” tab collects only what you have published yourself. From there you can open a file or unpublish it without going through the library."
          ]
        },
        {
          id: "account.classes",
          title: "Classes and groups",
          body: [
            "A teacher creates a class, receives a code and invites students with it. The code can be regenerated if it leaks, and the invitation can be given an expiry date.",
            "Roles are student, assistant, teacher and observer. The role decides access to class files, announcements and grades; a teacher can add other teachers.",
            "Groups inside a class target assignments at part of the cohort. Group members see the assignment, everyone else does not.",
            "Announcements reach the whole class, as do pinned materials. Files are added to a class from the teacher's personal library.",
            "The owner can archive a class, regenerate the code, add a teacher and delete the class. An archived class stays but no longer clutters the list.",
            "The change log records joins, files, assignments and grades. A site administrator sees the global account log on a separate cabinet tab."
          ]
        },
        {
          id: "account.assignments",
          title: "Assignments and submissions",
          body: [
            "An assignment carries a title, description, deadline, rubric and library materials. A draft is visible only to the teacher; publishing notifies the class.",
            "A student submits a library file and a comment. After the deadline the assignment is highlighted as overdue, but submitting still works and the status records it.",
            "A teacher grades the work, can return it for revision and leave a comment. The grade and feedback appear in the student's assignment card.",
            "The “Assignment” button in the header appears only when you have an assignment and shows a counter. It opens the assignment list and the submission form.",
            "The class “Progress” tab gathers statuses and grades into a table; a teacher can export it as CSV for the gradebook.",
            "Every assignment and grading action lands in the class log, so the submission history can be reconstructed even after a grade changes."
          ]
        }
      ]
    }
  ]
};

// frontend/js/help.js
var HELP = { ru: RU2, be: BE2, en: EN2 };
function helpFor(lang) {
  return HELP[lang] || HELP.ru;
}

// frontend/js/account.js
init_i18n();

// frontend/js/hub.js
init_i18n();
function node4(tag, className, text) {
  const element = document.createElement(tag);
  if (className)
    element.className = className;
  if (text !== undefined && text !== null)
    element.textContent = text;
  return element;
}
function field(label, input) {
  const box = node4("label", "field");
  box.append(node4("span", null, label), input);
  return box;
}
function stripExtension(name) {
  return String(name || "").replace(/\.spm$/i, "");
}
function openPassport({ api, item, toast, onDone }) {
  const overlay = node4("div", "dialog");
  overlay.style.zIndex = "70";
  const box = node4("div", "dialog-box");
  box.style.maxWidth = "460px";
  const head = node4("header", "dialog-head");
  const headText = node4("div", "dialog-head-text");
  headText.append(node4("h3", "dialog-title", t("hub.publish.title")), node4("p", "dialog-sub", item.filename || ""));
  const close = node4("button", "icon-btn", "×");
  close.type = "button";
  head.append(headText, close);
  const body = node4("div", "dialog-body");
  body.append(node4("p", "hint", t("hub.publish.hint")));
  const form = node4("form", "profile-form");
  const title = node4("input");
  title.value = item.public_title || stripExtension(item.filename);
  title.maxLength = 200;
  title.required = true;
  const description = node4("textarea");
  description.rows = 3;
  description.maxLength = 4000;
  description.value = item.public_description || "";
  description.required = true;
  const material = node4("input");
  material.maxLength = 200;
  material.value = item.material || "";
  material.placeholder = t("hub.publish.materialHint");
  material.required = true;
  const medium = node4("select");
  for (const value of ["air", "liquid", "vacuum"]) {
    medium.append(new Option(t(`hub.medium.${value}`), value));
  }
  medium.value = item.medium || "air";
  const probe = node4("input");
  probe.maxLength = 200;
  probe.value = item.probe_type || "";
  probe.placeholder = t("hub.publish.probeHint");
  probe.required = true;
  const license = node4("select");
  const licenses = ["CC BY 4.0", "CC BY-NC 4.0", "CC BY-SA 4.0", "CC0 1.0", "all-rights-reserved"];
  for (const value of licenses)
    license.append(new Option(t(`hub.license.${value}`), value));
  license.value = item.license && licenses.includes(item.license) ? item.license : "CC BY 4.0";
  const flag = (labelText, checked) => {
    const row = node4("label", "field checkbox");
    const input = node4("input");
    input.type = "checkbox";
    input.checked = checked;
    row.append(input, node4("span", null, labelText));
    return { row, input };
  };
  const raw = flag(t("hub.publish.raw"), Boolean(item.allow_raw_download));
  const fork = flag(t("hub.publish.fork"), item.allow_fork !== false);
  const comments = flag(t("hub.publish.comments"), item.allow_comments !== false);
  const submit = node4("button", "btn primary wide", t("hub.publish.submit"));
  submit.type = "submit";
  form.append(field(t("hub.publish.field.title"), title), field(t("hub.publish.field.description"), description), field(t("hub.publish.field.material"), material), field(t("hub.publish.field.medium"), medium), field(t("hub.publish.field.probe"), probe), field(t("hub.publish.field.license"), license), raw.row, fork.row, comments.row, submit);
  let finished = false;
  const closeDialog = () => {
    overlay.remove();
    close.removeEventListener("click", closeDialog);
    document.removeEventListener("keydown", onKey);
  };
  function onKey(event) {
    if (event.key === "Escape")
      closeDialog();
  }
  close.addEventListener("click", closeDialog);
  overlay.addEventListener("click", (event) => {
    if (event.target === overlay)
      closeDialog();
  });
  document.addEventListener("keydown", onKey);
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (finished)
      return;
    finished = true;
    submit.disabled = true;
    try {
      const saved = await api(`/api/hub/files/${item.id}/publish`, {
        method: "POST",
        body: {
          title: title.value.trim(),
          description: description.value.trim(),
          material: material.value.trim(),
          medium: medium.value,
          probe_type: probe.value.trim(),
          license: license.value,
          allow_raw_download: raw.input.checked,
          allow_fork: fork.input.checked,
          allow_comments: comments.input.checked
        }
      });
      closeDialog();
      toast?.(t("hub.publish.done"), "success");
      onDone?.(saved);
    } catch (error) {
      finished = false;
      submit.disabled = false;
      toast?.(error.message, "error");
    }
  });
  body.append(form);
  box.append(head, body);
  overlay.append(box);
  document.body.append(overlay);
  setTimeout(() => title.focus(), 30);
  return overlay;
}
async function forkPublicFile({ api, item, toast, onDone }) {
  try {
    const copy = await api(`/api/hub/files/${item.id}/fork`, { method: "POST" });
    toast?.(t("hub.fork.done", { name: copy.filename }), "success");
    onDone?.(copy);
    return copy;
  } catch (error) {
    toast?.(error.message, "error");
    return null;
  }
}
async function unpublishFile({ api, item, toast, onDone }) {
  try {
    const updated = await api(`/api/hub/files/${item.id}/unpublish`, { method: "POST" });
    toast?.(t("hub.unpublished"), "success");
    onDone?.(updated);
    return updated;
  } catch (error) {
    toast?.(error.message, "error");
    return null;
  }
}

// frontend/js/account.js
var TOKEN_KEY = "starview-token";
function node5(tag, className, text) {
  const element = document.createElement(tag);
  if (className)
    element.className = className;
  if (text !== undefined && text !== null)
    element.textContent = text;
  return element;
}
function iconButton(className, name) {
  const button = node5("button", className);
  button.innerHTML = icon(name);
  return button;
}
function sizeText2(bytes) {
  if (!Number.isFinite(bytes) || bytes <= 0)
    return "—";
  if (bytes < 1024)
    return `${bytes} ${t("unit.bytes")}`;
  if (bytes < 1024 * 1024)
    return `${Math.round(bytes / 1024)} ${t("unit.kb")}`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} ${t("unit.mb")}`;
}
var AVATAR_PERSON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><circle cx="12" cy="8.4" r="3.5"></circle><path d="M4.8 19.6a7.2 7.2 0 0 1 14.4 0"></path></svg>';
function initials(name) {
  return (name || "?").split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0].toUpperCase()).join("");
}
function fullName(user) {
  return [user?.name, user?.surname].filter(Boolean).join(" ").trim() || user?.name || "";
}
function canManageClass(cls) {
  return Boolean(cls && (cls.is_owner || ["owner", "co_teacher", "assistant"].includes(cls.my_staff_role)));
}
var STATUS_KEYS = {
  draft: "assignment.draft",
  published: "assignment.published",
  closed: "assignment.closed",
  submitted: "assignment.submitted",
  graded: "assignment.graded",
  returned: "assignment.returned",
  not_started: "assignment.notStarted",
  needs_revision: "assignment.needsRevision"
};
function statusText(status) {
  return t(STATUS_KEYS[status] || status);
}
function auditText(action) {
  const key = `audit.${action}`;
  const label = t(key);
  return label === key ? action : label;
}

class Account {
  constructor({ elements, callbacks }) {
    this.el = elements;
    this.callbacks = callbacks || {};
    this.token = null;
    this.user = null;
    this.classes = [];
    this.myTasks = [];
    this.counts = { library: 0, favorites: 0, classes: 0 };
    this.library = [];
    this.folders = [];
    this.scope = "mine";
    this.classId = null;
    this.classDetail = null;
    this.authMode = "login";
    this.tab = "profile";
    this.showcase = false;
    this.currentFile = null;
    this.pendingPoint = null;
    this.editingId = null;
    this._ownedLibrary = [];
    this._libraryLoaded = false;
    this._ownedLoaded = false;
    this._progressClassId = null;
    this._assignClassId = null;
    this._annClassId = null;
    this._recoveryCodes = [];
    this.busy = false;
    this.token = null;
    this._refreshPromise = null;
    this.workspace = null;
    this.workspaces = null;
    this._restoreWorkspace();
    try {
      localStorage.removeItem(TOKEN_KEY);
    } catch (err) {}
    this._bind();
  }
  async api(path, { method = "GET", body } = {}) {
    const base = await apiBase();
    this._apiBase = base;
    const headers = { Accept: "application/json" };
    if (body !== undefined)
      headers["Content-Type"] = "application/json";
    if (this.token)
      headers.Authorization = `Bearer ${this.token}`;
    const controller = new AbortController;
    const timeout = setTimeout(() => controller.abort(), 30000);
    let response;
    try {
      response = await fetch(`${base}${path}`, {
        method,
        headers,
        body: body === undefined ? undefined : JSON.stringify(body),
        cache: "no-store",
        credentials: "include",
        signal: controller.signal
      });
    } catch (error) {
      clearTimeout(timeout);
      if (error?.name === "AbortError") {
        throw new Error(t("account.timeout"));
      }
      throw new Error(t("account.connectionFailed", { origin: base || location.origin }));
    }
    clearTimeout(timeout);
    let payload = null;
    try {
      payload = await response.json();
    } catch (err) {
      payload = null;
    }
    if (response.status === 401 && this.token && path !== "/api/auth/refresh") {
      const refreshed = await this._refreshSession(base);
      if (refreshed) {
        return this.api(path, { method, body });
      }
      this._clearToken();
    }
    if (!response.ok) {
      const detail = payload && payload.detail ? payload.detail : `HTTP ${response.status}`;
      throw new Error(typeof detail === "string" ? detail : t("account.error"));
    }
    return payload;
  }
  async _refreshSession(base) {
    if (this._refreshPromise)
      return this._refreshPromise;
    this._refreshPromise = (async () => {
      try {
        const response = await fetch(`${base}/api/auth/refresh`, {
          method: "POST",
          headers: { Accept: "application/json" },
          credentials: "include",
          cache: "no-store"
        });
        if (!response.ok)
          return false;
        const data = await response.json();
        this.token = data.token || null;
        this.user = data.user || this.user;
        return Boolean(this.token);
      } catch (err) {
        return false;
      } finally {
        this._refreshPromise = null;
      }
    })();
    return this._refreshPromise;
  }
  _avatarSrc() {
    if (!this.user?.avatar)
      return "";
    return `${this._apiBase || ""}/api/account/avatar/${encodeURIComponent(this.user.avatar)}`;
  }
  get isAuthed() {
    return Boolean(this.user);
  }
  _restoreWorkspace() {
    try {
      const raw = localStorage.getItem("starview-workspace");
      this.workspace = raw ? JSON.parse(raw) : null;
    } catch (err) {
      this.workspace = null;
    }
  }
  _clearToken() {
    this.token = null;
    this.user = null;
    this.workspace = null;
    this.workspaces = null;
    try {
      localStorage.removeItem("starview-workspace");
    } catch (err) {}
    this._syncWorkspace();
    this.authMode = "login";
    try {
      localStorage.removeItem(TOKEN_KEY);
    } catch (err) {}
    this.updateHeader();
  }
  async init() {
    if (!this.token) {
      const base = await apiBase().catch(() => "");
      const restored = await this._refreshSession(base || "");
      if (!restored) {
        this.updateHeader();
        return;
      }
    }
    try {
      await this.refresh();
    } catch (err) {
      this._clearToken();
    }
  }
  async refresh() {
    const data = await this.api("/api/auth/me");
    this.user = data.user;
    this.classes = data.classes || [];
    this.counts = data.counts || this.counts;
    this.updateHeader();
    await this._loadWorkspaces();
    await this._loadTasks();
    return data;
  }
  async _loadWorkspaces() {
    if (!this.user) {
      this.workspaces = null;
      this.workspace = null;
      this._syncWorkspace();
      return;
    }
    try {
      const data = await this.api("/api/hub/contexts");
      this.workspaces = {
        personal: { id: 0, kind: "personal", role: "owner", name: data.personal?.name || this.user.name },
        labs: (data.labs || []).map((item) => ({ ...item, kind: "research" })),
        courses: (data.classes || []).map((item) => ({ ...item, kind: "educational" })),
        public: data.public || { id: 0, kind: "public", role: "public", name: t("workspace.public") }
      };
    } catch (err) {
      this.workspaces = { personal: { id: 0, kind: "personal", role: "owner" }, labs: [], courses: [] };
    }
    this._ensureWorkspace();
    this._syncWorkspace();
  }
  workspaceList() {
    if (!this.workspaces)
      return [];
    const list = [{ ...this.workspaces.personal, group: "personal" }];
    for (const item of this.workspaces.labs || [])
      list.push({ ...item, group: "labs" });
    for (const item of this.workspaces.courses || [])
      list.push({ ...item, group: "courses" });
    return list;
  }
  setWorkspace(workspace) {
    this.workspace = workspace || null;
    try {
      if (workspace)
        localStorage.setItem("starview-workspace", JSON.stringify(workspace));
      else
        localStorage.removeItem("starview-workspace");
    } catch (err) {}
    this._syncWorkspace();
    this.callbacks.onWorkspace?.(this.workspace);
    this.render();
  }
  _toggleWorkspaceMenu(force) {
    const menu = this.el.workspaceMenu;
    if (!menu)
      return;
    const open = force !== undefined ? force : menu.hidden;
    if (open)
      this._renderWorkspaceMenu();
    menu.hidden = !open;
    this.el.workspaceCurrent?.setAttribute("aria-expanded", String(open));
  }
  _renderWorkspaceMenu() {
    const menu = this.el.workspaceMenu;
    if (!menu)
      return;
    menu.replaceChildren();
    const groups = [
      ["personal", t("workspace.personal")],
      ["labs", t("workspace.labs")],
      ["courses", t("workspace.courses")],
      ["public", t("workspace.public")]
    ];
    const items = this.workspaceList();
    for (const [group, label] of groups) {
      if (group === "public" && this.workspaces?.public) {
        const entry = this.workspaces.public;
        const button = node5("button", "workspace-item");
        button.type = "button";
        button.dataset.publicShowcase = "1";
        const iconEl = node5("span", "workspace-icon", "◎");
        const text = node5("span", "workspace-text");
        text.append(node5("span", "workspace-name", entry.name || t("workspace.public")), node5("span", "workspace-role", t("hub.views") + ": " + (entry.files || 0)));
        button.append(iconEl, text);
        menu.append(node5("div", "workspace-group", label), button);
        continue;
      }
      const inGroup = items.filter((w) => w.group === group);
      if (!inGroup.length)
        continue;
      menu.append(node5("div", "workspace-group", label));
      for (const item of inGroup) {
        const button = node5("button", "workspace-item");
        button.type = "button";
        button.dataset.workspaceId = String(item.id ?? 0);
        button.setAttribute("role", "menuitemradio");
        button.setAttribute("aria-checked", String(Boolean(this.workspace && Number(this.workspace.id) === Number(item.id))));
        button.classList.toggle("active", Boolean(this.workspace && Number(this.workspace.id) === Number(item.id)));
        const iconEl = node5("span", "workspace-icon", item.kind === "research" ? "⚛" : item.kind === "educational" ? "\uD83C\uDF93" : "●");
        const text = node5("span", "workspace-text");
        text.append(node5("span", "workspace-name", item.name || ""), node5("span", "workspace-role", item.role ? t(`workspace.role.${item.role}`) : ""));
        button.append(iconEl, text);
        menu.append(button);
      }
    }
    if (!items.length)
      menu.append(node5("p", "empty-note", t("workspace.empty")));
  }
  _syncWorkspace() {
    const bar = this.el.workspaceBar;
    if (!bar)
      return;
    const current = this.workspace;
    bar.hidden = !this.user || !current;
    bar.dataset.kind = current?.kind || "personal";
    const iconEl = bar.querySelector(".workspace-icon");
    const nameEl = bar.querySelector(".workspace-name");
    const roleEl = bar.querySelector(".workspace-role");
    if (iconEl)
      iconEl.textContent = current?.kind === "research" ? "⚛" : current?.kind === "educational" ? "\uD83C\uDF93" : "●";
    if (nameEl)
      nameEl.textContent = current?.name || this.user?.name || "";
    if (roleEl)
      roleEl.textContent = current?.role ? t(`workspace.role.${current.role}`) : "";
  }
  _ensureWorkspace() {
    if (this.workspace)
      return this.workspace;
    const list = this.workspaceList();
    const restored = list.find((w) => Number(w.id) === Number(this.workspace?.id));
    this.workspace = restored || list[0] || (this.workspaces ? this.workspaces.personal : null);
    return this.workspace;
  }
  async _loadTasks() {
    if (!this.user) {
      this.myTasks = [];
      this.callbacks.onTasks?.([]);
      return;
    }
    try {
      const data = await this.api("/api/account/assignments");
      this.myTasks = data?.tasks || [];
    } catch (error) {
      this.myTasks = [];
    }
    this.callbacks.onTasks?.(this.myTasks);
  }
  updateHeader() {
    const button = this.el.button;
    if (!button)
      return;
    const name = this.el.name;
    const avatar = this.el.avatar;
    if (this.user) {
      button.classList.add("signed-in");
      name.textContent = fullName(this.user);
      if (this.user.avatar) {
        avatar.textContent = "";
        const img = document.createElement("img");
        img.alt = fullName(this.user);
        img.src = this._avatarSrc();
        avatar.append(img);
      } else {
        avatar.textContent = initials(this.user.name);
      }
      avatar.dataset.role = this.user.role;
      button.title = `${this.user.name} · ${t(`account.role.${this.user.role}`)}`;
    } else {
      button.classList.remove("signed-in");
      name.textContent = t("account.signin");
      avatar.innerHTML = AVATAR_PERSON;
      delete avatar.dataset.role;
      button.title = t("account.title");
    }
    if (this.el.saveLibrary) {
      this.el.saveLibrary.hidden = !this.user || !this.callbacks.getFile?.()?.sessionId;
    }
    if (!this.user) {
      this.myTasks = [];
      this.callbacks.onTasks?.([]);
    }
  }
  async _avatarDataUrl(file) {
    const url = URL.createObjectURL(file);
    try {
      const img = await new Promise((resolve, reject) => {
        const image = new Image;
        image.onload = () => resolve(image);
        image.onerror = () => reject(new Error(t("account.avatar.bad")));
        image.src = url;
      });
      const size = 256;
      const canvas = document.createElement("canvas");
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext("2d");
      const scale = Math.max(size / img.width, size / img.height);
      const w = img.width * scale;
      const h = img.height * scale;
      const x = (size - w) / 2;
      const y = (size - h) / 2;
      ctx.drawImage(img, x, y, w, h);
      let quality = 0.86;
      let dataUrl = canvas.toDataURL("image/jpeg", quality);
      while (dataUrl.length * 0.75 > 400 * 1024 && quality > 0.45) {
        quality -= 0.08;
        dataUrl = canvas.toDataURL("image/jpeg", quality);
      }
      if (dataUrl.length * 0.75 > 400 * 1024) {
        throw new Error(t("account.avatar.tooBig") || "Файл больше 400 КБ");
      }
      return dataUrl;
    } finally {
      URL.revokeObjectURL(url);
    }
  }
  _bind() {
    this.el.button?.addEventListener("click", () => this.open("activity"));
    this.el.workspaceCurrent?.addEventListener("click", () => this._toggleWorkspaceMenu());
    this.el.workspaceMenu?.addEventListener("click", (event) => {
      if (event.target.closest("button[data-public-showcase]")) {
        this._toggleWorkspaceMenu(false);
        this.showcase = true;
        this.setTab("published");
        this.open("published");
        return;
      }
      const button = event.target.closest("button[data-workspace-id]");
      if (!button)
        return;
      const id = Number(button.dataset.workspaceId);
      const item = this.workspaceList().find((w) => Number(w.id) === id);
      this.setWorkspace(item || null);
      this._toggleWorkspaceMenu(false);
    });
    document.addEventListener("click", (event) => {
      if (this.el.workspaceBar && !this.el.workspaceBar.contains(event.target)) {
        if (this.el.workspaceMenu)
          this.el.workspaceMenu.hidden = true;
        this.el.workspaceCurrent?.setAttribute("aria-expanded", "false");
      }
    });
    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && this.el.workspaceMenu)
        this._toggleWorkspaceMenu(false);
    });
    this.el.close?.addEventListener("click", () => this.close());
    this.el.dialog?.addEventListener("click", (event) => {
      if (event.target === this.el.dialog)
        this.close();
    });
    this.el.tabs?.addEventListener("click", (event) => {
      const button = event.target.closest("button[data-tab]");
      if (button) {
        this.showcase = false;
        this.setTab(button.dataset.tab);
      }
    });
    this.el.saveLibrary?.addEventListener("click", () => this.saveCurrent());
    this.el.annotationSave?.addEventListener("click", () => this.saveAnnotation());
    this.el.annotationCancel?.addEventListener("click", () => this.closeAnnotationDialog());
  }
  open(tab) {
    this.el.dialog.hidden = false;
    this._libraryLoaded = false;
    this._ownedLoaded = false;
    this.setTab(tab || this.tab || "activity");
    if (this.user)
      this.refresh().then(() => this.render()).catch(() => this.render());
    else
      this.render();
  }
  close() {
    this.el.dialog.hidden = true;
    this.classId = null;
  }
  setTab(tab) {
    this.tab = tab;
    this.showcase = tab === "published" ? Boolean(this.showcase) : false;
    this.classId = null;
    this._libraryLoaded = false;
    this._ownedLoaded = false;
    this.render();
  }
  render() {
    if (!this.el.body)
      return;
    const authed = this.isAuthed;
    if (this.el.tabs) {
      this.el.tabs.hidden = !authed;
      this.el.tabs.querySelectorAll("button[data-tab]").forEach((button) => {
        button.classList.toggle("active", authed && button.dataset.tab === this.tab);
      });
      const assigns = this.el.tabs.querySelector('button[data-tab="assignments"]');
      if (assigns) {
        const manages = this.classes.some((c) => c.is_owner || c.my_staff_role);
        assigns.hidden = !authed || !(this.myTasks.length || manages);
      }
      const auditTab = this.el.tabs.querySelector('button[data-tab="audit"]');
      if (auditTab)
        auditTab.hidden = !authed || !this.user?.is_admin;
    }
    this.el.body.replaceChildren();
    if (!authed) {
      this._renderAuth();
      return;
    }
    if (this.tab === "activity")
      this._renderActivity();
    else if (this.tab === "profile")
      this._renderProfile();
    else if (this.tab === "published")
      this._renderLibrary();
    else if (this.tab === "classes")
      this._renderClasses();
    else if (this.tab === "notifications")
      this._renderNotifications();
    else if (this.tab === "assignments")
      this._renderAssignments();
    else if (this.tab === "announcements")
      this._renderAnnouncements();
    else if (this.tab === "progress")
      this._renderProgress();
    else if (this.tab === "audit")
      this._renderAudit();
    else
      this._renderMarks();
  }
  _renderAuth() {
    const wrap = node5("div", "auth-wrap");
    const intro = node5("div", "auth-intro");
    intro.append(node5("h3", null, t("account.guest.title")), node5("p", "hint", t("account.guest.body")), node5("p", "hint subtle", t("account.local")));
    const form = node5("form", "auth-form");
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      this._submitAuth();
    });
    const field = (label, input) => {
      const box = node5("label", "field");
      box.append(node5("span", null, label), input);
      return box;
    };
    if (this.authMode === "register") {
      this.authName = node5("input", null);
      this.authName.autocomplete = "given-name";
      this.authName.required = true;
      this.authName.minLength = 2;
      form.append(field(t("account.name"), this.authName));
      this.authSurname = node5("input", null);
      this.authSurname.autocomplete = "family-name";
      form.append(field(t("account.surname"), this.authSurname));
    }
    this.authEmail = node5("input", null);
    this.authEmail.type = "email";
    this.authEmail.autocomplete = "email";
    this.authEmail.required = true;
    form.append(field(t("account.email"), this.authEmail));
    this.authPassword = node5("input", null);
    this.authPassword.type = "password";
    this.authPassword.autocomplete = this.authMode === "register" ? "new-password" : "current-password";
    this.authPassword.required = true;
    this.authPassword.minLength = 6;
    form.append(field(t("account.password"), this.authPassword));
    this.authTotp = null;
    if (this.authMode !== "register") {
      this.authTotp = node5("input", null);
      this.authTotp.inputMode = "numeric";
      this.authTotp.autocomplete = "one-time-code";
      this.authTotp.placeholder = "123456";
      form.append(field(t("account.2fa.code"), this.authTotp));
    }
    const submit = node5("button", "btn primary wide", t(this.authMode === "register" ? "account.register" : "account.login"));
    submit.type = "submit";
    form.append(submit);
    const toggle = node5("button", "btn ghost wide", t(this.authMode === "register" ? "account.haveAccount" : "account.noAccount"));
    toggle.type = "button";
    toggle.addEventListener("click", () => {
      this.authMode = this.authMode === "register" ? "login" : "register";
      this.render();
    });
    form.append(toggle);
    wrap.append(intro, form);
    this.el.body.append(wrap);
    setTimeout(() => this.authEmail?.focus(), 30);
  }
  async _submitAuth() {
    if (this.busy)
      return;
    const email = (this.authEmail?.value || "").trim();
    const password = this.authPassword?.value || "";
    this.busy = true;
    try {
      let data;
      if (this.authMode === "register") {
        data = await this.api("/api/auth/register", {
          method: "POST",
          body: {
            email,
            password,
            name: (this.authName?.value || "").trim(),
            surname: (this.authSurname?.value || "").trim()
          }
        });
      } else {
        data = await this.api("/api/auth/login", {
          method: "POST",
          body: { email, password, totp_code: (this.authTotp?.value || "").trim() }
        });
      }
      this.token = data.token;
      this.user = data.user;
      this.authMode = "login";
      await this.refresh();
      const openFile = this.callbacks.getFile?.();
      if (openFile?.sessionId && !openFile.libraryId) {
        this._claimed = this._claimed || new Set;
        if (!this._claimed.has(openFile.sessionId)) {
          this._claimed.add(openFile.sessionId);
          try {
            await this.api("/api/hub/guest/claim", {
              method: "POST",
              body: { session_id: openFile.sessionId }
            });
            this.callbacks.toast?.(t("hub.claim.done"), "success");
            await this.refresh();
          } catch (err) {}
        }
      }
      this.tab = "activity";
      this.callbacks.onAuthChange?.(this.user);
      this.callbacks.toast?.(`${t("account.login")}: ${this.user.name}`, "success");
      this.render();
    } catch (error) {
      this.callbacks.toast?.(error.message, "error");
    } finally {
      this.busy = false;
    }
  }
  async _renderActivity() {
    const wrap = node5("div", "activity-pane");
    wrap.append(node5("h3", null, t("account.tab.activity")));
    try {
      const data = await this.api("/api/activity");
      const tasks = data.tasks || [];
      const notes = data.notifications || [];
      const taskBox = node5("section", "activity-box");
      taskBox.append(node5("h4", null, t("activity.tasks")));
      if (!tasks.length)
        taskBox.append(node5("p", "empty-note", t("activity.noTasks")));
      for (const task of tasks.slice(0, 10)) {
        const row = node5("div", "activity-row");
        const due = task.deadline ? t("activity.deadline", { date: String(task.deadline).slice(0, 10) }) : "";
        row.append(node5("span", "activity-title", task.title || ""), node5("span", "activity-meta", [task.class_name || "", due, statusText(task.status)].filter(Boolean).join(" · ")));
        taskBox.append(row);
      }
      const noteBox = node5("section", "activity-box");
      noteBox.append(node5("h4", null, t("activity.notifications")));
      if (!notes.length)
        noteBox.append(node5("p", "empty-note", t("activity.noNotifications")));
      for (const item of notes.slice(0, 10)) {
        const row = node5("div", "activity-row");
        row.append(node5("span", "activity-title", item.title || ""), node5("span", "activity-meta", (item.body || "").slice(0, 120)));
        noteBox.append(row);
      }
      wrap.append(taskBox, noteBox);
    } catch (err) {
      wrap.append(node5("p", "empty-note", err.message));
    }
    if (this.tab === "activity" && this.el.body) {
      this.el.body.replaceChildren(wrap);
    }
  }
  _renderProfile() {
    const wrap = node5("div", "profile-pane");
    const user = node5("div", "profile-user");
    const avatar = node5("span", "avatar large");
    avatar.dataset.role = this.user.role;
    if (this.user.avatar) {
      const img = document.createElement("img");
      img.alt = fullName(this.user);
      img.src = this._avatarSrc();
      avatar.append(img);
    } else {
      avatar.textContent = initials(this.user.name);
    }
    const info = node5("div", "profile-info");
    info.append(node5("strong", null, fullName(this.user)), node5("span", "muted", this.user.email), node5("span", "badge", t(`account.role.${this.user.role}`)));
    user.append(avatar, info);
    const avatarActions = node5("div", "avatar-actions");
    const uploadBtn = node5("button", "btn small", t("account.avatar.upload"));
    uploadBtn.type = "button";
    const fileInput = node5("input", null);
    fileInput.type = "file";
    fileInput.accept = "image/*";
    fileInput.hidden = true;
    uploadBtn.addEventListener("click", () => fileInput.click());
    fileInput.addEventListener("change", async () => {
      const file = fileInput.files?.[0];
      if (!file)
        return;
      uploadBtn.disabled = true;
      try {
        const dataUrl = await this._avatarDataUrl(file);
        const updated = await this.api("/api/account/avatar", { method: "POST", body: { image: dataUrl } });
        this.user = updated;
        this.updateHeader();
        this.callbacks.onAuthChange?.(this.user);
        this.callbacks.toast?.(t("account.profileSaved"), "success");
        this.render();
      } catch (error) {
        this.callbacks.toast?.(error.message, "error");
      } finally {
        uploadBtn.disabled = false;
        fileInput.value = "";
      }
    });
    avatarActions.append(uploadBtn, fileInput);
    if (this.user.avatar) {
      const removeBtn = node5("button", "btn small ghost", t("account.avatar.remove"));
      removeBtn.type = "button";
      removeBtn.addEventListener("click", async () => {
        try {
          const updated = await this.api("/api/account/avatar", { method: "DELETE" });
          this.user = updated;
          this.updateHeader();
          this.callbacks.onAuthChange?.(this.user);
          this.callbacks.toast?.(t("account.profileSaved"), "success");
          this.render();
        } catch (error) {
          this.callbacks.toast?.(error.message, "error");
        }
      });
      avatarActions.append(removeBtn);
    }
    const stats = node5("div", "stat-grid");
    for (const [label, value] of [
      [t("account.stats.files"), this.counts.library],
      [t("account.stats.favorites"), this.counts.favorites],
      [t("account.stats.classes"), this.counts.classes]
    ]) {
      const card = node5("div", "stat");
      card.append(node5("span", "stat-value", String(value ?? 0)), node5("span", "stat-label", label));
      stats.append(card);
    }
    const form = node5("form", "profile-form");
    const nameInput = node5("input", null);
    nameInput.value = this.user.name;
    nameInput.maxLength = 60;
    const nameField = node5("label", "field");
    nameField.append(node5("span", null, t("account.name")), nameInput);
    const surnameInput = node5("input", null);
    surnameInput.value = this.user.surname || "";
    surnameInput.maxLength = 60;
    const surnameField = node5("label", "field");
    surnameField.append(node5("span", null, t("account.surname")), surnameInput);
    const roleSelect = node5("select", null);
    const roles = ["student", "assistant", "teacher", "observer"];
    if (this.user.is_admin)
      roles.push("admin");
    for (const r of roles) {
      roleSelect.append(new Option(t(`account.role.${r}`), r));
    }
    roleSelect.value = this.user.role;
    const roleField = node5("label", "field");
    roleField.append(node5("span", null, t("account.role")), roleSelect);
    const bioInput = node5("textarea", null);
    bioInput.value = this.user.bio || "";
    bioInput.maxLength = 500;
    bioInput.rows = 3;
    const bioField = node5("label", "field");
    bioField.append(node5("span", null, t("account.bio")), bioInput);
    const groupInput = node5("input", null);
    groupInput.value = this.user.group_name || "";
    groupInput.maxLength = 80;
    const groupField = node5("label", "field");
    groupField.append(node5("span", null, t("account.group")), groupInput);
    const colorInput = node5("input", null);
    colorInput.value = this.user.avatar_color || "";
    colorInput.maxLength = 20;
    colorInput.placeholder = "#58a6ff";
    const colorField = node5("label", "field");
    colorField.append(node5("span", null, t("account.avatarColor")), colorInput);
    const localeSelect = node5("select", null);
    for (const l of ["ru", "be", "en"]) {
      localeSelect.append(new Option(l.toUpperCase(), l));
    }
    localeSelect.value = this.user.locale || "ru";
    const localeField = node5("label", "field");
    localeField.append(node5("span", null, t("account.locale")), localeSelect);
    const save = node5("button", "btn primary", t("action.save"));
    save.type = "submit";
    form.append(nameField, surnameField, roleField, bioField, groupField, colorField, localeField, save);
    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      try {
        const updated = await this.api("/api/auth/me", {
          method: "PATCH",
          body: {
            name: nameInput.value.trim(),
            surname: surnameInput.value.trim(),
            role: roleSelect.value,
            bio: bioInput.value.trim(),
            group_name: groupInput.value.trim(),
            avatar_color: colorInput.value.trim(),
            locale: localeSelect.value
          }
        });
        this.user = updated;
        this.updateHeader();
        this.callbacks.onAuthChange?.(this.user);
        this.callbacks.toast?.(t("account.profileSaved"), "success");
        this.render();
      } catch (error) {
        this.callbacks.toast?.(error.message, "error");
      }
    });
    const logout = node5("button", "btn ghost wide", t("account.logout"));
    logout.type = "button";
    logout.addEventListener("click", async () => {
      try {
        await this.api("/api/auth/logout", { method: "POST" });
      } catch (err) {}
      this._clearToken();
      this.callbacks.onAuthChange?.(null);
      this.tab = "profile";
      this.render();
    });
    const tfa = node5("div", "profile-form");
    const tfaTitle = node5("h4", null, t("account.2fa.title"));
    const tfaStatus = node5("p", "muted", this.user.totp_enabled ? t("account.2fa.enabled") : t("account.2fa.disabled"));
    tfa.append(tfaTitle, tfaStatus);
    if (!this.user.totp_enabled) {
      const enableBtn = node5("button", "btn", t("account.2fa.enable"));
      enableBtn.type = "button";
      enableBtn.addEventListener("click", async () => {
        try {
          const res = await this.api("/api/auth/2fa/setup", { method: "POST" });
          const box = node5("div", "profile-form");
          const qr = node5("img");
          qr.src = "https://api.qrserver.com/v1/create-qr-code/?size=160x160&data=" + encodeURIComponent(res.otpauth);
          qr.alt = "QR";
          qr.addEventListener("error", () => {
            qr.remove();
            box.append(node5("p", "muted", t("account.2fa.qrHint")));
          });
          const secret = node5("code", null, res.secret);
          const codeInput = node5("input", null);
          codeInput.placeholder = "123456";
          const verifyBtn = node5("button", "btn", t("account.2fa.verify"));
          verifyBtn.type = "button";
          verifyBtn.addEventListener("click", async () => {
            try {
              const updated = await this.api("/api/auth/2fa/verify", { method: "POST", body: { code: codeInput.value.trim() } });
              this.user = updated.user || updated;
              this.updateHeader();
              this.callbacks.onAuthChange?.(this.user);
              this.callbacks.toast?.(t("account.2fa.verified"), "success");
              this._recoveryCodes = Array.isArray(updated.recovery_codes) ? updated.recovery_codes : [];
              this.render();
            } catch (e) {
              this.callbacks.toast?.(e.message, "error");
            }
          });
          box.append(qr, node5("p", "muted", t("account.2fa.secret") + ": "), secret, codeInput, verifyBtn);
          tfa.append(box);
        } catch (e) {
          this.callbacks.toast?.(e.message, "error");
        }
      });
      tfa.append(enableBtn);
    } else {
      const passInput = node5("input", null);
      passInput.type = "password";
      passInput.placeholder = t("account.password");
      const disableBtn = node5("button", "btn ghost", t("account.2fa.disable"));
      disableBtn.type = "button";
      disableBtn.addEventListener("click", async () => {
        try {
          const updated = await this.api("/api/auth/2fa/disable", { method: "POST", body: { password: passInput.value, code: "" } });
          this.user = updated.user || updated;
          this.updateHeader();
          this.callbacks.onAuthChange?.(this.user);
          this.callbacks.toast?.(t("account.2fa.disabledOk"), "success");
          this.render();
        } catch (e) {
          this.callbacks.toast?.(e.message, "error");
        }
      });
      const regenBtn = node5("button", "btn ghost", t("account.2fa.regen"));
      regenBtn.type = "button";
      regenBtn.addEventListener("click", async () => {
        const pwd = window.prompt(t("account.password")) || "";
        try {
          const res = await this.api("/api/auth/2fa/recovery/regenerate", { method: "POST", body: { password: pwd } });
          this._recoveryCodes = res.recovery_codes || [];
          this.render();
          this.callbacks.toast?.(t("account.2fa.regenOk"), "success");
        } catch (e) {
          this.callbacks.toast?.(e.message, "error");
        }
      });
      tfa.append(passInput, disableBtn, regenBtn);
    }
    if (this._recoveryCodes.length) {
      const rc = node5("div", "profile-form");
      rc.append(node5("h4", null, t("account.2fa.recovery")));
      const list = node5("ul", "member-list");
      for (const c of this._recoveryCodes)
        list.append(node5("li", null, c));
      const hide = node5("button", "btn ghost small", t("account.2fa.hideCodes"));
      hide.type = "button";
      hide.addEventListener("click", () => {
        this._recoveryCodes = [];
        this.render();
      });
      rc.append(list, node5("p", "muted", t("account.2fa.recoveryHint")), hide);
      tfa.append(rc);
    }
    const sess = node5("div", "profile-form");
    sess.append(node5("h4", null, t("account.sessions.title")));
    const sessList = node5("ul", "member-list");
    sess.append(sessList);
    const revokeOthers = node5("button", "btn ghost small", t("account.sessions.revokeOthers"));
    revokeOthers.type = "button";
    revokeOthers.addEventListener("click", async () => {
      try {
        await this.api("/api/auth/sessions/revoke-others", { method: "POST" });
        this.callbacks.toast?.(t("account.sessions.revoked"), "success");
        this.render();
      } catch (e) {
        this.callbacks.toast?.(e.message, "error");
      }
    });
    sess.append(revokeOthers);
    (async () => {
      try {
        const res = await this.api("/api/auth/sessions");
        sessList.replaceChildren();
        for (const s of res.sessions || []) {
          const item = node5("li", "member");
          const ua = (s.user_agent || "").slice(0, 60);
          const who = node5("span", "member-name", ua || t("account.sessions.unknown"));
          const ip = s.ip ? ` · ${s.ip}` : "";
          const seen = s.last_seen_at ? ` · ${t("account.sessions.seen")}: ${s.last_seen_at}` : "";
          const current = s.is_current ? ` · ${t("account.sessions.current")}` : "";
          const when = node5("span", "muted small", ` · ${s.created_at}${current}${ip}${seen}`);
          item.append(who, when);
          if (!s.is_current) {
            const rev = iconButton("btn small icon danger", "close");
            rev.type = "button";
            rev.addEventListener("click", async () => {
              try {
                await this.api(`/api/auth/sessions/${encodeURIComponent(s.token_hash)}`, { method: "DELETE" });
                this.render();
              } catch (e) {
                this.callbacks.toast?.(e.message, "error");
              }
            });
            item.append(rev);
          }
          sessList.append(item);
        }
        if (!(res.sessions || []).length)
          sessList.append(node5("li", "empty-note", t("account.sessions.empty")));
      } catch (e) {
        sessList.replaceChildren(node5("li", "empty-note", e.message));
      }
    })();
    const pw = node5("div", "profile-form");
    pw.append(node5("h4", null, t("account.password.change")));
    const oldPw = node5("input", "input");
    oldPw.type = "password";
    oldPw.placeholder = t("account.password.old");
    const newPw = node5("input", "input");
    newPw.type = "password";
    newPw.placeholder = t("account.password.new");
    const changeBtn = node5("button", "btn", t("account.password.btn"));
    changeBtn.type = "button";
    changeBtn.addEventListener("click", async () => {
      try {
        await this.api("/api/auth/password", { method: "POST", body: { old_password: oldPw.value, new_password: newPw.value } });
        oldPw.value = "";
        newPw.value = "";
        this.callbacks.toast?.(t("account.password.changed"), "success");
      } catch (e) {
        this.callbacks.toast?.(e.message, "error");
      }
    });
    pw.append(oldPw, newPw, changeBtn);
    const danger = node5("div", "profile-form");
    danger.append(node5("h4", null, t("account.delete.title")));
    const deleteBtn = node5("button", "btn danger", t("account.delete.btn"));
    deleteBtn.type = "button";
    deleteBtn.addEventListener("click", async () => {
      const ok = window.confirm(t("account.delete.confirm"));
      if (!ok)
        return;
      const pwd = window.prompt(t("account.password")) || "";
      try {
        await this.api("/api/auth/me", { method: "DELETE", body: { password: pwd } });
        this.token = "";
        this.user = null;
        this.callbacks.onAuthChange?.(null);
        this.callbacks.toast?.(t("account.delete.done"), "success");
        this.render();
      } catch (e) {
        this.callbacks.toast?.(e.message, "error");
      }
    });
    danger.append(deleteBtn, node5("p", "muted small", t("account.delete.hint")));
    const academic = node5("form", "profile-form");
    academic.append(node5("h4", null, t("hub.profile.title")));
    const orcidInput = node5("input", null);
    orcidInput.value = this.user.orcid || "";
    orcidInput.placeholder = "0000-0000-0000-0000";
    orcidInput.maxLength = 19;
    const affiliationInput = node5("input", null);
    affiliationInput.value = this.user.affiliation || "";
    affiliationInput.maxLength = 160;
    const interestsInput = node5("input", null);
    interestsInput.value = this.user.research_interests || "";
    interestsInput.maxLength = 400;
    const publicProfile = node5("input", null);
    publicProfile.type = "checkbox";
    publicProfile.checked = this.user.profile_public !== false;
    const publicRow = node5("label", "field checkbox");
    publicRow.append(publicProfile, node5("span", null, t("hub.profile.public")));
    const verifiedNote = node5("p", this.user.is_verified_researcher ? "badge" : "muted small", this.user.is_verified_researcher ? t("hub.profile.verified") : t("hub.profile.notVerified"));
    const academicSave = node5("button", "btn primary", t("action.save"));
    academicSave.type = "submit";
    const orcidField = node5("label", "field");
    orcidField.append(node5("span", null, t("hub.profile.orcid")), orcidInput);
    const affiliationField = node5("label", "field");
    affiliationField.append(node5("span", null, t("hub.profile.affiliation")), affiliationInput);
    const interestsField = node5("label", "field");
    interestsField.append(node5("span", null, t("hub.profile.interests")), interestsInput);
    academic.append(orcidField, affiliationField, interestsField, publicRow, verifiedNote, academicSave);
    academic.addEventListener("submit", async (event) => {
      event.preventDefault();
      try {
        const updated = await this.api("/api/hub/profile", {
          method: "PATCH",
          body: {
            orcid: orcidInput.value.trim(),
            affiliation: affiliationInput.value.trim(),
            research_interests: interestsInput.value.trim(),
            profile_public: publicProfile.checked
          }
        });
        this.user = { ...this.user, ...updated };
        this.updateHeader();
        this.callbacks.onAuthChange?.(this.user);
        this.callbacks.toast?.(t("account.profileSaved"), "success");
        this.render();
      } catch (error) {
        this.callbacks.toast?.(error.message, "error");
      }
    });
    wrap.append(user, avatarActions, stats, form, academic, tfa, sess, pw, logout, danger);
    this.el.body.append(wrap);
  }
  _renderLibrary() {
    if (!this._libraryLoaded) {
      this._loadLibrary();
      return;
    }
    const wrap = node5("div", "library-pane");
    wrap.append(node5("p", "hint", this.showcase ? t("hub.showcaseHint") : t("account.publishedHint")));
    if (this.folders.length) {
      const block = node5("section", "cabinet-folders-block");
      block.append(node5("h4", null, `${t("library.foldersMenu")} · ${this.folders.length}`));
      const list = node5("div", "cabinet-folders");
      for (const folder of this.folders)
        list.append(this._folderCard(folder));
      block.append(list);
      wrap.append(block);
    }
    const grid = node5("div", "library-grid");
    if (!this.library.length) {
      grid.append(node5("p", "empty-note", t("account.empty.published")));
    }
    for (const item of this.library)
      grid.append(this._libraryCard(item));
    wrap.append(grid);
    this.el.body.append(wrap);
  }
  _libraryCard(item) {
    const card = node5("article", "library-card");
    const thumb = node5("canvas", "library-thumb");
    thumb.width = 168;
    thumb.height = 112;
    this._paintThumb(thumb, item.thumb);
    const body = node5("div", "library-card-body");
    const title = node5("strong", "library-title", item.filename);
    title.title = item.filename;
    const meta = node5("div", "library-meta");
    meta.append(node5("span", null, `${item.rows}×${item.cols}`), node5("span", null, sizeText2(item.size_bytes)), node5("span", null, item.unit || ""));
    if (item.is_public) {
      const badge = node5("span", "badge", t("account.public"));
      meta.append(badge);
    }
    if (item.owner_name && item.owner_id !== this.user?.id) {
      meta.append(node5("span", "muted", item.owner_name));
    }
    body.append(title, meta);
    const actions = node5("div", "card-actions");
    const open = node5("button", "btn small primary", t("account.open"));
    open.type = "button";
    open.addEventListener("click", () => this.callbacks.onOpenLibrary?.(item));
    actions.append(open);
    const isPublic = item.visibility === "public" || item.is_public;
    if (item.owner_id === this.user?.id) {
      const pub = iconButton("btn small icon", isPublic ? "eye" : "eyeOff");
      pub.type = "button";
      pub.title = t(isPublic ? "account.makePrivate" : "account.makePublic");
      pub.addEventListener("click", () => {
        if (isPublic) {
          unpublishFile({ api: (path, options) => this.api(path, options), item, toast: this.callbacks.toast, onDone: () => this._loadLibrary() });
        } else {
          openPassport({ api: (path, options) => this.api(path, options), item, toast: this.callbacks.toast, onDone: () => this._loadLibrary() });
        }
      });
      actions.append(pub);
      const remove = iconButton("btn small icon danger", "trash");
      remove.type = "button";
      remove.title = t("account.delete");
      remove.addEventListener("click", async () => {
        if (!window.confirm(`${t("account.delete")}: ${item.filename}?`))
          return;
        try {
          await this.api(`/api/library/${item.id}`, { method: "DELETE" });
          this._loadLibrary();
        } catch (error) {
          this.callbacks.toast?.(error.message, "error");
        }
      });
      actions.append(remove);
    } else if (isPublic && item.allow_fork) {
      const clone = iconButton("btn small icon", "copy");
      clone.type = "button";
      clone.title = t("hub.fork");
      clone.addEventListener("click", () => forkPublicFile({
        api: (path, options) => this.api(path, options),
        item,
        toast: this.callbacks.toast,
        onDone: () => {
          this.refresh();
        }
      }));
      actions.append(clone);
    }
    body.append(actions);
    card.append(thumb, body);
    return card;
  }
  _folderCard(folder) {
    const card = node5("article", "library-card folder-card static");
    const thumb = node5("div", "library-thumb folder-thumb");
    thumb.innerHTML = folderGlyph();
    const body = node5("div", "library-card-body");
    const title = node5("strong", "library-title", folder.path);
    title.title = folder.path;
    const meta = node5("div", "library-meta");
    meta.append(node5("span", null, t("library.folderFiles", { n: folder.files || 0 })));
    meta.append(folder.is_public ? node5("span", "badge", t("account.public")) : node5("span", "muted", t("account.folderPrivate")));
    const actions = node5("div", "card-actions");
    actions.append(node5("span", "muted small", t("hub.folder.publishHint")));
    body.append(title, meta, actions);
    card.append(thumb, body);
    return card;
  }
  async toggleFolder(folder) {
    try {
      await this.api(`/api/folders/${folder.id}`, {
        method: "PATCH",
        body: { is_public: !folder.is_public }
      });
      this._loadLibrary();
    } catch (error) {
      this.callbacks.toast?.(error.message, "error");
    }
  }
  _paintThumb(canvas, thumb) {
    if (!thumb || !thumb.data_b64) {
      canvas.classList.add("empty");
      return;
    }
    try {
      const values = decodeFloat32(thumb.data_b64, thumb.rows, thumb.cols);
      const context = canvas.getContext("2d");
      const image = context.createImageData(thumb.cols, thumb.rows);
      const fn = palette(this.callbacks.cmap?.() || "copper");
      const lo = Number.isFinite(thumb.min) ? thumb.min : 0;
      const hi = Number.isFinite(thumb.max) ? thumb.max : 1;
      for (let i = 0;i < values.length; i += 1) {
        const { r, g, b } = sampleColor(fn, values[i], lo, hi, 0, 0);
        image.data[i * 4] = Math.round(Math.max(0, Math.min(1, r)) * 255);
        image.data[i * 4 + 1] = Math.round(Math.max(0, Math.min(1, g)) * 255);
        image.data[i * 4 + 2] = Math.round(Math.max(0, Math.min(1, b)) * 255);
        image.data[i * 4 + 3] = 255;
      }
      const buffer = document.createElement("canvas");
      buffer.width = thumb.cols;
      buffer.height = thumb.rows;
      buffer.getContext("2d").putImageData(image, 0, 0);
      const scale = Math.min(canvas.width / thumb.cols, canvas.height / thumb.rows);
      const dw = Math.max(1, Math.round(thumb.cols * scale));
      const dh = Math.max(1, Math.round(thumb.rows * scale));
      const dx = Math.round((canvas.width - dw) / 2);
      const dy = Math.round((canvas.height - dh) / 2);
      context.fillStyle = getComputedStyle(document.body).getPropertyValue("--paper-2").trim() || "#e6e0d0";
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.imageSmoothingEnabled = true;
      context.drawImage(buffer, dx, dy, dw, dh);
    } catch (err) {
      canvas.classList.add("empty");
    }
  }
  async _loadLibrary() {
    try {
      if (this.showcase) {
        const data = await this.api("/api/hub/public?limit=120");
        this.library = data.items || [];
        this.folders = [];
        this._libraryLoaded = true;
        this.render();
        return;
      }
      const [items, folders] = await Promise.all([
        this.api("/api/library?scope=public"),
        this.api("/api/folders?scope=mine")
      ]);
      this.library = (items || []).filter((item) => item.owner_id === this.user?.id);
      this.folders = folders || [];
      this._libraryLoaded = true;
      this.render();
    } catch (error) {
      this.callbacks.toast?.(error.message, "error");
    }
  }
  async saveCurrent() {
    const file = this.callbacks.getFile?.();
    if (!this.user) {
      this.open("profile");
      return;
    }
    if (!file?.sessionId) {
      this.callbacks.toast?.(t("account.noFile"), "error");
      return;
    }
    try {
      const saved = await this.api(`/api/library/from-session/${file.sessionId}`, {
        method: "POST",
        body: { is_public: false }
      });
      this.callbacks.toast?.(t("account.saved", { name: saved.filename }), "success");
      await this.refresh();
      if (this.el.dialog.hidden)
        return;
      this.scope = "mine";
      this._loadLibrary();
    } catch (error) {
      this.callbacks.toast?.(error.message || t("account.saveFailed"), "error");
    }
  }
  _renderClasses() {
    if (this.classId) {
      this._renderClassDetail();
      return;
    }
    const wrap = node5("div", "classes-pane");
    if (["teacher", "assistant", "admin"].includes(this.user.role)) {
      const form = node5("form", "class-form");
      const name = node5("input", null);
      name.placeholder = t("class.name");
      name.required = true;
      name.minLength = 2;
      const subject = node5("input", null);
      subject.placeholder = t("class.subject");
      const kind = node5("select", null);
      kind.append(new Option(t("class.kind.educational"), "educational"), new Option(t("class.kind.research"), "research"));
      const submit = node5("button", "btn primary", t("class.createBtn"));
      submit.type = "submit";
      form.append(name, subject, kind, submit);
      form.addEventListener("submit", async (event) => {
        event.preventDefault();
        try {
          const created = await this.api("/api/hub/workspaces", {
            method: "POST",
            body: {
              name: name.value.trim(),
              subject: subject.value.trim(),
              group_type: kind.value === "research" ? "LAB" : "CLASS",
              join_policy: kind.value === "research" ? "invite" : "code"
            }
          });
          this.callbacks.toast?.(t("class.created", { name: created.name, code: created.code }), "success");
          name.value = "";
          subject.value = "";
          await this.refresh();
          this.render();
        } catch (error) {
          this.callbacks.toast?.(error.message, "error");
        }
      });
      wrap.append(form);
    }
    const joinForm = node5("form", "class-form join");
    const code = node5("input", "code-input");
    code.placeholder = t("hub.join.placeholder");
    code.maxLength = 64;
    code.autocomplete = "off";
    const join = node5("button", "btn", t("class.joinBtn"));
    join.type = "submit";
    joinForm.append(code, join);
    joinForm.addEventListener("submit", async (event) => {
      event.preventDefault();
      try {
        const value = code.value.trim();
        const joined = value.length > 12 ? await this.api("/api/hub/invites/accept", { method: "POST", body: { token: value } }) : await this.api("/api/hub/join", { method: "POST", body: { code: value } });
        this.callbacks.toast?.(t("class.joined", { name: joined.name }), "success");
        code.value = "";
        await this.refresh();
        this.render();
      } catch (error) {
        this.callbacks.toast?.(error.message, "error");
      }
    });
    wrap.append(joinForm);
    const list = node5("div", "class-list");
    if (!this.classes.length) {
      list.append(node5("p", "empty-note", t("account.empty.classes")));
    }
    for (const item of this.classes)
      list.append(this._classCard(item));
    wrap.append(list);
    this.el.body.append(wrap);
  }
  _classCard(item) {
    const card = node5("article", "class-card");
    const head = node5("div", "class-head");
    const title = node5("div", "class-title");
    title.append(node5("strong", null, item.name), node5("span", "muted", item.subject || t("class.myClasses")));
    const code = node5("button", "code-chip", item.code);
    code.type = "button";
    code.title = t("account.copyCode");
    code.addEventListener("click", () => {
      navigator.clipboard?.writeText(item.code).then(() => this.callbacks.toast?.(t("account.copied"), "success"), () => {});
    });
    head.append(title, code);
    card.append(head);
    const meta = node5("div", "class-meta");
    meta.append(node5("span", null, `${t("class.members")}: ${item.members}`), node5("span", null, `${t("class.files")}: ${item.files}`), node5("span", "badge", item.is_owner ? t("class.owner") : this.user.name), node5("span", "badge", t(`class.kind.${item.kind || "educational"}`)));
    card.append(meta);
    const open = node5("button", "btn small", t("class.details"));
    open.type = "button";
    open.addEventListener("click", () => this._openClass(item.id));
    card.append(open);
    return card;
  }
  async _openClass(classId) {
    try {
      this.classDetail = await this.api(`/api/classes/${classId}`);
      this.classId = classId;
      this.render();
    } catch (error) {
      this.callbacks.toast?.(error.message, "error");
    }
  }
  _renderClassDetail() {
    const detail = this.classDetail;
    if (!detail)
      return;
    const wrap = node5("div", "class-detail");
    const back = node5("button", "btn ghost small", `← ${t("class.back")}`);
    back.type = "button";
    back.addEventListener("click", () => {
      this.classId = null;
      this.classDetail = null;
      this.render();
    });
    wrap.append(back);
    const head = node5("div", "class-detail-head");
    const title = node5("div");
    title.append(node5("h3", null, detail.name), node5("p", "muted", detail.subject || ""), node5("span", "badge", t(`class.kind.${detail.kind || "educational"}`)));
    const code = node5("button", "code-chip big", detail.code);
    code.type = "button";
    code.title = t("account.copyCode");
    code.addEventListener("click", () => {
      navigator.clipboard?.writeText(detail.code).then(() => this.callbacks.toast?.(t("account.copied"), "success"), () => {});
    });
    head.append(title, code);
    wrap.append(head);
    const filesBlock = node5("section", "class-section");
    filesBlock.append(node5("h4", null, `${t("class.files")} · ${detail.files_detail.length}`));
    const grid = node5("div", "library-grid compact");
    if (!detail.files_detail.length)
      grid.append(node5("p", "empty-note", t("class.emptyFiles")));
    for (const file of detail.files_detail)
      grid.append(this._libraryCard(file));
    filesBlock.append(grid);
    wrap.append(filesBlock);
    if (detail.is_owner) {
      const addForm = node5("form", "class-form");
      const select = node5("select", null);
      select.append(new Option(t("class.pickFile"), ""));
      for (const file of this._ownedLibrary)
        select.append(new Option(file.filename, String(file.id)));
      const add = node5("button", "btn", t("class.addFile"));
      add.type = "submit";
      addForm.append(select, add);
      addForm.addEventListener("submit", async (event) => {
        event.preventDefault();
        if (!select.value)
          return;
        try {
          this.classDetail = await this.api(`/api/classes/${detail.id}/files`, {
            method: "POST",
            body: { library_id: Number(select.value) }
          });
          await this.refresh();
          this.render();
        } catch (error) {
          this.callbacks.toast?.(error.message, "error");
        }
      });
      wrap.append(addForm);
    }
    const members = node5("section", "class-section");
    members.append(node5("h4", null, `${t("class.members")} · ${detail.members_detail.length}`));
    const list = node5("ul", "member-list");
    for (const member of detail.members_detail) {
      const row = node5("li", "member");
      const avatar = node5("span", "avatar small", initials(member.name));
      avatar.dataset.role = member.role;
      const who = node5("span", "member-name", member.name);
      const role = node5("span", "badge", t(`account.role.${member.role}`));
      row.append(avatar, who, role);
      if (detail.is_owner && member.id !== this.user.id) {
        const remove = iconButton("btn small icon danger", "trash");
        remove.type = "button";
        remove.title = t("class.removeMember");
        remove.addEventListener("click", async () => {
          try {
            this.classDetail = await this.api(`/api/classes/${detail.id}/members/${member.id}`, {
              method: "DELETE"
            });
            this.render();
          } catch (error) {
            this.callbacks.toast?.(error.message, "error");
          }
        });
        row.append(remove);
      }
      list.append(row);
    }
    members.append(list);
    wrap.append(members);
    if (detail.is_owner) {
      const logSection = node5("section", "class-section");
      logSection.append(node5("h4", null, t("class.log")));
      const logList = node5("ul", "member-list");
      logSection.append(logList);
      wrap.append(logSection);
      (async () => {
        try {
          const entries = await this.api(`/api/audit?target_type=class&target_id=${detail.id}&limit=30`);
          logList.replaceChildren();
          if (!entries.length) {
            logList.append(node5("li", "empty-note", t("class.logEmpty")));
            return;
          }
          for (const e of entries) {
            const item = node5("li", "member");
            const who = node5("span", "member-name", e.actor_name || "");
            const action = node5("span", "muted", ` ${auditText(e.action)}`);
            const when = node5("span", "muted small", ` · ${e.created_at}`);
            item.append(who, action, when);
            logList.append(item);
          }
        } catch (error) {
          logList.replaceChildren(node5("li", "empty-note", error.message));
        }
      })();
    }
    if (detail.is_owner) {
      const settings = node5("section", "class-section");
      settings.append(node5("h4", null, t("class.settings")));
      const settingsRow = node5("div", "pane-toolbar");
      const archiveBtn = node5("button", "btn small", detail.status === "archived" ? t("class.unarchive") : t("class.archive"));
      archiveBtn.type = "button";
      archiveBtn.addEventListener("click", async () => {
        try {
          if (detail.status === "archived")
            await this.api(`/api/classes/${detail.id}/unarchive`, { method: "POST" });
          else
            await this.api(`/api/classes/${detail.id}/archive`, { method: "POST" });
          this.classDetail = await this.api(`/api/classes/${detail.id}`);
          this.render();
        } catch (error) {
          this.callbacks.toast?.(error.message, "error");
        }
      });
      const regenBtn = node5("button", "btn small", t("class.regenerateCode"));
      regenBtn.type = "button";
      regenBtn.addEventListener("click", async () => {
        try {
          const updated = await this.api(`/api/classes/${detail.id}/regenerate-code`, { method: "POST" });
          this.classDetail = updated;
          this.render();
        } catch (error) {
          this.callbacks.toast?.(error.message, "error");
        }
      });
      settingsRow.append(archiveBtn, regenBtn);
      settings.append(settingsRow);
      wrap.append(settings);
      const staffSection = node5("section", "class-section");
      staffSection.append(node5("h4", null, `${t("class.staff")} · ${(detail.staff || []).length}`));
      const staffList = node5("ul", "member-list");
      for (const s of detail.staff || []) {
        const row = node5("li", "member");
        row.append(node5("span", "member-name", s.name), node5("span", "badge", s.role));
        const remove = iconButton("btn small icon danger", "trash");
        remove.type = "button";
        remove.addEventListener("click", async () => {
          try {
            this.classDetail = await this.api(`/api/classes/${detail.id}/staff/${s.user_id}`, { method: "DELETE" });
            this.render();
          } catch (error) {
            this.callbacks.toast?.(error.message, "error");
          }
        });
        row.append(remove);
        staffList.append(row);
      }
      staffSection.append(staffList);
      const addStaffForm = node5("form", "class-form");
      const staffSelect = node5("select", null);
      staffSelect.append(new Option(t("class.pickFile"), ""));
      for (const m of detail.members_detail) {
        if (m.id === this.user.id)
          continue;
        staffSelect.append(new Option(m.name, String(m.id)));
      }
      const staffRole = node5("select", null);
      staffRole.append(new Option("co_teacher", "co_teacher"), new Option("assistant", "assistant"), new Option("observer", "observer"));
      const addStaffBtn = node5("button", "btn small", t("class.addStaff"));
      addStaffBtn.type = "submit";
      addStaffForm.append(staffSelect, staffRole, addStaffBtn);
      addStaffForm.addEventListener("submit", async (event) => {
        event.preventDefault();
        if (!staffSelect.value)
          return;
        try {
          this.classDetail = await this.api(`/api/classes/${detail.id}/staff`, {
            method: "POST",
            body: { user_id: Number(staffSelect.value), role: staffRole.value }
          });
          this.render();
        } catch (error) {
          this.callbacks.toast?.(error.message, "error");
        }
      });
      staffSection.append(addStaffForm);
      wrap.append(staffSection);
      const inviteSection = node5("section", "class-section");
      inviteSection.append(node5("h4", null, t("hub.invite.title")));
      const isLab = (detail.kind || "educational") === "research";
      const inviteForm = node5("form", "class-form");
      const inviteEmail = node5("input", null);
      inviteEmail.type = "email";
      inviteEmail.placeholder = t("hub.invite.email");
      inviteEmail.required = true;
      const inviteRole = node5("select", null);
      for (const role of isLab ? ["researcher", "viewer"] : ["student", "viewer"]) {
        inviteRole.append(new Option(t(`hub.role.${role}`), role));
      }
      const inviteDays = node5("input", null);
      inviteDays.type = "number";
      inviteDays.min = "1";
      inviteDays.max = "60";
      inviteDays.value = "7";
      inviteDays.title = t("hub.invite.days");
      const inviteBtn = node5("button", "btn small", t("hub.invite.create"));
      inviteBtn.type = "submit";
      const inviteOut = node5("p", "muted small", "");
      inviteForm.append(inviteEmail, inviteRole, inviteDays, inviteBtn);
      inviteForm.addEventListener("submit", async (event) => {
        event.preventDefault();
        try {
          const res = await this.api(`/api/hub/workspaces/${detail.id}/invites`, {
            method: "POST",
            body: {
              email: inviteEmail.value.trim(),
              role: inviteRole.value,
              days: Number(inviteDays.value) || 7,
              max_uses: 1
            }
          });
          inviteOut.textContent = `${t("hub.invite.created", { email: res.email })} ${res.token}`;
          inviteEmail.value = "";
        } catch (error) {
          this.callbacks.toast?.(error.message, "error");
        }
      });
      inviteSection.append(inviteForm, inviteOut);
      wrap.append(inviteSection);
      const groupsSection = node5("section", "class-section");
      groupsSection.append(node5("h4", null, `${t("class.groups")} · ${(detail.groups || []).length}`));
      const groupsList = node5("ul", "member-list");
      for (const g of detail.groups || []) {
        const row = node5("li", "member");
        row.append(node5("span", "member-name", g.name), node5("span", "muted", `${g.members}`));
        const del = iconButton("btn small icon danger", "trash");
        del.type = "button";
        del.addEventListener("click", async () => {
          try {
            await this.api(`/api/classes/${detail.id}/groups/${g.id}`, { method: "DELETE" });
            this.classDetail = await this.api(`/api/classes/${detail.id}`);
            this.render();
          } catch (error) {
            this.callbacks.toast?.(error.message, "error");
          }
        });
        row.append(del);
        groupsList.append(row);
      }
      groupsSection.append(groupsList);
      const addGroupForm = node5("form", "class-form");
      const groupName = node5("input", null);
      groupName.placeholder = t("class.createGroup");
      const addGroupBtn = node5("button", "btn small", t("class.createGroup"));
      addGroupBtn.type = "submit";
      addGroupForm.append(groupName, addGroupBtn);
      addGroupForm.addEventListener("submit", async (event) => {
        event.preventDefault();
        if (!groupName.value.trim())
          return;
        try {
          await this.api(`/api/classes/${detail.id}/groups`, {
            method: "POST",
            body: { name: groupName.value.trim() }
          });
          groupName.value = "";
          this.classDetail = await this.api(`/api/classes/${detail.id}`);
          this.render();
        } catch (error) {
          this.callbacks.toast?.(error.message, "error");
        }
      });
      groupsSection.append(addGroupForm);
      wrap.append(groupsSection);
      const links = node5("div", "pane-toolbar");
      const assignLink = node5("button", "btn small", t("class.assignments"));
      assignLink.type = "button";
      assignLink.addEventListener("click", () => {
        this._assignClassId = detail.id;
        this.setTab("assignments");
      });
      const annLink = node5("button", "btn small", t("class.announcements"));
      annLink.type = "button";
      annLink.addEventListener("click", () => {
        this._annClassId = detail.id;
        this.setTab("announcements");
      });
      const progressLink = node5("button", "btn small", t("class.progress"));
      progressLink.type = "button";
      progressLink.addEventListener("click", () => {
        this._progressClassId = detail.id;
        this.setTab("progress");
      });
      links.append(assignLink, annLink, progressLink);
      wrap.append(links);
      const remove = node5("button", "btn danger wide", t("class.delete"));
      remove.type = "button";
      remove.addEventListener("click", async () => {
        if (!window.confirm(t("class.deleteConfirm", { name: detail.name })))
          return;
        try {
          await this.api(`/api/classes/${detail.id}`, { method: "DELETE" });
          this.classId = null;
          this.classDetail = null;
          await this.refresh();
          this.render();
        } catch (error) {
          this.callbacks.toast?.(error.message, "error");
        }
      });
      wrap.append(remove);
    }
    this.el.body.append(wrap);
    if (detail.is_owner && !this._ownedLoaded) {
      this._ownedLoaded = true;
      this.api("/api/library?scope=mine").then((items) => {
        this._ownedLibrary = items;
        if (this.classId === detail.id)
          this.render();
      }).catch(() => {});
    }
  }
  _renderMarks() {
    const wrap = node5("div", "marks-pane");
    const file = this.currentFile;
    if (!file || !file.libraryId) {
      wrap.append(node5("p", "empty-note", t("marks.openFile")));
      this.el.body.append(wrap);
      return;
    }
    const head = node5("div", "marks-head");
    head.append(node5("strong", null, file.filename || t("account.currentFile")), node5("span", "muted", t("marks.by", { name: this.user.name })));
    const add = node5("button", "btn primary", this.user.role === "teacher" ? t("marks.add") : t("marks.teacherOnly"));
    add.type = "button";
    add.disabled = this.user.role !== "teacher";
    add.addEventListener("click", () => this.callbacks.onRequestAnnotate?.());
    head.append(add);
    wrap.append(head);
    const list = node5("div", "marks-list");
    const annotations = file.annotations || [];
    if (!annotations.length)
      list.append(node5("p", "empty-note", t("account.empty.marks")));
    annotations.forEach((mark, index) => {
      const card = node5("article", "mark");
      const indexBadge = node5("span", "mark-index", String(index + 1));
      const body = node5("div", "mark-body");
      const area = Number(mark.width) > 0 && Number(mark.height) > 0;
      body.append(node5("strong", null, mark.title), node5("span", "mark-coord", area ? t("marks.area", {
        w: formatValue(mark.width),
        h: formatValue(mark.height),
        col: formatValue(mark.col),
        row: formatValue(mark.row)
      }) : t("marks.point", {
        col: formatValue(mark.col),
        row: formatValue(mark.row)
      })), ...mark.body ? [node5("p", null, mark.body)] : [], node5("span", "muted", t("marks.by", { name: mark.author_name })));
      card.append(indexBadge, body);
      if (mark.author_id === this.user.id || file.ownerId === this.user.id) {
        const remove = iconButton("btn small icon danger", "trash");
        remove.type = "button";
        remove.title = t("marks.delete");
        remove.addEventListener("click", async () => {
          try {
            await this.api(`/api/annotations/${mark.id}`, { method: "DELETE" });
            this.callbacks.onAnnotationRemoved?.(mark.id);
          } catch (error) {
            this.callbacks.toast?.(error.message, "error");
          }
        });
        card.append(remove);
      }
      list.append(card);
    });
    wrap.append(list);
    wrap.append(node5("p", "hint", t("marks.hint")));
    this.el.body.append(wrap);
  }
  async _renderNotifications() {
    const wrap = node5("div", "notifications-pane");
    const toolbar = node5("div", "pane-toolbar");
    const readAll = node5("button", "btn small", t("notification.readAll"));
    readAll.type = "button";
    readAll.addEventListener("click", async () => {
      try {
        await this.api("/api/notifications/read-all", { method: "POST" });
        this.render();
      } catch (error) {
        this.callbacks.toast?.(error.message, "error");
      }
    });
    toolbar.append(readAll);
    wrap.append(toolbar);
    let items = [];
    try {
      items = await this.api("/api/notifications");
    } catch (error) {
      this.callbacks.toast?.(error.message, "error");
    }
    if (!items.length) {
      wrap.append(node5("p", "empty-note", t("notification.empty")));
      this.el.body.append(wrap);
      return;
    }
    const list = node5("div", "marks-list");
    for (const n of items) {
      const card = node5("article", `mark${n.read ? "" : " unread"}`);
      const body = node5("div", "mark-body");
      body.append(node5("strong", null, n.title), ...n.body ? [node5("p", null, n.body)] : [], node5("span", "muted", n.created_at));
      card.append(body);
      if (!n.read) {
        const btn = iconButton("btn small icon", "check");
        btn.type = "button";
        btn.title = t("notification.readAll");
        btn.addEventListener("click", async () => {
          try {
            await this.api(`/api/notifications/${n.id}/read`, { method: "POST" });
            this.render();
          } catch (error) {
            this.callbacks.toast?.(error.message, "error");
          }
        });
        card.append(btn);
      }
      list.append(card);
    }
    wrap.append(list);
    this.el.body.append(wrap);
  }
  async _renderProgress() {
    const wrap = node5("div", "progress-pane");
    if (!this.classes.length) {
      wrap.append(node5("p", "empty-note", t("account.empty.classes")));
      this.el.body.append(wrap);
      return;
    }
    const select = node5("select", null);
    for (const c of this.classes) {
      select.append(new Option(c.name, String(c.id)));
    }
    if (this._progressClassId)
      select.value = String(this._progressClassId);
    else
      this._progressClassId = Number(select.value);
    select.addEventListener("change", () => {
      this._progressClassId = Number(select.value);
      this.render();
    });
    const toolbar = node5("div", "pane-toolbar");
    toolbar.append(select);
    const scenario = node5("button", "btn small", t("task.load"));
    scenario.type = "button";
    scenario.title = t("task.intro");
    scenario.addEventListener("click", () => this.callbacks.onTaskScenario?.());
    toolbar.append(scenario);
    const cls = this.classes.find((c) => c.id === this._progressClassId);
    if (canManageClass(cls)) {
      const exportBtn = node5("button", "btn small", t("class.exportCsv"));
      exportBtn.type = "button";
      exportBtn.addEventListener("click", async () => {
        try {
          const base = await apiBase();
          const res = await fetch(`${base}/api/classes/${this._progressClassId}/export.csv`, {
            credentials: "include",
            headers: this.token ? { Authorization: `Bearer ${this.token}` } : {}
          });
          if (!res.ok)
            throw new Error(`HTTP ${res.status}`);
          const text = await res.text();
          const blob = new Blob([text], { type: "text/csv" });
          const url = URL.createObjectURL(blob);
          const a = document.createElement("a");
          a.href = url;
          a.download = `class-${this._progressClassId}.csv`;
          a.click();
          URL.revokeObjectURL(url);
        } catch (error) {
          this.callbacks.toast?.(error.message, "error");
        }
      });
      toolbar.append(exportBtn);
    }
    wrap.append(toolbar);
    const classId = this._progressClassId;
    if (canManageClass(cls)) {
      let data = null;
      try {
        data = await this.api(`/api/classes/${classId}/progress`);
      } catch (error) {
        this.callbacks.toast?.(error.message, "error");
      }
      if (data) {
        const table = node5("table", "progress-table");
        const thead = node5("thead");
        const headRow = node5("tr");
        headRow.append(node5("th", null, t("account.name")));
        for (const a of data.assignments) {
          headRow.append(node5("th", null, a.title));
        }
        thead.append(headRow);
        table.append(thead);
        const tbody = node5("tbody");
        for (const s of data.students) {
          const row = node5("tr");
          row.append(node5("td", null, s.student_name));
          for (const a of data.assignments) {
            const task = s.tasks[a.id] || {};
            const cell = node5("td", null, statusText(task.status || "not_started"));
            if (task.grade != null)
              cell.textContent += ` (${task.grade})`;
            row.append(cell);
          }
          tbody.append(row);
        }
        table.append(tbody);
        wrap.append(table);
      }
    } else {
      let data = [];
      try {
        data = await this.api(`/api/progress/me?class_id=${classId}`);
      } catch (error) {
        this.callbacks.toast?.(error.message, "error");
      }
      const list = node5("div", "marks-list");
      if (!data.length)
        list.append(node5("p", "empty-note", t("account.empty.marks")));
      for (const item of data) {
        const card = node5("article", "mark");
        const body = node5("div", "mark-body");
        body.append(node5("strong", null, item.title), node5("span", null, `${t("progress.status")}: ${statusText(item.status)}${item.overdue ? " (" + t("assignment.overdue") + ")" : ""}`), ...item.grade != null ? [node5("span", null, `${t("progress.grade")}: ${item.grade}`)] : [], ...item.deadline ? [node5("span", "muted", item.deadline)] : []);
        card.append(body);
        list.append(card);
      }
      wrap.append(list);
    }
    this.el.body.append(wrap);
  }
  async _renderAudit() {
    const wrap = node5("div", "audit-pane");
    wrap.append(node5("h3", null, t("account.tab.audit")));
    let entries = [];
    try {
      entries = await this.api("/api/audit?limit=200");
    } catch (err) {
      wrap.append(node5("p", "empty-note", err?.message || "error"));
      this.el.body.append(wrap);
      return;
    }
    if (!Array.isArray(entries) || !entries.length) {
      wrap.append(node5("p", "empty-note", t("account.empty.audit") || "Логов пока нет"));
      this.el.body.append(wrap);
      return;
    }
    const list = node5("div", "audit-list");
    entries.forEach((e) => {
      const card = node5("article", "audit-entry");
      const head = node5("div", "audit-head");
      head.append(node5("strong", null, e.actor_name || (e.actor_id != null ? `#${e.actor_id}` : "—")), node5("span", "muted", ` ${auditText(e.action)}`));
      const meta = node5("div", "audit-meta muted");
      meta.append(node5("span", null, `${e.target_type || ""}${e.target_id != null ? " #" + e.target_id : ""}`), node5("span", null, ` · ${e.created_at || ""}`));
      card.append(head, meta);
      if (e.details && e.details !== "{}") {
        try {
          const d = JSON.parse(e.details);
          const pre = node5("pre", "audit-details", JSON.stringify(d, null, 2));
          card.append(pre);
        } catch (err) {}
      }
      list.append(card);
    });
    wrap.append(list);
    this.el.body.append(wrap);
  }
  async _renderAssignments() {
    const wrap = node5("div", "assignments-pane");
    if (!this.classes.length) {
      wrap.append(node5("p", "empty-note", t("account.empty.classes")));
      this.el.body.append(wrap);
      return;
    }
    const select = node5("select", null);
    for (const c of this.classes)
      select.append(new Option(c.name, String(c.id)));
    if (this._assignClassId)
      select.value = String(this._assignClassId);
    else
      this._assignClassId = Number(select.value);
    select.addEventListener("change", () => {
      this._assignClassId = Number(select.value);
      this.render();
    });
    const toolbar = node5("div", "pane-toolbar");
    toolbar.append(select);
    const cls = this.classes.find((c) => c.id === this._assignClassId);
    const manager = canManageClass(cls);
    if (manager) {
      const createBtn = node5("button", "btn primary small", t("assignment.create"));
      createBtn.type = "button";
      createBtn.addEventListener("click", () => this._createAssignmentDialog());
      toolbar.append(createBtn);
    }
    wrap.append(toolbar);
    let items = [];
    try {
      items = await this.api(`/api/classes/${this._assignClassId}/assignments`);
    } catch (error) {
      this.callbacks.toast?.(error.message, "error");
    }
    const list = node5("div", "marks-list");
    if (!items.length)
      list.append(node5("p", "empty-note", t("account.empty.marks")));
    for (const a of items) {
      const card = node5("article", "mark");
      const body = node5("div", "mark-body");
      body.append(node5("strong", null, a.title), ...a.description ? [node5("p", null, a.description)] : [], node5("span", "muted", `${statusText(a.status)}${a.deadline ? " · " + a.deadline : ""}`));
      card.append(body);
      const open = node5("button", "btn small", t("account.open"));
      open.type = "button";
      open.addEventListener("click", () => this._openAssignment(a.id));
      card.append(open);
      if (manager) {
        const pub = node5("button", "btn small", a.status === "draft" ? t("assignment.publish") : t("assignment.close"));
        pub.type = "button";
        pub.addEventListener("click", async () => {
          try {
            await this.api(`/api/assignments/${a.id}`, {
              method: "PATCH",
              body: { status: a.status === "draft" ? "published" : "closed" }
            });
            this.render();
          } catch (error) {
            this.callbacks.toast?.(error.message, "error");
          }
        });
        card.append(pub);
      }
      list.append(card);
    }
    wrap.append(list);
    this.el.body.append(wrap);
  }
  async _openAssignment(id) {
    let a = null;
    try {
      a = await this.api(`/api/assignments/${id}`);
    } catch (error) {
      this.callbacks.toast?.(error.message, "error");
      return;
    }
    const wrap = node5("div", "assignment-detail");
    const back = node5("button", "btn ghost small", `← ${t("class.back")}`);
    back.type = "button";
    back.addEventListener("click", () => this.render());
    wrap.append(back);
    wrap.append(node5("h3", null, a.title));
    if (a.description)
      wrap.append(node5("p", null, a.description));
    if (a.instructions)
      wrap.append(node5("p", "hint", a.instructions));
    if (a.materials?.length) {
      const mats = node5("div", "library-grid compact");
      for (const m of a.materials)
        mats.append(this._libraryCard(m));
      wrap.append(mats);
    }
    const cls = this.classes.find((c) => c.id === a.class_id);
    const manager = canManageClass(cls);
    if (!manager) {
      const submitBtn = node5("button", "btn primary", t("assignment.submit"));
      submitBtn.type = "button";
      submitBtn.addEventListener("click", async () => {
        try {
          await this.api(`/api/assignments/${a.id}/submit`, {
            method: "POST",
            body: { content: {}, as_draft: false }
          });
          this.callbacks.toast?.(t("account.saved"), "success");
          this._openAssignment(a.id);
        } catch (error) {
          this.callbacks.toast?.(error.message, "error");
        }
      });
      wrap.append(submitBtn);
    }
    if (manager && a.submissions?.length) {
      const list = node5("div", "marks-list");
      for (const s of a.submissions) {
        const card = node5("article", "mark");
        const body = node5("div", "mark-body");
        body.append(node5("strong", null, s.student_name), node5("span", null, `${statusText(s.status)}${s.grade != null ? " · " + s.grade : ""}`), ...s.feedback ? [node5("p", null, s.feedback)] : []);
        card.append(body);
        const gradeBtn = node5("button", "btn small", t("assignment.grade"));
        gradeBtn.type = "button";
        gradeBtn.addEventListener("click", async () => {
          const grade = window.prompt(t("progress.grade"), s.grade ?? "");
          if (grade === null)
            return;
          const feedback = window.prompt(t("assignment.graded"), s.feedback || "") || "";
          try {
            await this.api(`/api/submissions/${s.id}/grade`, {
              method: "POST",
              body: { grade: grade === "" ? null : Number(grade), feedback, status: "graded" }
            });
            this._openAssignment(a.id);
          } catch (error) {
            this.callbacks.toast?.(error.message, "error");
          }
        });
        card.append(gradeBtn);
        list.append(card);
      }
      wrap.append(list);
    }
    this.el.body.replaceChildren();
    this.el.body.append(wrap);
  }
  _createAssignmentDialog() {
    const title = window.prompt(t("assignment.title"), "");
    if (!title)
      return;
    const description = window.prompt(t("class.desc"), "") || "";
    const deadline = window.prompt(t("assignment.title") + " deadline", "") || "";
    this.api(`/api/classes/${this._assignClassId}/assignments`, {
      method: "POST",
      body: { title, description, deadline, status: "draft" }
    }).then(() => {
      this.callbacks.toast?.(t("status.created"), "success");
      this.render();
    }).catch((e) => this.callbacks.toast?.(e.message, "error"));
  }
  async _renderAnnouncements() {
    const wrap = node5("div", "announcements-pane");
    if (!this.classes.length) {
      wrap.append(node5("p", "empty-note", t("account.empty.classes")));
      this.el.body.append(wrap);
      return;
    }
    const select = node5("select", null);
    for (const c of this.classes)
      select.append(new Option(c.name, String(c.id)));
    if (this._annClassId)
      select.value = String(this._annClassId);
    else
      this._annClassId = Number(select.value);
    select.addEventListener("change", () => {
      this._annClassId = Number(select.value);
      this.render();
    });
    const toolbar = node5("div", "pane-toolbar");
    toolbar.append(select);
    const cls = this.classes.find((c) => c.id === this._annClassId);
    const manager = canManageClass(cls);
    if (manager) {
      const createBtn = node5("button", "btn primary small", t("announcement.create"));
      createBtn.type = "button";
      createBtn.addEventListener("click", async () => {
        const title = window.prompt(t("announcement.title"), "");
        if (!title)
          return;
        const body = window.prompt(t("class.desc"), "") || "";
        try {
          await this.api(`/api/classes/${this._annClassId}/announcements`, {
            method: "POST",
            body: { title, body }
          });
          this.render();
        } catch (error) {
          this.callbacks.toast?.(error.message, "error");
        }
      });
      toolbar.append(createBtn);
    }
    wrap.append(toolbar);
    let items = [];
    try {
      items = await this.api(`/api/classes/${this._annClassId}/announcements`);
    } catch (error) {
      this.callbacks.toast?.(error.message, "error");
    }
    const list = node5("div", "marks-list");
    if (!items.length)
      list.append(node5("p", "empty-note", t("account.empty.marks")));
    for (const a of items) {
      const card = node5("article", "mark");
      const body = node5("div", "mark-body");
      body.append(node5("strong", null, a.title), ...a.body ? [node5("p", null, a.body)] : [], node5("span", "muted", `${a.author_name} · ${a.created_at}`));
      card.append(body);
      if (manager) {
        const del = iconButton("btn small icon danger", "trash");
        del.type = "button";
        del.addEventListener("click", async () => {
          try {
            await this.api(`/api/announcements/${a.id}`, { method: "DELETE" });
            this.render();
          } catch (error) {
            this.callbacks.toast?.(error.message, "error");
          }
        });
        card.append(del);
      }
      list.append(card);
    }
    wrap.append(list);
    this.el.body.append(wrap);
  }
  setFile(file) {
    this.currentFile = file || null;
    if (!this.el.dialog.hidden && this.tab === "marks")
      this.render();
  }
  beginAnnotation() {
    if (!this.user || this.user.role !== "teacher") {
      this.callbacks.toast?.(t("marks.teacherOnly"), "error");
      return;
    }
    if (!this.currentFile?.libraryId) {
      this.callbacks.toast?.(t("marks.openFile"), "error");
      return;
    }
    this.close();
    this.callbacks.onStartAnnotate?.();
  }
  _annotationPointText(point) {
    const width = Number(point.width) || 0;
    const height = Number(point.height) || 0;
    return width > 0 && height > 0 ? t("marks.area", {
      w: formatValue(width),
      h: formatValue(height),
      col: formatValue(point.col),
      row: formatValue(point.row)
    }) : t("marks.point", {
      col: formatValue(point.col),
      row: formatValue(point.row)
    });
  }
  openAnnotationDialog(point) {
    if (!this.currentFile?.libraryId)
      return;
    this.editingId = null;
    this.pendingPoint = {
      col: point.col,
      row: point.row,
      width: Number(point.width) || 0,
      height: Number(point.height) || 0
    };
    this.el.annotationPoint.textContent = this._annotationPointText(this.pendingPoint);
    this.el.annotationTitle.value = "";
    this.el.annotationBody.value = "";
    this.el.annotationDialog.hidden = false;
    setTimeout(() => this.el.annotationTitle.focus(), 30);
  }
  openAnnotationEdit(mark) {
    if (!this.currentFile?.libraryId || !mark)
      return;
    this.editingId = mark.id;
    this.pendingPoint = {
      col: mark.col,
      row: mark.row,
      width: Number(mark.width) || 0,
      height: Number(mark.height) || 0
    };
    this.el.annotationPoint.textContent = this._annotationPointText(this.pendingPoint);
    this.el.annotationTitle.value = mark.title || "";
    this.el.annotationBody.value = mark.body || "";
    this.el.annotationDialog.hidden = false;
    setTimeout(() => this.el.annotationTitle.focus(), 30);
  }
  closeAnnotationDialog() {
    this.el.annotationDialog.hidden = true;
    this.pendingPoint = null;
    this.editingId = null;
  }
  async saveAnnotation() {
    const point = this.pendingPoint;
    const file = this.currentFile;
    if (!point || !file?.libraryId)
      return;
    const title = this.el.annotationTitle.value.trim();
    if (!title) {
      this.callbacks.toast?.(t("marks.field.title"), "error");
      return;
    }
    const body = {
      col: point.col,
      row: point.row,
      width: Number(point.width) || 0,
      height: Number(point.height) || 0,
      title,
      body: this.el.annotationBody.value.trim(),
      channel: file.channel || ""
    };
    try {
      if (this.editingId) {
        const mark = await this.api(`/api/annotations/${this.editingId}`, {
          method: "PATCH",
          body
        });
        this.callbacks.onAnnotationUpdated?.(mark);
        this.callbacks.toast?.(t("marks.updated"), "success");
      } else {
        const mark = await this.api(`/api/library/${file.libraryId}/annotations`, {
          method: "POST",
          body
        });
        this.callbacks.onAnnotationAdded?.(mark);
        this.callbacks.toast?.(t("marks.saved"), "success");
      }
      this.closeAnnotationDialog();
    } catch (error) {
      this.callbacks.toast?.(error.message, "error");
    }
  }
}

// frontend/js/app.js
var SurfaceView2 = null;
async function ensureSurfaceModule() {
  if (SurfaceView2)
    return SurfaceView2;
  const mod = await Promise.resolve().then(() => (init_surface(), {}));
  await ensureThree();
  SurfaceView2 = SurfaceView;
  return SurfaceView2;
}
var $ = (id) => document.getElementById(id);
var SECOND_CHANNEL_HINTS = ["Error", "Deformation", "Stiffness", "Adhesion", "Dissipation", "Modulus", "Amplitude", "Phase"];
function pickSecondChannel(channels, height) {
  if (!Array.isArray(channels) || !channels.length)
    return "";
  const match = channels.find((name) => {
    if (name === height)
      return false;
    const lower = String(name).toLowerCase();
    return SECOND_CHANNEL_HINTS.some((hint) => lower.includes(hint.toLowerCase()));
  });
  if (match)
    return match;
  return channels.find((name) => name !== height) || "";
}
var el = {
  fileInput: $("file-input"),
  folderInput: $("folder-input"),
  btnFolder: $("btn-folder"),
  btnOpen: $("btn-open"),
  btnHelp: $("btn-help"),
  helpNav: $("help-nav"),
  helpArticle: $("help-article"),
  helpPrev: $("help-prev"),
  helpNext: $("help-next"),
  helpCount: $("help-count"),
  helpIntro: $("help-intro"),
  btnDocs: $("btn-docs"),
  btnTask: $("btn-task"),
  taskDialog: $("task-dialog"),
  taskClose: $("task-close"),
  taskLoad: $("task-load"),
  taskFile: $("task-file"),
  taskContent: $("task-content"),
  btnLibrary: $("btn-library"),
  btnSettings: $("btn-settings"),
  emptyOpen: $("empty-open"),
  emptyFolder: $("empty-folder"),
  crumbFile: document.querySelector("#crumb .crumb-file"),
  sidebar: $("sidebar"),
  inspector: $("inspector"),
  layout: $("layout"),
  fileList: $("file-list"),
  channelList: $("channel-list"),
  paletteGrid: $("palette-grid"),
  cmapName: $("cmap-name"),
  btnColor: $("btn-color"),
  stage: $("stage"),
  viewSwitch: $("view-switch"),
  mapCanvas: $("map-canvas"),
  mapOverlay: $("map-overlay"),
  mapWrap: $("map-wrap"),
  mapEmpty: $("map-empty"),
  emptyState: $("empty-state"),
  colorScale: $("color-scale"),
  scaleMin: $("scale-min"),
  scaleMax: $("scale-max"),
  scaleGradient: $("scale-gradient"),
  metricRa: $("metric-ra"),
  metricRq: $("metric-rq"),
  metricDz: $("metric-dz"),
  metricSize: $("metric-size"),
  profilePanel: $("profile-panel"),
  profileCanvas: $("profile-canvas"),
  profileMetrics: $("profile-metrics"),
  profileClose: $("profile-close"),
  geometry: $("geometry-channel"),
  overlay: $("overlay-channel"),
  cutBtn: $("cut-btn"),
  roughnessBtn: $("roughness-btn"),
  distanceBtn: $("distance-btn"),
  btnResetCut: $("btn-reset-cut"),
  selectMode: $("select-mode"),
  modeHint: $("mode-hint"),
  btnResetView: $("btn-reset-view"),
  btnFly: $("btn-fly"),
  btnAxes: $("btn-axes"),
  btnScreenshot: $("btn-screenshot"),
  procAlignMode: $("proc-align-mode"),
  procAlignApply: $("proc-align-apply"),
  procOrder: $("proc-order"),
  procAxis: $("proc-axis"),
  procSigma: $("proc-sigma"),
  procSigmaVal: $("proc-sigma-val"),
  procGaussian: $("proc-gaussian"),
  procHighpass: $("proc-highpass"),
  procClean: $("proc-clean"),
  procCleanVal: $("proc-clean-val"),
  procCleanApply: $("proc-clean-apply"),
  procMedian: $("proc-median"),
  procSmooth: $("proc-smooth"),
  procReset: $("proc-reset"),
  lightAzimuth: $("light-azimuth"),
  lightElevation: $("light-elevation"),
  lightIntensity: $("light-intensity"),
  lightShadows: $("light-shadows"),
  lightReset: $("light-reset"),
  lightAzimuthVal: $("light-azimuth-val"),
  lightElevationVal: $("light-elevation-val"),
  lightIntensityVal: $("light-intensity-val"),
  viewDetail: $("view-detail"),
  viewZScale: $("view-zscale"),
  viewAspect: $("view-aspect"),
  viewZScaleVal: $("view-zscale-val"),
  viewAspectVal: $("view-aspect-val"),
  viewAxes: $("view-axes"),
  viewGrid: $("view-grid"),
  infoFile: $("info-file"),
  infoSize: $("info-size"),
  infoChannel: $("info-channel"),
  infoRange: $("info-range"),
  inspectorNote: $("inspector-note"),
  status: $("status"),
  statusDot: $("status-dot"),
  statusMeta: $("status-meta"),
  colorDialog: $("color-dialog"),
  histogram: $("histogram"),
  colorMin: $("color-min"),
  colorMax: $("color-max"),
  colorContrast: $("color-contrast"),
  colorOffset: $("color-offset"),
  colorAuto: $("color-auto"),
  colorReset: $("color-reset"),
  colorClose: $("color-close"),
  settingsDialog: $("settings-dialog"),
  language: $("language-select"),
  theme: $("theme-select"),
  settingsAxes: $("settings-axes"),
  settingsGrid: $("settings-grid"),
  settingsDetail: $("settings-detail"),
  settingsResetLayout: $("settings-reset-layout"),
  settingsApiBase: $("settings-api-base"),
  settingsApiSave: $("settings-api-save"),
  settingsApiTest: $("settings-api-test"),
  settingsApiReset: $("settings-api-reset"),
  settingsClose: $("settings-close"),
  helpDialog: $("help-dialog"),
  helpClose: $("help-close"),
  docsDialog: $("docs-dialog"),
  docsClose: $("docs-close"),
  markDialog: $("mark-dialog"),
  markTitle: $("mark-dialog-title"),
  markMeta: $("mark-dialog-meta"),
  markBody: $("mark-dialog-body"),
  markClose: $("mark-dialog-close"),
  galleryDialog: $("gallery-dialog"),
  galleryGrid: $("gallery-grid"),
  galleryEmpty: $("gallery-empty"),
  galleryCount: $("gallery-count"),
  galleryTitle: $("gallery-title"),
  gallerySearch: $("gallery-search"),
  gallerySort: $("gallery-sort"),
  galleryPick: $("gallery-pick"),
  galleryReopen: $("gallery-reopen"),
  galleryClose: $("gallery-close"),
  galleryProgress: $("gallery-progress"),
  libraryDialog: $("library-dialog"),
  libraryGrid: $("library-grid"),
  libraryEmpty: $("library-empty"),
  libraryCount: $("library-count"),
  librarySearch: $("library-search"),
  librarySort: $("library-sort"),
  libraryAdd: $("library-add"),
  libraryLocal: $("library-local"),
  librarySaveFolder: $("library-save-folder"),
  libraryFolderInput: $("library-folder-input"),
  libraryFolders: $("library-folders"),
  libraryFoldersList: $("library-folders-list"),
  libraryFoldersCount: $("library-folders-count"),
  libraryCrumbs: $("library-crumbs"),
  libraryBar: $("library-bar"),
  libraryClose: $("library-close"),
  libraryStatus: $("library-status"),
  libraryInput: $("library-input"),
  commandPalette: $("command-palette"),
  commandInput: $("command-input"),
  commandList: $("command-list"),
  overlayEl: $("loading-overlay"),
  toast: $("toast")
};
Object.assign(el, {
  offlineBanner: $("offline-banner"),
  offlineBannerText: $("offline-banner-text"),
  offlineBannerClose: $("offline-banner-close"),
  btnAccount: $("btn-account"),
  workspaceBar: $("workspace-bar"),
  workspaceCurrent: $("workspace-current"),
  workspaceMenu: $("workspace-menu"),
  accountAvatar: $("account-avatar"),
  accountName: $("account-name"),
  accountDialog: $("account-dialog"),
  btnAnalysis: $("btn-analysis"),
  cellsBtn: $("cells-btn"),
  analysisDialog: $("analysis-dialog"),
  analysisClose: $("analysis-close"),
  analysisHeight: $("analysis-height"),
  analysisSecond: $("analysis-second"),
  analysisRun: $("analysis-run"),
  analysisExport: $("analysis-export"),
  analysisGeo: $("analysis-geo"),
  analysisDelete: $("analysis-delete"),
  analysisUndo: $("analysis-undo"),
  analysisSpinner: $("analysis-spinner"),
  analysisBody: $("analysis-body"),
  analysisStatus: $("analysis-status"),
  cabinetTabs: $("cabinet-tabs"),
  cabinetBody: $("cabinet-body"),
  accountClose: $("account-close"),
  saveLibraryBtn: $("save-library-btn"),
  inspectorTabs: $("inspector-tabs"),
  inspectorBody: $("inspector-body"),
  annotateBtn: $("annotate-btn"),
  paramsTable: $("params-table"),
  paramsBody: $("params-body"),
  paramsEmpty: $("params-empty"),
  paramsRun: $("params-run"),
  metricParams: $("metric-params"),
  metricParamsValue: $("metric-params-value"),
  viewResetProps: $("view-reset-props"),
  btnZoomReset: $("btn-zoom-reset"),
  btnZoomIn: $("btn-zoom-in"),
  btnZoomOut: $("btn-zoom-out"),
  infoVersion: $("info-version"),
  appVersion: $("app-version"),
  annotationDialog: $("annotation-dialog"),
  annotationPoint: $("annotation-point"),
  annotationTitle: $("annotation-title-input"),
  annotationBody: $("annotation-body"),
  annotationSave: $("annotation-save"),
  annotationCancel: $("annotation-cancel"),
  markActions: $("mark-actions"),
  markEdit: $("mark-edit"),
  markDelete: $("mark-delete"),
  procUndo: $("proc-undo"),
  surfaceBtn: $("surface-btn"),
  surfaceDialog: $("surface-dialog"),
  surfaceClose: $("surface-close"),
  surfaceTabs: $("surface-tabs"),
  surfaceControls: $("surface-controls"),
  surfaceBody: $("surface-body"),
  surfaceStatus: $("surface-status"),
  surfaceSpinner: $("surface-spinner"),
  surfaceExport: $("surface-export")
});
var DEFAULT_PREFS = {
  theme: "dark",
  design: "olive",
  lang: "ru",
  detail: 512,
  axes: "extent",
  grid: true,
  zScale: 1,
  aspect: 1,
  light: { azimuth: 140, elevation: 42, intensity: 0.85, shadows: true },
  cmap: "copper",
  view: "split",
  split: 55,
  sidebar: 272,
  inspector: 340
};
function loadPrefs() {
  try {
    const raw = JSON.parse(localStorage.getItem("afm-prefs") || "{}");
    if (raw.design !== "olive") {
      raw.theme = "dark";
      raw.design = "olive";
    }
    return {
      ...DEFAULT_PREFS,
      ...raw,
      light: { ...DEFAULT_PREFS.light, ...raw.light || {} }
    };
  } catch (err) {
    return { ...DEFAULT_PREFS, light: { ...DEFAULT_PREFS.light } };
  }
}
var prefs = loadPrefs();
var state = {
  sessionId: null,
  filename: null,
  channels: [],
  labels: {},
  units: {},
  geometryChannel: null,
  overlayChannel: null,
  heights: null,
  colorValues: null,
  rows: 0,
  cols: 0,
  gmin: 0,
  gmax: 1,
  min: 0,
  max: 1,
  unit: "",
  scale: 0,
  cmap: prefs.cmap,
  mode: null,
  view: prefs.view,
  busy: false,
  files: [],
  rangeMin: null,
  rangeMax: null,
  contrast: 0,
  offset: 0,
  selectShape: "rect",
  cutLine: null,
  status: { key: "status.readyHint", vars: null, kind: "idle" },
  libraryId: null,
  annotations: [],
  libraryOwnerId: null,
  lastParams: null,
  paramsScope: null,
  user: null
};
var APP_VERSION = "1.1-edu";
var surface = null;
var map = null;
var gallery = null;
var libraryDialog = null;
var analysisPanel = null;
var surfacePanel = null;
var profilePanel = null;
var account = null;
var toastTimer = null;
var offlineBannerKey = null;
function setStatus(key, vars = null, kind = "idle") {
  state.status = { key, vars, kind };
  renderStatus();
}
function setStatusRaw(text, kind = "idle") {
  state.status = { raw: text, kind };
  renderStatus();
}
function renderStatus() {
  const { key, vars, raw, kind } = state.status;
  const resolved = vars && vars.modeKey ? { ...vars, mode: t(`view.axes.${vars.modeKey}`) } : vars;
  el.status.textContent = raw || t(key, resolved);
  el.statusDot.classList.toggle("ok", kind === "ok");
  el.statusDot.classList.toggle("busy", kind === "busy");
  el.statusDot.classList.toggle("error", kind === "error");
}
function hideOfflineBanner() {
  if (el.offlineBanner)
    el.offlineBanner.hidden = true;
  try {
    sessionStorage.setItem("starview-offline-banner-dismissed", "1");
  } catch (e) {}
}
function showToast(message, kind = "info") {
  el.toast.textContent = message;
  el.toast.classList.toggle("error", kind === "error");
  el.toast.classList.toggle("success", kind === "success");
  el.toast.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    el.toast.hidden = true;
  }, kind === "error" ? 9000 : 4200);
}
function setBusy(value, key = "loading.upload") {
  state.busy = value;
  el.overlayEl.hidden = !value;
  el.overlayEl.querySelector(".overlay-text").textContent = t(key);
  el.fileInput.disabled = value;
  el.btnOpen.classList.toggle("disabled", value);
  if (value)
    setStatus(key, null, "busy");
}
function colorFn() {
  const fn = palette(state.cmap);
  const lo = state.rangeMin !== null ? state.rangeMin : state.min;
  const hi = state.rangeMax !== null ? state.rangeMax : state.max;
  return (value) => sampleColor(fn, value, lo, hi, state.contrast, state.offset);
}
function applyColors() {
  if (!state.colorValues)
    return;
  const fn = colorFn();
  if (surface)
    surface.recolor(state.colorValues, fn);
  map.setColorFn(fn);
  const accents = paletteAccents(state.cmap);
  map.setAccentColors(accents);
  if (surface)
    surface.setAccentColors(accents);
  map.render();
  el.scaleGradient.style.background = gradientCss(palette(state.cmap));
  const lo = state.rangeMin !== null ? state.rangeMin : state.min;
  const hi = state.rangeMax !== null ? state.rangeMax : state.max;
  el.scaleMin.textContent = formatValue(lo);
  el.scaleMax.textContent = formatValue(hi);
}
function cssVar3(name, fallback = "") {
  return getComputedStyle(document.body).getPropertyValue(name).trim() || fallback;
}
function renderPalettes() {
  el.paletteGrid.replaceChildren();
  for (const name of Object.keys(PALETTES)) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "palette-swatch";
    button.dataset.cmap = name;
    button.title = name;
    button.setAttribute("aria-label", t("cmd.palette", { name }));
    button.style.background = gradientCss(palette(name));
    button.addEventListener("click", () => setCmap(name));
    el.paletteGrid.append(button);
  }
  syncPalette();
}
function syncPalette() {
  el.paletteGrid.querySelectorAll(".palette-swatch").forEach((button) => {
    button.classList.toggle("active", button.dataset.cmap === state.cmap);
  });
  el.cmapName.textContent = state.cmap;
}
function setCmap(name) {
  if (!PALETTES[name])
    return;
  state.cmap = name;
  prefs.cmap = name;
  savePrefs();
  syncPalette();
  applyColors();
}
function channelLabel(name) {
  return state.labels[name] || name;
}
function renderChannels() {
  el.geometry.replaceChildren();
  el.overlay.replaceChildren();
  const relief = document.createElement("option");
  relief.value = "";
  relief.textContent = t("field.relief");
  el.overlay.append(relief);
  for (const channel of state.channels) {
    const label = channelLabel(channel);
    const geo = document.createElement("option");
    geo.value = channel;
    geo.textContent = label;
    el.geometry.append(geo);
    const overlayOption = document.createElement("option");
    overlayOption.value = channel;
    overlayOption.textContent = label;
    el.overlay.append(overlayOption);
  }
  if (!state.channels.length) {
    const placeholder = document.createElement("option");
    placeholder.value = "";
    placeholder.textContent = "—";
    el.geometry.append(placeholder);
  }
  el.geometry.value = state.geometryChannel || "";
  el.overlay.value = state.overlayChannel || "";
  el.geometry.disabled = el.overlay.disabled = !state.channels.length;
  el.channelList.replaceChildren();
  if (!state.channels.length) {
    const empty = document.createElement("li");
    empty.className = "channel-empty";
    empty.textContent = t("channels.empty");
    el.channelList.append(empty);
    return;
  }
  for (const channel of state.channels) {
    const item = document.createElement("li");
    item.textContent = channelLabel(channel);
    item.title = channel;
    item.classList.toggle("active", channel === state.geometryChannel);
    item.addEventListener("click", () => {
      if (state.geometryChannel === channel)
        return;
      state.geometryChannel = channel;
      renderChannels();
      loadChannels();
    });
    el.channelList.append(item);
  }
}
function updateInfo() {
  const label = channelLabel(state.geometryChannel) || "—";
  el.infoFile.textContent = state.filename || "—";
  el.infoSize.textContent = state.rows ? `${state.rows} × ${state.cols} px` : "—";
  el.infoChannel.textContent = label;
  el.infoRange.textContent = state.rows ? `${formatValue(state.gmin)} … ${formatValue(state.gmax)}` : "—";
  el.crumbFile.textContent = state.filename || "—";
  el.inspectorNote.textContent = state.rows ? `${state.unit || ""}${state.scale ? ` · ${state.scale.toFixed(2)} ${t("unit.nmPerPx")}` : ""}`.trim() || "—" : "—";
  el.metricDz.textContent = state.rows ? `${formatValue(state.gmax - state.gmin)} ${state.unit}`.trim() : "—";
  el.metricSize.textContent = state.rows ? `${state.rows}×${state.cols}` : "—";
  if (el.infoVersion)
    el.infoVersion.textContent = `StarView ${APP_VERSION}`;
  if (el.appVersion)
    el.appVersion.textContent = `v${APP_VERSION}`;
  el.statusMeta.textContent = state.rows ? `${label} · ${state.rows}×${state.cols}${state.scale ? ` · ${state.scale.toFixed(2)} ${t("unit.nmPerPx")}` : ""}` : "—";
}
function setRoughness(ra, rq, unit) {
  el.metricRa.textContent = Number.isFinite(ra) ? `${formatValue(ra)} ${unit}`.trim() : "—";
  el.metricRq.textContent = Number.isFinite(rq) ? `${formatValue(rq)} ${unit}`.trim() : "—";
}
var PARAM_ORDER = ["Ra", "Rq", "Rz", "Rt", "Rp", "Rv", "Rsk", "Rku", "Sdr"];
var PARAM_HINT = {
  Ra: "params.hint.ra",
  Rq: "params.hint.rq",
  Rz: "params.hint.rz",
  Rt: "params.hint.rt",
  Rsk: "params.hint.rsk",
  Rku: "params.hint.rku",
  Sdr: "params.hint.sdr"
};
function renderParameters(params, scope = null) {
  state.lastParams = params && Object.keys(params).length ? params : null;
  state.paramsScope = scope;
  if (!el.paramsBody)
    return;
  el.paramsBody.replaceChildren();
  const has = Boolean(state.lastParams);
  el.paramsTable.hidden = !has;
  el.paramsEmpty.hidden = has;
  el.metricParamsValue.textContent = has ? t(scope === "whole" ? "params.whole" : "params.selection") : "ISO";
  if (!has)
    return;
  const unit = state.unit || "";
  for (const key of PARAM_ORDER) {
    const value = state.lastParams[key];
    if (!Number.isFinite(value))
      continue;
    const row = document.createElement("tr");
    const name = document.createElement("th");
    name.textContent = key;
    const hint = PARAM_HINT[key] ? t(PARAM_HINT[key]) : "";
    name.title = hint;
    const cell = document.createElement("td");
    cell.textContent = `${formatValue(value)} ${key === "Sdr" ? "%" : unit}`.trim();
    cell.title = hint;
    row.append(name, cell);
    el.paramsBody.append(row);
  }
}
async function runWholeParameters() {
  if (!state.sessionId || !state.rows) {
    showToast(t("status.noFile"), "error");
    return;
  }
  setBusy(true, "loading.rough");
  try {
    const result = await requestRoughness({
      session_id: state.sessionId,
      channel: state.geometryChannel,
      x1: 0,
      y1: 0,
      x2: state.cols - 1,
      y2: state.rows - 1
    });
    renderParameters(result.parameters, "whole");
    setInspectorTab("data");
    setStatus("status.paramsDone", null, "ok");
  } catch (error) {
    showToast(error.message, "error");
  } finally {
    setBusy(false);
  }
}
function setInspectorTab(name) {
  const target = ["view", "tools", "data"].includes(name) ? name : "view";
  el.inspectorTabs.querySelectorAll("button[data-itab]").forEach((button) => {
    button.classList.toggle("active", button.dataset.itab === target);
  });
  el.inspectorBody.querySelectorAll(".inspector-pane").forEach((pane) => {
    pane.hidden = pane.dataset.pane !== target;
  });
}
function setMobileTab(name) {
  const target = name === "inspector" ? "inspector" : "dock";
  el.layout.dataset.mtab = target;
  const tabs = $("mobile-tabs");
  if (!tabs)
    return;
  tabs.querySelectorAll("button[data-mtab]").forEach((button) => {
    const active = button.dataset.mtab === target;
    button.classList.toggle("active", active);
    button.setAttribute("aria-selected", String(active));
  });
}
function annotationFile() {
  if (!state.libraryId)
    return null;
  return {
    libraryId: state.libraryId,
    filename: state.filename,
    channel: state.geometryChannel,
    annotations: state.annotations,
    ownerId: state.libraryOwnerId
  };
}
function updateAccountContext() {
  if (!account)
    return;
  const canAnnotate = Boolean(account.user && account.user.role === "teacher" && state.libraryId);
  el.annotateBtn.hidden = !canAnnotate;
  el.saveLibraryBtn.hidden = !account.user || !state.sessionId;
  account.setFile(annotationFile());
}
function startAnnotation() {
  if (!account?.user || account.user.role !== "teacher") {
    showToast(t("marks.teacherOnly"), "error");
    return;
  }
  if (!state.libraryId) {
    showToast(t("marks.openFile"), "error");
    return;
  }
  state.mode = "annotate";
  map.setMode("annotate");
  syncToolButtons();
  setHint("hint.annotate");
  setStatus("status.annotateOn");
}
async function presentSurface(payload, { keepCut = false } = {}) {
  if (!surface) {
    setStatus("loading.proc", null, "busy");
    try {
      const SurfaceView = await ensureSurfaceModule();
      surface = new SurfaceView($("canvas-container"), $("axes-canvas"));
      surface.onAnnotationClick = openMarkDialog;
      surface.onMarkerClick = (mark, index) => {
        analysisPanel?.selectPoint?.(index);
        surface?.setSelectedMarker(index);
        const value = Number.isFinite(mark?.value) ? ` · ${mark.value}` : "";
        showToast(`${index + 1}. ${mark?.label || ""}${value}`.trim());
      };
      surface.onFlyChange = (on) => {
        el.btnFly.classList.toggle("active", on);
        setStatus(on ? "status.flyOn" : "status.flyOff");
      };
    } catch (e) {
      showToast(t("toast.offlineStatic"), "error");
      throw e;
    }
  }
  state.heights = payload.heights;
  state.colorValues = payload.colorValues || payload.heights;
  state.rows = payload.rows;
  state.cols = payload.cols;
  state.gmin = payload.gmin;
  state.gmax = payload.gmax;
  state.min = payload.cmin;
  state.max = payload.cmax;
  state.unit = payload.unit || "";
  state.scale = Number.isFinite(payload.scale) ? payload.scale : 0;
  if (!state.scale && state.scaleWarned !== state.sessionId) {
    state.scaleWarned = state.sessionId;
    showToast(t("toast.noScale"), "error");
  }
  state.rangeMin = null;
  state.rangeMax = null;
  state.contrast = 0;
  state.offset = 0;
  surface.setScale(state.scale, state.unit);
  surface.setAxesMode(prefs.axes);
  surface.build(state.heights, state.rows, state.cols, state.gmin, state.gmax);
  surface.setZScale(prefs.zScale);
  surface.setAspect(prefs.aspect);
  map.setData(state.colorValues, state.rows, state.cols);
  map.setScale(state.scale, state.unit);
  map.setPartVisibility(true, true);
  applyColors();
  if (!keepCut) {
    profilePanel.clear();
    state.cutLine = null;
    map.clearCut();
    el.stage.classList.remove("has-profile");
  }
  el.emptyState.classList.add("hidden");
  el.colorScale.hidden = false;
  paletteRangeSync();
  setRoughness(NaN, NaN, "");
  renderParameters(null);
  updateInfo();
}
function paletteRangeSync() {
  el.colorMin.value = "0";
  el.colorMax.value = "1000";
  el.colorContrast.value = "0";
  el.colorOffset.value = "0";
}
async function loadChannels() {
  if (!state.sessionId || state.busy)
    return;
  setBusy(true, "loading.channel");
  try {
    const geometry = await fetchChannel(state.sessionId, state.geometryChannel);
    const heights = decodeFloat32(geometry.data_b64, geometry.rows, geometry.cols);
    let colorChannel = geometry;
    let colorValues = heights;
    if (state.overlayChannel) {
      colorChannel = await fetchChannel(state.sessionId, state.overlayChannel);
      colorValues = decodeFloat32(colorChannel.data_b64, colorChannel.rows, colorChannel.cols);
      if (colorValues.length !== heights.length) {
        showToast(t("toast.overlayMismatch"), "error");
        colorValues = heights;
        state.overlayChannel = null;
        el.overlay.value = "";
      }
    }
    await presentSurface({
      heights,
      colorValues,
      rows: geometry.rows,
      cols: geometry.cols,
      gmin: geometry.min,
      gmax: geometry.max,
      cmin: colorChannel.min,
      cmax: colorChannel.max,
      unit: colorChannel.unit || geometry.unit,
      scale: geometry.scale_nm_per_pixel
    });
    updateFileThumb();
    setStatus("status.channel", { name: channelLabel(state.geometryChannel) }, "ok");
  } catch (error) {
    if (error.status === 404) {
      state.files = state.files.filter((file) => file.session_id !== state.sessionId);
      renderFileList();
      showToast(t("status.expired"), "error");
      setStatus("status.unavailable", null, "error");
    } else {
      showToast(error.message, "error");
      setStatus("status.channelFailed", null, "error");
    }
  } finally {
    setBusy(false);
  }
}
function captureThumb(source, side = 30) {
  const canvas = document.createElement("canvas");
  canvas.width = side;
  canvas.height = side;
  const ctx = canvas.getContext("2d");
  const sourceWidth = source.width;
  const sourceHeight = source.height;
  const crop = Math.min(sourceWidth, sourceHeight);
  ctx.drawImage(source, (sourceWidth - crop) / 2, (sourceHeight - crop) / 2, crop, crop, 0, 0, side, side);
  return canvas;
}
function updateFileThumb() {
  const entry = state.files.find((file) => file.session_id === state.sessionId);
  if (!entry || !state.rows)
    return;
  try {
    entry.thumb = captureThumb(map.canvas);
    renderFileList();
  } catch (err) {}
}
function isRemoteOrigin() {
  return !(location.hostname === "localhost" || location.hostname === "127.0.0.1" || location.hostname === "" || location.protocol === "file:");
}
async function checkBackendAvailability() {
  const base = await apiBase();
  let ok = false;
  try {
    const r = await fetch(`${base}/api/health`, { cache: "no-store" });
    if (r.ok) {
      const b = await r.json().catch(() => null);
      if (b && b.status === "ok")
        ok = true;
    }
  } catch (e) {}
  const isRemote = isRemoteOrigin();
  const key = isRemote ? "toast.offlineStatic" : "toast.offline";
  return { ok, isRemote, key, base };
}
async function handleFile(file, options = {}) {
  if (state.busy)
    return;
  if (!file || !file.name.toLowerCase().endsWith(".spm")) {
    showToast(t("toast.notSpm"), "error");
    return;
  }
  const { ok: backendOk, key } = await checkBackendAvailability();
  if (!backendOk) {
    showToast(t(key) || t("toast.offline"), "error");
    return;
  }
  if (gallery && gallery.isOpen)
    gallery.close();
  resetApiBase();
  setBusy(true, "loading.upload");
  try {
    const result = await uploadSpm(file);
    applyUpload(result, options);
    setStatus("status.opened", { name: result.filename }, "ok");
    showToast(t("status.opened", { name: result.filename }), "success");
  } catch (error) {
    console.error(error);
    showToast(error.message, "error");
    setStatus("status.openFailed", null, "error");
  } finally {
    setBusy(false);
    el.fileInput.value = "";
  }
}
async function applyUpload(result, options = {}) {
  state.sessionId = result.session_id;
  state.filename = result.filename;
  state.channels = result.channels;
  state.labels = result.labels || {};
  state.units = result.units || {};
  state.geometryChannel = result.default_channel;
  state.overlayChannel = null;
  state.libraryId = result.library_id || null;
  state.annotations = result.annotations || [];
  state.libraryOwnerId = result.library ? result.library.owner_id : null;
  renderChannels();
  const heights = decodeFloat32(result.data.data_b64, result.data.rows, result.data.cols);
  await presentSurface({
    heights,
    colorValues: heights,
    rows: result.data.rows,
    cols: result.data.cols,
    gmin: result.data.min,
    gmax: result.data.max,
    cmin: result.data.min,
    cmax: result.data.max,
    unit: result.data.unit,
    scale: result.data.scale_nm_per_pixel
  });
  addFileToList(result, options.thumb);
  renderFileList();
  updateFileThumb();
  map.setAnnotations(state.annotations);
  surface.setAnnotations(state.annotations);
  updateAccountContext();
}
function addFileToList(result, thumb) {
  if (state.files.some((file) => file.session_id === result.session_id))
    return;
  state.files.unshift({
    session_id: result.session_id,
    filename: result.filename,
    channels: result.channels,
    labels: result.labels || {},
    units: result.units || {},
    rows: result.rows,
    cols: result.cols,
    thumb: thumb || null
  });
}
function renderFileList() {
  el.fileList.replaceChildren();
  if (!state.files.length) {
    const empty = document.createElement("li");
    empty.className = "empty-files";
    empty.textContent = t("files.empty");
    el.fileList.append(empty);
    return;
  }
  for (const file of state.files) {
    const item = document.createElement("li");
    item.classList.toggle("selected", file.session_id === state.sessionId);
    item.title = `${file.filename}
${file.rows}×${file.cols} px`;
    if (file.thumb) {
      const thumb = document.createElement("canvas");
      thumb.className = "file-thumb";
      thumb.width = 26;
      thumb.height = 26;
      thumb.getContext("2d").drawImage(file.thumb, 0, 0, 26, 26);
      item.append(thumb);
    }
    const name = document.createElement("span");
    name.className = "file-name";
    name.textContent = file.filename;
    item.append(name);
    item.addEventListener("click", () => activateFile(file.session_id));
    el.fileList.append(item);
  }
}
async function activateFile(id) {
  const file = state.files.find((entry) => entry.session_id === id);
  if (!file || state.busy)
    return;
  state.sessionId = id;
  state.filename = file.filename;
  state.channels = file.channels;
  state.labels = file.labels || {};
  state.units = file.units || {};
  state.geometryChannel = file.channels.includes("Height") ? "Height" : file.channels[0];
  state.overlayChannel = null;
  state.libraryId = null;
  state.annotations = [];
  state.libraryOwnerId = null;
  map.setAnnotations([]);
  surface.setAnnotations([]);
  updateAccountContext();
  renderChannels();
  renderFileList();
  await loadChannels();
}
var TOOL_BUTTONS = () => [
  ["cut", el.cutBtn],
  ["roughness", el.roughnessBtn],
  ["distance", el.distanceBtn],
  ["annotate", el.annotateBtn]
];
function syncToolButtons() {
  for (const [mode, button] of TOOL_BUTTONS()) {
    button.classList.toggle("active", state.mode === mode);
  }
  el.selectMode.hidden = state.mode !== "roughness";
  el.selectMode.querySelectorAll("button").forEach((button) => {
    button.classList.toggle("active", button.dataset.select === state.selectShape);
  });
}
function setHint(key) {
  state.hintKey = key;
  el.modeHint.textContent = t(key);
}
function setMode(mode) {
  if (!state.heights) {
    showToast(t("status.noFile"), "error");
    state.mode = null;
    syncToolButtons();
    return;
  }
  const next = state.mode === mode ? null : mode;
  state.mode = next;
  map.setMode(next === "roughness" ? "roughness" : next);
  map.setSelectShape(state.selectShape);
  if (next === "cut") {
    setHint("hint.cutA");
    setStatus("status.cutOn");
  } else if (next === "roughness") {
    setHint(state.selectShape === "lasso" ? "hint.lasso" : "hint.rect");
    setStatus("status.roughOn");
  } else if (next === "distance") {
    setHint("hint.distance");
    setStatus("status.distanceOn");
  } else if (next === "annotate") {
    setHint("hint.annotate");
    setStatus("status.annotateOn");
  } else {
    setHint("hint.toolsIdle");
    setStatus("status.modeOff");
  }
  syncToolButtons();
}
function onCutReady(line) {
  state.cutLine = line;
  surface.splitData(line);
  map.setPartVisibility(surface.part1Visible, surface.part2Visible);
  state.mode = null;
  syncToolButtons();
  setHint("hint.cutToggle");
  setStatus("status.cutDone", null, "ok");
  buildProfile(line);
}
var currentMark = null;
function openMarkDialog(mark) {
  if (!mark || !el.markDialog)
    return;
  currentMark = mark;
  const width = Number(mark.width) || 0;
  const height = Number(mark.height) || 0;
  const isArea = width > 0 && height > 0;
  const where = isArea ? t("marks.area", {
    w: formatValue(width),
    h: formatValue(height),
    col: formatValue(mark.col),
    row: formatValue(mark.row)
  }) : t("marks.point", { col: formatValue(mark.col), row: formatValue(mark.row) });
  el.markTitle.textContent = mark.title || t("marks.none");
  el.markMeta.textContent = [where, t("marks.by", { name: mark.author_name || "—" })].join(" · ");
  el.markBody.textContent = mark.body || t("marks.noBody");
  el.markBody.classList.toggle("is-empty", !mark.body);
  const user = account?.user;
  const canManage = Boolean(user && user.role === "teacher" && state.libraryId && (user.is_admin || mark.author_id === user.id || state.libraryOwnerId === user.id));
  if (el.markActions)
    el.markActions.hidden = !canManage;
  el.markDialog.hidden = false;
  el.markClose.focus();
}
function editCurrentMark() {
  if (!currentMark)
    return;
  el.markDialog.hidden = true;
  account?.openAnnotationEdit(currentMark);
}
async function deleteCurrentMark() {
  if (!currentMark)
    return;
  if (!window.confirm(t("marks.deleteConfirm", { title: currentMark.title || "" })))
    return;
  try {
    await account.api(`/api/annotations/${currentMark.id}`, { method: "DELETE" });
    state.annotations = state.annotations.filter((mark) => mark.id !== currentMark.id);
    map.setAnnotations(state.annotations);
    if (surface)
      surface.setAnnotations(state.annotations);
    account.setFile(annotationFile());
    account.render();
    el.markDialog.hidden = true;
    currentMark = null;
    showToast(t("marks.deleted"), "success");
  } catch (error) {
    showToast(error.message, "error");
  }
}
function onTogglePart(side) {
  surface.togglePart(side);
  map.setPartVisibility(surface.part1Visible, surface.part2Visible);
  const visible = side === 1 ? surface.part1Visible : surface.part2Visible;
  setStatus(visible ? "status.halfShown" : "status.halfHidden", { side }, "ok");
}
function resetCut() {
  if (surface)
    surface.resetCut();
  map.clearCut();
  state.cutLine = null;
  state.mode = null;
  el.stage.classList.remove("has-profile");
  profilePanel.clear();
  syncToolButtons();
  setHint("hint.toolsIdle");
  setStatus("status.cutReset");
}
function lengthLabel(nm, px) {
  return state.scale > 0 ? formatLength(nm) : `${formatValue(px)} ${t("unit.px")}`;
}
async function buildProfile(line) {
  if (!state.sessionId || !line)
    return;
  try {
    const payload = await requestProfile({
      session_id: state.sessionId,
      channel: state.geometryChannel,
      a: { col: line.a.col, row: line.a.row },
      b: { col: line.b.col, row: line.b.row }
    });
    profilePanel.show(payload);
    el.stage.classList.add("has-profile");
    setStatus("status.profile", { l: lengthLabel(payload.length_nm, payload.length_px), dz: `${formatValue(payload.dz)} ${payload.unit}`.trim() }, "ok");
  } catch (error) {
    showToast(error.message, "error");
    setStatus("status.profileFailed", null, "error");
  }
}
async function calculateRoughness(selection) {
  if (!state.sessionId)
    return;
  setBusy(true, "loading.rough");
  try {
    const payload = {
      session_id: state.sessionId,
      channel: state.geometryChannel
    };
    if (selection.polygon) {
      payload.polygon = selection.polygon;
    } else {
      const { rect } = selection;
      Object.assign(payload, { x1: rect.x1, y1: rect.y1, x2: rect.x2, y2: rect.y2 });
    }
    const result = await requestRoughness(payload);
    setRoughness(result.Ra, result.Rq, result.unit);
    renderParameters(result.parameters, "selection");
    setStatus("status.roughResult", { ra: result.Ra.toFixed(3), rq: result.Rq.toFixed(3), unit: result.unit }, "ok");
    el.modeHint.textContent = t("status.roughResult", {
      ra: result.Ra.toFixed(3),
      rq: result.Rq.toFixed(3),
      unit: result.unit
    });
    showToast(t("status.roughResult", { ra: result.Ra.toFixed(3), rq: result.Rq.toFixed(3), unit: result.unit }), "success");
  } catch (error) {
    showToast(error.message, "error");
  } finally {
    setBusy(false);
  }
}
async function measureDistance(pair) {
  if (!state.sessionId)
    return;
  try {
    const result = await requestDistance({
      session_id: state.sessionId,
      channel: state.geometryChannel,
      a: { col: pair.a.col, row: pair.a.row },
      b: { col: pair.b.col, row: pair.b.row }
    });
    map.setDistanceResult(result);
    setStatus("status.distance", {
      l: lengthLabel(result.lateral_nm, result.length_px),
      dz: `${formatValue(result.dz)} ${state.unit}`.trim(),
      slope: result.slope_deg.toFixed(1)
    }, "ok");
    showToast(t("status.distance", {
      l: lengthLabel(result.lateral_nm, result.length_px),
      dz: `${formatValue(result.dz)} ${state.unit}`.trim(),
      slope: result.slope_deg.toFixed(1)
    }), "success");
  } catch (error) {
    showToast(error.message, "error");
  }
}
var PROCESSING_LABELS = {
  plane: "proc.plane",
  flatten: "proc.align.flatten",
  median: "proc.median",
  smooth: "proc.smooth",
  gaussian: "proc.gaussian",
  highpass: "proc.highpass",
  clean: "proc.cleanApply",
  reset: "proc.reset",
  undo: "proc.undo"
};
async function applyProcessing(action, extra = {}) {
  if (!state.sessionId) {
    showToast(t("status.noFile"), "error");
    return;
  }
  setBusy(true, "loading.proc");
  try {
    const result = await requestProcessing({
      session_id: state.sessionId,
      channel: state.geometryChannel,
      action,
      size: 3,
      ...extra
    });
    const data = result.data;
    const heights = decodeFloat32(data.data_b64, data.rows, data.cols);
    await presentSurface({
      heights,
      colorValues: heights,
      rows: data.rows,
      cols: data.cols,
      gmin: data.min,
      gmax: data.max,
      cmin: data.min,
      cmax: data.max,
      unit: data.unit,
      scale: data.scale_nm_per_pixel
    });
    updateFileThumb();
    if (action === "plane") {
      setStatus("status.planeDone", { a: result.info.a?.toFixed(4) ?? "0", b: result.info.b?.toFixed(4) ?? "0" }, "ok");
    } else if (action === "flatten") {
      setStatusRaw(t("proc.flattenDone", { order: result.info.order ?? 1 }), "ok");
    } else if (action === "gaussian" || action === "highpass") {
      setStatusRaw(t(action === "gaussian" ? "proc.gaussDone" : "proc.highpassDone", {
        axis: extra.axis === "y" ? "Y" : "X",
        sigma: Number(result.info.sigma ?? extra.sigma ?? 0).toFixed(1)
      }), "ok");
    } else if (action === "clean") {
      setStatusRaw(t("proc.cleanDone", { n: Math.round(result.info.replaced ?? 0) }), "ok");
    } else if (action === "reset") {
      setStatus("status.original", null, "ok");
    } else if (action === "undo") {
      setStatus("status.undoDone", null, "ok");
    } else {
      setStatus("status.filterDone", { name: t(PROCESSING_LABELS[action] || "card.processing") }, "ok");
    }
  } catch (error) {
    showToast(error.message, "error");
    setStatus("status.processFail", null, "error");
  } finally {
    setBusy(false);
  }
}
function setView(view) {
  const next = ["3d", "2d", "split"].includes(view) ? view : "split";
  state.view = next;
  prefs.view = next;
  savePrefs();
  el.stage.dataset.view = next;
  el.viewSwitch.querySelectorAll("button").forEach((button) => {
    button.classList.toggle("active", button.dataset.view === next);
  });
  if (state.colorValues) {
    map.render();
    if (surface)
      surface.drawAxes();
  }
}
function drawHistogram() {
  const canvas = el.histogram;
  const context = canvas.getContext("2d");
  const width = canvas.width;
  const height = canvas.height;
  context.clearRect(0, 0, width, height);
  if (!state.colorValues)
    return;
  const bins = 96;
  const counts = new Uint32Array(bins);
  const lo = state.min;
  const hi = state.max;
  const span = hi - lo || 1;
  const step = Math.max(1, Math.floor(state.colorValues.length / 200000));
  for (let i = 0;i < state.colorValues.length; i += step) {
    const value = state.colorValues[i];
    if (!Number.isFinite(value))
      continue;
    const bin = Math.min(bins - 1, Math.max(0, Math.floor((value - lo) / span * bins)));
    counts[bin] += 1;
  }
  const maxCount = Math.max(1, ...counts);
  context.fillStyle = cssVar3("--accent", "#5ee9c6");
  for (let bin = 0;bin < bins; bin += 1) {
    const barHeight = counts[bin] / maxCount * (height - 6);
    context.fillRect(bin / bins * width, height - barHeight, width / bins - 1, barHeight);
  }
  const rangeLo = state.rangeMin !== null ? state.rangeMin : lo;
  const rangeHi = state.rangeMax !== null ? state.rangeMax : hi;
  for (const [value, color] of [
    [rangeLo, cssVar3("--warn", "#f5b759")],
    [rangeHi, cssVar3("--danger", "#f27d7d")]
  ]) {
    const x = (value - lo) / span * width;
    context.strokeStyle = color;
    context.lineWidth = 2;
    context.beginPath();
    context.moveTo(x, 0);
    context.lineTo(x, height);
    context.stroke();
  }
}
function syncColorSliders() {
  const span = state.max - state.min || 1;
  const lo = state.rangeMin !== null ? state.rangeMin : state.min;
  const hi = state.rangeMax !== null ? state.rangeMax : state.max;
  el.colorMin.value = String(Math.round((lo - state.min) / span * 1000));
  el.colorMax.value = String(Math.round((hi - state.min) / span * 1000));
  el.colorContrast.value = String(Math.round(state.contrast * 100));
  el.colorOffset.value = String(Math.round(state.offset * 100));
}
function openColorDialog() {
  if (!state.heights) {
    showToast(t("status.noFile"), "error");
    return;
  }
  syncColorSliders();
  drawHistogram();
  el.colorDialog.hidden = false;
}
function applyColorRange() {
  if (!state.colorValues)
    return;
  const span = state.max - state.min || 1;
  state.rangeMin = state.min + Number(el.colorMin.value) / 1000 * span;
  state.rangeMax = state.min + Number(el.colorMax.value) / 1000 * span;
  if (state.rangeMin >= state.rangeMax)
    state.rangeMax = state.rangeMin + span * 0.001;
  state.contrast = Number(el.colorContrast.value) / 100;
  state.offset = Number(el.colorOffset.value) / 100;
  applyColors();
  drawHistogram();
}
var helpArticleId = null;
function helpItems() {
  return helpFor(getLang()).groups.flatMap((group) => group.items);
}
function helpIndex(id) {
  const index = helpItems().findIndex((item) => item.id === id);
  return index < 0 ? 0 : index;
}
function showHelpArticle(id) {
  const items = helpItems();
  const index = helpIndex(id);
  const item = items[index];
  if (!item || !el.helpArticle)
    return;
  helpArticleId = item.id;
  el.helpArticle.replaceChildren();
  const title = document.createElement("h3");
  title.textContent = item.title;
  el.helpArticle.append(title);
  for (const text of item.body) {
    const paragraph = document.createElement("p");
    paragraph.textContent = text;
    el.helpArticle.append(paragraph);
  }
  el.helpNav?.querySelectorAll(".help-link").forEach((link) => {
    link.classList.toggle("active", link.dataset.help === item.id);
  });
  if (el.helpCount)
    el.helpCount.textContent = `${index + 1} / ${items.length}`;
  if (el.helpPrev)
    el.helpPrev.disabled = index === 0;
  if (el.helpNext)
    el.helpNext.disabled = index === items.length - 1;
  el.helpArticle.scrollTop = 0;
}
function renderHelp() {
  if (!el.helpNav || !el.helpArticle)
    return;
  const tree = helpFor(getLang());
  if (el.helpIntro)
    el.helpIntro.textContent = tree.intro;
  el.helpNav.replaceChildren();
  for (const group of tree.groups) {
    const box = document.createElement("div");
    box.className = "help-group";
    const head = document.createElement("div");
    head.className = "help-group-title";
    head.textContent = group.title;
    box.append(head);
    for (const item of group.items) {
      const link = document.createElement("button");
      link.type = "button";
      link.className = "help-link";
      link.dataset.help = item.id;
      link.textContent = item.title;
      link.addEventListener("click", () => showHelpArticle(item.id));
      box.append(link);
    }
    el.helpNav.append(box);
  }
  showHelpArticle(helpArticleId || tree.groups[0].items[0].id);
}
function stepHelp(delta) {
  const items = helpItems();
  const next = Math.min(items.length - 1, Math.max(0, helpIndex(helpArticleId) + delta));
  showHelpArticle(items[next].id);
}
function openHelp() {
  if (!el.helpDialog)
    return;
  el.helpDialog.hidden = false;
  renderHelp();
}
function hintKeyForMode() {
  if (state.cutLine)
    return "hint.cutToggle";
  if (state.mode === "cut")
    return "hint.cutA";
  if (state.mode === "roughness")
    return state.selectShape === "lasso" ? "hint.lasso" : "hint.rect";
  if (state.mode === "distance")
    return "hint.distance";
  return "hint.toolsIdle";
}
function applyLanguage(code) {
  prefs.lang = setLang(code);
  el.language.value = prefs.lang;
  savePrefs();
  applyStatic();
  document.title = t("app.title");
  renderHelp();
  if (offlineBannerKey && el.offlineBanner && !el.offlineBanner.hidden) {
    el.offlineBannerText.textContent = t(offlineBannerKey);
  }
  renderStatus();
  renderChannels();
  renderFileList();
  setHint(hintKeyForMode());
  profilePanel.setEmptyText(t("profile.empty"));
  profilePanel.refresh();
  updateInfo();
  if (state.files.length)
    gallery?.applyFilter();
  if (!el.commandPalette.hidden)
    renderCommands(el.commandInput.value);
  renderParameters(state.lastParams, state.paramsScope);
  if (account && account.user)
    account.render();
  if (libraryDialog?.isOpen)
    libraryDialog.render();
  el.gallerySearch.placeholder = t("gallery.search");
  el.commandInput.placeholder = t("command.placeholder");
}
function applyTheme(theme) {
  const value = theme === "light" ? "light" : "dark";
  prefs.theme = value;
  document.body.classList.toggle("dark-theme", value === "dark");
  document.body.classList.toggle("light-theme", value === "light");
  el.theme.value = value;
  if (surface) {
    if (surface)
      surface.setTheme(value === "dark");
    if (surface)
      surface.drawAxes();
  }
  if (map)
    map.render();
  if (profilePanel)
    profilePanel.refresh();
  if (!el.colorDialog.hidden)
    drawHistogram();
}
function node6(tag, className, text) {
  const element = document.createElement(tag);
  if (className)
    element.className = className;
  if (text !== undefined && text !== null)
    element.textContent = text;
  return element;
}
var taskScenario = null;
var taskStep = 0;
function handleTaskFile() {
  const file = el.taskFile?.files?.[0];
  if (!file)
    return;
  if (el.taskFile)
    el.taskFile.value = "";
  const reader = new FileReader;
  reader.onload = () => {
    try {
      taskScenario = JSON.parse(String(reader.result || "{}"));
      taskStep = 0;
      renderTask();
    } catch (e) {
      if (el.taskContent)
        el.taskContent.textContent = t("task.parseError");
    }
  };
  reader.readAsText(file);
}
function renderTask() {
  if (!el.taskContent)
    return;
  el.taskContent.replaceChildren();
  if (!taskScenario)
    return;
  const title = node6("h3", null, taskScenario.title || t("task.title"));
  el.taskContent.append(title);
  if (taskScenario.description)
    el.taskContent.append(node6("p", "muted", taskScenario.description));
  const steps = Array.isArray(taskScenario.steps) ? taskScenario.steps : [];
  const step = steps[taskStep];
  if (!step) {
    el.taskContent.append(node6("p", null, t("task.done")));
    return;
  }
  el.taskContent.append(node6("p", null, `${taskStep + 1}/${steps.length}: ${step.instruction || ""}`));
  const check = node6("button", "btn", t("task.check"));
  check.type = "button";
  check.addEventListener("click", () => checkTaskStep(step));
  el.taskContent.append(check);
  const result = node6("p", "muted", "");
  result.id = "task-result";
  el.taskContent.append(result);
  const next = node6("button", "btn ghost", t("task.next"));
  next.type = "button";
  next.addEventListener("click", () => {
    if (taskStep < steps.length - 1) {
      taskStep += 1;
      renderTask();
    }
  });
  el.taskContent.append(next);
}
function checkTaskStep(step) {
  const res = document.getElementById("task-result");
  if (!step || !step.check) {
    if (res)
      res.textContent = t("task.noCheck");
    return;
  }
  const c = step.check;
  const params = state.lastParams || {};
  const value = params[c.param];
  const expected = Number(c.expected);
  const tol = Number(c.tolerance || 0);
  if (!Number.isFinite(value)) {
    if (res)
      res.textContent = t("task.noData");
    return;
  }
  const ok = Math.abs(value - expected) <= tol;
  if (res)
    res.textContent = ok ? t("task.ok") + ` (${value.toFixed(3)} ≈ ${expected})` : t("task.fail") + ` (${value.toFixed(3)} vs ${expected}, ${t("task.tolerance", { tol })})`;
}
function isDark() {
  return document.body.classList.contains("dark-theme");
}
function savePrefs() {
  try {
    localStorage.setItem("afm-prefs", JSON.stringify(prefs));
  } catch (err) {}
}
function setLayoutVar(name, value) {
  document.documentElement.style.setProperty(name, `${Math.round(value)}px`);
}
function applyLayout() {
  setLayoutVar("--sidebar-w", prefs.sidebar);
  setLayoutVar("--inspector-w", prefs.inspector);
  el.stage.style.setProperty("--split", `${prefs.split}%`);
}
function resetLayout() {
  prefs.sidebar = DEFAULT_PREFS.sidebar;
  prefs.inspector = DEFAULT_PREFS.inspector;
  prefs.split = DEFAULT_PREFS.split;
  applyLayout();
  savePrefs();
  map.drawOverlay();
  if (surface)
    surface.drawAxes();
}
function applyLight() {
  const { azimuth, elevation, intensity, shadows } = prefs.light;
  el.lightAzimuth.value = String(azimuth);
  el.lightElevation.value = String(elevation);
  el.lightIntensity.value = String(intensity);
  el.lightShadows.checked = Boolean(shadows);
  el.lightAzimuthVal.textContent = `${azimuth}°`;
  el.lightElevationVal.textContent = `${elevation}°`;
  el.lightIntensityVal.textContent = intensity.toFixed(2);
  if (surface)
    surface.setLight(prefs.light);
}
function applyAxes(mode) {
  prefs.axes = ["off", "extent", "ticks"].includes(mode) ? mode : "extent";
  el.viewAxes.value = prefs.axes;
  el.btnAxes.classList.toggle("active", prefs.axes !== "off");
  if (surface)
    surface.setAxesMode(prefs.axes);
  setStatus("status.axes", { modeKey: prefs.axes });
}
function applyGrid(visible) {
  prefs.grid = Boolean(visible);
  el.viewGrid.checked = prefs.grid;
  if (surface)
    surface.setGridVisible(prefs.grid);
}
function applyDetail(value) {
  prefs.detail = Number(value) || 512;
  el.viewDetail.value = String(prefs.detail);
  savePrefs();
  if (!surface || !state.heights)
    return;
  if (surface)
    surface.setDetail(prefs.detail);
  surface.build(state.heights, state.rows, state.cols, state.gmin, state.gmax);
  surface.setZScale(prefs.zScale);
  surface.setAspect(prefs.aspect);
  applyColors();
  profilePanel.clear();
  el.stage.classList.remove("has-profile");
  state.cutLine = null;
  map.clearCut();
}
function applyZScale(value) {
  prefs.zScale = Math.max(0.2, Math.min(4, Number(value) || 1));
  el.viewZScale.value = String(prefs.zScale);
  el.viewZScaleVal.textContent = `${prefs.zScale.toFixed(1)}×`;
  savePrefs();
  if (surface)
    surface.setZScale(prefs.zScale);
}
function applyAspect(value) {
  prefs.aspect = Math.max(0.3, Math.min(2, Number(value) || 1));
  el.viewAspect.value = String(prefs.aspect);
  el.viewAspectVal.textContent = `${prefs.aspect.toFixed(2)}×`;
  savePrefs();
  if (surface)
    surface.setAspect(prefs.aspect);
}
var commandList = [];
var commandIndex = 0;
function commandItems() {
  return [
    { label: t("cmd.open"), hint: "Ctrl O", run: () => el.fileInput.click() },
    { label: t("cmd.folder"), run: openFolderPicker },
    { label: t("cmd.view3d"), run: () => setView("3d") },
    { label: t("cmd.view2d"), run: () => setView("2d") },
    { label: t("cmd.viewsplit"), run: () => setView("split") },
    { label: t("cmd.resetView"), hint: "R", run: resetView },
    { label: t("cmd.fly"), hint: "F", run: toggleFly },
    { label: t("cmd.screenshot"), run: takeScreenshot },
    { label: t("cmd.cut"), hint: "C", run: () => setMode("cut") },
    { label: t("cmd.roughness"), hint: "M", run: () => setMode("roughness") },
    { label: t("cmd.distance"), hint: "D", run: () => setMode("distance") },
    { label: t("cmd.annotate"), hint: "N", run: startAnnotation },
    { label: t("cmd.resetCut"), run: resetCut },
    { label: t("cmd.plane"), run: () => applyProcessing("plane") },
    { label: t("cmd.surface"), hint: "Ctrl+Shift+S", run: () => surfacePanel?.open("bearing") },
    { label: t("cmd.particles"), run: () => surfacePanel?.open("particles") },
    { label: t("cmd.median"), run: () => applyProcessing("median") },
    { label: t("cmd.smooth"), run: () => applyProcessing("smooth") },
    { label: t("cmd.original"), run: () => applyProcessing("reset") },
    { label: t("cmd.undo"), hint: "Ctrl Z", run: () => applyProcessing("undo") },
    { label: t("cmd.params"), run: runWholeParameters },
    { label: t("cmd.zoomReset"), hint: "0", run: () => map.resetZoom() },
    { label: t("cmd.save"), run: () => account?.saveCurrent() },
    { label: t("cmd.account"), run: () => account?.open("activity") },
    { label: t("cmd.workspaces"), run: () => account?._toggleWorkspaceMenu() },
    { label: t("cmd.activity"), run: () => account?.open("activity") },
    { label: t("cmd.library"), run: openLibrary },
    { label: t("cmd.analysis"), hint: "Ctrl+Shift+A", run: () => analysisPanel?.toggle() },
    { label: t("cmd.color"), run: openColorDialog },
    { label: t("cmd.settings"), run: () => {
      el.settingsDialog.hidden = false;
    } },
    { label: t("cmd.help"), hint: "?", run: openHelp },
    { label: t("docs.title"), run: () => {
      if (el.docsDialog)
        el.docsDialog.hidden = false;
    } },
    { label: t("cmd.theme"), run: () => applyTheme(isDark() ? "light" : "dark") },
    ...Object.keys(PALETTES).map((name) => ({
      label: t("cmd.palette", { name }),
      run: () => setCmap(name)
    }))
  ];
}
function renderCommands(query) {
  commandList = commandItems().filter((item) => !query || item.label.toLowerCase().includes(query.toLowerCase()));
  commandIndex = 0;
  el.commandList.replaceChildren();
  if (!commandList.length) {
    const empty = document.createElement("li");
    empty.className = "palette-empty";
    empty.textContent = t("command.empty");
    el.commandList.append(empty);
    return;
  }
  commandList.forEach((item, index) => {
    const row = document.createElement("li");
    row.className = `palette-item${index === 0 ? " active" : ""}`;
    row.dataset.index = String(index);
    const label = document.createElement("span");
    label.textContent = item.label;
    row.append(label);
    if (item.hint) {
      const hint = document.createElement("span");
      hint.className = "palette-hint";
      hint.textContent = item.hint;
      row.append(hint);
    }
    row.addEventListener("click", () => runCommand(index));
    el.commandList.append(row);
  });
}
function moveCommand(delta) {
  if (!commandList.length)
    return;
  commandIndex = (commandIndex + delta + commandList.length) % commandList.length;
  el.commandList.querySelectorAll(".palette-item").forEach((row, index) => {
    row.classList.toggle("active", index === commandIndex);
  });
  el.commandList.querySelectorAll(".palette-item")[commandIndex]?.scrollIntoView({ block: "nearest" });
}
function runCommand(index) {
  const item = commandList[index];
  if (!item)
    return;
  closeCommands();
  item.run();
}
function openCommands() {
  el.commandPalette.hidden = false;
  el.commandInput.value = "";
  renderCommands("");
  el.commandInput.focus();
}
function closeCommands() {
  el.commandPalette.hidden = true;
}
function resetView() {
  if (!surface)
    return;
  surface.resetView();
  setStatus("status.viewReset");
}
function toggleFly() {
  if (!surface)
    return;
  surface.setFly(!surface.isFlying);
}
function cycleAxes() {
  const modes = ["off", "extent", "ticks"];
  const next = modes[(modes.indexOf(prefs.axes) + 1) % modes.length];
  prefs.axes = next;
  applyAxes(next);
  savePrefs();
}
function takeScreenshot() {
  if (!surface) {
    showToast(t("status.noFile"), "error");
    return;
  }
  let shot = null;
  try {
    shot = surface.screenshotCanvas(2);
  } catch (error) {
    console.error(error);
  }
  if (!shot) {
    showToast(t("status.shotFailed"), "error");
    return;
  }
  let output = shot;
  if (state.view !== "3d" && state.rows) {
    const mapCanvas = el.mapCanvas;
    const overlay = el.mapOverlay;
    const background = isDark() ? "#0a0e13" : "#eef2f7";
    if (state.view === "2d") {
      output = document.createElement("canvas");
      output.width = mapCanvas.width;
      output.height = mapCanvas.height;
      const ctx = output.getContext("2d");
      ctx.fillStyle = background;
      ctx.fillRect(0, 0, output.width, output.height);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(mapCanvas, 0, 0);
      if (overlay.width)
        ctx.drawImage(overlay, 0, 0, output.width, output.height);
    } else {
      const mapHeight = Math.max(1, shot.height - 24);
      const mapWidth = Math.round(mapCanvas.width / Math.max(1, mapCanvas.height) * mapHeight);
      output = document.createElement("canvas");
      output.width = shot.width + mapWidth + 36;
      output.height = shot.height;
      const ctx = output.getContext("2d");
      ctx.fillStyle = background;
      ctx.fillRect(0, 0, output.width, output.height);
      ctx.drawImage(shot, 0, 0);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(mapCanvas, shot.width + 24, 12, mapWidth, mapHeight);
      if (overlay.width)
        ctx.drawImage(overlay, shot.width + 24, 12, mapWidth, mapHeight);
    }
  }
  try {
    const link = document.createElement("a");
    link.href = output.toDataURL("image/png");
    link.download = `${(state.filename || "afm").replace(/\.spm$/i, "")}-${state.view}.png`;
    link.click();
    setStatus("status.shotSaved", { name: link.download }, "ok");
  } catch (error) {
    console.error(error);
    showToast(t("status.shotFailed"), "error");
  }
}
function openFolderPicker() {
  el.folderInput.click();
}
function openLibrary() {
  if (!account?.user) {
    showToast(t("library.authRequired"), "error");
    account?.open("profile");
    return;
  }
  libraryDialog?.show();
}
async function openLibraryItem(item) {
  try {
    const result = await account.api(`/api/library/${item.id}/open`);
    applyUpload(result);
    libraryDialog?.close();
    account.close();
    setStatus("status.opened", { name: result.filename }, "ok");
    showToast(t("status.opened", { name: result.filename }), "success");
  } catch (error) {
    showToast(error.message, "error");
  }
}
function _openStarDB() {
  return new Promise((resolve, reject) => {
    if (!window.indexedDB) {
      reject(new Error("no idb"));
      return;
    }
    const req = indexedDB.open("starview", 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains("folders"))
        db.createObjectStore("folders");
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}
async function _saveFolderHandle(handle) {
  try {
    const db = await _openStarDB();
    const tx = db.transaction("folders", "readwrite");
    tx.objectStore("folders").put(handle, "last");
    await new Promise((res, rej) => {
      tx.oncomplete = res;
      tx.onerror = rej;
    });
  } catch (e) {}
}
async function _loadFolderHandle() {
  try {
    const db = await _openStarDB();
    const tx = db.transaction("folders", "readonly");
    const req = tx.objectStore("folders").get("last");
    return await new Promise((res, rej) => {
      req.onsuccess = () => res(req.result || null);
      req.onerror = rej;
    });
  } catch (e) {
    return null;
  }
}
async function _walkDirectory(handle, prefix = "") {
  const files = [];
  for await (const entry of handle.values()) {
    if (entry.kind === "file") {
      const f = await entry.getFile();
      const rel = prefix ? prefix + "/" + entry.name : entry.name;
      try {
        Object.defineProperty(f, "webkitRelativePath", { value: (handle.name ? handle.name + "/" : "") + rel });
      } catch (e) {}
      files.push(f);
    } else if (entry.kind === "directory") {
      const sub = prefix ? prefix + "/" + entry.name : entry.name;
      files.push(...await _walkDirectory(entry, sub));
    }
  }
  return files;
}
async function openFolderWithSave() {
  if (!window.showDirectoryPicker) {
    openFolderPicker();
    return;
  }
  try {
    const handle = await window.showDirectoryPicker();
    const files = await _walkDirectory(handle, "");
    await _saveFolderHandle(handle);
    if (files.length)
      gallery.show(files, handle.name || "folder");
    else
      showToast(t("gallery.empty"), "info");
  } catch (e) {
    if (e && e.name !== "AbortError")
      showToast(t("status.folderFailed"), "error");
  }
}
async function reopenSavedFolder() {
  const handle = await _loadFolderHandle();
  if (!handle) {
    showToast(t("status.noSavedFolder"), "info");
    return;
  }
  try {
    const perm = await handle.requestPermission({ mode: "read" });
    if (perm !== "granted") {
      showToast(t("status.noAccess"), "error");
      return;
    }
    const files = await _walkDirectory(handle, "");
    if (files.length)
      gallery.show(files, handle.name || "folder");
    else
      showToast(t("gallery.empty"), "info");
  } catch (e) {
    showToast(t("status.folderFailed"), "error");
  }
}
function folderName(files) {
  const relative = files[0]?.webkitRelativePath || "";
  return relative.split("/")[0] || "";
}
function handleFolderInput() {
  const files = Array.from(el.folderInput.files || []);
  el.folderInput.value = "";
  if (!files.length)
    return;
  gallery.show(files, folderName(files));
}
function bindEvents() {
  el.btnOpen.addEventListener("click", () => el.fileInput.click());
  el.emptyOpen.addEventListener("click", () => el.fileInput.click());
  for (const button of [el.btnFolder, el.emptyFolder, el.galleryPick]) {
    button.addEventListener("click", openFolderWithSave);
  }
  el.fileInput.addEventListener("change", () => {
    const file = el.fileInput.files && el.fileInput.files[0];
    if (file)
      handleFile(file);
  });
  el.folderInput.addEventListener("change", handleFolderInput);
  if (el.galleryReopen)
    el.galleryReopen.addEventListener("click", reopenSavedFolder);
  el.commandInput.addEventListener("input", () => renderCommands(el.commandInput.value));
  el.commandInput.addEventListener("keydown", (event) => {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      moveCommand(1);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      moveCommand(-1);
    } else if (event.key === "Enter") {
      event.preventDefault();
      runCommand(commandIndex);
    } else if (event.key === "Escape") {
      event.preventDefault();
      closeCommands();
    }
  });
  el.commandPalette.addEventListener("click", (event) => {
    if (event.target === el.commandPalette)
      closeCommands();
  });
  el.viewSwitch.addEventListener("click", (event) => {
    const button = event.target.closest("button[data-view]");
    if (button)
      setView(button.dataset.view);
  });
  el.btnResetView.addEventListener("click", resetView);
  el.btnFly.addEventListener("click", toggleFly);
  el.btnAxes.addEventListener("click", cycleAxes);
  el.btnScreenshot.addEventListener("click", takeScreenshot);
  el.cutBtn.addEventListener("click", () => setMode("cut"));
  el.roughnessBtn.addEventListener("click", () => setMode("roughness"));
  el.distanceBtn.addEventListener("click", () => setMode("distance"));
  el.btnResetCut.addEventListener("click", resetCut);
  el.selectMode.addEventListener("click", (event) => {
    const button = event.target.closest("button[data-select]");
    if (!button)
      return;
    state.selectShape = button.dataset.select;
    map.setSelectShape(state.selectShape);
    syncToolButtons();
    setHint(state.mode === "roughness" ? hintKeyForMode() : "hint.toolsIdle");
  });
  el.procAlignApply?.addEventListener("click", () => {
    const mode = el.procAlignMode?.value === "flatten" ? "flatten" : "plane";
    applyProcessing(mode, { order: Number(el.procOrder?.value || 1) });
  });
  el.procMedian.addEventListener("click", () => applyProcessing("median"));
  el.procSmooth.addEventListener("click", () => applyProcessing("smooth"));
  el.procReset.addEventListener("click", () => applyProcessing("reset"));
  el.procUndo.addEventListener("click", () => applyProcessing("undo"));
  el.procSigma?.addEventListener("input", () => {
    if (el.procSigmaVal)
      el.procSigmaVal.textContent = `${Number(el.procSigma.value).toFixed(1)} px`;
  });
  el.procClean?.addEventListener("input", () => {
    if (el.procCleanVal)
      el.procCleanVal.textContent = `${Number(el.procClean.value).toFixed(1)} σ`;
  });
  el.procGaussian?.addEventListener("click", () => applyProcessing("gaussian", {
    axis: el.procAxis?.value === "y" ? "y" : "x",
    sigma: Number(el.procSigma?.value || 1.5)
  }));
  el.procHighpass?.addEventListener("click", () => applyProcessing("highpass", {
    axis: el.procAxis?.value === "y" ? "y" : "x",
    sigma: Number(el.procSigma?.value || 1.5)
  }));
  el.procCleanApply?.addEventListener("click", () => applyProcessing("clean", { level: Number(el.procClean?.value || 3) }));
  const lightInputs = [
    [el.lightAzimuth, "azimuth"],
    [el.lightElevation, "elevation"],
    [el.lightIntensity, "intensity"]
  ];
  for (const [input, key] of lightInputs) {
    input.addEventListener("input", () => {
      prefs.light[key] = Number(input.value);
      applyLight();
      savePrefs();
    });
  }
  el.lightShadows.addEventListener("change", () => {
    prefs.light.shadows = el.lightShadows.checked;
    applyLight();
    savePrefs();
  });
  el.lightReset.addEventListener("click", () => {
    prefs.light = { ...DEFAULT_PREFS.light };
    applyLight();
    savePrefs();
    setStatus("status.filterDone", { name: t("light.reset") });
  });
  el.geometry.addEventListener("change", () => {
    state.geometryChannel = el.geometry.value;
    renderChannels();
    loadChannels();
  });
  el.overlay.addEventListener("change", () => {
    state.overlayChannel = el.overlay.value || null;
    loadChannels();
  });
  el.viewDetail.addEventListener("change", () => applyDetail(el.viewDetail.value));
  el.viewZScale.addEventListener("input", () => applyZScale(el.viewZScale.value));
  el.viewAspect.addEventListener("input", () => applyAspect(el.viewAspect.value));
  el.viewAxes.addEventListener("change", () => {
    prefs.axes = el.viewAxes.value;
    applyAxes(el.viewAxes.value);
    savePrefs();
  });
  el.viewGrid.addEventListener("change", () => {
    applyGrid(el.viewGrid.checked);
    savePrefs();
  });
  el.viewResetProps.addEventListener("click", () => {
    applyZScale(1);
    applyAspect(1);
    setStatus("status.viewReset");
  });
  el.btnZoomReset.addEventListener("click", () => map.resetZoom());
  el.btnZoomIn?.addEventListener("click", () => map.setZoom(map.zoom * 1.25));
  el.btnZoomOut?.addEventListener("click", () => map.setZoom(map.zoom / 1.25));
  el.paramsRun.addEventListener("click", runWholeParameters);
  el.metricParams.addEventListener("click", () => {
    setInspectorTab("data");
    setMobileTab("inspector");
    if (!state.lastParams && state.sessionId)
      runWholeParameters();
  });
  el.inspectorTabs.addEventListener("click", (event) => {
    const button = event.target.closest("button[data-itab]");
    if (button) {
      setInspectorTab(button.dataset.itab);
      setMobileTab("inspector");
    }
  });
  const mobileTabs = $("mobile-tabs");
  if (mobileTabs) {
    mobileTabs.addEventListener("click", (event) => {
      const button = event.target.closest("button[data-mtab]");
      if (button)
        setMobileTab(button.dataset.mtab);
    });
  }
  el.annotateBtn.addEventListener("click", () => startAnnotation());
  el.btnColor.addEventListener("click", openColorDialog);
  for (const input of [el.colorMin, el.colorMax, el.colorContrast, el.colorOffset]) {
    input.addEventListener("input", applyColorRange);
  }
  el.colorAuto.addEventListener("click", () => {
    if (!state.colorValues)
      return;
    const sorted = Array.from(state.colorValues).filter(Number.isFinite).sort((a, b) => a - b);
    state.rangeMin = sorted[Math.floor(sorted.length * 0.02)];
    state.rangeMax = sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.98))];
    state.contrast = 0;
    state.offset = 0;
    syncColorSliders();
    applyColors();
    drawHistogram();
    setStatus("status.filterDone", { name: "2–98%" }, "ok");
  });
  el.colorReset.addEventListener("click", () => {
    state.rangeMin = null;
    state.rangeMax = null;
    state.contrast = 0;
    state.offset = 0;
    syncColorSliders();
    applyColors();
    drawHistogram();
    setStatus("status.modeOff");
  });
  el.colorClose.addEventListener("click", () => {
    el.colorDialog.hidden = true;
  });
  el.btnSettings.addEventListener("click", () => {
    el.settingsDialog.hidden = false;
    if (el.settingsApiBase) {
      el.settingsApiBase.value = localStorage.getItem("starviewApiBase") || document.querySelector('meta[name="starview-api-base"]')?.content?.trim() || "";
    }
  });
  if (el.settingsApiSave) {
    el.settingsApiSave.addEventListener("click", () => {
      const value = (el.settingsApiBase?.value || "").trim().replace(/\/+$/, "");
      if (value)
        localStorage.setItem("starviewApiBase", value);
      else
        localStorage.removeItem("starviewApiBase");
      resetApiBase();
      showToast(t("settings.apiSaved"), "success");
    });
  }
  if (el.settingsApiTest) {
    el.settingsApiTest.addEventListener("click", async () => {
      const value = (el.settingsApiBase?.value || "").trim().replace(/\/+$/, "");
      const result = await checkApiBase(value);
      if (result.ok) {
        showToast(t("settings.apiOk", { version: result.version || "?", latency: result.latency }), "success");
      } else {
        showToast(t("settings.apiFail", { error: result.error }), "error");
      }
    });
  }
  if (el.settingsApiReset) {
    el.settingsApiReset.addEventListener("click", () => {
      localStorage.removeItem("starviewApiBase");
      if (el.settingsApiBase)
        el.settingsApiBase.value = "";
      resetApiBase();
      showToast(t("settings.apiResetDone"), "success");
    });
  }
  el.settingsClose.addEventListener("click", () => {
    el.settingsDialog.hidden = true;
  });
  for (const [headId, action] of [
    ["color-head-close", el.colorClose],
    ["settings-head-close", el.settingsClose],
    ["annotation-head-close", el.annotationCancel]
  ]) {
    $(headId)?.addEventListener("click", () => action?.click());
  }
  if (el.offlineBannerClose) {
    el.offlineBannerClose.addEventListener("click", hideOfflineBanner);
  }
  el.settingsResetLayout.addEventListener("click", resetLayout);
  el.btnLibrary?.addEventListener("click", openLibrary);
  el.markEdit?.addEventListener("click", editCurrentMark);
  el.markDelete?.addEventListener("click", deleteCurrentMark);
  el.btnHelp.addEventListener("click", openHelp);
  el.helpPrev?.addEventListener("click", () => stepHelp(-1));
  el.helpNext?.addEventListener("click", () => stepHelp(1));
  el.helpNav?.addEventListener("keydown", (event) => {
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp")
      return;
    const links = [...el.helpNav.querySelectorAll(".help-link")];
    const index = links.indexOf(document.activeElement);
    if (index < 0)
      return;
    event.preventDefault();
    const target = Math.min(links.length - 1, Math.max(0, index + (event.key === "ArrowDown" ? 1 : -1)));
    links[target].focus();
  });
  if (el.btnTask)
    el.btnTask.addEventListener("click", () => {
      account.setTab("assignments");
      account.open("assignments");
    });
  if (el.taskClose)
    el.taskClose.addEventListener("click", () => {
      if (el.taskDialog)
        el.taskDialog.hidden = true;
    });
  if (el.taskLoad)
    el.taskLoad.addEventListener("click", () => el.taskFile?.click());
  if (el.taskFile)
    el.taskFile.addEventListener("change", handleTaskFile);
  el.helpClose.addEventListener("click", () => {
    el.helpDialog.hidden = true;
  });
  el.markClose.addEventListener("click", () => {
    el.markDialog.hidden = true;
  });
  el.markDialog.addEventListener("click", (event) => {
    if (event.target === el.markDialog)
      el.markDialog.hidden = true;
  });
  if (el.btnDocs)
    el.btnDocs.addEventListener("click", () => {
      if (el.docsDialog)
        el.docsDialog.hidden = false;
    });
  if (el.docsClose)
    el.docsClose.addEventListener("click", () => {
      if (el.docsDialog)
        el.docsDialog.hidden = true;
    });
  document.querySelectorAll("[data-docstab]").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll("[data-docstab]").forEach((b) => b.classList.toggle("active", b === btn));
      document.querySelectorAll("#docs-body section").forEach((section) => {
        section.hidden = section.dataset.docs !== btn.dataset.docstab;
      });
    });
  });
  const firstDocsTab = document.querySelector("[data-docstab]");
  if (firstDocsTab)
    firstDocsTab.click();
  el.theme.addEventListener("change", () => {
    applyTheme(el.theme.value);
    savePrefs();
  });
  el.language.addEventListener("change", () => applyLanguage(el.language.value));
  el.galleryClose.addEventListener("click", () => gallery.close());
  el.galleryDialog.addEventListener("click", (event) => {
    if (event.target === el.galleryDialog)
      gallery.close();
  });
  for (const dialog of [el.colorDialog, el.settingsDialog, el.helpDialog, el.docsDialog, el.taskDialog]) {
    dialog.addEventListener("click", (event) => {
      if (event.target === dialog)
        dialog.hidden = true;
    });
  }
  document.addEventListener("keydown", (event) => {
    const inField = event.target instanceof Element && event.target.matches("input, select, textarea");
    const key = event.key.toLowerCase();
    const code = event.code;
    if ((event.ctrlKey || event.metaKey) && (key === "k" || code === "KeyK")) {
      event.preventDefault();
      if (el.commandPalette.hidden)
        openCommands();
      else
        closeCommands();
      return;
    }
    if (key === "escape" || code === "Escape") {
      el.colorDialog.hidden = true;
      el.settingsDialog.hidden = true;
      el.helpDialog.hidden = true;
      el.docsDialog.hidden = true;
      el.taskDialog.hidden = true;
      el.markDialog.hidden = true;
      libraryDialog?.close();
      account?.close();
      account?.closeAnnotationDialog();
      closeCommands();
      if (gallery)
        gallery.close();
      if (surface && surface.isFlying)
        surface.setFly(false);
      return;
    }
    if (inField)
      return;
    if ((event.ctrlKey || event.metaKey) && (key === "o" || code === "KeyO")) {
      event.preventDefault();
      el.fileInput.click();
      return;
    }
    if ((event.ctrlKey || event.metaKey) && (key === "z" || code === "KeyZ")) {
      event.preventDefault();
      applyProcessing("undo");
      return;
    }
    if ((event.ctrlKey || event.metaKey) && event.shiftKey && (key === "a" || code === "KeyA")) {
      event.preventDefault();
      analysisPanel?.toggle();
      return;
    }
    if ((event.ctrlKey || event.metaKey) && event.shiftKey && (key === "s" || code === "KeyS")) {
      event.preventDefault();
      surfacePanel?.open("bearing");
      return;
    }
    if (event.ctrlKey || event.metaKey || event.altKey)
      return;
    if (surface && surface.isFlying)
      return;
    if (key === "r" || code === "KeyR")
      resetView();
    if (key === "c" || code === "KeyC")
      setMode("cut");
    if (key === "m" || code === "KeyM")
      setMode("roughness");
    if (key === "d" || code === "KeyD")
      setMode("distance");
    if (key === "n" || code === "KeyN")
      startAnnotation();
    if (key === "f" || code === "KeyF")
      toggleFly();
    if (key === "1" || code === "Digit1")
      setView("3d");
    if (key === "2" || code === "Digit2")
      setView("2d");
    if (key === "3" || code === "Digit3")
      setView("split");
    if (key === "0" || code === "Digit0" || code === "Numpad0")
      map.resetZoom();
    if (key === "+" || key === "=" || code === "Equal" || code === "NumpadAdd")
      map.setZoom(map.zoom * 1.25);
    if (key === "-" || code === "Minus" || code === "NumpadSubtract")
      map.setZoom(map.zoom / 1.25);
  });
  window.addEventListener("resize", () => {
    map.drawOverlay();
    profilePanel.refresh();
    if (surface)
      surface.drawAxes();
  });
}
function bindMovableDialog(dialogEl) {
  if (!dialogEl)
    return;
  const header = dialogEl?.querySelector(".dialog-head");
  if (!header)
    return;
  const box = header.parentElement;
  if (!box)
    return;
  let dragging = false;
  let start = null;
  let origin = null;
  header.addEventListener("pointerdown", (event) => {
    if (event.button !== 0)
      return;
    const rect = dialogEl.getBoundingClientRect();
    start = { x: event.clientX, y: event.clientY };
    origin = { x: rect.left, y: rect.top, width: rect.width, height: rect.height };
    dragging = true;
    try {
      dialogEl.setPointerCapture(event.pointerId);
    } catch (e) {}
    event.preventDefault();
  });
  window.addEventListener("pointermove", (event) => {
    if (!dragging || !start || !origin)
      return;
    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;
    const left = origin.x + dx;
    const top = origin.y + dy;
    const maxX = Math.max(0, window.innerWidth - origin.width);
    const maxY = Math.max(0, window.innerHeight - origin.height);
    dialogEl.style.left = `${Math.max(0, Math.min(left, maxX))}px`;
    dialogEl.style.top = `${Math.max(0, Math.min(top, maxY))}px`;
    dialogEl.style.right = "auto";
    dialogEl.style.bottom = "auto";
    dialogEl.style.margin = "0";
    dialogEl.dataset.moved = "1";
  });
  window.addEventListener("pointerup", () => {
    dragging = false;
    start = null;
    origin = null;
  });
}
function bindResizers() {
  document.querySelectorAll(".resizer").forEach((handle) => {
    handle.addEventListener("pointerdown", (event) => {
      event.preventDefault();
      const target = handle.dataset.resize;
      const panel = target === "sidebar" ? el.sidebar : el.inspector;
      const startWidth = panel.getBoundingClientRect().width;
      const startX = event.clientX;
      handle.classList.add("dragging");
      try {
        handle.setPointerCapture(event.pointerId);
      } catch (err) {}
      const move = (moveEvent) => {
        const delta = moveEvent.clientX - startX;
        const width = Math.min(520, Math.max(168, target === "sidebar" ? startWidth + delta : startWidth - delta));
        if (target === "sidebar") {
          prefs.sidebar = width;
          setLayoutVar("--sidebar-w", width);
        } else {
          prefs.inspector = width;
          setLayoutVar("--inspector-w", width);
        }
        map.drawOverlay();
      };
      const up = () => {
        handle.classList.remove("dragging");
        window.removeEventListener("pointermove", move);
        window.removeEventListener("pointerup", up);
        savePrefs();
        map.drawOverlay();
        profilePanel.refresh();
        if (surface)
          surface.drawAxes();
      };
      window.addEventListener("pointermove", move);
      window.addEventListener("pointerup", up);
    });
    handle.addEventListener("dblclick", resetLayout);
  });
  const splitHandle = document.getElementById("split-resizer");
  if (splitHandle) {
    splitHandle.addEventListener("pointerdown", (event) => {
      if (state.view !== "split")
        return;
      event.preventDefault();
      const stageRect = el.stage.getBoundingClientRect();
      splitHandle.classList.add("dragging");
      try {
        splitHandle.setPointerCapture(event.pointerId);
      } catch (err) {}
      const move = (moveEvent) => {
        const percent = (moveEvent.clientX - stageRect.left) / Math.max(1, stageRect.width) * 100;
        prefs.split = Math.min(80, Math.max(20, percent));
        el.stage.style.setProperty("--split", `${prefs.split}%`);
        map.drawOverlay();
      };
      const up = () => {
        splitHandle.classList.remove("dragging");
        window.removeEventListener("pointermove", move);
        window.removeEventListener("pointerup", up);
        savePrefs();
        map.drawOverlay();
        if (surface)
          surface.drawAxes();
      };
      window.addEventListener("pointermove", move);
      window.addEventListener("pointerup", up);
    });
    splitHandle.addEventListener("dblclick", resetLayout);
  }
}
function bindDrop() {
  const stage = el.stage;
  let depth = 0;
  const isFileDrag = (event) => {
    const types = event.dataTransfer?.types;
    return Boolean(types && Array.from(types).includes("Files"));
  };
  const highlight = (on) => stage?.classList.toggle("is-dragover", on);
  document.addEventListener("dragenter", (event) => {
    if (!isFileDrag(event))
      return;
    depth += 1;
    highlight(true);
  });
  document.addEventListener("dragover", (event) => {
    if (isFileDrag(event))
      event.preventDefault();
  });
  document.addEventListener("dragleave", (event) => {
    if (!isFileDrag(event))
      return;
    depth = Math.max(0, depth - 1);
    if (!depth)
      highlight(false);
  });
  document.addEventListener("drop", (event) => {
    event.preventDefault();
    depth = 0;
    highlight(false);
    const files = Array.from(event.dataTransfer?.files || []);
    if (!files.length)
      return;
    if (files.length === 1) {
      handleFile(files[0]);
      return;
    }
    const spm = files.filter((file) => file.name.toLowerCase().endsWith(".spm"));
    if (!spm.length) {
      showToast(t("toast.notSpm"), "error");
      return;
    }
    gallery.show(spm, "");
  });
}
function setupDialogFocusTrap() {
  const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
  const openers = new WeakMap;
  const traps = new WeakSet;
  function focusables(dlg) {
    return [...dlg.querySelectorAll(FOCUSABLE)].filter((el) => {
      return el.getClientRects().length > 0 || el === document.activeElement;
    });
  }
  function onKeydown(event) {
    if (event.key !== "Tab")
      return;
    const dlg = event.currentTarget;
    const list = focusables(dlg);
    if (!list.length) {
      if (dlg.tabIndex < 0)
        dlg.tabIndex = -1;
      event.preventDefault();
      dlg.focus();
      return;
    }
    const first = list[0];
    const last = list[list.length - 1];
    if (event.shiftKey) {
      if (document.activeElement === first || !dlg.contains(document.activeElement)) {
        event.preventDefault();
        last.focus();
      }
    } else {
      if (document.activeElement === last || !dlg.contains(document.activeElement)) {
        event.preventDefault();
        first.focus();
      }
    }
  }
  const observer = new MutationObserver((mutations) => {
    for (const m of mutations) {
      if (m.type !== "attributes" || m.attributeName !== "hidden")
        continue;
      const dlg = m.target;
      if (!dlg || typeof dlg.matches !== "function" || !dlg.matches('[role="dialog"]'))
        continue;
      if (dlg.hidden) {
        const opener = openers.get(dlg);
        if (opener && document.contains(opener)) {
          try {
            opener.focus();
          } catch (e) {}
        }
        openers.delete(dlg);
        if (traps.has(dlg)) {
          dlg.removeEventListener("keydown", onKeydown);
          traps.delete(dlg);
        }
      } else {
        const active = document.activeElement;
        if (active && !dlg.contains(active))
          openers.set(dlg, active);
        if (!traps.has(dlg)) {
          dlg.addEventListener("keydown", onKeydown);
          traps.add(dlg);
        }
        requestAnimationFrame(() => {
          const list = focusables(dlg);
          if (list.length)
            list[0].focus();
          else {
            if (dlg.tabIndex < 0)
              dlg.tabIndex = -1;
            dlg.focus();
          }
        });
      }
    }
  });
  document.querySelectorAll('[role="dialog"]').forEach((dlg) => {
    observer.observe(dlg, { attributes: true, attributeFilter: ["hidden"] });
  });
}
async function boot() {
  profilePanel = new ProfilePanel({
    panel: el.profilePanel,
    canvas: el.profileCanvas,
    metricsEl: el.profileMetrics,
    closeEl: el.profileClose,
    emptyText: t("profile.empty"),
    onClose: () => el.stage.classList.remove("has-profile")
  });
  map = new MapView(el.mapCanvas, el.mapOverlay, el.mapEmpty, el.mapWrap);
  map.onRoughness = calculateRoughness;
  map.onCut = onCutReady;
  map.onCutCleared = () => {
    if (surface)
      surface.resetCut();
    map.setPartVisibility(true, true);
    state.cutLine = null;
    profilePanel.clear();
    el.stage.classList.remove("has-profile");
  };
  map.onDistance = measureDistance;
  map.onAnnotate = (selection) => {
    state.mode = null;
    syncToolButtons();
    setHint("hint.toolsIdle");
    if (selection?.rect) {
      const { x1, y1, x2, y2 } = selection.rect;
      account?.openAnnotationDialog({
        col: (x1 + x2) / 2,
        row: (y1 + y2) / 2,
        width: x2 - x1,
        height: y2 - y1
      });
      return;
    }
    account?.openAnnotationDialog(selection);
  };
  map.onAnnotationClick = openMarkDialog;
  map.onTogglePart = onTogglePart;
  map.onReset = () => {
    resetCut();
    setHint("hint.toolsIdle");
    setStatus("status.cutReset");
  };
  map.onHint = (kind) => {
    if (kind === "cutB")
      setHint("hint.cutPickB");
    else if (kind === "distanceSecond")
      setHint("hint.distance");
    else
      setHint("hint.small");
  };
  gallery = new Gallery({
    dialog: el.galleryDialog,
    grid: el.galleryGrid,
    emptyEl: el.galleryEmpty,
    countEl: el.galleryCount,
    titleEl: el.galleryTitle,
    searchEl: el.gallerySearch,
    sortEl: el.gallerySort,
    progressEl: el.galleryProgress,
    onOpen: (file) => {
      const thumb = gallery.thumbCanvas(file.name, 30);
      gallery.close();
      handleFile(file, { thumb });
    },
    getColorFn: () => (value, lo, hi) => sampleColor(palette(state.cmap), value, lo, hi)
  });
  account = new Account({
    elements: {
      button: el.btnAccount,
      workspaceBar: el.workspaceBar,
      workspaceCurrent: el.workspaceCurrent,
      workspaceMenu: el.workspaceMenu,
      avatar: el.accountAvatar,
      name: el.accountName,
      dialog: el.accountDialog,
      tabs: el.cabinetTabs,
      body: el.cabinetBody,
      close: el.accountClose,
      saveLibrary: el.saveLibraryBtn,
      annotationDialog: el.annotationDialog,
      annotationPoint: el.annotationPoint,
      annotationTitle: el.annotationTitle,
      annotationBody: el.annotationBody,
      annotationSave: el.annotationSave,
      annotationCancel: el.annotationCancel
    },
    callbacks: {
      toast: showToast,
      onTasks: (tasks) => {
        if (!el.btnTask)
          return;
        el.btnTask.hidden = tasks.length === 0;
        el.btnTask.title = tasks.length ? `${t("app.task")} · ${tasks.length}` : t("app.task");
      },
      onTaskScenario: () => {
        if (el.taskDialog)
          el.taskDialog.hidden = false;
      },
      cmap: () => state.cmap,
      getFile: () => ({ sessionId: state.sessionId, filename: state.filename, libraryId: state.libraryId }),
      onWorkspace: (workspace) => {
        document.body.dataset.workspaceKind = workspace?.kind || "personal";
      },
      onAuthChange: (user) => {
        state.user = user;
        updateAccountContext();
        if (!user)
          libraryDialog?.close();
      },
      onOpenLibrary: (item) => openLibraryItem(item),
      onRequestAnnotate: () => startAnnotation(),
      onStartAnnotate: () => startAnnotation(),
      onAnnotationAdded: (mark) => {
        state.annotations = [...state.annotations, mark];
        map.setAnnotations(state.annotations);
        surface.setAnnotations(state.annotations);
        account.setFile(annotationFile());
        account.render();
      },
      onAnnotationUpdated: (mark) => {
        state.annotations = state.annotations.map((entry) => entry.id === mark.id ? mark : entry);
        map.setAnnotations(state.annotations);
        surface.setAnnotations(state.annotations);
        account.setFile(annotationFile());
        account.render();
      },
      onAnnotationRemoved: (id) => {
        state.annotations = state.annotations.filter((mark) => mark.id !== id);
        map.setAnnotations(state.annotations);
        surface.setAnnotations(state.annotations);
        account.setFile(annotationFile());
        account.render();
        if (libraryDialog?.isOpen)
          libraryDialog.load();
      }
    }
  });
  libraryDialog = new LibraryDialog({
    dialog: el.libraryDialog,
    grid: el.libraryGrid,
    empty: el.libraryEmpty,
    count: el.libraryCount,
    search: el.librarySearch,
    sort: el.librarySort,
    addBtn: el.libraryAdd,
    localBtn: el.libraryLocal,
    folderBtn: el.librarySaveFolder,
    folderInput: el.libraryFolderInput,
    foldersEl: el.libraryFolders,
    foldersList: el.libraryFoldersList,
    foldersCount: el.libraryFoldersCount,
    crumbsEl: el.libraryCrumbs,
    barEl: el.libraryBar,
    closeBtn: el.libraryClose,
    input: el.libraryInput,
    status: el.libraryStatus,
    request: (path, options) => account.api(path, options),
    onOpen: (item) => openLibraryItem(item),
    onLocal: openFolderWithSave,
    toast: showToast,
    getColor: () => palette(state.cmap)
  });
  analysisPanel = new AnalysisPanel({
    dialog: el.analysisDialog,
    closeBtn: el.analysisClose,
    heightSelect: el.analysisHeight,
    secondSelect: el.analysisSecond,
    runBtn: el.analysisRun,
    exportBtn: el.analysisExport,
    geoBtn: el.analysisGeo,
    deleteBtn: el.analysisDelete,
    undoBtn: el.analysisUndo,
    spinner: el.analysisSpinner,
    body: el.analysisBody,
    status: el.analysisStatus,
    request: (path, options) => account.api(path, options),
    getContext: () => ({
      sessionId: state.sessionId,
      channels: state.channels,
      labels: state.labels,
      height: state.geometryChannel,
      second: pickSecondChannel(state.channels, state.geometryChannel)
    }),
    onPoints: (points) => {
      map.setMarkers(points);
      surface?.setMarkers(points);
    },
    onCells: (cells) => map.setCells(cells),
    onSelect: (index) => map.setSelectedCell(index),
    toast: showToast
  });
  map.onMarkerClick = (mark, index) => {
    analysisPanel.selectPoint?.(index);
    map.setSelectedMarker(index);
    const value = Number.isFinite(mark?.value) ? ` · ${mark.value}` : "";
    showToast(`${index + 1}. ${mark?.label || ""}${value}`.trim());
  };
  analysisPanel.onPointSelect = (index) => {
    map.setSelectedMarker(index);
    surface?.setSelectedMarker(index);
  };
  surfacePanel = new SurfaceAnalysisPanel({
    dialog: el.surfaceDialog,
    closeBtn: el.surfaceClose,
    tabsEl: el.surfaceTabs,
    controlsEl: el.surfaceControls,
    bodyEl: el.surfaceBody,
    statusEl: el.surfaceStatus,
    spinner: el.surfaceSpinner,
    exportBtn: el.surfaceExport,
    request: (path, options) => account.api(path, options),
    getContext: () => ({
      sessionId: state.sessionId,
      channel: state.geometryChannel,
      labels: state.labels
    }),
    toast: showToast,
    onChange: (open) => el.surfaceBtn?.classList.toggle("active", open)
  });
  el.surfaceBtn?.addEventListener("click", () => surfacePanel.open("bearing"));
  bindMovableDialog($("surface-dialog"));
  map.onCellPick = (index) => analysisPanel.selectCell(index);
  el.btnAnalysis?.addEventListener("click", () => analysisPanel.toggle());
  el.cellsBtn?.addEventListener("click", () => {
    analysisPanel.open();
  });
  bindMovableDialog($("analysis-dialog"));
  bindMovableDialog($("gallery-dialog"));
  bindMovableDialog($("library-dialog"));
  bindMovableDialog($("color-dialog"));
  bindMovableDialog($("settings-dialog"));
  bindMovableDialog($("help-dialog"));
  bindMovableDialog($("docs-dialog"));
  bindMovableDialog($("account-dialog"));
  bindMovableDialog($("task-dialog"));
  if (el.commandPalette)
    bindMovableDialog(el.commandPalette);
  bindMovableDialog($("gallery-dialog"));
  bindMovableDialog($("library-dialog"));
  bindMovableDialog($("color-dialog"));
  bindMovableDialog($("settings-dialog"));
  bindMovableDialog($("help-dialog"));
  bindMovableDialog($("docs-dialog"));
  bindMovableDialog($("account-dialog"));
  bindMovableDialog($("task-dialog"));
  bindMovableDialog($("command-palette"));
  bindMovableDialog($("loading-overlay"));
  bindMovableDialog($("offline-banner"));
  applyStatic();
  renderPalettes();
  renderChannels();
  renderFileList();
  syncToolButtons();
  setView(state.view);
  setupDialogFocusTrap();
  bindEvents();
  bindResizers();
  bindDrop();
  setHint("hint.toolsIdle");
  setInspectorTab("view");
  await account.init();
  state.user = account.user;
  updateAccountContext();
  const { ok: backendOk, key } = await checkBackendAvailability();
  if (backendOk) {
    setStatus("status.readyHint", null, "ok");
    if (el.offlineBanner)
      el.offlineBanner.hidden = true;
  } else if (isRemoteOrigin()) {
    setStatus("status.readyHint", null, "idle");
  } else {
    setStatus(key, null, "error");
    showToast(t(key) || t("toast.offline"), "error");
  }
}
boot();
