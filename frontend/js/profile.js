/*
 * Панель профиля разреза: график высот вдоль линии A-B с осями в единицах
 * измерения и подсказкой при наведении.
 */

import { t } from "./i18n.js";

export class ProfilePanel {
  constructor({ panel, canvas, metricsEl, closeEl, onClose, emptyText }) {
    this.panel = panel;
    this.canvas = canvas;
    this.metricsEl = metricsEl;
    this.emptyText = emptyText || "";
    this.data = null;
    this.hover = null;

    if (closeEl) closeEl.addEventListener("click", () => this.hide());
    if (onClose) this.onClose = onClose;

    canvas.addEventListener("pointermove", (event) => {
      if (!this.data) return;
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

  /** Сменить подпись пустого состояния (при переключении языка). */
  setEmptyText(text) {
    this.emptyText = text;
    this.redraw();
  }

  /** Перерисовать метрики и график (смена темы или языка). */
  refresh() {
    if (this.data) this._updateMetrics();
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
    if (this.onClose) this.onClose();
  }

  clear() {
    this.data = null;
    this.panel.hidden = true;
    this.metricsEl.textContent = "—";
  }

  _updateMetrics() {
    const data = this.data;
    if (!data) return;
    const unit = data.unit || "";
    // Без размера скана «нм» были бы обманом: показываем пройденный путь в пикселях.
    const length =
      data.scale_nm_per_pixel > 0
        ? formatLength(data.length_nm)
        : `${formatValue(data.length_px)} ${t("unit.px")}`;
    this.metricsEl.textContent = [
      `L ${length}`,
      `ΔZ ${formatValue(data.dz)} ${unit}`.trim(),
      `Ra ${formatValue(data.ra)} ${unit}`.trim(),
      `Rq ${formatValue(data.rq)} ${unit}`.trim(),
    ].join(" · ");
  }

  _plot(rect) {
    const width = Math.max(40, rect.width);
    const height = Math.max(30, rect.height);
    // Поля под подписи осей и размерные линии, как в NanoScope Analysis.
    const left = 58;
    const right = 46;
    const top = 30;
    const bottom = 36;
    return { left, top, width: width - left - right, height: height - top - bottom, cssWidth: width, cssHeight: height };
  }

  redraw() {
    const canvas = this.canvas;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;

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
    const totalX = distances.length
      ? distances[distances.length - 1]
      : scaled
        ? data.length_nm
        : data.length_px;
    const xLabel = scaled
      ? (value) => formatLength(value)
      : (value) => `${formatValue(value)} ${t("unit.px")}`;

    let lo = Math.min(...values);
    let hi = Math.max(...values);
    if (!Number.isFinite(lo) || !Number.isFinite(hi)) return;
    if (hi - lo < 1e-9) {
      lo -= 0.5;
      hi += 0.5;
    }
    const pad = (hi - lo) * 0.08;
    lo -= pad;
    hi += pad;

    const xOf = (index) => plot.left + (index / Math.max(1, values.length - 1)) * plot.width;
    const yOf = (value) => plot.top + plot.height - ((value - lo) / (hi - lo)) * plot.height;

    const accent = cssVar("--accent", "#5ee9c6");
    const line = cssVar("--line", "rgba(255,255,255,0.08)");
    const muted = cssVar("--muted", "#7f8a9c");
    const text = cssVar("--text-2", "#b4becd");

    // Сетка и подписи по высоте.
    ctx.font = '10px "JetBrains Mono", ui-monospace, monospace';
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    for (let step = 0; step <= 4; step += 1) {
      const value = lo + ((hi - lo) * step) / 4;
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

    // Наполнение и линия профиля.
    const gradient = ctx.createLinearGradient(0, plot.top, 0, plot.top + plot.height);
    gradient.addColorStop(0, hexToRgba(accent, 0.32));
    gradient.addColorStop(1, hexToRgba(accent, 0.02));

    ctx.beginPath();
    values.forEach((value, index) => {
      const x = xOf(index);
      const y = yOf(value);
      if (index === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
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
      if (index === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.strokeStyle = accent;
    ctx.lineWidth = 1.6;
    ctx.lineJoin = "round";
    ctx.stroke();

    // Средняя линия профиля.
    const mean = values.reduce((sum, value) => sum + value, 0) / values.length;
    ctx.setLineDash([4, 4]);
    ctx.strokeStyle = hexToRgba(muted, 0.7);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(plot.left, yOf(mean));
    ctx.lineTo(plot.left + plot.width, yOf(mean));
    ctx.stroke();
    ctx.setLineDash([]);

    // Ось X.
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    ctx.fillStyle = muted;
    for (let step = 0; step <= 4; step += 1) {
      const value = (totalX * step) / 4;
      const x = plot.left + (plot.width * step) / 4;
      ctx.beginPath();
      ctx.strokeStyle = line;
      ctx.moveTo(x, plot.top + plot.height);
      ctx.lineTo(x, plot.top + plot.height + 4);
      ctx.stroke();
      ctx.fillText(xLabel(value), x, plot.top + plot.height + 7);
    }

    // Размерные линии ширины и высоты с подписями, как в NanoScope Analysis.
    ctx.save();
    ctx.strokeStyle = hexToRgba(accent, 0.65);
    ctx.fillStyle = accent;
    ctx.lineWidth = 1;
    ctx.font = '10px "JetBrains Mono", ui-monospace, monospace';
    ctx.textAlign = "center";
    ctx.textBaseline = "bottom";
    const topY = plot.top - 12;
    drawDimension(ctx, plot.left, topY, plot.left + plot.width, topY, "h");
    ctx.fillText(`L ${xLabel(totalX)}`, plot.left + plot.width / 2, topY - 3);

    const rightX = plot.left + plot.width + 14;
    drawDimension(ctx, rightX, plot.top, rightX, plot.top + plot.height, "v");
    ctx.save();
    ctx.translate(rightX + 13, plot.top + plot.height / 2);
    ctx.rotate(-Math.PI / 2);
    ctx.textBaseline = "top";
    ctx.fillText(`H ${formatValue(hi - lo)} ${data.unit || ""}`.trim(), 0, 0);
    ctx.restore();

    // Подписи осей.
    ctx.fillStyle = muted;
    ctx.font = '9px "Golos Text", system-ui, sans-serif';
    ctx.textAlign = "center";
    ctx.textBaseline = "bottom";
    ctx.fillText(t("profile.axis.x"), plot.left + plot.width / 2, plot.top + plot.height + 34);
    ctx.save();
    ctx.translate(13, plot.top + plot.height / 2);
    ctx.rotate(-Math.PI / 2);
    ctx.textBaseline = "top";
    ctx.fillText(t("profile.axis.y"), 0, 0);
    ctx.restore();
    ctx.restore();

    // Наведение: вертикаль и подпись.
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

/* ------------------------------- утилиты ------------------------------- */

function cssVar(name, fallback) {
  const value = getComputedStyle(document.body).getPropertyValue(name).trim();
  return value || fallback;
}

function drawDimension(ctx, x1, y1, x2, y2, direction) {
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
  const arrow = 5;
  if (direction === "h") {
    for (const [x, sign] of [[x1, 1], [x2, -1]]) {
      ctx.beginPath();
      ctx.moveTo(x, y1);
      ctx.lineTo(x + sign * arrow, y1 - 3);
      ctx.lineTo(x + sign * arrow, y1 + 3);
      ctx.closePath();
      ctx.fill();
    }
  } else {
    for (const [y, sign] of [[y1, 1], [y2, -1]]) {
      ctx.beginPath();
      ctx.moveTo(x1, y);
      ctx.lineTo(x1 - 3, y + sign * arrow);
      ctx.lineTo(x1 + 3, y + sign * arrow);
      ctx.closePath();
      ctx.fill();
    }
  }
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

export function formatValue(value) {
  const abs = Math.abs(value);
  if (!Number.isFinite(value)) return "—";
  if (abs !== 0 && (abs >= 1e4 || abs < 1e-2)) return value.toExponential(2);
  if (abs >= 100) return value.toFixed(0);
  if (abs >= 10) return value.toFixed(1);
  return value.toFixed(3);
}

/** Расстояния вдоль профиля в пикселях — когда в файле нет размера скана. */
function pixelDistances(data) {
  const count = data.heights.length;
  const total = Number(data.length_px) || 0;
  return data.heights.map((_, index) =>
    count > 1 ? (index / (count - 1)) * total : 0,
  );
}

export function formatLength(nm) {
  if (!Number.isFinite(nm)) return "—";
  if (Math.abs(nm) >= 1000) return `${(nm / 1000).toFixed(2)} ${t("unit.um")}`;
  return `${nm.toFixed(Math.abs(nm) >= 1 ? 1 : 2)} ${t("unit.nm")}`;
}
