/*
 * 2D-карта канала: рендер матрицы, линия разреза A-B, выбор видимой половины
 * и выделение области для Ra/Rq.
 *
 * Повторяет CutView2D из viewer3d.py:
 *   cut_mode — два клика (A, затем B) задают линию, после чего режим гаснет;
 *   после разреза клик по стороне линии переключает половину 1 или 2
 *   (по знаку векторного произведения, как в mousePressEvent);
 *   скрытые половины заштриховываются (красный — половина 1, жёлтый — 2).
 */

import { sampleColor } from "./palette.js";

const MAX_CANVAS_SIDE = 1024;

export class MapView {
  constructor(canvas, emptyEl) {
    this.canvas = canvas;
    this.context = canvas.getContext("2d");
    this.emptyEl = emptyEl;

    this.rows = 0;
    this.cols = 0;
    this.values = null;
    this.colorFn = null;
    this.ratio = 1;

    this.mode = null; // null | "cut" | "roughness"
    this.cutA = null;
    this.cutB = null;
    this.cutLine = null; // { a, b } после применения разреза
    this.part1Visible = true;
    this.part2Visible = true;
    this.mousePos = null;
    this.rect = null;
    this.selecting = false;

    this.onRoughness = null;
    this.onCut = null;
    this.onTogglePart = null;
    this.onHint = null;

    this._bindEvents();
  }

  _bindEvents() {
    this.canvas.addEventListener("pointerdown", (event) => this._pointerDown(event));
    this.canvas.addEventListener("pointermove", (event) => this._pointerMove(event));
    this.canvas.addEventListener("pointerup", (event) => this._pointerUp(event));
    this.canvas.addEventListener("pointercancel", () => {
      this.selecting = false;
    });
    this.canvas.addEventListener("dblclick", () => {
      if (this.onReset) this.onReset();
      else this.reset();
    });
    this.canvas.addEventListener("pointerleave", () => {
      if (this.mode === "cut" && this.cutA && !this.cutB) {
        this.mousePos = null;
        this.render();
      }
    });
  }

  setData(values, rows, cols) {
    this.values = values;
    this.rows = rows;
    this.cols = cols;

    const ratio = Math.min(1, MAX_CANVAS_SIDE / Math.max(rows, cols));
    this.canvas.width = Math.max(1, Math.round(cols * ratio));
    this.canvas.height = Math.max(1, Math.round(rows * ratio));
    this.ratio = ratio;

    if (this.emptyEl) this.emptyEl.classList.add("hidden");
  }

  setColorFn(colorFn) {
    this.colorFn = colorFn;
  }

  setPartVisibility(part1Visible, part2Visible) {
    this.part1Visible = part1Visible;
    this.part2Visible = part2Visible;
    this.render();
  }

  render() {
    if (!this.values || !this.colorFn) return;

    const { width, height } = this.canvas;
    const image = this.context.createImageData(width, height);
    const ratio = this.ratio;

    for (let y = 0; y < height; y += 1) {
      const sourceRow = Math.min(this.rows - 1, Math.floor(y / ratio));
      for (let x = 0; x < width; x += 1) {
        const sourceCol = Math.min(this.cols - 1, Math.floor(x / ratio));
        const value = this.values[sourceRow * this.cols + sourceCol];
        const { r, g, b } = this.colorFn(value);
        const i = (y * width + x) * 4;
        image.data[i] = Math.round(Math.min(1, Math.max(0, r)) * 255);
        image.data[i + 1] = Math.round(Math.min(1, Math.max(0, g)) * 255);
        image.data[i + 2] = Math.round(Math.min(1, Math.max(0, b)) * 255);
        image.data[i + 3] = 255;
      }
    }
    this.context.putImageData(image, 0, 0);

    this._drawHatchedHalves();
    this._drawOverlays();
  }

  /* ---------------- штриховка скрытых половин разреза ---------------- */

  _drawHatchedHalves() {
    if (!this.cutLine) return;

    const { a, b } = this.cutLine;
    const scale = this.ratio;
    const ax = a.col * scale;
    const ay = a.row * scale;
    const bx = b.col * scale;
    const by = b.row * scale;

    let dx = bx - ax;
    let dy = by - ay;
    const len = Math.hypot(dx, dy);
    if (len < 1e-6) return;
    dx /= len;
    dy /= len;
    const nx = -dy;
    const ny = dx;

    // cross = dx*(py-ay) - dy*(px-ax) = n·(p-A); cross>0 — половина 1.
    if (!this.part1Visible) this._hatchHalf(ax, ay, dx, dy, nx, ny, +1, "#b43c3c");
    if (!this.part2Visible) this._hatchHalf(ax, ay, dx, dy, nx, ny, -1, "#b4a03c");
  }

  _hatchHalf(ax, ay, dx, dy, nx, ny, side, color) {
    const ctx = this.context;
    const BIG = 20000;

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(ax - dx * BIG, ay - dy * BIG);
    ctx.lineTo(ax + dx * BIG, ay + dy * BIG);
    ctx.lineTo(ax + dx * BIG + nx * side * BIG, ay + dy * BIG + ny * side * BIG);
    ctx.lineTo(ax - dx * BIG + nx * side * BIG, ay - dy * BIG + ny * side * BIG);
    ctx.closePath();
    ctx.clip();

    ctx.fillStyle = side > 0 ? "rgba(180,60,60,0.18)" : "rgba(180,160,60,0.18)";
    ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);

    ctx.strokeStyle = color;
    ctx.globalAlpha = 0.55;
    ctx.lineWidth = 1;
    const W = this.canvas.width;
    const H = this.canvas.height;
    for (let i = -H; i < W + H; i += 12) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i + H, H);
      ctx.stroke();
    }
    ctx.restore();
  }

  /* --------------------------- маркеры и линии --------------------------- */

  _drawOverlays() {
    const ctx = this.context;
    const scale = this.ratio;

    ctx.save();

    if (this.rect) {
      const { x1, y1, x2, y2 } = this.rect;
      ctx.fillStyle = "rgba(47, 184, 166, 0.18)";
      ctx.strokeStyle = "rgba(120, 240, 220, 0.95)";
      ctx.lineWidth = 1.5;
      ctx.setLineDash([]);
      ctx.fillRect(x1 * scale, y1 * scale, (x2 - x1) * scale, (y2 - y1) * scale);
      ctx.strokeRect(x1 * scale, y1 * scale, (x2 - x1) * scale, (y2 - y1) * scale);
    }

    // Применённый разрез — сплошная красная линия.
    if (this.cutLine) {
      const { a, b } = this.cutLine;
      ctx.strokeStyle = "#ff0000";
      ctx.lineWidth = 3;
      ctx.setLineDash([]);
      ctx.beginPath();
      ctx.moveTo(a.col * scale, a.row * scale);
      ctx.lineTo(b.col * scale, b.row * scale);
      ctx.stroke();
    }

    // Пунктир A → курсор, пока выбирается точка B.
    if (this.cutA && !this.cutB && this.mousePos && this.mode === "cut") {
      ctx.strokeStyle = "#ff9600";
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      ctx.moveTo(this.cutA.col * scale, this.cutA.row * scale);
      ctx.lineTo(this.mousePos.col * scale, this.mousePos.row * scale);
      ctx.stroke();
    }

    // Точки A и B.
    ctx.setLineDash([]);
    for (const [point, fill, label] of [
      [this.cutA, "#ffff00", "A"],
      [this.cutB, "#00ff00", "B"],
    ]) {
      if (!point) continue;
      const x = point.col * scale;
      const y = point.row * scale;
      ctx.fillStyle = fill;
      ctx.beginPath();
      ctx.arc(x, y, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#111";
      ctx.font = "bold 11px Arial";
      ctx.fillText(label, x + 10, y + 4);
    }

    ctx.restore();
  }

  /* ------------------------------- события ------------------------------- */

  _toGrid(event) {
    const rect = this.canvas.getBoundingClientRect();
    const col = Math.floor(((event.clientX - rect.left) / rect.width) * this.cols);
    const row = Math.floor(((event.clientY - rect.top) / rect.height) * this.rows);
    return {
      col: Math.min(this.cols - 1, Math.max(0, col)),
      row: Math.min(this.rows - 1, Math.max(0, row)),
    };
  }

  _pointerDown(event) {
    if (!this.values) return;

    // После разреза клик по стороне линии переключает эту половину.
    if (this.cutLine && !this.mode) {
      event.preventDefault();
      const p = this._toGrid(event);
      const { a, b } = this.cutLine;
      const cross = (b.col - a.col) * (p.row - a.row) - (b.row - a.row) * (p.col - a.col);
      if (this.onTogglePart) this.onTogglePart(cross > 0 ? 1 : 2);
      return;
    }

    if (!this.mode) return;
    event.preventDefault();

    if (this.mode === "cut") {
      const point = this._toGrid(event);
      if (!this.cutA || this.cutB) {
        // Новый разрез заменяет старый: старый срез снимаем сразу, как только
        // выбрана точка A.
        if (this.cutLine) {
          this.cutLine = null;
          if (this.onCutCleared) this.onCutCleared();
        }
        this.cutA = point;
        this.cutB = null;
        this.mousePos = point;
        this.onHint("Точка A выбрана → кликните для точки B");
      } else {
        this.cutB = point;
        if (Math.hypot(this.cutB.col - this.cutA.col, this.cutB.row - this.cutA.row) < 1) {
          this.cutB = null;
          return;
        }
        const a2 = this.cutA;
        const b2 = this.cutB;
        this.cutLine = { a: a2, b: b2 };
        this.mode = null;
        this.mousePos = null;
        if (this.onCut) this.onCut({ a: a2, b: b2 });
      }
      this.render();
      return;
    }

    if (this.mode === "roughness") {
      this.selecting = true;
      this.anchor = this._toGrid(event);
      this.rect = { x1: this.anchor.col, y1: this.anchor.row, x2: this.anchor.col, y2: this.anchor.row };
      try {
        this.canvas.setPointerCapture(event.pointerId);
      } catch (err) {
        /* синтетические pointerId — выделение работает и без capture */
      }
      this.render();
    }
  }

  _pointerMove(event) {
    if (!this.values) return;

    if (this.mode === "cut" && this.cutA && !this.cutB) {
      this.mousePos = this._toGrid(event);
      this.render();
      return;
    }

    if (this.mode === "roughness" && this.selecting) {
      const point = this._toGrid(event);
      const anchor = this.anchor;
      this.rect = {
        x1: Math.min(anchor.col, point.col),
        y1: Math.min(anchor.row, point.row),
        x2: Math.max(anchor.col, point.col),
        y2: Math.max(anchor.row, point.row),
      };
      this.render();
    }
  }

  _pointerUp() {
    if (!this.selecting) return;
    this.selecting = false;

    const rect = this.rect;
    if (!rect || rect.x2 - rect.x1 < 2 || rect.y2 - rect.y1 < 2) {
      this.onHint("Область слишком мала — выделите прямоугольник больше 2×2 пикселей");
      return;
    }
    if (this.onRoughness) this.onRoughness(rect);
  }

  setMode(mode) {
    this.mode = mode;
    if (mode === "cut") {
      this.rect = null;
      this.cutA = null;
      this.cutB = null;
      this.mousePos = null;
      // cutLine сохраняется: разрез живёт до явного сброса (как в viewer3d.py).
    } else if (mode === "roughness") {
      this.cutA = null;
      this.cutB = null;
      this.mousePos = null;
    }
    this.render();
  }

  reset() {
    this.mode = null;
    this.cutA = null;
    this.cutB = null;
    this.cutLine = null;
    this.mousePos = null;
    this.rect = null;
    this.selecting = false;
    this.render();
  }
}
