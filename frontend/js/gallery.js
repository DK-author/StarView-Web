/*
 * Галерея папки.
 *
 * Браузер не умеет читать .spm — миниатюры строит сервер (/api/preview):
 * он отдаёт один канал файла, уже усреднённый до 128×128. Полный разбор
 * всех файлов папки был бы слишком дорогим, поэтому на каждый файл идёт
 * лёгкий запрос с ограничением параллельности.
 */

import { decodeFloat32, previewSpm } from "./api.js";

const CONCURRENCY = 3;

export class Gallery {
  constructor({
    dialog,
    grid,
    emptyEl,
    countEl,
    titleEl,
    searchEl,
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
    this.progressEl = progressEl;
    this.onOpen = onOpen;
    this.getColorFn = getColorFn;
    this.onError = onError || (() => {});

    this.items = [];
    this.token = 0;

    this.searchEl.addEventListener("input", () => this.applyFilter());
    this.searchEl.addEventListener("keydown", (event) => {
      if (event.key === "Escape") {
        event.stopPropagation();
        this.close();
      }
    });
    this.grid.addEventListener("click", (event) => {
      const tile = event.target.closest(".tile");
      if (!tile) return;
      const item = this.items[Number(tile.dataset.index)];
      if (!item || item.status !== "ready") return;
      this.onOpen(item.file);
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
    const spm = all
      .filter((file) => file.name.toLowerCase().endsWith(".spm"))
      .sort((a, b) => a.name.localeCompare(b.name, "ru", { numeric: true, sensitivity: "base" }));
    const skipped = all.length - spm.length;

    this.items = spm.map((file) => ({
      file,
      name: file.name,
      size: formatBytes(file.size),
      status: "pending",
      channel: "",
      meta: "",
      error: "",
      canvas: null,
      tile: null,
    }));

    this.dialog.hidden = false;
    this.titleEl.textContent = label ? `Папка · ${label}` : "Папка";
    this.countEl.textContent = spm.length
      ? `${spm.length} ${plural(spm.length, "файл", "файла", "файлов")} .spm` +
        (skipped ? ` · пропущено ${skipped} других` : "")
      : "Файлы .spm в папке не найдены";
    this.searchEl.value = "";
    this.render();
    this.setProgress(0, spm.length);

    if (!spm.length) return;

    let done = 0;
    let cursor = 0;

    const worker = async () => {
      while (true) {
        if (token !== this.token) return;
        const index = cursor;
        cursor += 1;
        if (index >= this.items.length) return;

        const item = this.items[index];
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
        this.setProgress(done, this.items.length);
      }
    };

    await Promise.all(
      Array.from({ length: Math.min(CONCURRENCY, this.items.length) }, () => worker()),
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
    item.size = formatBytes(preview.size_bytes);
    item.canvas = drawThumb(values, preview.thumb_rows, preview.thumb_cols, this.getColorFn());
    this.paintTile(item);
  }

  /* ------------------------------ разметка ------------------------------ */

  render() {
    this.grid.replaceChildren();
    this.emptyEl.hidden = this.items.length > 0;

    for (let index = 0; index < this.items.length; index += 1) {
      const item = this.items[index];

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
      size.textContent = item.size;
      meta.append(channel, size);

      tile.append(thumb, name, meta);
      item.tile = tile;
      this.grid.append(tile);
    }

    this.applyFilter();
  }

  paintTile(item) {
    if (!item.tile) return;
    const ready = item.status === "ready";
    item.tile.classList.toggle("ready", ready);
    item.tile.classList.toggle("error", item.status === "error");

    const thumb = item.tile.querySelector(".tile-thumb");
    const channel = item.tile.querySelector(".tile-channel");
    const errorMark = item.tile.querySelector(".tile-error-mark");

    if (ready && item.canvas && thumb) {
      thumb.querySelector("canvas")?.remove();
      thumb.append(item.canvas);
      item.canvas = null;
    }

    if (channel) channel.textContent = ready ? item.channel || item.meta : "";
    if (item.tile.querySelector(".tile-size")) {
      item.tile.querySelector(".tile-size").textContent = ready ? item.meta : item.size;
    }
    if (errorMark && item.status === "error") {
      errorMark.textContent = item.error || "Ошибка чтения";
      item.tile.title = `${item.name}\n${item.error}`;
    }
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
      this.progressEl.textContent = "Нет файлов .spm";
      return;
    }
    this.progressEl.textContent =
      done >= total ? `Готово: ${total} ${plural(total, "файл", "файла", "файлов")}` : `Превью: ${done} / ${total}`;
  }
}

/* ------------------------------- утилиты ------------------------------- */

function drawThumb(values, rows, cols, colorFn) {
  const canvas = document.createElement("canvas");
  canvas.width = cols;
  canvas.height = rows;

  const context = canvas.getContext("2d");
  const image = context.createImageData(cols, rows);

  // Контраст по перцентилям: одиночные выпадающие пиксели рельефа не должны
  // «съедать» весь диапазон и превращать миниатюру в плоское пятно.
  const sorted = Float32Array.from(values).sort();
  const lo = sorted[Math.floor(sorted.length * 0.02)] ?? 0;
  const hi = sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.98))] ?? 1;

  for (let i = 0; i < values.length; i += 1) {
    const { r, g, b } = colorFn(values[i], lo, hi);
    const offset = i * 4;
    image.data[offset] = Math.round(clamp01(r) * 255);
    image.data[offset + 1] = Math.round(clamp01(g) * 255);
    image.data[offset + 2] = Math.round(clamp01(b) * 255);
    image.data[offset + 3] = 255;
  }

  context.putImageData(image, 0, 0);
  return canvas;
}

const clamp01 = (value) => (value < 0 ? 0 : value > 1 ? 1 : value);

function formatBytes(bytes) {
  if (!bytes) return "0 Б";
  const units = ["Б", "КБ", "МБ", "ГБ"];
  let value = bytes;
  let index = 0;
  while (value >= 1024 && index < units.length - 1) {
    value /= 1024;
    index += 1;
  }
  return `${value.toFixed(value >= 10 || index === 0 ? 0 : 1)} ${units[index]}`;
}

function plural(count, one, few, many) {
  const mod10 = count % 10;
  const mod100 = count % 100;
  if (mod10 === 1 && mod100 !== 11) return one;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return few;
  return many;
}
