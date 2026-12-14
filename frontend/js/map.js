/*
 * 2D-карта канала.
 *
 * Данные рисуются в canvas с разрешением скана (pixelated), а вся векторная
 * графика — линия разреза, метки A/B, выделение области, измерение расстояния,
 * масштабная линейка — в отдельном overlay-canvas с учётом devicePixelRatio.
 * Раньше всё рисовалось в data-canvas и выглядело «пиксельным»; теперь линии
 * и подписи остаются гладкими при любом масштабе карты.
 */

import { t } from "./i18n.js";
import { formatLength, formatValue } from "./profile.js";

const MAX_CANVAS_SIDE = 1024;
const SELECT_MODES = ["rect", "circle", "lasso"];

export class MapView {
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

    this.mode = null; // null | "cut" | "roughness" | "distance"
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
    this.circle = null;

    this.measure = null;
    this.measureResult = null;

    // Масштаб 2D: 1 = вписать в панель, больше — увеличить и прокручивать.
    this.zoom = 1;
    this.annotations = [];
    // Точки ИИ-анализа: пик, впадина, адгезия, пучок волокон, филоподия.
    this.markers = [];
    this.selectedMarker = -1;
    // Акценты из текущей палитры: выделение, точки ИИ, контуры клеток.
    this.accentColors = null;
    this.onMarkerClick = null;
    // Контурные маски клеток от ИИ-анализа: список объектов с contour и centroid.
    this.cells = [];
    this.selectedCell = -1;
    this.onCellPick = null;
    this.onAnnotate = null;
    this.onAnnotationClick = null;
    this.onAnnotationContext = null;
    this.onZoom = null;
    this.hoverMark = null;
    this.hoverPos = null;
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
      // Карта масштабируется под панель, а не остаётся размером скана
      // в пикселях (на большом экране иначе терялась половина площади).
      new ResizeObserver(() => this.fit()).observe(this.wrap);
    }
  }

  /** Вписать карту в панель с сохранением пропорций скана. */
  fit() {
    if (!this.wrap || !this.values) return;
    const boxWidth = this.wrap.clientWidth;
    const boxHeight = this.wrap.clientHeight;
    if (!boxWidth || !boxHeight) return;

    const aspect = this.cols / this.rows;
    let width = boxWidth;
    let height = width / aspect;
    if (height > boxHeight) {
      height = boxHeight;
      width = height * aspect;
    }

    this.canvas.style.width = `${Math.max(1, Math.floor(width * this.zoom))}px`;
    this.canvas.style.height = `${Math.max(1, Math.floor(height * this.zoom))}px`;
    void this.canvas.offsetHeight;
    this.drawOverlay();
    this.onZoom?.(this.zoom);
  }

  _bindEvents() {
    this.canvas.addEventListener("pointerdown", (event) => this._pointerDown(event));
    this.canvas.addEventListener("pointermove", (event) => this._pointerMove(event));
    this.canvas.addEventListener("pointerup", () => this._pointerUp());
    this.canvas.addEventListener("contextmenu", (event) => {
      if (!this.values) return;
      const mark = this._annotationAt(this._toGrid(event));
      if (mark) {
        event.preventDefault();
        this.onAnnotationContext?.(mark, event);
      }
    });
    this.canvas.addEventListener("pointercancel", () => {
      this.selecting = false;
    });
    this.canvas.addEventListener("dblclick", () => {
      if (this.onReset) this.onReset();
      else this.reset();
    });
    this.canvas.addEventListener("pointerleave", () => {
      this._setHoverCursor(false);
      const hadTooltip = Boolean(this.hoverMark);
      this.hoverMark = null;
      this.hoverPos = null;
      if (this.mode === "cut" && this.cutA && !this.cutB) {
        this.mousePos = null;
        this.drawOverlay();
      } else if (hadTooltip) {
        this.drawOverlay();
      }
    });

    const wheelTarget = this.wrap || this.canvas;
    wheelTarget.addEventListener(
      "wheel",
      (event) => {
        if (!this.values) return;
        // Страница не прокручивается, поэтому колесо над картой — масштаб.
        event.preventDefault();
        this.zoomAt(event.clientX, event.clientY, event.deltaY < 0 ? 1.2 : 1 / 1.2);
      },
      { passive: false },
    );
    wheelTarget.addEventListener("scroll", () => this.drawOverlay());
  }

  /** Увеличить/уменьшить 2D вокруг курсора. */
  zoomAt(clientX, clientY, factor) {
    if (!this.wrap || !this.values) return;
    const rect = this.canvas.getBoundingClientRect();
    const relX = (clientX - rect.left) / Math.max(1, rect.width);
    const relY = (clientY - rect.top) / Math.max(1, rect.height);
    const before = this.zoom;
    this.zoom = Math.min(16, Math.max(1, this.zoom * factor));
    if (this.zoom === before) return;
    this.fit();
    const after = this.canvas.getBoundingClientRect();
    const wrapRect = this.wrap.getBoundingClientRect();
    this.wrap.scrollLeft += after.left + relX * after.width - (wrapRect.left + this.wrap.clientWidth / 2);
    this.wrap.scrollTop += after.top + relY * after.height - (wrapRect.top + this.wrap.clientHeight / 2);
    this.drawOverlay();
  }

  setZoom(value) {
    const next = Math.min(16, Math.max(1, Number(value) || 1));
    if (!this.wrap || !this.values) {
      this.zoom = next;
      this.fit();
      this.drawOverlay();
      return;
    }
    // Центр, который виден в обрезе панели, остаётся в центре после
    // изменения масштаба. Раньше ползунок оставлял прокрутку в углу (0,0)
    // и изображение «уезжало» в левый верхний угол.
    const wrap = this.wrap;
    const wrapRect = wrap.getBoundingClientRect();
    const rect = this.canvas.getBoundingClientRect();
    const centerX = rect.width ? (wrapRect.left + wrap.clientWidth / 2 - rect.left) / rect.width : 0.5;
    const centerY = rect.height ? (wrapRect.top + wrap.clientHeight / 2 - rect.top) / rect.height : 0.5;
    this.zoom = next;
    this.fit();
    const after = this.canvas.getBoundingClientRect();
    wrap.scrollLeft = centerX * after.width - wrap.clientWidth / 2;
    wrap.scrollTop = centerY * after.height - wrap.clientHeight / 2;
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

  /** Точки ИИ-анализа клетки: клик по кольцу открывает подпись точки. */
  setMarkers(list) {
    this.markers = Array.isArray(list) ? list : [];
    this.selectedMarker = -1;
    this.drawOverlay();
  }

  /** Подсветить точку ИИ-анализа по номеру. */
  setSelectedMarker(index) {
    this.selectedMarker = Number.isInteger(index) ? index : -1;
    this.drawOverlay();
  }

  /** Цвета выделения и точек из текущей палитры (см. paletteAccents). */
  setAccentColors(colors) {
    this.accentColors = colors && colors.main ? colors : null;
    this.drawOverlay();
  }

  /** Номер точки ИИ-анализа под указателем, -1 если ни одной. */
  _markerAt(point) {
    if (!this.markers.length) return -1;
    // Кольцо точки — около 9 px, берём запас до 11 px.
    const tolerance = (11 / Math.max(1, this._box().width)) * Math.max(1, this.cols);
    let best = -1;
    let bestDistance = tolerance;
    for (let i = this.markers.length - 1; i >= 0; i -= 1) {
      const mark = this.markers[i];
      if (!Number.isFinite(mark.col) || !Number.isFinite(mark.row)) continue;
      const distance = Math.hypot(point.col - mark.col, point.row - mark.row);
      if (distance <= bestDistance) {
        bestDistance = distance;
        best = i;
      }
    }
    return best;
  }

  /** Контуры клеток от ИИ-анализа (массив объектов cell). */
  setCells(list) {
    this.cells = Array.isArray(list) ? list : [];
    this.selectedCell = this.cells.length ? 0 : -1;
    this.drawOverlay();
  }

  setSelectedCell(index) {
    if (!this.cells.length) { this.selectedCell = -1; return; }
    this.selectedCell = Math.max(0, Math.min(index, this.cells.length - 1));
    this.drawOverlay();
  }

  /** Курсор над пометкой: подсказка, что её можно открыть. */
  _setHoverCursor(active) {
    const next = active ? "pointer" : "";
    if (this.canvas.style.cursor !== next) this.canvas.style.cursor = next;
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

    if (this.emptyEl) this.emptyEl.classList.add("hidden");
    this.fit();
    this.drawOverlay();
  }

  setColorFn(colorFn) {
    this.colorFn = colorFn;
  }

  setScale(nmPerPixel, unit) {
    this.nmPerPixel = Number.isFinite(nmPerPixel) ? nmPerPixel : 0;
    if (unit) this.unit = unit;
  }

  setPartVisibility(part1Visible, part2Visible) {
    this.part1Visible = part1Visible;
    this.part2Visible = part2Visible;
    this.render();
  }

  render() {
    if (!this.values || !this.colorFn) return;

    const { width, height } = this.canvas;
    const image = this.contextCreate();
    const ratio = this.ratio;

    for (let y = 0; y < height; y += 1) {
      const sourceRow = Math.min(this.rows - 1, Math.floor(y / ratio));
      for (let x = 0; x < width; x += 1) {
        const sourceCol = Math.min(this.cols - 1, Math.floor(x / ratio));
        const value = this.values[sourceRow * this.cols + sourceCol];
        const { r, g, b } = this.colorFn(value);
        const i = (y * width + x) * 4;
        image.data[i] = Math.round(clamp01(r) * 255);
        image.data[i + 1] = Math.round(clamp01(g) * 255);
        image.data[i + 2] = Math.round(clamp01(b) * 255);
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

  /* ------------------------------ координаты ------------------------------ */

  _box() {
    const rect = this.canvas.getBoundingClientRect();
    return { width: Math.max(1, rect.width), height: Math.max(1, rect.height) };
  }

  _toCss(col, row) {
    // Обратное к _toGrid: центр пикселя — в середине его клетки.
    const box = this._box();
    return {
      x: ((col + 0.5) / Math.max(1, this.cols)) * box.width,
      y: ((row + 0.5) / Math.max(1, this.rows)) * box.height,
    };
  }

  _toGrid(event, clamp = true) {
    const rect = this.canvas.getBoundingClientRect();
    // Координаты — центры пикселей: край холста лежит на полпикселя дальше
    // первого и последнего пикселя. Иначе обводка по краю скана теряла
    // последний столбец и строку: их центры ложились ровно на её границу.
    const col = ((event.clientX - rect.left) / Math.max(1, rect.width)) * this.cols - 0.5;
    const row = ((event.clientY - rect.top) / Math.max(1, rect.height)) * this.rows - 0.5;
    if (!clamp) return { col, row };
    return {
      col: Math.min(this.cols - 1, Math.max(0, col)),
      row: Math.min(this.rows - 1, Math.max(0, row)),
    };
  }

  /* -------------------------------- overlay -------------------------------- */

  drawOverlay() {
    const overlay = this.overlay;
    if (!overlay || !this.overlayCtx) return;

    // Overlay повторяет прямоугольник карты внутри её обёртки: CSS-проценты
    // не годятся, потому что canvas вписывается по пропорциям и не растянут.
    const parent = overlay.offsetParent;
    const rect = this.canvas.getBoundingClientRect();
    if (parent) {
      // Принудительный reflow: после изменения размера холста при масштабе
      // flex-центрирование обновляет offsetLeft/offsetTop не синхронно,
      // и overlay «съезжал» с карты. Чтение offsetHeight форсирует расчёт.
      void this.canvas.offsetHeight;
      // offsetLeft/offsetTop не зависят от прокрутки контейнера. Координаты
      // через getBoundingClientRect менялись при каждом скролле, и векторный
      // слой «съезжал» с карты при увеличении 2D.
      const aligned = this.canvas.offsetParent === parent;
      const parentRect = aligned ? null : parent.getBoundingClientRect();
      overlay.style.left = aligned
        ? `${this.canvas.offsetLeft}px`
        : `${rect.left - parentRect.left}px`;
      overlay.style.top = aligned
        ? `${this.canvas.offsetTop}px`
        : `${rect.top - parentRect.top}px`;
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
    if (!this.values) return;

    // Выделение и точки красятся из палитры скана; тема приложения — запасной вариант.
    const accent = (this.accentColors && this.accentColors.main) || cssVar("--accent", "#5ee9c6");
    const danger = cssVar("--danger", "#f27d7d");
    const warn = (this.accentColors && this.accentColors.alt) || cssVar("--warn", "#f5b759");
    const text = cssVar("--text", "#e8eef5");
    const surface = cssVar("--surface", "#0d1016");

    this._drawHiddenHalves(ctx, accent, danger, warn);
    this._drawCut(ctx, { accent, surface });
    this._drawSelection(ctx, accent);
    this._drawAnnotateDraft(ctx, { accent });
    this._drawMeasure(ctx, { accent, surface, text });
    this._drawScaleBar(ctx, { accent, surface, text });
    this._drawAnnotations(ctx, { accent });
    this._drawMarkers(ctx, { accent, warn });
    this._drawCells(ctx, { accent, warn, text });
    this._drawHoverCard(ctx);
  }

  /** Карточка пометки при наведении: название и описание. */
  _drawHoverCard(ctx) {
    const mark = this.hoverMark;
    if (!mark || !this.hoverPos) return;
    const box = this._box();
    const title = String(mark.title || t("marks.none"));
    const body = String(mark.body || "").replace(/\s+/g, " ").trim();
    ctx.save();
    ctx.font = '600 11px "Golos Text", system-ui, sans-serif';
    const titleWidth = ctx.measureText(title).width;
    ctx.font = '11px "Golos Text", system-ui, sans-serif';
    const lines = wrapText(ctx, body || t("marks.noBody"), 230);
    const bodyWidth = Math.max(0, ...lines.map((line) => ctx.measureText(line).width));
    const width = Math.min(250, Math.max(120, titleWidth, bodyWidth) + 20);
    const height = 26 + lines.length * 15;
    let x = this.hoverPos.x + 16;
    let y = this.hoverPos.y + 16;
    if (x + width > box.width - 6) x = this.hoverPos.x - width - 12;
    if (y + height > box.height - 6) y = this.hoverPos.y - height - 12;
    x = Math.max(6, x);
    y = Math.max(6, y);

    ctx.fillStyle = hexToRgba(cssVar("--surface", "#0d1016"), 0.94);
    roundedRectPath(ctx, x, y, width, height, 6);
    ctx.fill();
    ctx.strokeStyle = hexToRgba(cssVar("--accent", "#5ee9c6"), 0.55);
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.fillStyle = cssVar("--text", "#e8eef5");
    ctx.font = '600 11px "Golos Text", system-ui, sans-serif';
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    ctx.fillText(clipText(ctx, title, width - 20), x + 10, y + 7);
    ctx.fillStyle = cssVar("--muted", "#9aa28c");
    ctx.font = '11px "Golos Text", system-ui, sans-serif';
    lines.forEach((line, index) => {
      ctx.fillText(line, x + 10, y + 24 + index * 15);
    });
    ctx.restore();
  }

  /** Пометка под точкой карты: внутри области или рядом со значком. */
  _annotationAt(point) {
    if (!this.annotations.length) return null;
    // Радиус попадания по значку — чуть больше самого кружка (~9 px).
    const tolerance = (12 / Math.max(1, this._box().width)) * Math.max(1, this.cols);
    let nearest = null;
    let area = null;
    for (const mark of this.annotations) {
      if (!Number.isFinite(mark.col) || !Number.isFinite(mark.row)) continue;
      const width = Number(mark.width) || 0;
      const height = Number(mark.height) || 0;
      if (
        !area &&
        width > 0 &&
        height > 0 &&
        Math.abs(point.col - mark.col) <= width / 2 &&
        Math.abs(point.row - mark.row) <= height / 2
      ) {
        area = mark;
      }
      const distance = Math.hypot(point.col - mark.col, point.row - mark.row);
      if (distance <= tolerance && (!nearest || distance < nearest.distance)) {
        nearest = { mark, distance };
      }
    }
    // Значок с номером рисуется поверх заливки области, поэтому он и главнее.
    if (nearest) return nearest.mark;
    return area;
  }

  _drawAnnotations(ctx, { accent }) {
    if (!this.annotations.length) return;
    ctx.save();
    ctx.font = '600 7.5px ui-monospace, "Cascadia Mono", monospace';
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    this.annotations.forEach((mark, index) => {
      if (!Number.isFinite(mark.col) || !Number.isFinite(mark.row)) return;
      const width = Number(mark.width) || 0;
      const height = Number(mark.height) || 0;
      if (width > 0 && height > 0) {
        const a = this._toCss(mark.col - width / 2, mark.row - height / 2);
        const b = this._toCss(mark.col + width / 2, mark.row + height / 2);
        ctx.fillStyle = hexToRgba(accent, 0.14);
        ctx.fillRect(a.x, a.y, b.x - a.x, b.y - a.y);
        ctx.strokeStyle = accent;
        ctx.lineWidth = 1.4;
        ctx.strokeRect(a.x, a.y, b.x - a.x, b.y - a.y);
      }
      const point = this._toCss(mark.col, mark.row);
      ctx.fillStyle = hexToRgba(accent, 0.18);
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

  /** Точки ИИ-анализа: кольцо с номером, кончик филоподии — янтарный. */
  _drawMarkers(ctx, { accent, warn }) {
    if (!this.markers.length) return;
    ctx.save();
    ctx.font = '600 7.5px ui-monospace, "Cascadia Mono", monospace';
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    this.markers.forEach((mark, index) => {
      if (!Number.isFinite(mark.col) || !Number.isFinite(mark.row)) return;
      const point = this._toCss(mark.col, mark.row);
      const color = mark.key === "protrusion" ? warn : accent;
      if (index === this.selectedMarker) {
        ctx.fillStyle = hexToRgba(color, 0.38);
        ctx.beginPath();
        ctx.arc(point.x, point.y, 13, 0, Math.PI * 2);
        ctx.fill();
      }
      // Точки нейросети — ромб, пометки пользователя — круг: их не спутать.
      ctx.save();
      ctx.translate(point.x, point.y);
      ctx.rotate(Math.PI / 4);
      ctx.fillStyle = hexToRgba(color, 0.18);
      ctx.fillRect(-7, -7, 14, 14);
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.3;
      ctx.strokeRect(-5.5, -5.5, 11, 11);
      ctx.restore();
      ctx.fillStyle = color;
      ctx.fillText(String(index + 1), point.x, point.y + 0.5);
    });
    ctx.restore();
  }

  /** Рамка будущей пометки, пока пользователь тянет область. */
  _drawAnnotateDraft(ctx, { accent }) {
    if (!this.annotateRect) return;
    const { x1, y1, x2, y2 } = this.annotateRect;
    const a = this._toCss(x1, y1);
    const b = this._toCss(x2, y2);
    ctx.save();
    ctx.setLineDash([5, 4]);
    ctx.strokeStyle = accent;
    ctx.lineWidth = 1.6;
    ctx.fillStyle = hexToRgba(accent, 0.12);
    ctx.fillRect(a.x, a.y, b.x - a.x, b.y - a.y);
    ctx.strokeRect(a.x, a.y, b.x - a.x, b.y - a.y);
    ctx.restore();
  }

  _drawHiddenHalves(ctx, accent, danger, warn) {
    if (!this.cutLine) return;
    const { a, b } = this.cutLine;
    if (this.part1Visible && this.part2Visible) return;

    const A = this._toCss(a.col, a.row);
    const B = this._toCss(b.col, b.row);
    let dx = B.x - A.x;
    let dy = B.y - A.y;
    const len = Math.hypot(dx, dy);
    if (len < 1e-6) return;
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

      ctx.fillStyle = hexToRgba(color, alpha);
      ctx.fillRect(0, 0, this._box().width, this._box().height);

      ctx.strokeStyle = hexToRgba(color, 0.5);
      ctx.lineWidth = 1;
      for (let i = -this._box().height; i < this._box().width + this._box().height; i += 10) {
        ctx.beginPath();
        ctx.moveTo(i, 0);
        ctx.lineTo(i + this._box().height, this._box().height);
        ctx.stroke();
      }
      ctx.restore();
    };

    if (!this.part1Visible) drawHalf(1, danger, 0.16);
    if (!this.part2Visible) drawHalf(-1, warn, 0.16);
  }

  _drawCut(ctx, { accent, surface }) {
    if (!this.cutLine) return;
    const { a, b } = this.cutLine;
    const A = this._toCss(a.col, a.row);
    const B = this._toCss(b.col, b.row);

    ctx.save();
    ctx.lineCap = "round";
    // Вся прямая разреза: профиль строится до краёв скана, поэтому линия
    // продолжается за A и B тонким пунктиром.
    const box = this._box();
    const dx = B.x - A.x;
    const dy = B.y - A.y;
    const length = Math.hypot(dx, dy) || 1;
    const far = Math.hypot(box.width, box.height) * 2;
    ctx.setLineDash([3, 4]);
    ctx.strokeStyle = hexToRgba(accent, 0.42);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(A.x - (dx / length) * far, A.y - (dy / length) * far);
    ctx.lineTo(B.x + (dx / length) * far, B.y + (dy / length) * far);
    ctx.stroke();
    ctx.setLineDash([]);
    // Мягкое свечение вместо «пиксельной» красной линии.
    ctx.shadowColor = hexToRgba(accent, 0.55);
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
    ctx.fillStyle = hexToRgba(surface, 0.92);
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

  /** Контуры клеток от ИИ-анализа: каждая клетка — контур + номер + подпись. */
  _drawCells(ctx, { accent, warn, text }) {
    if (!this.cells.length) return;
    ctx.save();
    ctx.lineWidth = 1.6;
    ctx.font = '600 9px ui-monospace, "Cascadia Mono", monospace';
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    this.cells.forEach((cell, index) => {
      const contour = Array.isArray(cell.contour) ? cell.contour : [];
      if (!contour.length) return;
      const selected = index === this.selectedCell;
      const color = selected ? accent : warn;
      ctx.fillStyle = selected ? hexToRgba(accent, 0.18) : hexToRgba(warn, 0.12);
      ctx.strokeStyle = color;
      ctx.beginPath();
      const first = this._toCss(contour[0][0], contour[0][1]);
      ctx.moveTo(first.x, first.y);
      for (let i = 1; i < contour.length; i += 1) {
        const point = this._toCss(contour[i][0], contour[i][1]);
        ctx.lineTo(point.x, point.y);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Номер клетки у центроида.
      const centroid = Array.isArray(cell.centroid) ? cell.centroid : null;
      if (centroid) {
        const point = this._toCss(centroid[0], centroid[1]);
        ctx.fillStyle = hexToRgba(color, 0.85);
        ctx.beginPath();
        ctx.arc(point.x, point.y, 11, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = readableOn(color);
        ctx.fillText(String(index + 1), point.x, point.y + 0.5);
      }
    });
    ctx.restore();
  }

  /** Какая клетка под точкой (по контуру/центроиду), -1 если ни одна. */
  _cellAt(point) {
    // Сначала — внутри контура.
    for (let i = this.cells.length - 1; i >= 0; i -= 1) {
      const cell = this.cells[i];
      const contour = Array.isArray(cell.contour) ? cell.contour : [];
      if (contour.length < 3) continue;
      if (this._pointInPolygon(point, contour)) return i;
    }
    // Запасной вариант — ближайший центроид.
    let nearest = -1;
    let best = 2.5;
    for (let i = 0; i < this.cells.length; i += 1) {
      const centroid = this.cells[i].centroid;
      if (!Array.isArray(centroid)) continue;
      const distance = Math.hypot(point.col - centroid[0], point.row - centroid[1]);
      if (distance < best) { best = distance; nearest = i; }
    }
    return nearest;
  }

  _pointInPolygon(point, polygon) {
    let inside = false;
    for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
      const xi = polygon[i][0], yi = polygon[i][1];
      const xj = polygon[j][0], yj = polygon[j][1];
      const intersect = ((yi > point.row) !== (yj > point.row))
        && (point.col < ((xj - xi) * (point.row - yi)) / (yj - yi) + xi);
      if (intersect) inside = !inside;
    }
    return inside;
  }

  _drawSelection(ctx, accent) {
    if (this.circle) {
      const center = this._toCss(this.circle.cx, this.circle.cy);
      const edge = this._toCss(this.circle.cx + this.circle.r, this.circle.cy);
      const radius = Math.hypot(edge.x - center.x, edge.y - center.y);

      ctx.save();
      ctx.fillStyle = hexToRgba(accent, 0.14);
      ctx.beginPath();
      ctx.arc(center.x, center.y, radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = accent;
      ctx.lineWidth = 1.4;
      ctx.setLineDash([6, 4]);
      ctx.stroke();
      ctx.restore();
    }

    if (this.rect) {
      const { x1, y1, x2, y2 } = this.rect;
      const A = this._toCss(x1, y1);
      const B = this._toCss(x2, y2);
      const width = B.x - A.x;
      const height = B.y - A.y;

      ctx.save();
      ctx.fillStyle = hexToRgba(accent, 0.14);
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
        if (index === 0) ctx.moveTo(css.x, css.y);
        else ctx.lineTo(css.x, css.y);
      });
      ctx.closePath();
      ctx.fillStyle = hexToRgba(accent, 0.12);
      ctx.fill();
      ctx.strokeStyle = accent;
      ctx.lineWidth = 1.4;
      ctx.setLineDash([6, 4]);
      ctx.stroke();
      ctx.restore();
    }
  }

  _drawMeasure(ctx, { accent, surface, text }) {
    if (!this.measure) return;
    const { a, b } = this.measure;
    const A = this._toCss(a.col, a.row);
    const B = this._toCss(b.col, b.row);

    ctx.save();
    ctx.lineCap = "round";
    ctx.shadowColor = hexToRgba(accent, 0.5);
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
    const parts = result
      ? [
          `L ${
            this.nmPerPixel
              ? formatLength(result.lateral_nm)
              : `${formatValue(result.length_px)} ${t("unit.px")}`
          }`,
          `ΔZ ${formatValue(result.dz)} ${this.unit}`.trim(),
          `${result.slope_deg.toFixed(1)}°`,
        ]
      : [
          `L ${
            this.nmPerPixel
              ? formatLength(this._lengthPx(a, b) * this.nmPerPixel)
              : `${formatValue(this._lengthPx(a, b))} ${t("unit.px")}`
          }`,
        ];

    const label = parts.join(" · ");
    ctx.font = '600 10px "JetBrains Mono", ui-monospace, monospace';
    const width = ctx.measureText(label).width + 14;
    const midX = (A.x + B.x) / 2;
    const midY = (A.y + B.y) / 2;
    const boxX = Math.min(this._box().width - width - 4, Math.max(4, midX - width / 2));
    const boxY = Math.max(4, midY - 26);

    ctx.fillStyle = hexToRgba(surface, 0.9);
    roundRect(ctx, boxX, boxY, width, 18, 5);
    ctx.fill();
    ctx.strokeStyle = hexToRgba(accent, 0.55);
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = text;
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText(label, boxX + 7, boxY + 9.5);
  }

  _drawScaleBar(ctx, { accent, surface, text }) {
    const nmPerPixel = this.nmPerPixel;
    if (!nmPerPixel || !this.values) return;
    const box = this._box();
    const nmPerCss = ((this.cols - 1) * nmPerPixel) / box.width;
    if (!Number.isFinite(nmPerCss) || nmPerCss <= 0) return;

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
    ctx.fillStyle = hexToRgba(surface, 0.78);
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

  /* ------------------------------- события ------------------------------- */

  _pointerDown(event) {
    if (!this.values) return;

    // Точка ИИ-анализа: клик по кольцу подсвечивает её и показывает подпись.
    // Проверяем раньше клетки — точка лежит внутри контура клетки.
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

    // Клетки: клик по контуру или внутри выделяет клетку и показывает её разбор.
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

    // Готовая пометка важнее разреза: клик по значку или внутри области
    // открывает пояснение преподавателя.
    if (!this.mode && this.annotations.length) {
      const mark = this._annotationAt(this._toGrid(event));
      if (mark) {
        event.preventDefault();
        this.onAnnotationClick?.(mark);
        return;
      }
    }

    // После разреза клик по стороне линии переключает эту половину.
    if (this.cutLine && !this.mode) {
      event.preventDefault();
      const point = this._toGrid(event);
      const { a, b } = this.cutLine;
      const cross = (b.col - a.col) * (point.row - a.row) - (b.row - a.row) * (point.col - a.col);
      if (this.onTogglePart) this.onTogglePart(cross > 0 ? 1 : 2);
      return;
    }

    if (!this.mode) {
      // Свободная рука: тянем камеру по 2D-карте, как в 3D.
      if (!this.wrap || this.zoom <= 1) return;
      this.pan = {
        x: event.clientX,
        y: event.clientY,
        left: this.wrap.scrollLeft,
        top: this.wrap.scrollTop,
      };
      try {
        this.canvas.setPointerCapture(event.pointerId);
      } catch (err) {
        /* без capture тоже работает */
      }
      event.preventDefault();
      return;
    }
    event.preventDefault();

    if (this.mode === "annotate") {
      // Клик — точечная пометка, протяжка — прямоугольная область.
      event.preventDefault();
      this.annotating = true;
      this.annotateStart = this._toGrid(event);
      this.annotateRect = null;
      try {
        this.canvas.setPointerCapture(event.pointerId);
      } catch (err) {
        /* синтетические pointerId — без capture тоже работает */
      }
      this.drawOverlay();
      return;
    }

    if (this.mode === "cut") {
      const point = this._toGrid(event);
      if (!this.cutA || this.cutB) {
        if (this.cutLine) {
          this.cutLine = null;
          if (this.onCutCleared) this.onCutCleared();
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
        // Режим гаснет сам: следующий клик по стороне линии скрывает половину.
        this.mode = null;
        this.mousePos = null;
        if (this.onCut) this.onCut(line);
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
        this.circle = null;
      } else if (this.selectShape === "circle") {
        const anchor = this._toGrid(event);
        this.anchor = anchor;
        this.circle = { cx: anchor.col, cy: anchor.row, r: 0 };
        this.rect = null;
        this.lasso = null;
      } else {
        const anchor = this._toGrid(event);
        this.anchor = anchor;
        this.rect = { x1: anchor.col, y1: anchor.row, x2: anchor.col, y2: anchor.row };
        this.lasso = null;
        this.circle = null;
      }
      try {
        this.canvas.setPointerCapture(event.pointerId);
      } catch (err) {
        /* синтетические pointerId — выделение работает и без capture */
      }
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
        if (this.onDistance) this.onDistance(this.measure);
      }
      this.drawOverlay();
    }
  }

  _pointerMove(event) {
    if (!this.values) return;

    if (this.pan) {
      const wrap = this.wrap;
      wrap.scrollLeft = this.pan.left - (event.clientX - this.pan.x);
      wrap.scrollTop = this.pan.top - (event.clientY - this.pan.y);
      this.canvas.style.cursor = "grabbing";
      this.drawOverlay();
      return;
    }

    // Без активного инструмента пометка или точка ИИ кликабельны.
    const hoverPoint = this._toGrid(event);
    const hoverMark = !this.mode && !this.annotating ? this._annotationAt(hoverPoint) : null;
    const changedMark = hoverMark !== this.hoverMark;
    this.hoverMark = hoverMark;
    if (hoverMark) {
      const rect = this.canvas.getBoundingClientRect();
      this.hoverPos = { x: event.clientX - rect.left, y: event.clientY - rect.top };
    } else {
      this.hoverPos = null;
    }
    this._setHoverCursor(
      Boolean(hoverMark) || this._markerAt(hoverPoint) >= 0,
    );
    if (changedMark) this.drawOverlay();

    if (this.annotating && this.annotateStart) {
      const point = this._toGrid(event);
      this.annotateRect = {
        x1: Math.min(this.annotateStart.col, point.col),
        y1: Math.min(this.annotateStart.row, point.row),
        x2: Math.max(this.annotateStart.col, point.col),
        y2: Math.max(this.annotateStart.row, point.row),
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
        if (this._lengthPx(last, point) > 1.2) this.lasso.push(point);
      } else if (this.selectShape === "circle") {
        const anchor = this.anchor;
        this.circle = {
          cx: anchor.col,
          cy: anchor.row,
          r: Math.hypot(point.col - anchor.col, point.row - anchor.row),
        };
      } else {
        const anchor = this.anchor;
        this.rect = {
          x1: Math.min(anchor.col, point.col),
          y1: Math.min(anchor.row, point.row),
          x2: Math.max(anchor.col, point.col),
          y2: Math.max(anchor.row, point.row),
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
    if (this.pan) {
      this.pan = null;
      this.canvas.style.cursor = "";
      return;
    }
    if (this.annotating) {
      this.annotating = false;
      const start = this.annotateStart;
      const rect = this.annotateRect;
      this.annotateStart = null;
      this.annotateRect = null;
      this.mode = null;
      this.drawOverlay();
      if (!start) return;
      const wide = rect && rect.x2 - rect.x1 >= 2 && rect.y2 - rect.y1 >= 2;
      this.onAnnotate?.(wide ? { rect } : start);
      return;
    }

    if (!this.selecting) return;
    this.selecting = false;

    if (this.selectShape === "circle") {
      const circle = this.circle;
      if (!circle || circle.r < 2) {
        this.onHint?.("small");
        this.circle = null;
        this.drawOverlay();
        return;
      }
      // Бэкенд принимает многоугольник: круг переводим в 48 точек.
      if (this.onRoughness) this.onRoughness({ polygon: this._circleToPolygon(circle) });
      return;
    }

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
          polygon: points.map((point) => [Number(point.col.toFixed(2)), Number(point.row.toFixed(2))]),
        });
      }
      return;
    }

    const rect = this.rect;
    if (!rect || rect.x2 - rect.x1 < 2 || rect.y2 - rect.y1 < 2) {
      this.onHint?.("small");
      return;
    }
    if (this.onRoughness) this.onRoughness({ rect });
  }

  /* -------------------------------- режимы -------------------------------- */

  setMode(mode) {
    const previous = this.mode;
    this.mode = mode;
    this._setHoverCursor(false);

    // Выделение живёт только в своём инструменте: раньше прямоугольник Ra/Rq
    // оставался висеть после переключения на разрез.
    if (mode !== "roughness") {
      this.rect = null;
      this.lasso = null;
      this.circle = null;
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
    this.circle = null;
    this.selecting = false;
    this.drawOverlay();
  }

  /** Круг → многоугольник для API (шероховатость и удаление области). */
  _circleToPolygon({ cx, cy, r }) {
    const steps = 48;
    const points = [];
    for (let i = 0; i < steps; i += 1) {
      const angle = (i / steps) * Math.PI * 2;
      const col = Math.min(this.cols - 1, Math.max(0, cx + Math.cos(angle) * r));
      const row = Math.min(this.rows - 1, Math.max(0, cy + Math.sin(angle) * r));
      points.push([Number(col.toFixed(2)), Number(row.toFixed(2))]);
    }
    return points;
  }

  setDistanceResult(result) {
    this.measureResult = result;
    this.drawOverlay();
  }

  clearSelection() {
    this.rect = null;
    this.lasso = null;
    this.circle = null;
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
    this.circle = null;
    this.selecting = false;
    this.measure = null;
    this.measureResult = null;
    this.part1Visible = true;
    this.part2Visible = true;
    this.drawOverlay();
  }
}

/* ------------------------------- утилиты ------------------------------- */

function clamp01(value) {
  return value < 0 ? 0 : value > 1 ? 1 : value;
}

function cssVar(name, fallback) {
  const value = getComputedStyle(document.body).getPropertyValue(name).trim();
  return value || fallback;
}

/** Светлый или тёмный текст — что читается на заливке этим цветом. */
function readableOn(color) {
  const match = /^#([0-9a-f]{6})$/i.exec(String(color).trim());
  if (!match) return "#0d1117";
  const value = parseInt(match[1], 16);
  const r = (value >> 16) & 255;
  const g = (value >> 8) & 255;
  const b = value & 255;
  const luminance = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
  return luminance > 0.6 ? "#0d1117" : "#f5f0e6";
}

function hexToRgba(color, alpha) {
  const ctx = hexToRgba.ctx || (hexToRgba.ctx = document.createElement("canvas").getContext("2d"));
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

function roundedRectPath(ctx, x, y, width, height, radius) {
  roundRect(ctx, x, y, width, height, radius);
}

/** Разбить текст на строки не шире maxWidth (по словам). */
function wrapText(ctx, text, maxWidth) {
  const words = String(text || "").split(" ").filter(Boolean);
  if (!words.length) return [""];
  const lines = [];
  let line = words[0];
  for (let i = 1; i < words.length; i += 1) {
    const next = `${line} ${words[i]}`;
    if (ctx.measureText(next).width <= maxWidth) line = next;
    else {
      lines.push(line);
      line = words[i];
    }
  }
  lines.push(line);
  return lines.slice(0, 4);
}

function clipText(ctx, text, maxWidth) {
  let value = String(text || "");
  if (ctx.measureText(value).width <= maxWidth) return value;
  while (value.length > 1 && ctx.measureText(`${value}…`).width > maxWidth) {
    value = value.slice(0, -1);
  }
  return `${value}…`;
}

function niceNumber(value) {
  const exponent = Math.floor(Math.log10(Math.max(1e-9, value)));
  const base = Math.pow(10, exponent);
  const normalized = value / base;
  const step = normalized >= 5 ? 5 : normalized >= 2 ? 2 : 1;
  return step * base;
}
