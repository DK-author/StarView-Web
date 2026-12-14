/*
 * StarView Studio — точка входа UI.
 *
 * Шапка с действиями, левая панель (файлы, каналы, палитра), сцена с режимами
 * 3D / 2D / Split, инспектор справа (слои, инструменты, обработка, свет, вид).
 * Разрез, шероховатость и обработка повторяют логику viewer3d.py, профиль и
 * измерения считает сервер по исходным данным канала.
 */
import {
  apiBase,
  checkApiBase,
  decodeFloat32,
  fetchChannel,
  requestDistance,
  requestProcessing,
  requestProfile,
  requestRoughness,
  resetApiBase,
  uploadSpm,
} from "./api.js";
import { PALETTES, gradientCss, palette, paletteAccents, sampleColor } from "./palette.js";
let SurfaceView = null;
async function ensureSurfaceModule() {
  if (SurfaceView) return SurfaceView;
  const mod = await import("./surface.js");
  await mod.ensureThree();
  SurfaceView = mod.SurfaceView;
  return SurfaceView;
}
import { MapView } from "./map.js";
import { Gallery } from "./gallery.js";
import { AnalysisPanel } from "./analysis.js";
import { SurfaceAnalysisPanel } from "./surface-analysis.js";
import { ProfilePanel, formatLength, formatValue } from "./profile.js";
import { applyStatic, getLang, setLang, t, tl } from "./i18n.js";
import { helpFor } from "./help.js";
import { Account } from "./account.js";
import { uiConfirm } from "./ui-dialog.js";

const $ = (id) => document.getElementById(id);

// Второй канал для анализа клеток. Сначала ошибка пиковой силы и деформация:
// на них видно всё тело клетки, включая тонкую ламеллу. Адгезия часто шумная.
const SECOND_CHANNEL_HINTS = ["Error", "Deformation", "Stiffness", "Adhesion", "Dissipation", "Modulus", "Amplitude", "Phase"];
function pickSecondChannel(channels, height) {
  if (!Array.isArray(channels) || !channels.length) return "";
  const match = channels.find((name) => {
    if (name === height) return false;
    const lower = String(name).toLowerCase();
    return SECOND_CHANNEL_HINTS.some((hint) => lower.includes(hint.toLowerCase()));
  });
  if (match) return match;
  return channels.find((name) => name !== height) || "";
}

const el = {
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
  selectMenu: $("select-menu"),
  removeAreaBtn: $("remove-area-btn"),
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
  procRemove: $("proc-remove"),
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
  stageFile: $("stage-file"),
  mapZoom: $("map-zoom"),
  mapZoomValue: $("map-zoom-value"),
  mapZoomBox: $("map-zoom-box"),
  mapZoomReset: $("map-zoom-reset"),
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
  toast: $("toast"),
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
  analysisTransfer: $("analysis-transfer"),
  analysisMap: $("analysis-map"),
  analysisSpinner: $("analysis-spinner"),
  analysisMaximize: $("analysis-maximize"),
  analysisClearScene: $("analysis-clear-scene"),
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
  cellParams: $("cell-params"),
  cellParamsSelect: $("cell-params-select"),
  cellParamsRun: $("cell-params-run"),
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
  surfaceExport: $("surface-export"),
});

const DEFAULT_PREFS = {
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
  inspector: 340,
};

function loadPrefs() {
  try {
    const raw = JSON.parse(localStorage.getItem("afm-prefs") || "{}");
    // Возврат к оливковому оформлению: у старых сохранений тема была светлой
    // по умолчанию, поэтому один раз переключаем её на тёмную. Явный выбор
    // пользователя после этого сохраняется как обычно.
    if (raw.design !== "olive") {
      raw.theme = "dark";
      raw.design = "olive";
    }
    return {
      ...DEFAULT_PREFS,
      ...raw,
      light: { ...DEFAULT_PREFS.light, ...(raw.light || {}) },
    };
  } catch (err) {
    return { ...DEFAULT_PREFS, light: { ...DEFAULT_PREFS.light } };
  }
}

const prefs = loadPrefs();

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
  selectAction: null,
  lastSelection: null,
  cutLine: null,
  status: { key: "status.readyHint", vars: null, kind: "idle" },
  libraryId: null,
  annotations: [],
  libraryOwnerId: null,
  lastParams: null,
  paramsScope: null,
  user: null,
};

const APP_VERSION = "1.1-edu";

let surface = null;
let map = null;
let gallery = null;
let analysisPanel = null;
let surfacePanel = null;
let profilePanel = null;
let account = null;
let toastTimer = null;
let offlineBannerKey = null;

/* ------------------------------ сообщения ------------------------------ */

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
  // Названия режимов осей храним ключом, а не готовым текстом: иначе после
  // смены языка в строке остаётся перевод предыдущего языка.
  const resolved = vars && vars.modeKey ? { ...vars, mode: t(`view.axes.${vars.modeKey}`) } : vars;
  el.status.textContent = raw || t(key, resolved);
  el.statusDot.classList.toggle("ok", kind === "ok");
  el.statusDot.classList.toggle("busy", kind === "busy");
  el.statusDot.classList.toggle("error", kind === "error");
}

function showOfflineBanner(key) {
  if (!el.offlineBanner) return;
  if (sessionStorage.getItem("starview-offline-banner-dismissed") === "1") return;
  offlineBannerKey = key;
  el.offlineBannerText.textContent = t(key);
  el.offlineBanner.hidden = false;
}

function hideOfflineBanner() {
  if (el.offlineBanner) el.offlineBanner.hidden = true;
  try { sessionStorage.setItem("starview-offline-banner-dismissed", "1"); } catch (e) {}
}

function showToast(message, kind = "info") {
  el.toast.textContent = message;
  el.toast.classList.toggle("error", kind === "error");
  el.toast.classList.toggle("success", kind === "success");
  el.toast.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(
    () => {
      el.toast.hidden = true;
    },
    kind === "error" ? 9000 : 4200,
  );
}

function setBusy(value, key = "loading.upload") {
  state.busy = value;
  el.overlayEl.hidden = !value;
  el.overlayEl.querySelector(".overlay-text").textContent = t(key);
  el.fileInput.disabled = value;
  el.btnOpen.classList.toggle("disabled", value);
  if (value) setStatus(key, null, "busy");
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
  if (surface) surface.recolor(state.colorValues, fn);
  map.setColorFn(fn);
  // Выделение и точки на 2D и 3D красятся из той же палитры, что и скан.
  const accents = paletteAccents(state.cmap);
  map.setAccentColors(accents);
  if (surface) surface.setAccentColors(accents);
  map.render();

  el.scaleGradient.style.background = gradientCss(palette(state.cmap));
  const lo = state.rangeMin !== null ? state.rangeMin : state.min;
  const hi = state.rangeMax !== null ? state.rangeMax : state.max;
  el.scaleMin.textContent = formatValue(lo);
  el.scaleMax.textContent = formatValue(hi);
}

function cssVar(name, fallback = "") {
  return getComputedStyle(document.body).getPropertyValue(name).trim() || fallback;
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
  if (!PALETTES[name]) return;
  state.cmap = name;
  prefs.cmap = name;
  savePrefs();
  syncPalette();
  applyColors();
}

/* --------------------------------- каналы --------------------------------- */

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
      if (state.geometryChannel === channel) return;
      state.geometryChannel = channel;
      renderChannels();
      loadChannels();
    });
    el.channelList.append(item);
  }
}

/* --------------------------------- метрики --------------------------------- */

function updateInfo() {
  const label = channelLabel(state.geometryChannel) || "—";
  el.infoFile.textContent = state.filename || "—";
  el.infoSize.textContent = state.rows ? `${state.rows} × ${state.cols} px` : "—";
  el.infoChannel.textContent = label;
  el.infoRange.textContent = state.rows
    ? `${formatValue(state.gmin)} … ${formatValue(state.gmax)}`
    : "—";
  el.crumbFile.textContent = state.filename || "—";
  el.inspectorNote.textContent = state.rows
    ? `${state.unit || ""}${state.scale ? ` · ${state.scale.toFixed(2)} ${t("unit.nmPerPx")}` : ""}`.trim() || "—"
    : "—";

  el.metricDz.textContent = state.rows
    ? `${formatValue(state.gmax - state.gmin)} ${state.unit}`.trim()
    : "—";
  el.metricSize.textContent = state.rows ? `${state.rows}×${state.cols}` : "—";
  if (el.infoVersion) el.infoVersion.textContent = `StarView ${APP_VERSION}`;
  if (el.appVersion) el.appVersion.textContent = `v${APP_VERSION}`;
  el.statusMeta.textContent = state.rows
    ? `${label} · ${state.rows}×${state.cols}${state.scale ? ` · ${state.scale.toFixed(2)} ${t("unit.nmPerPx")}` : ""}`
    : "—";
  // Маленькое имя файла рядом с надписью «Сцена»: длинное имя не расширяет
  // шапку, а обрезается многоточием (полное — в подсказке).
  if (el.stageFile) {
    el.stageFile.textContent = state.filename || "—";
    el.stageFile.title = state.filename || "";
  }
}

function setRoughness(ra, rq, unit) {
  el.metricRa.textContent = Number.isFinite(ra) ? `${formatValue(ra)} ${unit}`.trim() : "—";
  el.metricRq.textContent = Number.isFinite(rq) ? `${formatValue(rq)} ${unit}`.trim() : "—";
}

/* --------------------------- параметры ISO --------------------------- */

const PARAM_ORDER = ["Ra", "Rq", "Rz", "Rt", "Rp", "Rv", "Rsk", "Rku", "Sdr"];
const PARAM_HINT = {
  Ra: "params.hint.ra",
  Rq: "params.hint.rq",
  Rz: "params.hint.rz",
  Rt: "params.hint.rt",
  Rsk: "params.hint.rsk",
  Rku: "params.hint.rku",
  Sdr: "params.hint.sdr",
};

/** Таблица параметров в инспекторе, вкладка «Данные». */
function renderParameters(params, scope = null) {
  state.lastParams = params && Object.keys(params).length ? params : null;
  state.paramsScope = scope;
  if (!el.paramsBody) return;

  el.paramsBody.replaceChildren();
  const has = Boolean(state.lastParams);
  el.paramsTable.hidden = !has;
  el.paramsEmpty.hidden = has;
  el.metricParamsValue.textContent = has
    ? t(scope === "whole" ? "params.whole" : "params.selection")
    : "ISO";
  if (!has) return;

  const unit = state.unit || "";
  for (const key of PARAM_ORDER) {
    const value = state.lastParams[key];
    if (!Number.isFinite(value)) continue;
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
      y2: state.rows - 1,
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

/* На узком экране док и свойства — один лист с двумя вкладками. */
function setMobileTab(name) {
  const target = name === "inspector" ? "inspector" : "dock";
  el.layout.dataset.mtab = target;
  const tabs = $("mobile-tabs");
  if (!tabs) return;
  tabs.querySelectorAll("button[data-mtab]").forEach((button) => {
    const active = button.dataset.mtab === target;
    button.classList.toggle("active", active);
    button.setAttribute("aria-selected", String(active));
  });
}

/* ------------------------------ пометки ------------------------------ */

function annotationFile() {
  if (!state.libraryId) return null;
  return {
    libraryId: state.libraryId,
    filename: state.filename,
    channel: state.geometryChannel,
    annotations: state.annotations,
    ownerId: state.libraryOwnerId,
  };
}

function updateAccountContext() {
  if (!account) return;
  // Кнопка пометки есть всегда и стоит рядом с «Разрезом». Если файл ещё не
  // сохранён в библиотеку, нажатие предложит сохранить его: сервер хранит
  // пометки рядом с записью библиотеки.
  el.annotateBtn.hidden = false;
  el.saveLibraryBtn.hidden = !state.sessionId || Boolean(state.libraryId);
  account.setFile(annotationFile());
}

function startAnnotation() {
  if (!account?.user) {
    account?.openAuth("login");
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

/* ------------------------------ отрисовка сцены ------------------------------ */

function surfaceOptions() {
  if (surface) surface.setTheme(prefs.theme === "dark");
  if (surface) surface.setDetail(prefs.detail);
  if (surface) surface.setLight(prefs.light);
  if (surface) surface.setAxesMode(prefs.axes);
  if (surface) surface.setGridVisible(prefs.grid);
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
  // Файл без размера скана: длины придётся показывать в пикселях — объясняем
  // это один раз на документ, а не при каждом переключении канала.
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

  // Новый канал или файл — старое выделение к этим данным не относится.
  state.lastSelection = null;
  map.clearSelection();
  map.setData(state.colorValues, state.rows, state.cols);
  map.setScale(state.scale, state.unit);
  map.setPartVisibility(true, true);
  applyColors();

  if (!keepCut) {
    profilePanel.clear();
    state.cutLine = null;
    // 3D-сцена сбрасывает разрез при перестройке поверхности — линия на
    // 2D-карте должна исчезнуть вместе с ним, иначе остаётся висеть без профиля.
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
  if (!state.sessionId || state.busy) return;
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
      scale: geometry.scale_nm_per_pixel,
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

/* -------------------------------- загрузка -------------------------------- */

function captureThumb(source, side = 30) {
  const canvas = document.createElement("canvas");
  canvas.width = side;
  canvas.height = side;
  const ctx = canvas.getContext("2d");
  const sourceWidth = source.width;
  const sourceHeight = source.height;
  const crop = Math.min(sourceWidth, sourceHeight);
  ctx.drawImage(
    source,
    (sourceWidth - crop) / 2,
    (sourceHeight - crop) / 2,
    crop,
    crop,
    0,
    0,
    side,
    side,
  );
  return canvas;
}

function updateFileThumb() {
  const entry = state.files.find((file) => file.session_id === state.sessionId);
  if (!entry || !state.rows) return;
  try {
    entry.thumb = captureThumb(map.canvas);
    renderFileList();
  } catch (err) {
    /* миниатюра не критична */
  }
}

function isRemoteOrigin() {
  return !(
    location.hostname === "localhost" ||
    location.hostname === "127.0.0.1" ||
    location.hostname === "" ||
    location.protocol === "file:"
  );
}

/** Проверка доступности backend (единый helper для boot и handleFile). */
async function checkBackendAvailability() {
  const base = await apiBase();
  let ok = false;
  try {
    const r = await fetch(`${base}/api/health`, { cache: "no-store" });
    if (r.ok) {
      const b = await r.json().catch(() => null);
      if (b && b.status === "ok") ok = true;
    }
  } catch (e) { /* ignore */ }
  const isRemote = isRemoteOrigin();
  const key = isRemote ? "toast.offlineStatic" : "toast.offline";
  return { ok, isRemote, key, base };
}

async function handleFile(file, options = {}) {
  if (state.busy) return;
  if (!file || !file.name.toLowerCase().endsWith(".spm")) {
    showToast(t("toast.notSpm"), "error");
    return;
  }

  // На статическом сайте (без backend) загрузка невозможна — показываем подсказку.
  const { ok: backendOk, key } = await checkBackendAvailability();
  if (!backendOk) {
    showToast(t(key) || t("toast.offline"), "error");
    return;
  }

  if (gallery && gallery.isOpen) gallery.close();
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

/* --------------------------- показ открытого файла --------------------------- */

/** Показать результат загрузки: и из локального файла, и из библиотеки. */
async function applyUpload(result, options = {}) {
  state.sessionId = result.session_id;
  state.filename = result.filename;
  state.channels = result.channels;
  state.labels = result.labels || {};
  state.units = result.units || {};
  state.geometryChannel = result.default_channel;
  state.overlayChannel = null;
  state.libraryId = result.library_id || null;
  // Пины хранятся в координатах поверхности X/Y; карта рисует col/row.
  state.annotations = (result.annotations || []).map((pin) => ({
    ...pin,
    col: pin.col ?? pin.x ?? 0,
    row: pin.row ?? pin.y ?? 0,
    width: pin.width || 0,
    height: pin.height || 0,
    author_name: pin.author_name || "",
  }));
  state.libraryOwnerId = result.library ? result.library.owner_id : null;

  // Результат ИИ относится к прошлому файлу — сбрасываем его вместе со сценой.
  if (analysisPanel && analysisPanel.lastSessionId !== result.session_id) {
    analysisPanel.reset?.();
  }
  syncCellParams();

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
    scale: result.data.scale_nm_per_pixel,
  });

  addFileToList(result, options.thumb);
  renderFileList();
  // Миниатюра для списка слева: либо из галереи папки, либо из 2D-карты.
  updateFileThumb();
  map.setAnnotations(state.annotations);
  surface.setAnnotations(state.annotations);
  updateAccountContext();
}

/* ------------------------------ список файлов ------------------------------ */

function addFileToList(result, thumb) {
  if (state.files.some((file) => file.session_id === result.session_id)) return;
  state.files.unshift({
    session_id: result.session_id,
    filename: result.filename,
    channels: result.channels,
    labels: result.labels || {},
    units: result.units || {},
    rows: result.rows,
    cols: result.cols,
    thumb: thumb || null,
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
    item.title = `${file.filename}\n${file.rows}×${file.cols} px`;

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
  if (!file || state.busy) return;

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

/* -------------------------------- инструменты -------------------------------- */

const TOOL_BUTTONS = () => [
  ["cut", el.cutBtn],
  ["distance", el.distanceBtn],
  ["annotate", el.annotateBtn],
];

function syncToolButtons() {
  for (const [mode, button] of TOOL_BUTTONS()) {
    button.classList.toggle("active", state.mode === mode);
  }
  el.roughnessBtn?.classList.toggle("active", state.mode === "roughness" && state.selectAction === "params");
  el.removeAreaBtn?.classList.toggle("active", state.mode === "roughness" && state.selectAction === "remove");
  el.selectMenu?.querySelectorAll("button[data-select]").forEach((button) => {
    const active = button.dataset.select === state.selectShape;
    button.classList.toggle("active", active);
    button.setAttribute("aria-checked", active ? "true" : "false");
  });
}

/** Открыть или закрыть список форм у кнопки «Ra / Rq» или «Удалить». */
function setSelectMenu(open, action = null, anchor = null) {
  if (!el.selectMenu) return;
  el.selectMenu.hidden = !open;
  const button = anchor || el.roughnessBtn;
  button?.setAttribute("aria-expanded", open ? "true" : "false");
  if (!open) return;
  state.selectAction = action || "params";
  el.selectMenu.style.position = "fixed";
  const rect = button.getBoundingClientRect();
  el.selectMenu.style.left = `${Math.round(rect.right + 8)}px`;
  el.selectMenu.style.top = `${Math.round(rect.top)}px`;
  syncToolButtons();
}

/** Выбрать форму выделения и включить инструмент. */
function chooseSelection(shape) {
  state.selectShape = shape;
  map.setSelectShape(shape);
  if (!state.heights) {
    showToast(t("status.noFile"), "error");
    setSelectMenu(false);
    return;
  }
  if (state.mode !== "roughness") {
    state.mode = "roughness";
    map.setMode("roughness");
    setStatus("status.roughOn");
  }
  setHint(hintKeyForMode());
  syncToolButtons();
  setSelectMenu(false);
}

/** Удалить область, выделенную на 2D-карте. */
function removeSelectedArea() {
  const selection = state.lastSelection;
  if (!selection) {
    showToast(t("hint.selectFirst"), "error");
    return;
  }
  const extra = selection.polygon
    ? { polygon: selection.polygon }
    : {
        x1: selection.rect.x1,
        y1: selection.rect.y1,
        x2: selection.rect.x2,
        y2: selection.rect.y2,
      };
  applyProcessing("remove", extra);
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
    setHint(
      state.selectShape === "lasso"
        ? "hint.lasso"
        : state.selectShape === "circle"
          ? "hint.circle"
          : "hint.rect",
    );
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
  if (next !== "roughness") state.selectAction = null;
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

let currentMark = null;

function canManageMark(mark) {
  const user = account?.user;
  return Boolean(
    user &&
      state.libraryId &&
      (user.is_admin || mark.author_id === user.id || state.libraryOwnerId === user.id),
  );
}

/** Контекстное меню пометки: ПКМ по метке — изменить или удалить. */
function openMarkMenu(mark, event) {
  document.getElementById("map-mark-menu")?.remove();
  if (!mark) return;
  currentMark = mark;
  const menu = document.createElement("div");
  menu.id = "map-mark-menu";
  menu.className = "map-menu";
  menu.setAttribute("role", "menu");

  const title = document.createElement("span");
  title.className = "map-menu-title";
  title.textContent = mark.title || t("marks.none");
  menu.append(title);

  if (canManageMark(mark)) {
    const edit = document.createElement("button");
    edit.type = "button";
    edit.textContent = t("marks.edit");
    edit.addEventListener("click", () => {
      menu.remove();
      editCurrentMark();
    });
    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "danger";
    remove.textContent = t("marks.delete");
    remove.addEventListener("click", () => {
      menu.remove();
      deleteCurrentMark();
    });
    menu.append(edit, remove);
  } else {
    const note = document.createElement("span");
    note.className = "map-menu-note";
    note.textContent = tl("Только автор или владелец файла может изменить пометку.");
    menu.append(note);
  }

  document.body.append(menu);
  const left = Math.min(window.innerWidth - menu.offsetWidth - 8, Math.max(8, event.clientX));
  const top = Math.min(window.innerHeight - menu.offsetHeight - 8, Math.max(8, event.clientY));
  menu.style.left = `${left}px`;
  menu.style.top = `${top}px`;
  const close = (click) => {
    if (menu.contains(click.target)) return;
    menu.remove();
    document.removeEventListener("click", close, true);
  };
  setTimeout(() => document.addEventListener("click", close, true), 0);
}

function openMarkDialog(mark) {
  if (!mark || !el.markDialog) return;
  currentMark = mark;
  const width = Number(mark.width) || 0;
  const height = Number(mark.height) || 0;
  const isArea = width > 0 && height > 0;
  const where = isArea
    ? t("marks.area", {
        w: formatValue(width),
        h: formatValue(height),
        col: formatValue(mark.col),
        row: formatValue(mark.row),
      })
    : t("marks.point", { col: formatValue(mark.col), row: formatValue(mark.row) });
  el.markTitle.textContent = mark.title || t("marks.none");
  el.markMeta.textContent = [where, t("marks.by", { name: mark.author_name || "—" })].join(" · ");
  el.markBody.textContent = mark.body || t("marks.noBody");
  el.markBody.classList.toggle("is-empty", !mark.body);
  // В режиме просмотра преподаватель правит и удаляет пометку прямо из сцены.
  // Кнопки показываем только тем, кому сервер это разрешит: автор, владелец
  // файла или администратор — иначе действие упадёт на проверке прав.
  if (el.markActions) el.markActions.hidden = !canManageMark(mark);
  el.markDialog.hidden = false;
  el.markClose.focus();
}

function editCurrentMark() {
  if (!currentMark) return;
  el.markDialog.hidden = true;
  account?.openAnnotationEdit(currentMark);
}

/* ------------------------- параметры выбранной клетки ------------------------- */

/** Список клеток для вкладки «Параметры»: виден только после ИИ-анализа. */
function syncCellParams() {
  if (!el.cellParams) return;
  const cells = analysisPanel?.result?.cells || [];
  el.cellParams.hidden = !cells.length;
  if (!cells.length) return;
  const previous = el.cellParamsSelect.value;
  el.cellParamsSelect.replaceChildren();
  cells.forEach((cell, index) => {
    const option = document.createElement("option");
    option.value = String(index);
    option.textContent = `${index + 1}. ${cell.type_label || tl("клетка")}` +
      (Number.isFinite(cell.area_um2) ? ` · ${Number(cell.area_um2).toFixed(1)} мкм²` : "");
    el.cellParamsSelect.append(option);
  });
  const index = Number(previous);
  el.cellParamsSelect.value = String(
    Number.isInteger(index) && index >= 0 && index < cells.length ? index : 0,
  );
}

async function runCellParameters() {
  const cells = analysisPanel?.result?.cells || [];
  const cell = cells[Number(el.cellParamsSelect?.value || 0)];
  if (!cell || !state.sessionId) {
    showToast(t("status.noFile"), "error");
    return;
  }
  const contour = Array.isArray(cell.contour) ? cell.contour : [];
  if (contour.length < 3) {
    showToast(tl("У этой клетки нет контура для расчёта"), "error");
    return;
  }
  setBusy(true, "loading.rough");
  try {
    const result = await requestRoughness({
      session_id: state.sessionId,
      channel: state.geometryChannel,
      polygon: contour.map((point) => [Number(point[0]), Number(point[1])]),
    });
    renderParameters(result.parameters, "cell");
    setInspectorTab("data");
    setMobileTab("inspector");
    setStatus("status.paramsDone", null, "ok");
  } catch (error) {
    showToast(error.message, "error");
  } finally {
    setBusy(false);
  }
}

async function deleteCurrentMark() {
  if (!currentMark) return;
  if (!(await uiConfirm({ title: tl("Удалить пометку"), text: t("marks.deleteConfirm", { title: currentMark.title || "" }) }))) return;
  try {
    await account.api(`/api/pins/${currentMark.id}`, { method: "DELETE" });
    state.annotations = state.annotations.filter((mark) => mark.id !== currentMark.id);
    map.setAnnotations(state.annotations);
    if (surface) surface.setAnnotations(state.annotations);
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
  if (surface) surface.resetCut();
  map.clearCut();
  state.cutLine = null;
  state.mode = null;
  el.stage.classList.remove("has-profile");
  profilePanel.clear();
  syncToolButtons();
  setHint("hint.toolsIdle");
  setStatus("status.cutReset");
}

/** Длина в единицах канала, а без масштаба — в пикселях. */
function lengthLabel(nm, px) {
  return state.scale > 0 ? formatLength(nm) : `${formatValue(px)} ${t("unit.px")}`;
}

async function buildProfile(line) {
  if (!state.sessionId || !line) return;
  try {
    const payload = await requestProfile({
      session_id: state.sessionId,
      channel: state.geometryChannel,
      a: { col: line.a.col, row: line.a.row },
      b: { col: line.b.col, row: line.b.row },
      // Профиль всей прямой разреза, а не только отрезка A-B.
      full_line: true,
    });
    profilePanel.show(payload);
    el.stage.classList.add("has-profile");
    setStatus(
      "status.profile",
      { l: lengthLabel(payload.length_nm, payload.length_px), dz: `${formatValue(payload.dz)} ${payload.unit}`.trim() },
      "ok",
    );
  } catch (error) {
    showToast(error.message, "error");
    setStatus("status.profileFailed", null, "error");
  }
}

async function calculateRoughness(selection) {
  state.lastSelection = selection || null;
  if (!state.sessionId) return;
  setBusy(true, "loading.rough");
  try {
    const payload = {
      session_id: state.sessionId,
      channel: state.geometryChannel,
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
    // Режим шероховатости сразу открывает вкладку «Параметры» с ISO-таблицей.
    setInspectorTab("data");
    setMobileTab("inspector");
    el.modeHint.textContent = t("hint.paramsShown");
    setStatus(
      "status.roughResult",
      { ra: result.Ra.toFixed(3), rq: result.Rq.toFixed(3), unit: result.unit },
      "ok",
    );
    el.modeHint.textContent = t("status.roughResult", {
      ra: result.Ra.toFixed(3),
      rq: result.Rq.toFixed(3),
      unit: result.unit,
    });
    // Числа уже видны в таблице «Параметры»; отдельное всплывающее окно с ними
    // только закрывает сцену, поэтому его больше не показываем.
    const action = state.selectAction;
    state.selectAction = null;
    syncToolButtons();
    if (action === "remove") {
      state.mode = null;
      map.setMode(null);
      removeSelectedArea();
    }
  } catch (error) {
    showToast(error.message, "error");
  } finally {
    setBusy(false);
  }
}

async function measureDistance(pair) {
  if (!state.sessionId) return;
  try {
    const result = await requestDistance({
      session_id: state.sessionId,
      channel: state.geometryChannel,
      a: { col: pair.a.col, row: pair.a.row },
      b: { col: pair.b.col, row: pair.b.row },
    });
    map.setDistanceResult(result);
    setStatus(
      "status.distance",
      {
        l: lengthLabel(result.lateral_nm, result.length_px),
        dz: `${formatValue(result.dz)} ${state.unit}`.trim(),
        slope: result.slope_deg.toFixed(1),
      },
      "ok",
    );
    showToast(
      t("status.distance", {
        l: lengthLabel(result.lateral_nm, result.length_px),
        dz: `${formatValue(result.dz)} ${state.unit}`.trim(),
        slope: result.slope_deg.toFixed(1),
      }),
      "success",
    );
  } catch (error) {
    showToast(error.message, "error");
  }
}

/* -------------------------------- обработка -------------------------------- */

const PROCESSING_LABELS = {
  plane: "proc.plane",
  flatten: "proc.align.flatten",
  median: "proc.median",
  smooth: "proc.smooth",
  gaussian: "proc.gaussian",
  highpass: "proc.highpass",
  clean: "proc.cleanApply",
  reset: "proc.reset",
  undo: "proc.undo",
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
      ...extra,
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
      scale: data.scale_nm_per_pixel,
    });
    updateFileThumb();

    if (action === "plane") {
      setStatus("status.planeDone", { a: result.info.a?.toFixed(4) ?? "0", b: result.info.b?.toFixed(4) ?? "0" }, "ok");
    } else if (action === "flatten") {
      setStatusRaw(t("proc.flattenDone", { order: result.info.order ?? 1 }), "ok");
    } else if (action === "gaussian" || action === "highpass") {
      setStatusRaw(
        t(action === "gaussian" ? "proc.gaussDone" : "proc.highpassDone", {
          axis: extra.axis === "y" ? "Y" : "X",
          sigma: Number(result.info.sigma ?? extra.sigma ?? 0).toFixed(1),
        }),
        "ok",
      );
    } else if (action === "clean") {
      setStatusRaw(t("proc.cleanDone", { n: Math.round(result.info.replaced ?? 0) }), "ok");
    } else if (action === "remove") {
      setStatusRaw(`Область удалена: ${Math.round(result.info.pixels ?? 0)} px`, "ok");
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

/* --------------------------------- режимы --------------------------------- */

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
    if (surface) surface.drawAxes();
  }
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
  context.fillStyle = cssVar("--accent", "#5ee9c6");
  for (let bin = 0; bin < bins; bin += 1) {
    const barHeight = (counts[bin] / maxCount) * (height - 6);
    context.fillRect((bin / bins) * width, height - barHeight, width / bins - 1, barHeight);
  }

  const rangeLo = state.rangeMin !== null ? state.rangeMin : lo;
  const rangeHi = state.rangeMax !== null ? state.rangeMax : hi;
  for (const [value, color] of [
    [rangeLo, cssVar("--warn", "#f5b759")],
    [rangeHi, cssVar("--danger", "#f27d7d")],
  ]) {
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
    showToast(t("status.noFile"), "error");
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

/* -------------------------------- справка -------------------------------- */

// Дерево справки живёт в help.js: разделы → статьи, отдельно для каждого языка.
let helpArticleId = null;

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
  if (!item || !el.helpArticle) return;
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
  if (el.helpCount) el.helpCount.textContent = `${index + 1} / ${items.length}`;
  if (el.helpPrev) el.helpPrev.disabled = index === 0;
  if (el.helpNext) el.helpNext.disabled = index === items.length - 1;
  el.helpArticle.scrollTop = 0;
}

function renderHelp() {
  if (!el.helpNav || !el.helpArticle) return;
  const tree = helpFor(getLang());
  if (el.helpIntro) { el.helpIntro.textContent = tree.intro || ""; el.helpIntro.hidden = !tree.intro; }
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
  if (!el.helpDialog) return;
  el.helpDialog.hidden = false;
  renderHelp();
}

/* --------------------------------- язык --------------------------------- */

function hintKeyForMode() {
  if (state.cutLine) return "hint.cutToggle";
  if (state.mode === "cut") return "hint.cutA";
  if (state.mode === "roughness") {
    return state.selectShape === "lasso"
      ? "hint.lasso"
      : state.selectShape === "circle"
        ? "hint.circle"
        : "hint.rect";
  }
  if (state.mode === "distance") return "hint.distance";
  return "hint.toolsIdle";
}

function applyLanguage(code) {
  prefs.lang = setLang(code);
  el.language.value = prefs.lang;
  savePrefs();

  applyStatic();
  document.title = t("app.title");
  // Динамические подписи (палитры, каналы, файлы) пересобираются на новом языке.
  renderPalettes?.();
  renderChannels?.();
  renderFileList?.();
  renderHelp();
  if (offlineBannerKey && el.offlineBanner && !el.offlineBanner.hidden) {
    el.offlineBannerText.textContent = t(offlineBannerKey);
  }
  renderStatus();
  analysisPanel?.refreshLanguage?.();
  renderChannels();
  renderFileList();
  setHint(hintKeyForMode());
  profilePanel.setEmptyText(t("profile.empty"));
  profilePanel.refresh();
  updateInfo();
  if (state.files.length) gallery?.applyFilter();
  if (!el.commandPalette.hidden) renderCommands(el.commandInput.value);
  renderParameters(state.lastParams, state.paramsScope);
  if (account && account.user) account.render();
  el.gallerySearch.placeholder = t("gallery.search");
  el.commandInput.placeholder = t("command.placeholder");
}

/* --------------------------------- тема --------------------------------- */

function applyTheme(theme) {
  const value = theme === "light" ? "light" : "dark";
  prefs.theme = value;
  document.body.classList.toggle("dark-theme", value === "dark");
  document.body.classList.toggle("light-theme", value === "light");
  el.theme.value = value;
  if (surface) {
         if (surface) surface.setTheme(value === "dark");
    if (surface) surface.drawAxes();
  }
  if (map) map.render();
  if (profilePanel) profilePanel.refresh();
  if (!el.colorDialog.hidden) drawHistogram();
}


function node(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined && text !== null) element.textContent = tl(text);
  return element;
}

function isDark() {
  return document.body.classList.contains("dark-theme");
}

/* --------------------------------- настройки --------------------------------- */

function savePrefs() {
  try {
    localStorage.setItem("afm-prefs", JSON.stringify(prefs));
  } catch (err) {
    /* приватный режим браузера — настройки просто не сохранятся */
  }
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
  if (surface) surface.drawAxes();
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
  if (surface) surface.setLight(prefs.light);
}

function applyAxes(mode) {
  prefs.axes = ["off", "extent", "ticks"].includes(mode) ? mode : "extent";
  el.viewAxes.value = prefs.axes;
  el.btnAxes.classList.toggle("active", prefs.axes !== "off");
  if (surface) surface.setAxesMode(prefs.axes);
  setStatus("status.axes", { modeKey: prefs.axes });
}

function applyGrid(visible) {
  prefs.grid = Boolean(visible);
  el.viewGrid.checked = prefs.grid;
  if (surface) surface.setGridVisible(prefs.grid);
}

function applyDetail(value) {
  prefs.detail = Number(value) || 512;
  el.viewDetail.value = String(prefs.detail);
  savePrefs();
  if (!surface || !state.heights) return;
  if (surface) surface.setDetail(prefs.detail);
  surface.build(state.heights, state.rows, state.cols, state.gmin, state.gmax);
  surface.setZScale(prefs.zScale);
  surface.setAspect(prefs.aspect);
  applyColors();
  profilePanel.clear();
  el.stage.classList.remove("has-profile");
  state.cutLine = null;
  // Перестройка поверхности сбрасывает разрез в 3D — убираем и линию на карте.
  map.clearCut();
}

function applyZScale(value) {
  prefs.zScale = Math.max(0.2, Math.min(4, Number(value) || 1));
  el.viewZScale.value = String(prefs.zScale);
  el.viewZScaleVal.textContent = `${prefs.zScale.toFixed(1)}×`;
  savePrefs();
  if (surface) surface.setZScale(prefs.zScale);
}

function applyAspect(value) {
  prefs.aspect = Math.max(0.3, Math.min(2, Number(value) || 1));
  el.viewAspect.value = String(prefs.aspect);
  el.viewAspectVal.textContent = `${prefs.aspect.toFixed(2)}×`;
  savePrefs();
  if (surface) surface.setAspect(prefs.aspect);
}

function applyPrefs() {
  applyTheme(prefs.theme);
  applyLayout();
  applyLight();
  applyAxes(prefs.axes);
  applyGrid(prefs.grid);
  applyDetail(prefs.detail);
  el.viewZScale.value = String(prefs.zScale);
  el.viewZScaleVal.textContent = `${prefs.zScale.toFixed(1)}×`;
  el.viewAspect.value = String(prefs.aspect);
  el.viewAspectVal.textContent = `${prefs.aspect.toFixed(2)}×`;
  setCmap(prefs.cmap);
  applyLanguage(prefs.lang);
  setView(prefs.view);
}

/* ---------------------------- командная палитра ---------------------------- */

let commandList = [];
let commandIndex = 0;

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
    { label: t("cmd.select"), hint: "M", run: () => chooseSelection(state.selectShape) },
    { label: t("cmd.roughness"), run: () => { if (state.lastSelection) calculateRoughness(state.lastSelection); else setMode("roughness"); } },
    { label: t("cmd.removeArea"), run: removeSelectedArea },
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
    { label: t("cmd.settings"), run: () => { el.settingsDialog.hidden = false; } },
    { label: t("cmd.help"), hint: "?", run: openHelp },
    { label: t("docs.title"), run: () => { if (el.docsDialog) el.docsDialog.hidden = false; } },
    { label: t("cmd.theme"), run: () => applyTheme(isDark() ? "light" : "dark") },
    ...Object.keys(PALETTES).map((name) => ({
      label: t("cmd.palette", { name }),
      run: () => setCmap(name),
    })),
  ];
}

function renderCommands(query) {
  commandList = commandItems().filter(
    (item) => !query || item.label.toLowerCase().includes(query.toLowerCase()),
  );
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

/** Дополнительные диалоги, которые не лежат в el напрямую. */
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
  // До открытия файла 3D-сцены ещё нет: горячая клавиша R не должна падать.
  if (!surface) return;
  surface.resetView();
  setStatus("status.viewReset");
}

function toggleFly() {
  if (!surface) return;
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
      if (overlay.width) ctx.drawImage(overlay, 0, 0, output.width, output.height);
    } else {
      const mapHeight = Math.max(1, shot.height - 24);
      const mapWidth = Math.round((mapCanvas.width / Math.max(1, mapCanvas.height)) * mapHeight);
      output = document.createElement("canvas");
      output.width = shot.width + mapWidth + 36;
      output.height = shot.height;
      const ctx = output.getContext("2d");
      ctx.fillStyle = background;
      ctx.fillRect(0, 0, output.width, output.height);
      ctx.drawImage(shot, 0, 0);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(mapCanvas, shot.width + 24, 12, mapWidth, mapHeight);
      if (overlay.width) ctx.drawImage(overlay, shot.width + 24, 12, mapWidth, mapHeight);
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

/* ------------------------------ библиотека ------------------------------ */

/** Открыть окно библиотеки: файлы на сервере, загрузка и публикация. */
function openLibrary() {
  account?.openLibrary();
}

/** Показать файл из библиотеки в сцене (из кабинета или из диалога). */
async function openLibraryItem(item) {
  try {
    const result = await account.api(`/api/library/${item.id}/open`);
    applyUpload(result);
    account.close();
    setStatus("status.opened", { name: result.filename }, "ok");
    showToast(t("status.opened", { name: result.filename }), "success");
  } catch (error) {
    showToast(error.message, "error");
  }
}

/* ------------------------- сохранённая папка (FS Access API) ------------------------- */

function _openStarDB() {
  return new Promise((resolve, reject) => {
    if (!window.indexedDB) { reject(new Error("no idb")); return; }
    const req = indexedDB.open("starview", 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains("folders")) db.createObjectStore("folders");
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
    await new Promise((res, rej) => { tx.oncomplete = res; tx.onerror = rej; });
  } catch (e) { /* тихо */ }
}

async function _loadFolderHandle() {
  try {
    const db = await _openStarDB();
    const tx = db.transaction("folders", "readonly");
    const req = tx.objectStore("folders").get("last");
    return await new Promise((res, rej) => { req.onsuccess = () => res(req.result || null); req.onerror = rej; });
  } catch (e) { return null; }
}

async function _walkDirectory(handle, prefix = "") {
  const files = [];
  for await (const entry of handle.values()) {
    if (entry.kind === "file") {
      const f = await entry.getFile();
      const rel = prefix ? prefix + "/" + entry.name : entry.name;
      try { Object.defineProperty(f, "webkitRelativePath", { value: (handle.name ? handle.name + "/" : "") + rel }); } catch (e) {}
      files.push(f);
    } else if (entry.kind === "directory") {
      const sub = prefix ? prefix + "/" + entry.name : entry.name;
      files.push(...(await _walkDirectory(entry, sub)));
    }
  }
  return files;
}

async function openFolderWithSave() {
  if (!window.showDirectoryPicker) { openFolderPicker(); return; }
  try {
    const handle = await window.showDirectoryPicker();
    const files = await _walkDirectory(handle, "");
    await _saveFolderHandle(handle);
    if (files.length) gallery.show(files, handle.name || "folder");
    else showToast(t("gallery.empty"), "info");
  } catch (e) {
    if (e && e.name !== "AbortError") showToast(t("status.folderFailed"), "error");
  }
}

async function reopenSavedFolder() {
  const handle = await _loadFolderHandle();
  if (!handle) { showToast(t("status.noSavedFolder"), "info"); return; }
  try {
    const perm = await handle.requestPermission({ mode: "read" });
    if (perm !== "granted") { showToast(t("status.noAccess"), "error"); return; }
    const files = await _walkDirectory(handle, "");
    if (files.length) gallery.show(files, handle.name || "folder");
    else showToast(t("gallery.empty"), "info");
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
  if (!files.length) return;
  gallery.show(files, folderName(files));
}

/* --------------------------------- события --------------------------------- */

function bindEvents() {
  el.btnOpen.addEventListener("click", () => el.fileInput.click());
  el.emptyOpen.addEventListener("click", () => el.fileInput.click());

  // «+» в панели «Файлы» открывает один файл; папка — отдельной кнопкой.
  el.btnFolder?.addEventListener("click", () => el.fileInput.click());
  for (const button of [el.emptyFolder, el.galleryPick]) {
    button.addEventListener("click", openFolderWithSave);
  }

  el.fileInput.addEventListener("change", () => {
    const file = el.fileInput.files && el.fileInput.files[0];
    if (file) handleFile(file);
  });
  el.folderInput.addEventListener("change", handleFolderInput);
  if (el.galleryReopen) el.galleryReopen.addEventListener("click", reopenSavedFolder);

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
  el.btnFly.addEventListener("click", toggleFly);
  el.btnAxes.addEventListener("click", cycleAxes);
  el.btnScreenshot.addEventListener("click", takeScreenshot);

  el.cutBtn.addEventListener("click", () => setMode("cut"));
  // Отдельной кнопки «Выделение» больше нет: и Ra/Rq, и «Удалить» сами
  // открывают выбор формы и включают режим выделения на 2D-карте.
  el.roughnessBtn.addEventListener("click", () => {
    setSelectMenu(el.selectMenu.hidden, "params", el.roughnessBtn);
  });
  el.distanceBtn.addEventListener("click", () => setMode("distance"));
  el.btnResetCut.addEventListener("click", resetCut);

  el.selectMenu?.addEventListener("click", (event) => {
    const button = event.target.closest("button[data-select]");
    if (!button) return;
    chooseSelection(button.dataset.select);
  });
  document.addEventListener("click", (event) => {
    if (!el.selectMenu || el.selectMenu.hidden) return;
    if (event.target.closest("#select-menu, #roughness-btn, #remove-area-btn")) return;
    setSelectMenu(false);
  });
  el.removeAreaBtn?.addEventListener("click", () => {
    setSelectMenu(el.selectMenu.hidden, "remove", el.removeAreaBtn);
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
    if (el.procSigmaVal) el.procSigmaVal.textContent = `${Number(el.procSigma.value).toFixed(1)} px`;
  });
  el.procClean?.addEventListener("input", () => {
    if (el.procCleanVal) el.procCleanVal.textContent = `${Number(el.procClean.value).toFixed(1)} σ`;
  });
  el.procGaussian?.addEventListener("click", () =>
    applyProcessing("gaussian", {
      axis: el.procAxis?.value === "y" ? "y" : "x",
      sigma: Number(el.procSigma?.value || 1.5),
    }),
  );
  el.procHighpass?.addEventListener("click", () =>
    applyProcessing("highpass", {
      axis: el.procAxis?.value === "y" ? "y" : "x",
      sigma: Number(el.procSigma?.value || 1.5),
    }),
  );
  el.procCleanApply?.addEventListener("click", () =>
    applyProcessing("clean", { level: Number(el.procClean?.value || 3) }),
  );
  el.procRemove?.addEventListener("click", removeSelectedArea);

  const lightInputs = [
    [el.lightAzimuth, "azimuth"],
    [el.lightElevation, "elevation"],
    [el.lightIntensity, "intensity"],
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
  el.mapZoomReset?.addEventListener("click", () => map.resetZoom());
  el.mapZoom?.addEventListener("input", () => map.setZoom(Number(el.mapZoom.value)));
  el.paramsRun.addEventListener("click", runWholeParameters);
  el.cellParamsRun?.addEventListener("click", runCellParameters);
  el.metricParams.addEventListener("click", () => {
    setInspectorTab("data");
    setMobileTab("inspector");
    if (!state.lastParams && state.sessionId) runWholeParameters();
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
      if (button) setMobileTab(button.dataset.mtab);
    });
  }
  el.annotateBtn.addEventListener("click", () => startAnnotation());
  el.analysisMaximize?.addEventListener("click", () => analysisPanel?.toggleMaximize());
  el.analysisClearScene?.addEventListener("click", () => analysisPanel?.clearScene());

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

  el.btnSettings?.addEventListener("click", () => {
    el.settingsDialog.hidden = false;
  });
  // Крестики в шапках окон закрывают соответствующее окно.
  $("settings-head-close")?.addEventListener("click", () => {
    el.settingsDialog.hidden = true;
  });
  for (const [headId, action] of [
    ["color-head-close", el.colorClose],
    ["annotation-head-close", el.annotationCancel],
  ]) {
    $(headId)?.addEventListener("click", () => action?.click());
  }
  if (el.offlineBannerClose) {
    el.offlineBannerClose.addEventListener("click", hideOfflineBanner);
  }

    el.btnLibrary?.addEventListener("click", openLibrary);
  el.markEdit?.addEventListener("click", editCurrentMark);
  el.markDelete?.addEventListener("click", deleteCurrentMark);
  el.btnHelp.addEventListener("click", openHelp);
  el.helpPrev?.addEventListener("click", () => stepHelp(-1));
  el.helpNext?.addEventListener("click", () => stepHelp(1));
  el.helpNav?.addEventListener("keydown", (event) => {
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
    const links = [...el.helpNav.querySelectorAll(".help-link")];
    const index = links.indexOf(document.activeElement);
    if (index < 0) return;
    event.preventDefault();
    const target = Math.min(links.length - 1, Math.max(0, index + (event.key === "ArrowDown" ? 1 : -1)));
    links[target].focus();
  });
  el.helpClose.addEventListener("click", () => {
    el.helpDialog.hidden = true;
  });
  el.markClose.addEventListener("click", () => {
    el.markDialog.hidden = true;
  });
  el.markDialog.addEventListener("click", (event) => {
    if (event.target === el.markDialog) el.markDialog.hidden = true;
  });
  if (el.btnDocs) el.btnDocs.addEventListener("click", () => { if (el.docsDialog) el.docsDialog.hidden = false; });
  if (el.docsClose) el.docsClose.addEventListener("click", () => { if (el.docsDialog) el.docsDialog.hidden = true; });
  document.querySelectorAll("[data-docstab]").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll("[data-docstab]").forEach((b) => b.classList.toggle("active", b === btn));
      document.querySelectorAll("#docs-body section").forEach((section) => {
        section.hidden = section.dataset.docs !== btn.dataset.docstab;
      });
    });
  });
  const firstDocsTab = document.querySelector("[data-docstab]");
  if (firstDocsTab) firstDocsTab.click();

  el.theme.addEventListener("change", () => {
    applyTheme(el.theme.value);
    savePrefs();
  });
  el.language.addEventListener("change", () => applyLanguage(el.language.value));

  el.galleryClose.addEventListener("click", () => gallery.close());
  el.galleryDialog.addEventListener("click", (event) => {
    if (event.target === el.galleryDialog) gallery.close();
  });

  for (const dialog of [el.colorDialog, el.settingsDialog, el.helpDialog, el.docsDialog]) {
    dialog.addEventListener("click", (event) => {
      if (event.target === dialog) dialog.hidden = true;
    });
  }

  document.addEventListener("keydown", (event) => {
    // У события, отправленного самому документу (расширения, программный вызов),
    // target может быть без matches — без проверки падал весь обработчик клавиш.
    const inField =
      event.target instanceof Element && event.target.matches("input, select, textarea");
    const key = event.key.toLowerCase();
    const code = event.code;

    if ((event.ctrlKey || event.metaKey) && (key === "k" || code === "KeyK")) {
      event.preventDefault();
      if (el.commandPalette.hidden) openCommands();
      else closeCommands();
      return;
    }

    // Esc закрывает любую открытую панель, даже если фокус стоит в поле ввода
    // (поиск в папке, адрес API).
    if (key === "escape" || code === "Escape") {
      el.colorDialog.hidden = true;
      el.settingsDialog.hidden = true;
      el.helpDialog.hidden = true;
      el.docsDialog.hidden = true;
      el.markDialog.hidden = true;
      setSelectMenu(false);
      account?.close();
      account?.closeAnnotationDialog();
      closeCommands();
      if (gallery) gallery.close();
      if (surface && surface.isFlying) surface.setFly(false);
      return;
    }

    if (inField) return;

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

    // Одиночные буквы не должны перехватывать системные сочетания
    // (Ctrl+Shift+R = перезагрузка страницы, а не «сбросить вид»).
    if (event.ctrlKey || event.metaKey || event.altKey) return;

    // В режиме полёта WASD принадлежат камере, а не горячим клавишам.
    if (surface && surface.isFlying) return;

    if (key === "r" || code === "KeyR") resetView();
    if (key === "c" || code === "KeyC") setMode("cut");
    if (key === "m" || code === "KeyM") setMode("roughness");
    if (key === "d" || code === "KeyD") setMode("distance");
    if (key === "n" || code === "KeyN") startAnnotation();
    if (key === "f" || code === "KeyF") toggleFly();
    if (key === "1" || code === "Digit1") setView("3d");
    if (key === "2" || code === "Digit2") setView("2d");
    if (key === "3" || code === "Digit3") setView("split");
    if (key === "0" || code === "Digit0" || code === "Numpad0") map.resetZoom();
    if (key === "+" || key === "=" || code === "Equal" || code === "NumpadAdd") map.setZoom(map.zoom * 1.25);
    if (key === "-" || code === "Minus" || code === "NumpadSubtract") map.setZoom(map.zoom / 1.25);
  });

  window.addEventListener("resize", () => {
    map.drawOverlay();
    profilePanel.refresh();
    if (surface) surface.drawAxes();
  });
}

function bindMovableDialog(dialogEl) {
  if (!dialogEl) return;
  const header = dialogEl?.querySelector('.dialog-head');
  if (!header) return;
  const box = header.parentElement;
  if (!box) return;
  let dragging = false;
  let start = null;
  let origin = null;

  header.addEventListener('pointerdown', (event) => {
    if (event.button !== 0) return;
    const rect = dialogEl.getBoundingClientRect();
    start = { x: event.clientX, y: event.clientY };
    origin = { x: rect.left, y: rect.top, width: rect.width, height: rect.height };
    dragging = true;
    try { dialogEl.setPointerCapture(event.pointerId); } catch (e) { /* ignore */ }
    event.preventDefault();
  });

  window.addEventListener('pointermove', (event) => {
    if (!dragging || !start || !origin) return;
    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;
    const left = origin.x + dx;
    const top = origin.y + dy;
    const maxX = Math.max(0, window.innerWidth - origin.width);
    const maxY = Math.max(0, window.innerHeight - origin.height);
    dialogEl.style.left = `${Math.max(0, Math.min(left, maxX))}px`;
    dialogEl.style.top = `${Math.max(0, Math.min(top, maxY))}px`;
    dialogEl.style.right = 'auto';
    dialogEl.style.bottom = 'auto';
    dialogEl.style.margin = '0';
    dialogEl.dataset.moved = '1';
  });

  window.addEventListener('pointerup', () => {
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
      } catch (err) {
        /* синтетические события */
      }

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
        if (surface) surface.drawAxes();
      };

      window.addEventListener("pointermove", move);
      window.addEventListener("pointerup", up);
    });
    handle.addEventListener("dblclick", resetLayout);
  });

  const splitHandle = document.getElementById("split-resizer");
  if (splitHandle) {
    splitHandle.addEventListener("pointerdown", (event) => {
      if (state.view !== "split") return;
      event.preventDefault();
      const stageRect = el.stage.getBoundingClientRect();
      splitHandle.classList.add("dragging");
      try {
        splitHandle.setPointerCapture(event.pointerId);
      } catch (err) {
        /* синтетические события */
      }

      const move = (moveEvent) => {
        const percent = ((moveEvent.clientX - stageRect.left) / Math.max(1, stageRect.width)) * 100;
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
        if (surface) surface.drawAxes();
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

  // Теперь перетаскивание .spm работает по всему окну, а не только по сценам.
  // Раньше бросок на панель «Данные» или «Свойства» закрывал страницу в браузере;
  // сейчас курсор подсвечивается (красная обводка + подсказка) и бросок открывает файл.
  document.addEventListener("dragenter", (event) => {
    if (!isFileDrag(event)) return;
    depth += 1;
    highlight(true);
  });
  document.addEventListener("dragover", (event) => {
    if (isFileDrag(event)) event.preventDefault();
  });
  document.addEventListener("dragleave", (event) => {
    if (!isFileDrag(event)) return;
    depth = Math.max(0, depth - 1);
    if (!depth) highlight(false);
  });
  document.addEventListener("drop", (event) => {
    event.preventDefault();
    depth = 0;
    highlight(false);
    const files = Array.from(event.dataTransfer?.files || []);
    if (!files.length) return;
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

/* ---------------------------------- запуск ---------------------------------- */

/** Ловушка фокуса в модальных диалогах (WCAG 2.1.2) + возврат фокуса. */
function setupDialogFocusTrap() {
  const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
  const openers = new WeakMap();
  const traps = new WeakSet();

  function focusables(dlg) {
    return [...dlg.querySelectorAll(FOCUSABLE)].filter((el) => {
      // видимые элементы (offsetParent === null у position:fixed, поэтому проверяем getClientRects)
      return el.getClientRects().length > 0 || el === document.activeElement;
    });
  }

  function onKeydown(event) {
    if (event.key !== "Tab") return;
    const dlg = event.currentTarget;
    const list = focusables(dlg);
    if (!list.length) {
      // нет фокусируемых — держим фокус на самом диалоге
      if (dlg.tabIndex < 0) dlg.tabIndex = -1;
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
      if (m.type !== "attributes" || m.attributeName !== "hidden") continue;
      const dlg = m.target;
      if (!dlg || typeof dlg.matches !== "function" || !dlg.matches('[role="dialog"]')) continue;
      if (dlg.hidden) {
        // закрытие — возвращаем фокус
        const opener = openers.get(dlg);
        if (opener && document.contains(opener)) {
          try { opener.focus(); } catch (e) { /* ignore */ }
        }
        openers.delete(dlg);
        if (traps.has(dlg)) {
          dlg.removeEventListener("keydown", onKeydown);
          traps.delete(dlg);
        }
      } else {
        // открытие — запоминаем инициатора и фокусируем первый элемент
        const active = document.activeElement;
        if (active && !dlg.contains(active)) openers.set(dlg, active);
        if (!traps.has(dlg)) {
          dlg.addEventListener("keydown", onKeydown);
          traps.add(dlg);
        }
        requestAnimationFrame(() => {
          const list = focusables(dlg);
          if (list.length) list[0].focus();
          else {
            if (dlg.tabIndex < 0) dlg.tabIndex = -1;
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
    onClose: () => el.stage.classList.remove("has-profile"),
  });

  map = new MapView(el.mapCanvas, el.mapOverlay, el.mapEmpty, el.mapWrap);



  map.onRoughness = calculateRoughness;
  map.onCut = onCutReady;
  map.onZoom = (zoom) => {
    if (!el.mapZoom) return;
    el.mapZoom.value = String(zoom);
    el.mapZoomValue.textContent = `${Number(zoom).toFixed(1)}×`;
    el.mapZoomBox.hidden = !state.rows;
  };
  map.onAnnotationContext = openMarkMenu;
  map.onCutCleared = () => {
    if (surface) surface.resetCut();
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
        height: y2 - y1,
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
    if (kind === "cutB") setHint("hint.cutPickB");
    else if (kind === "distanceSecond") setHint("hint.distance");
    else setHint("hint.small");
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
    getColorFn: () => (value, lo, hi) => sampleColor(palette(state.cmap), value, lo, hi),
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
      annotationCancel: el.annotationCancel,
    },
    callbacks: {
      toast: showToast,
      cmap: () => state.cmap,
      // libraryId показывает, что файл уже лежит в библиотеке: гостевое
      // сохранение такого файла создало бы лишнюю копию.
      getFile: () => ({ sessionId: state.sessionId, filename: state.filename, libraryId: state.libraryId }),
      onSaved: (record) => {
        state.libraryId = record.id;
        state.libraryOwnerId = record.owner_id;
        account.setFile(annotationFile());
        updateAccountContext();
      },
      onClaimed: (record) => {
        state.libraryId = record.id;
        state.libraryOwnerId = record.owner_id;
        account.setFile(annotationFile());
        updateAccountContext();
      },
      onWorkspace: (workspace) => {
        document.body.dataset.workspaceKind = workspace?.kind || "personal";
      },
      onAuthChange: (user) => {
        state.user = user;
        updateAccountContext();
        // Гость открыл локальный скан и вошёл — сохраняем работу как v.0 Raw.
        if (user && state.sessionId && !state.libraryId) account.claimSession?.(state.sessionId);
      },
      onOpenLibrary: (item) => openLibraryItem(item),
      onOpenResult: (result) => {
        account.close();
        applyUpload(result);
        setStatus("status.opened", { name: result.filename }, "ok");
        showToast(t("status.opened", { name: result.filename }), "success");
      },
      onRequestAnnotate: () => startAnnotation(),
      onStartAnnotate: () => startAnnotation(),
      onAnnotationAdded: (mark) => {
        // Сервер хранит X/Y, карта рисует col/row — приводим к одному виду.
        const normalized = { ...mark, col: mark.col ?? mark.x ?? 0, row: mark.row ?? mark.y ?? 0 };
        state.annotations = [...state.annotations, normalized];
        map.setAnnotations(state.annotations);
        surface.setAnnotations(state.annotations);
        account.setFile(annotationFile());
        account.render();
      },
      onAnnotationUpdated: (mark) => {
        const normalized = { ...mark, col: mark.col ?? mark.x ?? 0, row: mark.row ?? mark.y ?? 0 };
        state.annotations = state.annotations.map((entry) =>
          entry.id === mark.id ? { ...entry, ...normalized } : entry,
        );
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
      },
    },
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
    transferBtn: el.analysisTransfer,
    clearBtn: el.analysisClearScene,
    canvas: el.analysisMap,
    getMapCanvas: () => map?.canvas,
    getDimensions: () => ({ cols: state.cols, rows: state.rows }),
    spinner: el.analysisSpinner,
    body: el.analysisBody,
    status: el.analysisStatus,
    request: (path, options) => account.api(path, options),
    getContext: () => ({
      sessionId: state.sessionId,
      channels: state.channels,
      labels: state.labels,
      height: state.geometryChannel,
      second: pickSecondChannel(state.channels, state.geometryChannel),
    }),
    onPoints: (points) => {
      map.setMarkers(points);
      surface?.setMarkers(points);
      syncAiClear?.();
    },
    onCells: (cells) => {
      map.setCells(cells);
      syncAiClear?.();
    },
    onSelect: (index) => map.setSelectedCell(index),
    onResult: () => syncCellParams(),
    onClear: () => {
      map.setCells([]);
      map.setMarkers([]);
      surface?.setMarkers([]);
      surface?.setSelectedMarker(-1);
      syncAiClear?.();
    },
    toast: showToast,
  });
  // Отметки ИИ можно снять прямо со сцены: кнопка видна, пока есть разметка.
  function syncAiClear() {
    const button = $("ai-clear-btn");
    if (!button) return;
    button.hidden = !(map?.markers?.length || map?.cells?.length);
  }
  $("ai-clear-btn")?.addEventListener("click", () => {
    analysisPanel?.clearScene?.();
    syncAiClear();
  });
  // Клик по точке ИИ на 2D или 3D: подсветка и подпись.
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
      labels: state.labels,
    }),
    toast: showToast,
    onChange: (open) => el.surfaceBtn?.classList.toggle("active", open),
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
  if (el.commandPalette) bindMovableDialog(el.commandPalette);
  bindMovableDialog($("gallery-dialog"));
  bindMovableDialog($("library-dialog"));
  bindMovableDialog($("color-dialog"));
  bindMovableDialog($("settings-dialog"));
  bindMovableDialog($("help-dialog"));
  bindMovableDialog($("docs-dialog"));
  bindMovableDialog($("account-dialog"));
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
    if (el.offlineBanner) el.offlineBanner.hidden = true;
  } else if (isRemoteOrigin()) {
    // На статическом сайте backend отсутствует штатно: не показываем ошибку
    // на старте, чтобы экран совпадал с обычным рабочим состоянием.
    // Предупреждение появится только при попытке загрузить .spm.
    setStatus("status.readyHint", null, "idle");
  } else {
    setStatus(key, null, "error");
    showToast(t(key) || t("toast.offline"), "error");
  }
}

boot();

/* --------------------- Перетаскиваемые и масштабируемые окна --------------------- */
function enableMovableDialogs() {
  document.querySelectorAll(".dialog-box.movable").forEach((box) => {
    const handle = box.querySelector(".dialog-head") || box;
    handle.style.cursor = "move";
    let dragging = false;
    let startX = 0, startY = 0, startLeft = 0, startTop = 0;
    let maximized = false;
    let prevStyle = null;

    handle.addEventListener("mousedown", (event) => {
      if (event.target.closest("button, input, select, textarea, a, .dialog-head button")) return;
      const rect = box.getBoundingClientRect();
      dragging = true;
      startX = event.clientX;
      startY = event.clientY;
      startLeft = rect.left;
      startTop = rect.top;
      box.style.position = "fixed";
      box.style.left = rect.left + "px";
      box.style.top = rect.top + "px";
      box.style.margin = "0";
      box.style.transform = "none";
      event.preventDefault();
    });
    handle.addEventListener("dblclick", (event) => {
      if (event.target.closest("button, input, select, textarea, a")) return;
      if (!maximized) {
        prevStyle = { width: box.style.width, height: box.style.height, left: box.style.left, top: box.style.top };
        box.style.left = "8px";
        box.style.top = "8px";
        box.style.width = "calc(100vw - 16px)";
        box.style.height = "calc(100vh - 16px)";
        maximized = true;
      } else {
        if (prevStyle) {
          box.style.left = prevStyle.left;
          box.style.top = prevStyle.top;
          box.style.width = prevStyle.width;
          box.style.height = prevStyle.height;
        }
        maximized = false;
      }
    });
    window.addEventListener("mousemove", (event) => {
      if (!dragging) return;
      box.style.left = startLeft + (event.clientX - startX) + "px";
      box.style.top = startTop + (event.clientY - startY) + "px";
    });
    window.addEventListener("mouseup", () => { dragging = false; });
  });
}
enableMovableDialogs();
applyLanguage(prefs.lang);




