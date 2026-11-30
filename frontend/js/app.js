/*
 * Точка входа UI. Повторяет структуру MainWindow из viewer3d.py:
 * вкладки Файл/Вид/Инструменты/Настройки, тулбар каналов, 3D-вид,
 * док «2D вид» справа, док «Файлы» слева, статусбар.
 */
import {
  apiBase,
  decodeFloat32,
  fetchChannel,
  requestRoughness,
  resetApiBase,
  uploadSpm,
} from "./api.js";
import { gradientCss, palette, sampleColor } from "./palette.js";
import { SurfaceView } from "./surface.js";
import { MapView } from "./map.js";

const $ = (id) => document.getElementById(id);

const el = {
  tabs: $("tabs"),
  panels: document.querySelectorAll(".tab-panel"),
  fileInput: $("file-input"),
  btnOpen: $("btn-open"),
  btnExit: $("btn-exit"),
  btnResetView: $("btn-reset-view"),
  btnScreenshot: $("btn-screenshot"),
  cutBtn: $("cut-btn"),
  btnResetCut: $("btn-reset-cut"),
  roughnessBtn: $("roughness-btn"),
  btnColor: $("btn-color"),
  btnSettings: $("btn-settings"),
  browseBtn: $("browse-btn"),
  fileList: $("file-list"),
  geometry: $("geometry-channel"),
  overlay: $("overlay-channel"),
  cmap: $("cmap-select"),
  activeFile: $("active-file"),
  emptyState: $("empty-state"),
  mapDockTitle: $("map-dock-title"),
  mapCanvas: $("map-canvas"),
  mapEmpty: $("map-empty"),
  infoFile: $("info-file"),
  infoSize: $("info-size"),
  infoChannel: $("info-channel"),
  infoRange: $("info-range"),
  modeHint: $("mode-hint"),
  status: $("status"),
  colorScale: $("color-scale"),
  scaleMin: $("scale-min"),
  scaleMax: $("scale-max"),
  scaleGradient: $("scale-gradient"),
  overlayEl: $("loading-overlay"),
  toast: $("toast"),
  colorDialog: $("color-dialog"),
  histogram: $("histogram"),
  colorMin: $("color-min"),
  colorMax: $("color-max"),
  colorContrast: $("color-contrast"),
  colorOffset: $("color-offset"),
  settingsDialog: $("settings-dialog"),
  language: $("language-select"),
  theme: $("theme-select"),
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
  mode: null,
  busy: false,
  files: [],
  rangeMin: null,
  rangeMax: null,
  contrast: 0,
  offset: 0,
};

let surface = null;
let map = null;
let toastTimer = null;

/* ------------------------------ сообщения ------------------------------ */

function setStatus(message) {
  el.status.textContent = message;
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

function setBusy(value, text = "Загрузка...") {
  state.busy = value;
  el.overlayEl.hidden = !value;
  el.overlayEl.querySelector(".overlay-text").textContent = text;
  el.fileInput.disabled = value;
  el.btnOpen.classList.toggle("disabled", value);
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
  if (abs !== 0 && (abs >= 1e4 || abs < 1e-2)) return value.toExponential(3);
  return value.toFixed(3);
}

/* --------------------------------- каналы --------------------------------- */

function renderChannelSelects() {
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

    const ov = document.createElement("option");
    ov.value = channel;
    ov.textContent = label;
    el.overlay.append(ov);
  }

  el.geometry.value = state.geometryChannel || state.channels[0] || "";
  el.overlay.value = state.overlayChannel || "";
  el.geometry.disabled = el.overlay.disabled = !state.channels.length;
}

function updateInfo(geometryMin, geometryMax) {
  el.infoFile.textContent = state.filename || "—";
  el.infoSize.textContent = state.rows ? `${state.rows} × ${state.cols} px` : "—";
  el.infoChannel.textContent = state.labels[state.geometryChannel] || state.geometryChannel || "—";
  el.infoRange.textContent = state.rows ? `${fmt(geometryMin)} … ${fmt(geometryMax)}` : "—";
  el.activeFile.textContent = state.filename ? `${state.filename} · ${state.rows}×${state.cols}` : "";
}

async function presentSurface(heights, colorValues, rows, cols, gmin, gmax, cmin, cmax) {
  state.heights = heights;
  state.colorValues = colorValues;
  state.rows = rows;
  state.cols = cols;
  state.min = cmin;
  state.max = cmax;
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
  updateInfo(gmin, gmax);
}

async function loadChannels() {
  if (!state.sessionId || state.busy) return;
  setBusy(true, "Чтение канала...");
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

    await presentSurface(heights, colorValues, geometry.rows, geometry.cols,
      geometry.min, geometry.max, colorChannel.min, colorChannel.max);
    setStatus(`Канал: ${state.geometryChannel}`);
  } catch (error) {
    showToast(error.message, "error");
  } finally {
    setBusy(false);
  }
}

/* -------------------------------- загрузка -------------------------------- */

async function handleFile(file) {
  if (state.busy) return;
  if (!file.name.toLowerCase().endsWith(".spm")) {
    showToast("Поддерживаются только файлы .spm", "error");
    return;
  }

  resetApiBase();
  setBusy(true, "Загрузка и чтение каналов...");

  try {
    const result = await uploadSpm(file);

    state.sessionId = result.session_id;
    state.filename = result.filename;
    state.channels = result.channels;
    state.labels = result.labels || {};
    state.units = result.units || {};
    state.geometryChannel = result.default_channel;
    state.overlayChannel = null;

    renderChannelSelects();

    const heights = decodeFloat32(result.data.data_b64, result.data.rows, result.data.cols);
    await presentSurface(heights, heights, result.data.rows, result.data.cols,
      result.data.min, result.data.max, result.data.min, result.data.max);

    addFileToList(result.session_id, result.filename, result.channels);
    renderFileList();
    setStatus(`Загружено: ${result.filename} (${result.rows}×${result.cols})`);
    showToast(`Загружено: ${result.filename}`, "success");
  } catch (error) {
    console.error(error);
    showToast(error.message, "error");
  } finally {
    setBusy(false);
    el.fileInput.value = "";
  }
}

/* ------------------------------- список файлов ------------------------------- */

function addFileToList(id, name, channels) {
  if (!state.files.some((f) => f.session_id === id)) {
    state.files.unshift({ session_id: id, filename: name, channels });
  }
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
    item.textContent = `▧ ${file.filename}`;
    item.classList.toggle("selected", file.session_id === state.sessionId);
    item.title = "Открыть загруженный файл";
    item.addEventListener("click", () => activateFile(file.session_id));
    el.fileList.append(item);
  }
}

async function activateFile(id) {
  const file = state.files.find((f) => f.session_id === id);
  if (!file || state.busy) return;

  state.sessionId = id;
  state.filename = file.filename;
  state.channels = file.channels;
  state.geometryChannel = state.channels.includes("Height") ? "Height" : state.channels[0];
  state.overlayChannel = null;
  renderChannelSelects();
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
    el.mapDockTitle.textContent = "Разрез";
    el.modeHint.textContent = "Точка A → точка B на 2D-карте";
    setStatus("Режим разреза включён");
  } else if (next === "roughness") {
    el.cutBtn.classList.remove("active");
    map.setMode("roughness");
    el.mapDockTitle.textContent = "2D вид";
    el.modeHint.textContent = "Выделите прямоугольник на 2D-карте";
    setStatus("Режим шероховатости включён");
  } else {
    map.setMode(null);
    el.mapDockTitle.textContent = "2D вид";
    el.modeHint.textContent = "Выберите инструмент на вкладке «Инструменты».";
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
  el.mapDockTitle.textContent = "2D вид";
  map.setPartVisibility(surface.part1Visible, surface.part2Visible);
  el.modeHint.textContent = "Клик по стороне линии скрывает/показывает эту половину";
  setStatus("Разрез выполнен");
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
  el.mapDockTitle.textContent = "2D вид";
  el.modeHint.textContent = "Разрез сброшен";
  setStatus("Разрез сброшен");
}

async function calculateRoughness(rect) {
  setBusy(true, "Расчёт шероховатости...");
  try {
    const result = await requestRoughness({
      session_id: state.sessionId,
      channel: state.overlayChannel || state.geometryChannel,
      x1: rect.x1,
      y1: rect.y1,
      x2: rect.x2,
      y2: rect.y2,
    });
    setStatus(`Ra = ${result.Ra.toFixed(3)} ${result.unit} | Rq = ${result.Rq.toFixed(3)} ${result.unit}`);
    el.modeHint.textContent = `Ra = ${result.Ra.toFixed(3)} · Rq = ${result.Rq.toFixed(3)} ${result.unit}`;
    showToast(`Ra = ${result.Ra.toFixed(3)} ${result.unit}, Rq = ${result.Rq.toFixed(3)} ${result.unit}`, "success");
  } catch (error) {
    showToast(error.message, "error");
  } finally {
    setBusy(false);
  }
}

/* ------------------------------ вкладки и диалоги ------------------------------ */

function activateTab(name) {
  el.tabs.querySelectorAll(".tab").forEach((tab) => {
    tab.classList.toggle("active", tab.dataset.tab === name);
  });
  el.panels.forEach((panel) => {
    panel.classList.toggle("hidden", panel.dataset.panel !== name);
  });

  // viewer3d.py on_tab_changed: уход с «Инструменты» гасит режимы.
  if (name !== "tools" && state.mode) {
    el.cutBtn.classList.remove("active");
    el.roughnessBtn.classList.remove("active");
    map.setMode(null);
    map.rect = null;
    state.mode = null;
    el.mapDockTitle.textContent = "2D вид";
    map.render();
  }
}

function drawHistogram() {
  const canvas = el.histogram;
  const ctx = canvas.getContext("2d");
  const W = canvas.width;
  const H = canvas.height;
  ctx.clearRect(0, 0, W, H);
  if (!state.colorValues) return;

  const bins = 96;
  const counts = new Uint32Array(bins);
  const lo = state.min;
  const hi = state.max;
  const span = hi - lo || 1;
  const step = Math.max(1, Math.floor(state.colorValues.length / 200000));
  for (let i = 0; i < state.colorValues.length; i += step) {
    const v = state.colorValues[i];
    if (!Number.isFinite(v)) continue;
    const b = Math.min(bins - 1, Math.max(0, Math.floor(((v - lo) / span) * bins)));
    counts[b] += 1;
  }
  const maxCount = Math.max(1, ...counts);
  ctx.fillStyle = "#2fb8a6";
  for (let b = 0; b < bins; b += 1) {
    const h = (counts[b] / maxCount) * (H - 6);
    ctx.fillRect((b / bins) * W, H - h, W / bins - 1, h);
  }

  // Границы диапазона отображения.
  const rl = state.rangeMin !== null ? state.rangeMin : lo;
  const rh = state.rangeMax !== null ? state.rangeMax : hi;
  for (const [value, color] of [[rl, "#ffe36a"], [rh, "#ff6b6b"]]) {
    const x = ((value - lo) / span) * W;
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, H);
    ctx.stroke();
  }
}

/* ------------------------------ языки интерфейса ------------------------------ */

// Тексты из LANGUAGES viewer3d.py (ключи вкладок, тулбара, доков, диалогов).
const LANG = {
  ru: {
    "lbl-geometry": "Рельеф:", "lbl-overlay": "Наложение:", "lbl-cmap": "Палитра:",
    "files-dock-title": "Файлы", "map-dock-title": "2D вид",
    "lbl-file": "Файл", "lbl-size": "Размер", "lbl-channel": "Канал", "lbl-heights": "Высоты",
    "color-title": "Настройка цвета", "settings-title": "Настройки",
    "lbl-language": "Язык", "lbl-theme": "Тема",
    tabs: ["Файл", "Вид", "Инструменты", "Настройки"],
  },
  be: {
    "lbl-geometry": "Рэльеф:", "lbl-overlay": "Накладанне:", "lbl-cmap": "Палітра:",
    "files-dock-title": "Файлы", "map-dock-title": "2D выгляд",
    "lbl-file": "Файл", "lbl-size": "Памер", "lbl-channel": "Канал", "lbl-heights": "Вышыні",
    "color-title": "Налада колеру", "settings-title": "Налады",
    "lbl-language": "Мова", "lbl-theme": "Тэма",
    tabs: ["Файл", "Выгляд", "Інструменты", "Налады"],
  },
  en: {
    "lbl-geometry": "Relief:", "lbl-overlay": "Overlay:", "lbl-cmap": "Palette:",
    "files-dock-title": "Files", "map-dock-title": "2D view",
    "lbl-file": "File", "lbl-size": "Size", "lbl-channel": "Channel", "lbl-heights": "Heights",
    "color-title": "Color settings", "settings-title": "Settings",
    "lbl-language": "Language", "lbl-theme": "Theme",
    tabs: ["File", "View", "Tools", "Settings"],
  },
};

function applyLanguage(code) {
  const dict = LANG[code] || LANG.ru;
  for (const [id, text] of Object.entries(dict)) {
    if (id === "tabs") continue;
    const node = document.getElementById(id);
    if (node) node.textContent = text;
  }
  document.querySelectorAll(".tab").forEach((tab, i) => {
    tab.textContent = dict.tabs[i];
  });
  document.documentElement.lang = code;
}

function syncColorSliders() {
  const span = state.max - state.min || 1;
  const rl = state.rangeMin !== null ? state.rangeMin : state.min;
  const rh = state.rangeMax !== null ? state.rangeMax : state.max;
  el.colorMin.value = String(Math.round(((rl - state.min) / span) * 1000));
  el.colorMax.value = String(Math.round(((rh - state.min) / span) * 1000));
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

/* --------------------------------- события --------------------------------- */

function bindEvents() {
  el.tabs.addEventListener("click", (event) => {
    const tab = event.target.closest(".tab");
    if (tab) activateTab(tab.dataset.tab);
  });

  el.btnOpen.addEventListener("click", () => el.fileInput.click());
  el.browseBtn.addEventListener("click", () => el.fileInput.click());
  el.btnExit.addEventListener("click", () => setStatus("Приложение работает в браузере — закройте вкладку, чтобы выйти"));

  el.fileInput.addEventListener("change", () => {
    const file = el.fileInput.files && el.fileInput.files[0];
    if (file) handleFile(file);
  });

  el.btnResetView.addEventListener("click", () => {
    surface.resetView();
    setStatus("Вид сброшен");
  });

  el.btnScreenshot.addEventListener("click", () => {
    const dataUrl = surface.screenshot();
    if (!dataUrl) {
      showToast("Сначала загрузите файл", "error");
      return;
    }
    const link = document.createElement("a");
    link.href = dataUrl;
    link.download = `${(state.filename || "afm").replace(/\.spm$/i, "")}-3d.png`;
    link.click();
    setStatus(`Скриншот сохранён: ${link.download}`);
  });

  el.cutBtn.addEventListener("click", () => setMode("cut"));
  el.roughnessBtn.addEventListener("click", () => setMode("roughness"));
  el.btnResetCut.addEventListener("click", resetCut);

  el.geometry.addEventListener("change", () => {
    state.geometryChannel = el.geometry.value;
    loadChannels();
  });
  el.overlay.addEventListener("change", () => {
    state.overlayChannel = el.overlay.value || null;
    loadChannels();
  });
  el.cmap.addEventListener("change", () => {
    state.cmap = el.cmap.value;
    applyColors();
  });

  el.btnColor.addEventListener("click", openColorDialog);
  for (const input of [el.colorMin, el.colorMax, el.colorContrast, el.colorOffset]) {
    input.addEventListener("input", applyColorRange);
  }
  $("color-auto").addEventListener("click", () => {
    if (!state.colorValues) return;
    const sorted = Array.from(state.colorValues).filter(Number.isFinite).sort((a, b) => a - b);
    state.rangeMin = sorted[Math.floor(sorted.length * 0.02)];
    state.rangeMax = sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.98))];
    state.contrast = 0;
    state.offset = 0;
    syncColorSliders();
    applyColors();
    drawHistogram();
    setStatus("Автоматический диапазон 2–98% применён");
  });
  $("color-reset").addEventListener("click", () => {
    state.rangeMin = null;
    state.rangeMax = null;
    state.contrast = 0;
    state.offset = 0;
    syncColorSliders();
    applyColors();
    drawHistogram();
    setStatus("Настройки цвета сброшены");
  });
  $("color-close").addEventListener("click", () => {
    el.colorDialog.hidden = true;
  });

  el.btnSettings.addEventListener("click", () => {
    el.settingsDialog.hidden = false;
  });
  el.theme.value = localStorage.getItem("afm-theme") || "dark";
  document.body.classList.toggle("dark-theme", el.theme.value === "dark");
  document.body.classList.toggle("light-theme", el.theme.value === "light");
  el.theme.addEventListener("change", () => {
    const theme = el.theme.value;
    document.body.classList.toggle("dark-theme", theme === "dark");
    document.body.classList.toggle("light-theme", theme === "light");
    localStorage.setItem("afm-theme", theme);
  });

  // Язык интерфейса — как change_language в viewer3d.py.
  el.language.value = localStorage.getItem("afm-lang") || "ru";
  applyLanguage(el.language.value);
  el.language.addEventListener("change", () => {
    applyLanguage(el.language.value);
    localStorage.setItem("afm-lang", el.language.value);
  });
  $("settings-close").addEventListener("click", () => {
    el.settingsDialog.hidden = true;
  });

  for (const modal of [el.colorDialog, el.settingsDialog]) {
    modal.addEventListener("click", (event) => {
      if (event.target === modal) modal.hidden = true;
    });
  }

  document.addEventListener("keydown", (event) => {
    if (event.target.matches("input, select, textarea")) return;
    const key = event.key.toLowerCase();
    if (key === "r") surface.resetView();
    if (key === "c") setMode("cut");
    if (event.ctrlKey && key === "o") {
      event.preventDefault();
      el.fileInput.click();
    }
    if (key === "escape") {
      el.colorDialog.hidden = true;
      el.settingsDialog.hidden = true;
    }
  });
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
    state.mode = null;
    el.cutBtn.classList.remove("active");
    el.roughnessBtn.classList.remove("active");
    el.mapDockTitle.textContent = "2D вид";
    el.modeHint.textContent = "Режимы сброшены";
    setStatus("Режимы сброшены");
  };
  map.onTogglePart = onTogglePart;
  map.onHint = (text) => {
    el.modeHint.textContent = text;
    setStatus(text);
  };

  bindEvents();
  renderFileList();
  activateTab("file");

  const base = await apiBase();
  try {
    const response = await fetch(`${base}/api/health`);
    if (!response.ok) throw new Error(String(response.status));
    setStatus("Готов к работе. Откройте файл .spm.");
  } catch (err) {
    showToast(
      "Backend недоступен. Запустите: python -m uvicorn backend.main:app --port 8000 " +
        "и откройте http://127.0.0.1:8000/",
      "error",
    );
  }
}

boot();
