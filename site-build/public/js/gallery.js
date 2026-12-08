/*
 * Менеджер файлов папки.
 *
 * Браузер не умеет читать .spm — миниатюры строит сервер (/api/preview):
 * он отдаёт один канал файла, уже усреднённый до 128×128. Полный разбор
 * всех файлов папки был бы слишком дорогим, поэтому на каждый файл идёт
 * лёгкий запрос с ограничением параллельности.
 *
 * Дополнительно к превью: поиск, сортировка по имени/размеру/дате, метаданные
 * (канал, размер скана, размер файла, масштаб) и переиспользование миниатюр в
 * списке файлов слева.
 */

import { decodeFloat32, previewSpm } from "./api.js";
import { t } from "./i18n.js";

const CONCURRENCY = 3;

export class Gallery {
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
    onError,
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
      if (!tile) return;
      const item = this.items[Number(tile.dataset.index)];
      if (!item || item.status !== "ready") return;
      this.onOpen(item.file);
    });
    this.grid.addEventListener("dblclick", (event) => {
      const tile = event.target.closest(".tile");
      if (!tile) return;
      const item = this.items[Number(tile.dataset.index)];
      if (item && item.status === "ready") this.onOpen(item.file);
    });
  }

  get isOpen() {
    return !this.dialog.hidden;
  }

  /** Показать окно и построить превью для всех .spm в списке файлов. */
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
      tile: null,
    }));

    this.dialog.hidden = false;
    this.titleEl.textContent = label ? `${t("gallery.title")} · ${label}` : t("gallery.title");
    this.searchEl.placeholder = t("gallery.search");
    if (this.sortEl) this.sortEl.value = this.sortMode;

    this.countEl.textContent = spm.length
      ? `${t("gallery.files", { n: spm.length })}` + (skipped ? ` · ${t("gallery.skipped", { n: skipped })}` : "")
      : t("gallery.noFiles");
    this.searchEl.value = "";
    this.render();
    this.setProgress(0, spm.length);

    if (!spm.length) return;

    // Очередь фиксируется до запуска: сортировка плиток во время загрузки
    // переставляет this.items, и обход по индексам пропускал бы часть файлов.
    const queue = this.items.slice();
    let done = 0;
    let cursor = 0;

    const worker = async () => {
      while (true) {
        if (token !== this.token) return;
        const index = cursor;
        cursor += 1;
        if (index >= queue.length) return;

        const item = queue[index];
        try {
          const preview = await previewSpm(item.file);
          if (token !== this.token) return;
          this.fillTile(item, preview);
        } catch (error) {
          if (token !== this.token) return;
          item.status = "error";
          item.error = error.message;
          this.paintTile(item);
        }

        done += 1;
        this.setProgress(done, queue.length);
      }
    };

    await Promise.all(
      Array.from({ length: Math.min(CONCURRENCY, queue.length) }, () => worker()),
    );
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
    item.scale = preview.scale_nm_per_pixel
      ? formatScale(preview.scale_nm_per_pixel)
      : "";
    item.values = values;
    item.rows = preview.thumb_rows;
    item.cols = preview.thumb_cols;
    item.unit = preview.unit || "";
    item.canvas = drawThumb(values, preview.thumb_rows, preview.thumb_cols, this.getColorFn());
    this.paintTile(item);
  }

  /** Миниатюра для списка файлов слева (новый canvas нужного размера). */
  thumbCanvas(name, side = 30) {
    const item = this.items.find((entry) => entry.name === name && entry.values);
    if (!item) return null;
    return drawThumb(item.values, item.rows, item.cols, this.getColorFn(), side);
  }

  /* ------------------------------ разметка ------------------------------ */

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
    if (!item.tile) return;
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

    if (channel) channel.textContent = ready ? item.channel || item.meta : "";
    if (size) size.textContent = ready ? item.meta : formatBytes(item.size);
    if (detail) {
      detail.textContent = ready
        ? [item.scale, item.unit ? `Z ${item.unit}` : ""].filter(Boolean).join(" · ")
        : "";
    }
    if (errorMark && item.status === "error") {
      errorMark.textContent = item.error || "—";
      item.tile.title = `${item.name}\n${item.error}`;
    }
  }

  applySort() {
    const mode = this.sortMode;
    const sorted = [...this.items].sort((a, b) => {
      if (mode === "size") return b.size - a.size;
      if (mode === "date") return b.date - a.date;
      return a.name.localeCompare(b.name, "ru", { numeric: true, sensitivity: "base" });
    });

    // Переставляем существующие узлы: canvas-превью внутри плиток не теряются.
    sorted.forEach((item, index) => {
      if (!item.tile) return;
      item.tile.dataset.index = String(index);
      this.grid.append(item.tile);
    });
    this.items = sorted;
  }

  applyFilter() {
    const query = this.searchEl.value.trim().toLowerCase();
    for (const item of this.items) {
      if (!item.tile) continue;
      item.tile.hidden = Boolean(query) && !item.name.toLowerCase().includes(query);
    }
  }

  setProgress(done, total) {
    if (!total) {
      this.progressEl.textContent = t("gallery.none");
      return;
    }
    this.progressEl.textContent =
      done >= total
        ? t("gallery.done", { n: total })
        : t("gallery.progress", { done, total });
  }
}

/* ------------------------------- утилиты ------------------------------- */

function drawThumb(values, rows, cols, colorFn, side = 0) {
  const canvas = document.createElement("canvas");
  canvas.width = side || cols;
  canvas.height = side || rows;

  const context = canvas.getContext("2d", { willReadFrequently: true });
  const image = context.createImageData(canvas.width, canvas.height);

  // Контраст по перцентилям: одиночные выпадающие пиксели рельефа не должны
  // «съедать» весь диапазон и превращать миниатюру в плоское пятно.
  const sorted = Float32Array.from(values).sort();
  const lo = sorted[Math.floor(sorted.length * 0.02)] ?? 0;
  const hi = sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.98))] ?? 1;

  for (let y = 0; y < canvas.height; y += 1) {
    const sourceRow = Math.min(rows - 1, Math.floor((y / canvas.height) * rows));
    for (let x = 0; x < canvas.width; x += 1) {
      const sourceCol = Math.min(cols - 1, Math.floor((x / canvas.width) * cols));
      const { r, g, b } = colorFn(values[sourceRow * cols + sourceCol], lo, hi);
      const offset = (y * canvas.width + x) * 4;
      image.data[offset] = Math.round(clamp01(r) * 255);
      image.data[offset + 1] = Math.round(clamp01(g) * 255);
      image.data[offset + 2] = Math.round(clamp01(b) * 255);
      image.data[offset + 3] = 255;
    }
  }

  context.putImageData(image, 0, 0);
  return canvas;
}

const clamp01 = (value) => (value < 0 ? 0 : value > 1 ? 1 : value);

function formatBytes(bytes) {
  if (!bytes) return `0 ${t("unit.bytes")}`;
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
  if (value >= 10) return `${value.toFixed(0)} ${unit}`;
  if (value >= 1) return `${value.toFixed(1)} ${unit}`;
  return `${value.toFixed(2)} ${unit}`;
}
