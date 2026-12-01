/*
 * StarView Studio — точка входа UI.
 *
 * Новый каркас: шапка с действиями, левая панель (файлы, каналы, палитра),
 * сцена с режимами 3D / 2D / Split, инспектор справа. Логика работы с
 * файлами, разрезом и шероховатостью повторяет viewer3d.py.
 */
import {
  apiBase,
  decodeFloat32,
  fetchChannel,
  requestRoughness,
  resetApiBase,
  uploadSpm,
} from "./api.js";
import { PALETTES, gradientCss, palette, sampleColor } from "./palette.js";
import { SurfaceView } from "./surface.js";
import { MapView } from "./map.js";
import { Gallery } from "./gallery.js";

const $ = (id) => document.getElementById(id);

const el = {
  fileInput: $("file-input"),
  folderInput: $("folder-input"),
  browseBtn: $("browse-btn"),
  btnFolder: $("btn-folder"),
  btnOpen: $("btn-open"),
  btnCommand: $("btn-command"),
  btnSettings: $("btn-settings"),
  emptyOpen: $("empty-open"),
  emptyFolder: $("empty-folder"),
  crumbFile: document.querySelector("#crumb .crumb-file"),
  fileList: $("file-list"),
  channelList: $("channel-list"),
  paletteGrid: $("palette-grid"),
  cmapName: $("cmap-name"),
  btnColor: $("btn-color"),
  stage: $("stage"),
  viewSwitch: $("view-switch"),
  mapCanvas: $("map-canvas"),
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
  geometry: $("geometry-channel"),
  overlay: $("overlay-channel"),
  cutBtn: $("cut-btn"),
  roughnessBtn: $("roughness-btn"),
  btnResetCut: $("btn-reset-cut"),
  modeHint: $("mode-hint"),
  btnResetView: $("btn-reset-view"),
  btnScreenshot: $("btn-screenshot"),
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
  settingsClose: $("settings-close"),
  galleryDialog: $("gallery-dialog"),
  galleryGrid: $("gallery-grid"),
  galleryEmpty: $("gallery-empty"),
  galleryCount: $("gallery-count"),
  galleryTitle: $("gallery-title"),
  gallerySearch: $("gallery-search"),
  galleryPick: $("gallery-pick"),
  galleryClose: $("gallery-close"),
  galleryProgress: $("gallery-progress"),
  commandPalette: $("command-palette"),
  commandInput: $("command-input"),
  commandList: $("command-list"),
  overlayEl: $("loading-overlay"),
  toast: $("toast"),
};

const state = {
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
  min: 0,
  max: 1,
  cmap: "copper",
  unit: "",
  scale: 0,
  mode: null,
  view: "split",
  busy: false,
  files: [],
  rangeMin: null,
  rangeMax: null,
  contrast: 0,
  offset: 0,
};

let surface = null;
let map = null;
let gallery = null;
let toastTimer = null;

/* ------------------------------ сообщения ------------------------------ */

function setStatus(message, kind = "idle") {
  el.status.textContent = message;
  el.statusDot.classList.toggle("ok", kind === "ok");
  el.statusDot.classList.toggle("busy", kind === "busy");
  el.statusDot.classList.toggle("error", kind === "error");
}

function showToast(message, kind = "info") {
  el.toast.textContent = message;
  el.toast.classList.toggle("error", kind === "error");
  el.toast.classList.toggle("success", kind === "success");
  el.toast.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    el.toast.hidden = true;
  }, kind === "error" ? 9000 : 4000);
}

function setBusy(value, text = "Загрузка…") {
  state.busy = value;
  el.overlayEl.hidden = !value;
  el.overlayEl.querySelector(".overlay-text").textContent = text;
  el.fileInput.disabled = value;
  el.btnOpen.classList.toggle("disabled", value);
  if (value) setStatus(text, "busy");
}

/* ----------------------------- цвет и диапазон ----------------------------- */

function colorFn() {
  const fn = palette(state.cmap);
  const lo = state.rangeMin !== null ? state.rangeMin : state.min;
  const hi = state.rangeMax !== null ? state.rangeMax : state.max;
  return (value) => sampleColor(fn, value, lo, hi, state.contrast, state.offset);
}

function applyColors() {
  if (!state.colorValues) return;
  const fn = colorFn();
  surface.recolor(state.colorValues, fn);
  map.setColorFn(fn);
  map.render();

  el.scaleGradient.style.background = gradientCss(palette(state.cmap));
  const lo = state.rangeMin !== null ? state.rangeMin : state.min;
  const hi = state.rangeMax !== null ? state.rangeMax : state.max;
  el.scaleMin.textContent = fmt(lo);
  el.scaleMax.textContent = fmt(hi);
}

function fmt(value) {
  const abs = Math.abs(value);
  if (abs !== 0 && (abs >= 1e4 || abs < 1e-2)) return value.toExponential(2);
  return value.toFixed(3);
}

function cssVar(name) {
  return getComputedStyle(document.body).getPropertyValue(name).trim();
}

/* -------------------------------- палитра -------------------------------- */

function renderPalettes() {
  el.paletteGrid.replaceChildren();
  for (const name of Object.keys(PALETTES)) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "palette-swatch";
    button.dataset.cmap = name;
    button.title = name;
    button.setAttribute("aria-label", `Палитра ${name}`);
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
  if (!PALETTES[name]) return;
  state.cmap = name;
  syncPalette();
  applyColors();
}

/* --------------------------------- каналы --------------------------------- */

function renderChannels() {
  el.geometry.replaceChildren();
  el.overlay.replaceChildren();

  const relief = document.createElement("option");
  relief.value = "";
  relief.textContent = "(Рельеф)";
  el.overlay.append(relief);

  for (const channel of state.channels) {
    const label = state.labels[channel] || channel;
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
    empty.textContent = "Откройте файл";
    el.channelList.append(empty);
    return;
  }

  for (const channel of state.channels) {
    const item = document.createElement("li");
    item.textContent = state.labels[channel] || channel;
    item.title = `Показать канал «${channel}»`;
    item.classList.toggle("active", channel === state.geometryChannel);
    item.addEventListener("click", () => {
      if (state.geometryChannel === channel) return;
      state.geometryChannel = channel;
      renderChannels();
      loadChannels();
    });
    el.channelList.append(item);
  }
}

/* --------------------------------- метрики --------------------------------- */

function updateInfo(gmin, gmax) {
  const label = state.labels[state.geometryChannel] || state.geometryChannel || "—";
  el.infoFile.textContent = state.filename || "—";
  el.infoSize.textContent = state.rows ? `${state.rows} × ${state.cols} px` : "—";
  el.infoChannel.textContent = label;
  el.infoRange.textContent = state.rows ? `${fmt(gmin)} … ${fmt(gmax)}` : "—";
  el.crumbFile.textContent = state.filename || "нет файла";
  el.inspectorNote.textContent = state.rows
    ? `${state.unit || ""}${state.scale ? ` · ${state.scale.toFixed(2)} нм/px` : ""}`.trim() || "—"
    : "—";

  el.metricDz.textContent = state.rows ? `${fmt(gmax - gmin)} ${state.unit}`.trim() : "—";
  el.metricSize.textContent = state.rows ? `${state.rows}×${state.cols}` : "—";
  el.statusMeta.textContent = state.rows
    ? `${label} · ${state.rows}×${state.cols}${state.scale ? ` · ${state.scale.toFixed(2)} нм/px` : ""}`
    : "—";
}

function setRoughness(ra, rq, unit) {
  el.metricRa.textContent = Number.isFinite(ra) ? `${ra.toFixed(2)} ${unit}`.trim() : "—";
  el.metricRq.textContent = Number.isFinite(rq) ? `${rq.toFixed(2)} ${unit}`.trim() : "—";
}

/* ------------------------------ отрисовка сцены ------------------------------ */

function presentSurface({ heights, colorValues, rows, cols, gmin, gmax, cmin, cmax, unit, scale }) {
  state.heights = heights;
  state.colorValues = colorValues;
  state.rows = rows;
  state.cols = cols;
  state.min = cmin;
  state.max = cmax;
  state.unit = unit || "";
  state.scale = Number.isFinite(scale) ? scale : 0;
  state.rangeMin = null;
  state.rangeMax = null;
  state.contrast = 0;
  state.offset = 0;

  surface.build(heights, rows, cols, gmin, gmax);
  map.setData(colorValues, rows, cols);
  map.setPartVisibility(true, true);
  applyColors();

  el.emptyState.classList.add("hidden");
  el.colorScale.hidden = false;
  setRoughness(NaN, NaN, "");
  updateInfo(gmin, gmax);
}

async function loadChannels() {
  if (!state.sessionId || state.busy) return;
  setBusy(true, "Чтение канала…");
  try {
    const geometry = await fetchChannel(state.sessionId, state.geometryChannel);
    const heights = decodeFloat32(geometry.data_b64, geometry.rows, geometry.cols);

    let colorChannel = geometry;
    let colorValues = heights;
    if (state.overlayChannel) {
      colorChannel = await fetchChannel(state.sessionId, state.overlayChannel);
      colorValues = decodeFloat32(colorChannel.data_b64, colorChannel.rows, colorChannel.cols);
      if (colorValues.length !== heights.length) {
        showToast("Размеры канала наложения не совпадают — наложение отключено", "error");
        colorValues = heights;
        state.overlayChannel = null;
        el.overlay.value = "";
      }
    }

    presentSurface({
      heights,
      colorValues,
      rows: geometry.rows,
      cols: geometry.cols,
      gmin: geometry.min,
      gmax: geometry.max,
      cmin: colorChannel.min,
      cmax: colorChannel.max,
      unit: colorChannel.unit || geometry.unit,
      scale: geometry.scale_nm_per_pixel,
    });
    setStatus(`Канал: ${state.labels[state.geometryChannel] || state.geometryChannel}`, "ok");
  } catch (error) {
    if (error.status === 404) {
      state.files = state.files.filter((file) => file.session_id !== state.sessionId);
      renderFileList();
      showToast("Сессия файла на сервере истекла — откройте файл снова", "error");
      setStatus("Файл недоступен — откройте его снова", "error");
    } else {
      showToast(error.message, "error");
      setStatus("Ошибка чтения канала", "error");
    }
  } finally {
    setBusy(false);
  }
}

/* -------------------------------- загрузка -------------------------------- */

async function handleFile(file) {
  if (state.busy) return;
  if (!file || !file.name.toLowerCase().endsWith(".spm")) {
    showToast("Поддерживаются только файлы .spm", "error");
    return;
  }

  if (gallery && gallery.isOpen) gallery.close();
  resetApiBase();
  setBusy(true, "Загрузка и чтение каналов…");

  try {
    const result = await uploadSpm(file);

    state.sessionId = result.session_id;
    state.filename = result.filename;
    state.channels = result.channels;
    state.labels = result.labels || {};
    state.units = result.units || {};
    state.geometryChannel = result.default_channel;
    state.overlayChannel = null;

    renderChannels();

    const heights = decodeFloat32(result.data.data_b64, result.data.rows, result.data.cols);
    presentSurface({
      heights,
      colorValues: heights,
      rows: result.data.rows,
      cols: result.data.cols,
      gmin: result.data.min,
      gmax: result.data.max,
      cmin: result.data.min,
      cmax: result.data.max,
      unit: result.data.unit,
      scale: result.data.scale_nm_per_pixel,
    });

    addFileToList(result);
    renderFileList();
    setStatus(`Открыт ${result.filename}`, "ok");
    showToast(`Открыт ${result.filename}`, "success");
  } catch (error) {
    console.error(error);
    showToast(error.message, "error");
    setStatus("Не удалось открыть файл", "error");
  } finally {
    setBusy(false);
    el.fileInput.value = "";
  }
}

/* ------------------------------ список файлов ------------------------------ */

function addFileToList(result) {
  if (state.files.some((file) => file.session_id === result.session_id)) return;
  state.files.unshift({
    session_id: result.session_id,
    filename: result.filename,
    channels: result.channels,
    labels: result.labels || {},
    units: result.units || {},
    rows: result.rows,
    cols: result.cols,
  });
}

function renderFileList() {
  el.fileList.replaceChildren();
  if (!state.files.length) {
    const empty = document.createElement("li");
    empty.className = "empty-files";
    empty.textContent = "Файлы не загружены";
    el.fileList.append(empty);
    return;
  }
  for (const file of state.files) {
    const item = document.createElement("li");
    item.textContent = file.filename;
    item.title = `${file.filename}\n${file.rows}×${file.cols} px`;
    item.classList.toggle("selected", file.session_id === state.sessionId);
    item.addEventListener("click", () => activateFile(file.session_id));
    el.fileList.append(item);
  }
}

async function activateFile(id) {
  const file = state.files.find((entry) => entry.session_id === id);
  if (!file || state.busy) return;

  state.sessionId = id;
  state.filename = file.filename;
  state.channels = file.channels;
  state.labels = file.labels || {};
  state.units = file.units || {};
  state.geometryChannel = file.channels.includes("Height") ? "Height" : file.channels[0];
  state.overlayChannel = null;
  renderChannels();
  renderFileList();
  await loadChannels();
}

/* -------------------------------- инструменты -------------------------------- */

function setMode(mode) {
  if (!state.heights) {
    showToast("Сначала откройте файл .spm", "error");
    el.cutBtn.classList.remove("active");
    el.roughnessBtn.classList.remove("active");
    state.mode = null;
    return;
  }

  const next = state.mode === mode ? null : mode;
  state.mode = next;

  if (next === "cut") {
    el.roughnessBtn.classList.remove("active");
    map.setMode("cut");
    el.modeHint.textContent = "Точка A → точка B на 2D-карте";
    setStatus("Режим разреза включён");
  } else if (next === "roughness") {
    el.cutBtn.classList.remove("active");
    map.setMode("roughness");
    el.modeHint.textContent = "Выделите прямоугольник на 2D-карте";
    setStatus("Режим шероховатости включён");
  } else {
    map.setMode(null);
    el.modeHint.textContent = "Выберите инструмент и работайте на 2D-карте.";
    setStatus("Режим отключён");
  }

  el.cutBtn.classList.toggle("active", next === "cut");
  el.roughnessBtn.classList.toggle("active", next === "roughness");
}

function onCutReady(line) {
  surface.splitData(line);
  // Режим разреза завершён: сбрасываем состояние, иначе следующий клик по
  // «Разрез» воспринимается как выключение уже неактивного режима.
  state.mode = null;
  el.cutBtn.classList.remove("active");
  map.setPartVisibility(surface.part1Visible, surface.part2Visible);
  el.modeHint.textContent = "Клик по стороне линии скрывает/показывает эту половину";
  setStatus("Разрез выполнен", "ok");
}

function onTogglePart(side) {
  surface.togglePart(side);
  map.setPartVisibility(surface.part1Visible, surface.part2Visible);
  const visible = side === 1 ? surface.part1Visible : surface.part2Visible;
  setStatus(`Половина ${side} ${visible ? "показана" : "скрыта"}`);
}

function resetCut() {
  surface.resetCut();
  map.cutLine = null;
  map.cutA = null;
  map.cutB = null;
  map.mousePos = null;
  map.setPartVisibility(true, true);
  map.render();
  state.mode = null;
  el.cutBtn.classList.remove("active");
  el.roughnessBtn.classList.remove("active");
  map.setMode(null);
  el.modeHint.textContent = "Разрез сброшен";
  setStatus("Разрез сброшен");
}

async function calculateRoughness(rect) {
  setBusy(true, "Расчёт шероховатости…");
  try {
    const result = await requestRoughness({
      session_id: state.sessionId,
      channel: state.geometryChannel,
      x1: rect.x1,
      y1: rect.y1,
      x2: rect.x2,
      y2: rect.y2,
    });
    setRoughness(result.Ra, result.Rq, result.unit);
    setStatus(`Ra = ${result.Ra.toFixed(3)} ${result.unit} · Rq = ${result.Rq.toFixed(3)} ${result.unit}`, "ok");
    el.modeHint.textContent = `Ra = ${result.Ra.toFixed(3)} · Rq = ${result.Rq.toFixed(3)} ${result.unit}`;
    showToast(`Ra = ${result.Ra.toFixed(3)} ${result.unit}, Rq = ${result.Rq.toFixed(3)} ${result.unit}`, "success");
  } catch (error) {
    showToast(error.message, "error");
  } finally {
    setBusy(false);
  }
}

/* --------------------------------- режимы --------------------------------- */

function setView(view) {
  const next = ["3d", "2d", "split"].includes(view) ? view : "split";
  state.view = next;
  el.stage.dataset.view = next;
  el.viewSwitch.querySelectorAll("button").forEach((button) => {
    button.classList.toggle("active", button.dataset.view === next);
  });
  if (state.colorValues) map.render();
}

/* --------------------------------- гистограмма --------------------------------- */

function drawHistogram() {
  const canvas = el.histogram;
  const context = canvas.getContext("2d");
  const width = canvas.width;
  const height = canvas.height;
  context.clearRect(0, 0, width, height);
  if (!state.colorValues) return;

  const bins = 96;
  const counts = new Uint32Array(bins);
  const lo = state.min;
  const hi = state.max;
  const span = hi - lo || 1;
  const step = Math.max(1, Math.floor(state.colorValues.length / 200000));
  for (let i = 0; i < state.colorValues.length; i += step) {
    const value = state.colorValues[i];
    if (!Number.isFinite(value)) continue;
    const bin = Math.min(bins - 1, Math.max(0, Math.floor(((value - lo) / span) * bins)));
    counts[bin] += 1;
  }

  const maxCount = Math.max(1, ...counts);
  context.fillStyle = cssVar("--accent") || "#5ee9c6";
  for (let bin = 0; bin < bins; bin += 1) {
    const barHeight = (counts[bin] / maxCount) * (height - 6);
    context.fillRect((bin / bins) * width, height - barHeight, width / bins - 1, barHeight);
  }

  const rangeLo = state.rangeMin !== null ? state.rangeMin : lo;
  const rangeHi = state.rangeMax !== null ? state.rangeMax : hi;
  for (const [value, color] of [[rangeLo, cssVar("--warn") || "#f5b759"], [rangeHi, cssVar("--danger") || "#f27d7d"]]) {
    const x = ((value - lo) / span) * width;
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
  el.colorMin.value = String(Math.round(((lo - state.min) / span) * 1000));
  el.colorMax.value = String(Math.round(((hi - state.min) / span) * 1000));
  el.colorContrast.value = String(Math.round(state.contrast * 100));
  el.colorOffset.value = String(Math.round(state.offset * 100));
}

function openColorDialog() {
  if (!state.heights) {
    showToast("Сначала откройте файл .spm", "error");
    return;
  }
  syncColorSliders();
  drawHistogram();
  el.colorDialog.hidden = false;
}

function applyColorRange() {
  if (!state.colorValues) return;
  const span = state.max - state.min || 1;
  state.rangeMin = state.min + (Number(el.colorMin.value) / 1000) * span;
  state.rangeMax = state.min + (Number(el.colorMax.value) / 1000) * span;
  if (state.rangeMin >= state.rangeMax) state.rangeMax = state.rangeMin + span * 0.001;
  state.contrast = Number(el.colorContrast.value) / 100;
  state.offset = Number(el.colorOffset.value) / 100;
  applyColors();
  drawHistogram();
}

/* ------------------------------ языки интерфейса ------------------------------ */

// Тексты из LANGUAGES viewer3d.py (подписи полей и заголовки диалогов).
const LANG = {
  ru: {
    "lbl-geometry": "Рельеф", "lbl-overlay": "Наложение",
    "lbl-file": "Файл", "lbl-size": "Размер", "lbl-channel": "Канал", "lbl-heights": "Высоты",
    "color-title": "Настройка цвета", "settings-title": "Настройки",
    "lbl-language": "Язык", "lbl-theme": "Тема",
  },
  be: {
    "lbl-geometry": "Рэльеф", "lbl-overlay": "Накладанне",
    "lbl-file": "Файл", "lbl-size": "Памер", "lbl-channel": "Канал", "lbl-heights": "Вышыні",
    "color-title": "Налада колеру", "settings-title": "Налады",
    "lbl-language": "Мова", "lbl-theme": "Тэма",
  },
  en: {
    "lbl-geometry": "Relief", "lbl-overlay": "Overlay",
    "lbl-file": "File", "lbl-size": "Size", "lbl-channel": "Channel", "lbl-heights": "Heights",
    "color-title": "Color settings", "settings-title": "Settings",
    "lbl-language": "Language", "lbl-theme": "Theme",
  },
};

function applyLanguage(code) {
  const dict = LANG[code] || LANG.ru;
  for (const [id, text] of Object.entries(dict)) {
    const node = document.getElementById(id);
    if (node) node.textContent = text;
  }
  document.documentElement.lang = code;
}

/* --------------------------------- тема --------------------------------- */

function applyTheme(theme) {
  const value = theme === "light" ? "light" : "dark";
  document.body.classList.toggle("dark-theme", value === "dark");
  document.body.classList.toggle("light-theme", value === "light");
  el.theme.value = value;
  localStorage.setItem("afm-theme", value);
  if (state.heights) drawHistogram();
}

function isDark() {
  return document.body.classList.contains("dark-theme");
}

/* ---------------------------- командная палитра ---------------------------- */

let commandList = [];
let commandIndex = 0;

function commandItems() {
  return [
    { label: "Открыть файл .spm", hint: "Ctrl O", run: () => el.fileInput.click() },
    { label: "Просмотр папки с превью", hint: "галерея", run: () => el.folderInput.click() },
    { label: "Режим: 3D", run: () => setView("3d") },
    { label: "Режим: 2D", run: () => setView("2d") },
    { label: "Режим: Split", run: () => setView("split") },
    { label: "Сбросить вид", hint: "R", run: resetView },
    { label: "Скриншот 3D", run: takeScreenshot },
    { label: "Инструмент: разрез", hint: "C", run: () => setMode("cut") },
    { label: "Инструмент: Ra / Rq", run: () => setMode("roughness") },
    { label: "Сбросить разрез", run: resetCut },
    { label: "Диапазон и контраст", run: openColorDialog },
    { label: "Настройки", run: () => { el.settingsDialog.hidden = false; } },
    { label: "Тема: переключить", run: () => applyTheme(isDark() ? "light" : "dark") },
    ...Object.keys(PALETTES).map((name) => ({ label: `Палитра: ${name}`, run: () => setCmap(name) })),
  ];
}

function renderCommands(query) {
  commandList = commandItems().filter((item) =>
    !query || item.label.toLowerCase().includes(query.toLowerCase()),
  );
  commandIndex = 0;
  el.commandList.replaceChildren();

  if (!commandList.length) {
    const empty = document.createElement("li");
    empty.className = "palette-empty";
    empty.textContent = "Ничего не найдено";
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
  if (!commandList.length) return;
  commandIndex = (commandIndex + delta + commandList.length) % commandList.length;
  el.commandList.querySelectorAll(".palette-item").forEach((row, index) => {
    row.classList.toggle("active", index === commandIndex);
  });
  el.commandList.querySelectorAll(".palette-item")[commandIndex]?.scrollIntoView({ block: "nearest" });
}

function runCommand(index) {
  const item = commandList[index];
  if (!item) return;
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

/* --------------------------------- действия --------------------------------- */

function resetView() {
  surface.resetView();
  setStatus("Вид сброшен");
}

function takeScreenshot() {
  const dataUrl = surface.screenshot();
  if (!dataUrl) {
    showToast("Сначала загрузите файл", "error");
    return;
  }
  const link = document.createElement("a");
  link.href = dataUrl;
  link.download = `${(state.filename || "afm").replace(/\.spm$/i, "")}-3d.png`;
  link.click();
  setStatus(`Скриншот сохранён: ${link.download}`, "ok");
}

function openFolderPicker() {
  el.folderInput.click();
}

function folderName(files) {
  const relative = files[0]?.webkitRelativePath || "";
  return relative.split("/")[0] || "выбранная папка";
}

function handleFolderInput() {
  const files = Array.from(el.folderInput.files || []);
  el.folderInput.value = "";
  if (!files.length) return;
  gallery.show(files, folderName(files));
}

/* --------------------------------- события --------------------------------- */

function bindEvents() {
  el.btnOpen.addEventListener("click", () => el.fileInput.click());
  el.emptyOpen.addEventListener("click", () => el.fileInput.click());

  for (const button of [el.browseBtn, el.btnFolder, el.emptyFolder, el.galleryPick]) {
    button.addEventListener("click", openFolderPicker);
  }

  el.fileInput.addEventListener("change", () => {
    const file = el.fileInput.files && el.fileInput.files[0];
    if (file) handleFile(file);
  });
  el.folderInput.addEventListener("change", handleFolderInput);

  el.btnCommand.addEventListener("click", openCommands);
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
    if (event.target === el.commandPalette) closeCommands();
  });

  el.viewSwitch.addEventListener("click", (event) => {
    const button = event.target.closest("button[data-view]");
    if (button) setView(button.dataset.view);
  });

  el.btnResetView.addEventListener("click", resetView);
  el.btnScreenshot.addEventListener("click", takeScreenshot);

  el.cutBtn.addEventListener("click", () => setMode("cut"));
  el.roughnessBtn.addEventListener("click", () => setMode("roughness"));
  el.btnResetCut.addEventListener("click", resetCut);

  el.geometry.addEventListener("change", () => {
    state.geometryChannel = el.geometry.value;
    renderChannels();
    loadChannels();
  });
  el.overlay.addEventListener("change", () => {
    state.overlayChannel = el.overlay.value || null;
    loadChannels();
  });

  el.btnColor.addEventListener("click", openColorDialog);
  for (const input of [el.colorMin, el.colorMax, el.colorContrast, el.colorOffset]) {
    input.addEventListener("input", applyColorRange);
  }

  el.colorAuto.addEventListener("click", () => {
    if (!state.colorValues) return;
    const sorted = Array.from(state.colorValues).filter(Number.isFinite).sort((a, b) => a - b);
    state.rangeMin = sorted[Math.floor(sorted.length * 0.02)];
    state.rangeMax = sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.98))];
    state.contrast = 0;
    state.offset = 0;
    syncColorSliders();
    applyColors();
    drawHistogram();
    setStatus("Автоматический диапазон 2–98% применён", "ok");
  });
  el.colorReset.addEventListener("click", () => {
    state.rangeMin = null;
    state.rangeMax = null;
    state.contrast = 0;
    state.offset = 0;
    syncColorSliders();
    applyColors();
    drawHistogram();
    setStatus("Настройки цвета сброшены");
  });
  el.colorClose.addEventListener("click", () => {
    el.colorDialog.hidden = true;
  });

  el.btnSettings.addEventListener("click", () => {
    el.settingsDialog.hidden = false;
  });
  el.settingsClose.addEventListener("click", () => {
    el.settingsDialog.hidden = true;
  });

  el.theme.addEventListener("change", () => applyTheme(el.theme.value));

  // Язык интерфейса — как change_language в viewer3d.py.
  el.language.value = localStorage.getItem("afm-lang") || "ru";
  applyLanguage(el.language.value);
  el.language.addEventListener("change", () => {
    applyLanguage(el.language.value);
    localStorage.setItem("afm-lang", el.language.value);
  });

  el.galleryClose.addEventListener("click", () => gallery.close());
  el.galleryDialog.addEventListener("click", (event) => {
    if (event.target === el.galleryDialog) gallery.close();
  });

  for (const dialog of [el.colorDialog, el.settingsDialog]) {
    dialog.addEventListener("click", (event) => {
      if (event.target === dialog) dialog.hidden = true;
    });
  }

  document.addEventListener("keydown", (event) => {
    const inField = event.target.matches("input, select, textarea");
    const key = event.key.toLowerCase();

    if ((event.ctrlKey || event.metaKey) && key === "k") {
      event.preventDefault();
      if (el.commandPalette.hidden) openCommands();
      else closeCommands();
      return;
    }

    if (inField) return;

    if ((event.ctrlKey || event.metaKey) && key === "o") {
      event.preventDefault();
      el.fileInput.click();
      return;
    }

    if (key === "r") resetView();
    if (key === "c") setMode("cut");
    if (key === "escape") {
      el.colorDialog.hidden = true;
      el.settingsDialog.hidden = true;
      closeCommands();
      if (gallery) gallery.close();
    }
  });
}

function bindDrop() {
  const stage = el.stage;
  let depth = 0;

  stage.addEventListener("dragenter", (event) => {
    event.preventDefault();
    depth += 1;
    stage.classList.add("is-dragover");
  });
  stage.addEventListener("dragover", (event) => {
    event.preventDefault();
  });
  stage.addEventListener("dragleave", () => {
    depth = Math.max(0, depth - 1);
    if (!depth) stage.classList.remove("is-dragover");
  });
  stage.addEventListener("drop", (event) => {
    event.preventDefault();
    depth = 0;
    stage.classList.remove("is-dragover");
    const files = Array.from(event.dataTransfer?.files || []);
    if (!files.length) return;
    if (files.length === 1) {
      handleFile(files[0]);
      return;
    }
    const spm = files.filter((file) => file.name.toLowerCase().endsWith(".spm"));
    if (!spm.length) {
      showToast("Поддерживаются только файлы .spm", "error");
      return;
    }
    gallery.show(spm, "перетащенные файлы");
  });

  // Браузер иначе открывает файл вместо страницы.
  document.addEventListener("dragover", (event) => event.preventDefault());
  document.addEventListener("drop", (event) => event.preventDefault());
}

/* ---------------------------------- запуск ---------------------------------- */

async function boot() {
  surface = new SurfaceView($("canvas-container"));
  map = new MapView(el.mapCanvas, el.mapEmpty);

  map.onRoughness = calculateRoughness;
  map.onCut = onCutReady;
  // Новый разрез начинается с точки A — старый срез снимаем с 3D.
  map.onCutCleared = () => {
    surface.resetCut();
    map.setPartVisibility(true, true);
  };
  // Двойной клик по 2D-карте сбрасывает разрез и режимы и на 3D, и на 2D.
  map.onReset = () => {
    resetCut();
    el.modeHint.textContent = "Режимы сброшены";
    setStatus("Режимы сброшены");
  };
  map.onTogglePart = onTogglePart;
  map.onHint = (text) => {
    el.modeHint.textContent = text;
    setStatus(text);
  };

  gallery = new Gallery({
    dialog: el.galleryDialog,
    grid: el.galleryGrid,
    emptyEl: el.galleryEmpty,
    countEl: el.galleryCount,
    titleEl: el.galleryTitle,
    searchEl: el.gallerySearch,
    progressEl: el.galleryProgress,
    onOpen: (file) => {
      gallery.close();
      handleFile(file);
    },
    getColorFn: () => (value, lo, hi) => sampleColor(palette(state.cmap), value, lo, hi),
  });

  applyTheme(localStorage.getItem("afm-theme") || "dark");
  renderPalettes();
  renderChannels();
  renderFileList();
  setView(state.view);
  bindEvents();
  bindDrop();

  const base = await apiBase();
  try {
    const response = await fetch(`${base}/api/health`);
    if (!response.ok) throw new Error(String(response.status));
    setStatus("Готов к работе. Откройте файл .spm или папку.", "ok");
  } catch (err) {
    setStatus("Backend недоступен", "error");
    showToast(
      "Backend недоступен. Запустите: python -m uvicorn backend.main:app --port 8000 " +
        "и откройте http://127.0.0.1:8000/",
      "error",
    );
  }
}

boot();
