/*
 * Локализация текста, который приходит с сервера.
 *
 * Сервер собирает разбор клетки, правила, значения и подсказки по-русски.
 * Здесь эти строки переводятся на текущий язык: точные фразы берутся из
 * словаря, строки с числами — по шаблонам. Клиент не показывает готовый
 * русский абзац: длинное описание и связный отчёт для be/en собираются
 * заново из чисел и состояния клетки.
 */

import { getLang } from "./i18n.js";

const BE = 0;
const EN = 1;

/** Точные фразы: русская строка → [белорусская, английская]. */
const PHRASES = {
  // Разделы и подписи отчёта
  "Морфология": ["Марфалогія", "Morphology"],
  "Ядро и тело": ["Ядро і цела", "Nucleus and body"],
  "Цитоскелет": ["Цытаскелет", "Cytoskeleton"],
  "Адгезия к подложке": ["Адгезія да падкладкі", "Adhesion to the substrate"],
  "Второй канал": ["Другі канал", "Second channel"],
  "Окружение": ["Асяроддзе", "Environment"],
  "Состояние": ["Стан", "State"],
  "Площадь": ["Плошча", "Area"],
  "Оси": ["Восі", "Axes"],
  "Форма": ["Форма", "Shape"],
  "Высота": ["Вышыня", "Height"],
  "Объём": ["Аб'ём", "Volume"],
  "Ядро": ["Ядро", "Nucleus"],
  "Высота ядра": ["Вышыня ядра", "Nucleus height"],
  "Тело": ["Цела", "Body"],
  "Распластанность": ["Распластанасць", "Spreading"],
  "Когерентность": ["Кагерэнтнасць", "Coherence"],
  "Направление": ["Кірунак", "Direction"],
  "Канал": ["Канал", "Channel"],
  "Средняя адгезия": ["Сярэдняя адгезія", "Mean adhesion"],
  "Вывод": ["Выснова", "Conclusion"],
  "Среднее значение": ["Сярэдняе значэнне", "Mean value"],
  "Роль": ["Роля", "Role"],
  "Слой": ["Слой", "Layer"],
  "Клеток в кадре": ["Клетак у кадры", "Cells in frame"],
  "Статус": ["Статус", "Status"],
  "Индекс жизнеспособности": ["Індэкс жыццяздольнасці", "Viability index"],
  "Уверенность типа": ["Упэўненасць тыпу", "Type confidence"],
  "Клетка": ["Клетка", "Cell"],
  "Живая/мёртвая": ["Жывая/мёртвая", "Alive/dead"],
  "Уверенность": ["Упэўненасць", "Confidence"],
  "не найдена": ["не знойдзена", "not found"],

  // Состояние, слой, тип
  "живая": ["жывая", "alive"],
  "мёртвая": ["мёртвая", "dead"],
  "мёртвая или повреждённая": ["мёртвая або пашкоджаная", "dead or damaged"],
  "монослой": ["манапласт", "monolayer"],
  "изолированные клетки": ["ізаляваныя клеткі", "isolated cells"],
  "изолированная клетка": ["ізаляваная клетка", "isolated cell"],
  "в монослое без прямого контакта": ["у манапласце без прамога кантакту", "in a monolayer without direct contact"],
  "клетка не определена": ["клетка не вызначана", "cell type unknown"],
  "Эритроцит": ["Эрытрацыт", "Erythrocyte"],
  "Тромбоцит": ["Трамбацыт", "Platelet"],
  "Лимфоцит": ["Лімфацыт", "Lymphocyte"],
  "Фибробласт": ["Фібрабласт", "Fibroblast"],
  "Эндотелиальная клетка": ["Эндатэліяльная клетка", "Endothelial cell"],
  "Макрофаг": ["Макрафаг", "Macrophage"],
  "Клетка не определена": ["Клетка не вызначана", "Cell type unknown"],

  // Правила классификации
  "клетка в плотном монослое — полигональная упаковка": [
    "клетка ў шчыльным манапласце — поліганальная ўпакоўка",
    "cell in a dense monolayer — polygonal packing",
  ],
  "волокна вытянуты вдоль контактов": [
    "валакны выцягнуты ўздоўж кантактаў",
    "fibres are stretched along the contacts",
  ],
  "низкий эксцентриситет, цельный круглый контур": [
    "нізкі эксцэнтрысітэт, цэльны круглы контур",
    "low eccentricity, solid round contour",
  ],
  "внутри есть впадина — двувогнутая форма": [
    "унутры ёсць упадзіна — двувогнутая форма",
    "a dip inside — biconcave shape",
  ],
  "вытянутая форма / неровный контур с выпячиваниями": [
    "выцягнутая форма / няроўны контур з выпінаннямі",
    "elongated shape / uneven contour with protrusions",
  ],
  "волокна цитоскелета параллельны — миграционный фенотип": [
    "валакны цытаскелета паралельныя — міграцыйны фенатып",
    "cytoskeleton fibres are parallel — migratory phenotype",
  ],
  "крупная полигональная клетка с ровной мембраной": [
    "буйная поліганальная клетка з роўнай мембранай",
    "large polygonal cell with a smooth membrane",
  ],
  "умеренная упорядоченность волокон": [
    "умераная ўпарадкаванасць валакнаў",
    "moderate fibre order",
  ],
  "округлая небольшая клетка, волокна без выраженного порядка": [
    "круглая невялікая клетка, валакны без выяўленага парадку",
    "small round cell, fibres without clear order",
  ],
  "признаки не совпали ни с одним профилем": [
    "прыкметы не супалі ні з адным профілем",
    "features matched no profile",
  ],
  "контур мембраны гладкий": ["контур мембраны гладкі", "membrane contour is smooth"],
  "контур мембраны сильно изрезан": [
    "контур мембраны моцна зубчасты",
    "membrane contour is strongly jagged",
  ],
  "адгезия в норме": ["адгезія ў норме", "adhesion is normal"],
  "низкая адгезия — клетка слабо прикреплена": [
    "нізкая адгезія — клетка слаба прымацавана",
    "low adhesion — the cell is weakly attached",
  ],
  "клетка прочно прикреплена": ["клетка трывала прымацавана", "the cell is firmly attached"],
  "слабое прикрепление или начало открепления": [
    "слабое прымацаванне або пачатак адмацавання",
    "weak attachment or early detachment",
  ],
  "уточняет край тела на плоских участках": [
    "удакладняе край цела на плоскіх участках",
    "refines the body edge on flat areas",
  ],

  // Особенности клетки
  "округлая, ровный контур": ["круглая, роўны контур", "round, smooth contour"],
  "контур неровный, есть впадины": ["контур няроўны, ёсць упадзіны", "uneven contour with dips"],
  "в теле есть впадина — скорее ядро и тонкие края": [
    "у целе ёсць упадзіна — хутчэй ядро і тонкія краі",
    "a dip in the body — likely the nucleus and thin edges",
  ],
  "хорошая адгезия к подложке": ["добрая адгезія да падкладкі", "good adhesion to the substrate"],
  "слабая адгезия к подложке": ["слабая адгезія да падкладкі", "weak adhesion to the substrate"],
  "признаки повреждения мембраны": ["прыкметы пашкоджання мембраны", "signs of membrane damage"],

  // Точки на скане
  "Пик высоты": ["Пік вышыні", "Height peak"],
  "Впадина": ["Упадзіна", "Pit"],
  "Максимум адгезии": ["Максімум адгезіі", "Adhesion maximum"],
  "Пучок волокон": ["Пучок валакнаў", "Fibre bundle"],
  "Везикула / выступ": ["Везыкула / выступ", "Vesicle / protrusion"],
  "Пора / впадина": ["Пора / упадзіна", "Pore / pit"],
  "Кончик филоподии": ["Кончык філаподіі", "Filopodium tip"],

  // Ссылки на статьи
  "обзор: форма, мембрана и жёсткость эритроцита по данным АСМ": [
    "агляд: форма, мембрана і жорсткасць эрытрацыта па даных АСМ",
    "review: shape, membrane and stiffness of an erythrocyte from AFM data",
  ],
  "обзор: активация, распластывание и цитоскелет тромбоцита": [
    "агляд: актывацыя, распластанне і цытаскелет трамбацыта",
    "review: activation, spreading and cytoskeleton of a platelet",
  ],
  "упругие свойства лимфоцита по данным АСМ": [
    "пругкія ўласцівасці лімфацыта па даных АСМ",
    "elastic properties of a lymphocyte from AFM data",
  ],
  "обзор: ламеллы, распластывание и движение фибробласта": [
    "агляд: ламелы, распластанне і рух фібрабласта",
    "review: lamellae, spreading and movement of a fibroblast",
  ],
  "обзор механобиологии эндотелиальной клетки": [
    "агляд механабіялогіі эндатэліяльнай клеткі",
    "review of endothelial cell mechanobiology",
  ],
  "мембрана и подосомы макрофага по данным АСМ": [
    "мембрана і падосомы макрафага па даных АСМ",
    "membrane and podosomes of a macrophage from AFM data",
  ],
  "обзор: как АСМ измеряет форму и механику клеток": [
    "агляд: як АСМ вымярае форму і механіку клетак",
    "review: how AFM measures cell shape and mechanics",
  ],

  // Частые ошибки сервера
  "Не удалось выполнить запрос": ["Не ўдалося выканаць запыт", "The request failed"],
};

/** Строки с числами: шаблон → сборка фразы на текущем языке. */
const PATTERNS = [
  [/^(.+) мкм², периметр (.+) мкм$/, (m, be) =>
    be ? `${m[1]} мкм², перыметр ${m[2]} мкм` : `${m[1]} µm², perimeter ${m[2]} µm`],
  [/^(.+) × (.+) мкм, удлинение (.+)$/, (m, be) =>
    be ? `${m[1]} × ${m[2]} мкм, выцягнутасць ${m[3]}` : `${m[1]} × ${m[2]} µm, elongation ${m[3]}`],
  [/^округлость (.+), цельность (.+)$/, (m, be) =>
    be ? `кругласць ${m[1]}, цэльнасць ${m[2]}` : `roundness ${m[1]}, solidity ${m[2]}`],
  [/^средняя (.+), пик (.+)$/, (m, be) =>
    be ? `сярэдняя ${m[1]}, пік ${m[2]}` : `mean ${m[1]}, peak ${m[2]}`],
  [/^(.+) мкм², диаметр (.+) мкм$/, (m, be) =>
    be ? `${m[1]} мкм², дыяметр ${m[2]} мкм` : `${m[1]} µm², diameter ${m[2]} µm`],
  [/^(.+) мкм², высота краёв (.+)$/, (m, be) =>
    be ? `${m[1]} мкм², вышыня краёў ${m[2]}` : `${m[1]} µm², edge height ${m[2]}`],
  [/^тело в (.+) раза больше ядра, ядро (.+) % площади$/, (m, be) =>
    be
      ? `цела ў ${m[1]} раза большае за ядро, ядро займае ${m[2]} % плошчы`
      : `body is ${m[1]} times larger than the nucleus, nucleus takes ${m[2]} % of the area`],
  [/^клетка компактная, ядро (.+) % площади$/, (m, be) =>
    be ? `клетка кампактная, ядро займае ${m[1]} % плошчы` : `compact cell, nucleus takes ${m[1]} % of the area`],
  [/^(.+), параллельных участков (.+) %$/, (m, be) =>
    be ? `${m[1]}, паралельных участкаў ${m[2]} %` : `${m[1]}, parallel regions ${m[2]} %`],
  [/^(\d+)° — пучки идут согласованно$/, (m, be) =>
    be ? `${m[1]}° — пучкі ідуць згодна` : `${m[1]}° — fibres run in one direction`],
  [/^(.+) отн\. ед\.$/, (m, be) =>
    be ? `${m[1]} адн. адз.` : `${m[1]} a.u.`],
  [/^(\d+), (монослой|изолированные клетки)$/, (m, be) => {
    const word = m[2] === "монослой" ? (be ? "манапласт" : "monolayer")
      : (be ? "ізаляваныя клеткі" : "isolated cells");
    return `${m[1]}, ${word}`;
  }],
  [/^в монослое, контакт с (\d+) соседями$/, (m, be) =>
    be ? `у манапласце, кантакт з ${m[1]} суседзямі` : `in a monolayer, contact with ${m[1]} neighbours`],
  [/^вытянутая форма, ось (.+) : 1$/, (m, be) =>
    be ? `выцягнутая форма, вось ${m[1]} : 1` : `elongated shape, axis ${m[1]} : 1`],
  [/^тонких выпячиваний по краю: (\d+) \(филоподии\)$/, (m, be) =>
    be ? `тонкіх выпінанняў па краі: ${m[1]} (філаподіі)`
      : `thin protrusions on the edge: ${m[1]} (filopodia)`],
  [/^волокна частично упорядочены \((.+)\)$/, (m, be) =>
    be ? `валакны часткова ўпарадкаваны (${m[1]})` : `fibres partly ordered (${m[1]})`],
  [/^компактная: ядро занимает (\d+) % площади$/, (m, be) =>
    be ? `кампактная: ядро займае ${m[1]} % плошчы` : `compact: the nucleus takes ${m[1]} % of the area`],
  [/^распластана по подложке: тело в (.+) раза больше ядра \((\d+) % площади\)$/, (m, be) =>
    be
      ? `распластавана па падкладцы: цела ў ${m[1]} раза большае за ядро (${m[2]} % плошчы)`
      : `spread on the substrate: the body is ${m[1]} times larger than the nucleus (${m[2]} % of the area)`],
  [/^параллельные пучки волокон под (\d+)° \(когерентность (.+)\)$/, (m, be) =>
    be
      ? `паралельныя пучкі валакнаў пад ${m[1]}° (кагерэнтнасць ${m[2]})`
      : `parallel fibre bundles at ${m[1]}° (coherence ${m[2]})`],
  [/^площадь (.+) мкм² < 8 — мелкая клетка$/, (m, be) =>
    be ? `плошча ${m[1]} мкм² < 8 — дробная клетка` : `area ${m[1]} µm² < 8 — small cell`],
  [/^по контуру (\d+) тонких выпячиваний \(филоподии\)$/, (m, be) =>
    be ? `па контуры ${m[1]} тонкіх выпінанняў (філаподіі)`
      : `${m[1]} thin protrusions along the contour (filopodia)`],
  [/^тело в (.+) раза больше ядра — клетка распластана$/, (m, be) =>
    be ? `цела ў ${m[1]} раза большае за ядро — клетка распластаная`
      : `the body is ${m[1]} times larger than the nucleus — the cell is spread out`],
  [/^итоговый индекс жизнеспособности (.+)$/, (m, be) =>
    be ? `выніковы індэкс жыццяздольнасці ${m[1]}` : `final viability index ${m[1]}`],
  [/^(\d+(?:[.,]\d+)?) мс$/, (m) => `${m[1]} ms`],
];

/** Подписи отчётных строк по коду из ответа сервера. */
const REPORT_LABELS = {
  be: {
    morphology: "Марфалогія", nucleusBody: "Ядро і цела", cytoskeleton: "Цытаскелет",
    adhesion: "Адгезія да падкладкі", secondChannel: "Другі канал", environment: "Асяроддзе",
    state: "Стан", area: "Плошча", axes: "Восі", shape: "Форма", height: "Вышыня",
    volume: "Аб'ём", coreHeight: "Вышыня ядра", body: "Цела", spread: "Распластанасць",
    compact: "Распластанасць", coherence: "Кагерэнтнасць", direction: "Кірунак",
    channel: "Канал", adhesionStrong: "Выснова", adhesionWeak: "Выснова",
    meanValue: "Сярэдняе значэнне", role: "Роля", placement: "Размяшчэнне",
    cellsInFrame: "Клетак у кадры", status: "Статус",
    viability: "Індэкс жыццяздольнасці", confidence: "Упэўненасць тыпу",
  },
  en: {
    morphology: "Morphology", nucleusBody: "Nucleus and body", cytoskeleton: "Cytoskeleton",
    adhesion: "Adhesion to the substrate", secondChannel: "Second channel", environment: "Environment",
    state: "State", area: "Area", axes: "Axes", shape: "Shape", height: "Height",
    volume: "Volume", coreHeight: "Nucleus height", body: "Body", spread: "Spreading",
    compact: "Spreading", coherence: "Coherence", direction: "Direction",
    channel: "Channel", adhesionStrong: "Conclusion", adhesionWeak: "Conclusion",
    meanValue: "Mean value", role: "Role", placement: "Placement",
    cellsInFrame: "Cells in frame", status: "Status",
    viability: "Viability index", confidence: "Type confidence",
  },
};

/** Значения отчётных строк по коду; числа и единицы подставляет клиент. */
const REPORT_VALUES = {
  be: {
    area: "{area} мкм², перыметр {perimeter} мкм",
    axes: "{major} × {minor} мкм, выцягнутасць {aspect}",
    shape: "кругласць {circularity}, цэльнасць {solidity}",
    height: "сярэдняя {mean} нм, пік {peak} нм",
    volume: "{volume} мкм³",
    nucleus: "{area} мкм², дыяметр {diameter} мкм",
    coreHeight: "{height} нм",
    body: "{area} мкм², вышыня краёў {edge} нм",
    spread: "цела ў {ratio} раза большае за ядро, ядро займае {fraction} % плошчы",
    compact: "клетка кампактная, ядро займае {fraction} % плошчы",
    coherence: "{coherence}, паралельных участкаў {parallel} %",
    direction: "{angle}° — пучкі ідуць згодна",
    channel: "{channel}",
    adhesion: "{value} адн. адз.",
    adhesionStrong: "клетка трывала прымацавана",
    adhesionWeak: "слабое прымацаванне або пачатак адмацавання",
    meanValue: "{value}",
    role: "удакладняе край цела на плоскіх участках",
    cellsInFrameMonolayer: "{cells}, манапласт",
    cellsInFrameIsolated: "{cells}, ізаляваныя клеткі",
    statusAlive: "жывая",
    statusDead: "мёртвая або пашкоджаная",
    viability: "{index}",
    confidence: "{percent} %",
  },
  en: {
    area: "{area} µm², perimeter {perimeter} µm",
    axes: "{major} × {minor} µm, elongation {aspect}",
    shape: "roundness {circularity}, solidity {solidity}",
    height: "mean {mean} nm, peak {peak} nm",
    volume: "{volume} µm³",
    nucleus: "{area} µm², diameter {diameter} µm",
    coreHeight: "{height} nm",
    body: "{area} µm², edge height {edge} nm",
    spread: "body is {ratio} times larger than the nucleus, nucleus takes {fraction} % of the area",
    compact: "compact cell, nucleus takes {fraction} % of the area",
    coherence: "{coherence}, parallel regions {parallel} %",
    direction: "{angle}° — fibres run in one direction",
    channel: "{channel}",
    adhesion: "{value} a.u.",
    adhesionStrong: "the cell is firmly attached",
    adhesionWeak: "weak attachment or early detachment",
    meanValue: "{value}",
    role: "refines the body edge on flat areas",
    cellsInFrameMonolayer: "{cells}, monolayer",
    cellsInFrameIsolated: "{cells}, isolated cells",
    statusAlive: "alive",
    statusDead: "dead or damaged",
    viability: "{index}",
    confidence: "{percent} %",
  },
};

/** Значение строки окружения по коду: не зависит от русского текста сервера. */
function placementText(params, be) {
  const code = params?.code || "isolated";
  const neighbours = params?.neighbours || "0";
  if (code === "monolayer") {
    return be ? `у манапласце, кантакт з ${neighbours} суседзямі`
      : `in a monolayer, contact with ${neighbours} neighbours`;
  }
  if (code === "monolayer_isolated") {
    return be ? "у манапласце без прамога кантакту" : "in a monolayer without direct contact";
  }
  return be ? "ізаляваная клетка" : "isolated cell";
}

function fillTemplate(template, params) {
  let text = template;
  for (const [name, value] of Object.entries(params || {})) {
    text = text.replaceAll(`{${name}}`, String(value));
  }
  return text;
}

/** Текст значения отчётной строки: код → шаблон, иначе словарь фраз. */
function rowValue(row, be) {
  const lang = be ? "be" : "en";
  const params = row.params || {};
  if (row.key === "placement") return placementText(params, be);
  if (row.key === "cellsInFrame") {
    const key = params.monolayer === "1" ? "cellsInFrameMonolayer" : "cellsInFrameIsolated";
    return fillTemplate(REPORT_VALUES[lang][key], params);
  }
  if (row.key === "status") {
    const key = params.alive === "1" ? "statusAlive" : "statusDead";
    return REPORT_VALUES[lang][key];
  }
  const template = REPORT_VALUES[lang][row.key];
  if (template) return fillTemplate(template, params);
  return localizeText(String(row.value ?? ""));
}

const UNIT_WORDS = [
  [/мкм³/g, "µm³"],
  [/мкм²/g, "µm²"],
  [/мкм/g, "µm"],
  [/нм/g, "nm"],
  [/отн\. ед\./g, "a.u."],
  [/мс/g, "ms"],
];

function applyUnitWords(text) {
  let out = text;
  for (const [re, to] of UNIT_WORDS) out = out.replace(re, to);
  return out;
}

/** Перевести одну серверную строку. Для ru возвращает её как есть. */
export function localizeText(text) {
  const value = String(text ?? "");
  if (getLang() === "ru" || !value) return value;
  const be = getLang() === "be";
  const exact = PHRASES[value];
  if (exact) return exact[be ? BE : EN];
  // Сервер отдаёт типы и подписи со строчной буквы, словарь — с заглавной.
  const titled = value.charAt(0).toUpperCase() + value.slice(1);
  const byCase = PHRASES[titled];
  if (byCase) {
    const word = byCase[be ? BE : EN];
    return value.charAt(0) === value.charAt(0).toLowerCase()
      ? word.charAt(0).toLowerCase() + word.slice(1)
      : word;
  }
  for (const [re, build] of PATTERNS) {
    const match = value.match(re);
    if (!match) continue;
    const built = build(match, be);
    return be ? built : applyUnitWords(built);
  }
  // Неизвестная строка: переводим единицы и не даём русскому тексту
  // остаться в интерфейсе — лучше короткая нейтральная пометка.
  const units = be ? value : applyUnitWords(value);
  if (/[А-Яа-яЁёІіЎў]/.test(units)) {
    return be ? "апісанне недаступнае" : "description not available";
  }
  return units;
}

/** Короткое описание клетки для be/en: числа и состояние, без русского абзаца. */
export function cellSummary(cell) {
  const be = getLang() === "be";
  const type = localizeText(cell?.type_label || (be ? "клетка" : "cell"));
  const area = Number(cell?.area_um2 || 0).toFixed(1);
  const major = Number(cell?.major_axis_um || 0).toFixed(1);
  const minor = Number(cell?.minor_axis_um || 0).toFixed(1);
  const height = Math.round(Number(cell?.mean_height_um || 0) * 1000);
  const alive = cell?.alive ? (be ? "жывая" : "alive") : (be ? "мёртвая" : "dead");
  const head = type ? type.charAt(0).toUpperCase() + type.slice(1) : type;
  return be
    ? `${head}: ${area} мкм², ${major} × ${minor} мкм, вышыня ${height} нм. Стан: ${alive}.`
    : `${head}: ${area} µm², ${major} × ${minor} µm, height ${height} nm. State: ${alive}.`;
}

/** Локализовать поле клетки, которое показывает интерфейс. */
export function localizeCell(cell) {
  if (!cell || getLang() === "ru") return cell;
  return {
    ...cell,
    type_label: localizeText(cell.type_label || ""),
    layer: localizeText(cell.layer || ""),
    features: (cell.features || []).map(localizeText),
    rules: (cell.rules || []).map(localizeText),
    viability_rules: (cell.viability_rules || []).map(localizeText),
    points: (cell.points || []).map((point) => ({ ...point, label: localizeText(point.label) })),
  };
}

/** Локализовать отчёт: разделы, значения, ссылку. Связный текст собираем заново. */
export function localizeReport(report, cell) {
  if (!report || getLang() === "ru") return report;
  const be = getLang() === "be";
  const labels = REPORT_LABELS[be ? "be" : "en"] || {};
  const sections = (report.sections || []).map((section) => ({
    ...section,
    title: labels[section.key] || localizeText(section.title || ""),
    rows: (section.rows || []).map((row) => ({
      ...row,
      label: labels[row.key] || localizeText(row.label || ""),
      value: rowValue(row, be),
    })),
  }));
  const narrative = cell
    ? [cellSummary(cell),
      be
        ? "Контуры ШІ — ацэнка па правілах, а не лабараторны аналіз."
        : "AI outlines are a rule-based estimate, not a laboratory test."]
    : [];
  return {
    ...report,
    sections,
    narrative,
    reference: report.reference
      ? { ...report.reference, note: localizeText(report.reference.note || "") }
      : report.reference,
  };
}

/** Ошибки сервера: известные фразы переводим, неизвестные заменяем общей. */
export function localizeServerError(message) {
  const value = String(message ?? "");
  if (getLang() === "ru" || !value) return value;
  const direct = PHRASES[value];
  if (direct) return direct[getLang() === "be" ? BE : EN];
  const lower = value.toLowerCase();
  const known = [
    ["файл не найден", ["Файл не знойдзены", "File not found"]],
    ["сессия не найдена", ["Сесія не знойдзена", "Session not found"]],
    ["нужно войти", ["Трэба ўвайсці ў акаўнт", "Sign in first"]],
    ["нет доступа", ["Няма доступу", "Access denied"]],
    ["неверный пароль", ["Няправільны пароль", "Wrong password"]],
    ["пользователь уже существует", ["Карыстальнік ужо існуе", "User already exists"]],
    ["слишком большой файл", ["Файл занадта вялікі", "File is too large"]],
    ["неверный формат", ["Няправільны фармат", "Wrong format"]],
    ["таймаут", ["Час чакання скончыўся", "Request timed out"]],
  ];
  for (const [needle, words] of known) {
    if (lower.includes(needle)) return words[getLang() === "be" ? BE : EN];
  }
  if (/[А-Яа-яЁёІіЎў]/.test(value)) {
    return getLang() === "be" ? "Не ўдалося выканаць запыт" : "The request failed";
  }
  return value;
}
