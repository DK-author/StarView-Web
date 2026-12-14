/*
 * ИИ-анализ клеток.
 *
 * Нейросеть (Cellpose cyto3, U-Net) даёт карту вероятности «здесь клетка»,
 * из неё берутся центры, а контуры достраиваются watershed'ом по градиентам
 * каналов — так граница ложится на настоящий край клетки. Дальше считаются
 * площадь, форма, высота, волокна цитоскелета, филоподии, тип и
 * жизнеспособность, и всё это показывается как разбор клетки.
 *
 * В окне: сводка по снимку, выбранный контур на 2D-карте (клик по любой
 * клетке выбирает её), подробный разбор выбранной клетки и список всех
 * найденных клеток. Управление сведено к минимуму: канал высоты и второй
 * канал, кнопка «Найти клетки». Чувствительность и минимальная площадь
 * убраны — параметры подбираются автоматически.
 */

import { t, tl, getLang } from "./i18n.js";
import { localizeCell, localizeReport, localizeText, cellSummary } from "./report-i18n.js";

function node(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined && text !== null) element.textContent = tl(text);
  return element;
}

export class AnalysisPanel {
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
    transferBtn,
    clearBtn,
    canvas,
    getMapCanvas,
    getDimensions,
    spinner,
    body,
    status,
    request,
    getContext,
    onPoints,
    onCells,
    onSelect,
    toast,
    ...options
  }) {
    this.dialog = dialog;
    this.closeBtn = closeBtn;
    this.heightSelect = heightSelect;
    this.secondSelect = secondSelect;
    this.runBtn = runBtn;
    this.transferBtn = transferBtn;
    this.clearBtn = clearBtn;
    this.canvas = canvas;
    this.getMapCanvas = getMapCanvas || (() => null);
    this.getDimensions = getDimensions || (() => ({ cols: 0, rows: 0 }));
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
    this.onResult = options.onResult || (() => {});
    this.onClear = options.onClear || (() => {});
    this.toast = toast || (() => {});

    this.result = null;
    this.lastSessionId = null;
    this.selected = 0;
    this.selectedPoint = -1;
    this.onPointSelect = null;
    this.busy = false;
    this.deleted = [];
    this.transferred = false;

    this.closeBtn?.addEventListener("click", () => this.close());
    this.dialog?.addEventListener("click", (event) => {
      if (event.target === this.dialog) this.close();
    });
    this.runBtn?.addEventListener("click", () => this.run());
    this.exportBtn?.addEventListener("click", () => this.exportCsv());
    this.geoBtn?.addEventListener("click", () => this.exportGeoJson());
    this.deleteBtn?.addEventListener("click", () => this.deleteSelected());
    this.undoBtn?.addEventListener("click", () => this.undoDelete());
    this.transferBtn?.addEventListener("click", () => this.transfer());
    this.clearBtn?.addEventListener("click", () => this.clearScene());
    this.canvas?.addEventListener("click", (event) => this._pickCell(event));
    window.addEventListener("resize", () => this._drawPreview());
    this.heightSelect?.addEventListener("change", () => this.run());
    this.secondSelect?.addEventListener("change", () => this.run());
  }

  get isOpen() {
    return Boolean(this.dialog && !this.dialog.hidden);
  }

  toggle() {
    if (this.isOpen) this.close();
    else this.open();
  }

  open() {
    if (!this.dialog) return;
    this.dialog.hidden = false;
    // Окно ИИ-анализа сразу занимает весь экран: 2D-превью должно быть
    // большим, а не узкой полоской в центре.
    this.setMaximized(true);
    const context = this.getContext?.() || {};
    this._fillChannels(context);
    if (this.runBtn) this.runBtn.disabled = !context.sessionId;
    if (this.exportBtn) this.exportBtn.disabled = !this.result?.cells?.length;
    if (this.geoBtn) this.geoBtn.disabled = !this.result?.cells?.length;
    if (this.deleteBtn) this.deleteBtn.disabled = !this.result?.cells?.length;
    if (!context.sessionId) {
      this._message(t("analysis.empty"));
      return;
    }
    // Повторное открытие того же файла — показываем кэшированный результат,
    // не гоняя нейросеть заново.
    if (this.result && this.lastSessionId === context.sessionId) {
      this.render();
      this._syncButtons();
      return;
    }
    // Пробуем достать кэш с сервера (переживает перезагрузку страницы).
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
    if (!this.dialog) return;
    this.dialog.hidden = true;
    // Контуры остаются на карте, чтобы результат не пропадал при закрытии окна.
  }

  /** Окно на весь экран и обратно. */
  setMaximized(on) {
    const box = this.dialog?.querySelector(".analysis-box");
    if (!box) return;
    const full = Boolean(on);
    box.classList.toggle("maximized", full);
    this.dialog.classList.toggle("maximized", full);
    const button = this.dialog.querySelector("#analysis-maximize");
    button?.classList.toggle("active", full);
    button?.setAttribute("aria-pressed", String(full));
    this._drawPreview();
  }

  toggleMaximize() {
    const box = this.dialog?.querySelector(".analysis-box");
    this.setMaximized(!box?.classList.contains("maximized"));
  }

  /** Снять контуры, точки и размеры ИИ со сцены. */
  clearScene() {
    this.transferred = false;
    this.onClear?.();
    this._syncButtons();
    this.toast?.(t("analysis.cleared"), "info");
  }

  /** Новый файл: старый результат к нему не относится. */
  reset() {
    this.result = null;
    this.lastSessionId = null;
    this.selected = 0;
    this.selectedPoint = -1;
    this.deleted = [];
    this.transferred = false;
    this._syncButtons();
    this.onResult?.();
  }

  _fillChannels(context) {
    const channels = context.channels || [];
    const labels = context.labels || {};
    const fill = (select, withEmpty) => {
      if (!select) return;
      select.replaceChildren();
      if (withEmpty) select.append(new Option(t("analysis.none"), ""));
      for (const name of channels) {
        select.append(new Option(labels[name] || name, name));
      }
      select.disabled = !channels.length;
    };
    fill(this.heightSelect, false);
    fill(this.secondSelect, true);
    if (this.heightSelect && context.height) this.heightSelect.value = context.height;
    if (this.secondSelect) this.secondSelect.value = context.second || "";
  }

  _message(text) {
    if (!this.body) return;
    this.body.replaceChildren(node("p", "analysis-empty", text));
  }

  async _loadCached(context) {
    try {
      const response = await this.request(`/api/files/${context.sessionId}/cells`);
      const result = response?.result;
      if (!result) return false;
      const params = response?.params || [];
      const height = this.heightSelect?.value || context.height;
      const second = this.secondSelect?.value || "";
      if (params[0] !== height || (params[1] || "") !== (second || "")) return false;
      this.result = result;
      this.lastSessionId = context.sessionId;
      this.selected = 0;
      this.deleted = [];
      this.transferred = false;
      this.onResult?.();
      return true;
    } catch (error) {
      return false;
    }
  }

  _syncButtons() {
    const has = !!(this.result?.cells?.length);
    if (this.exportBtn) this.exportBtn.disabled = !has;
    if (this.geoBtn) this.geoBtn.disabled = !has;
    if (this.deleteBtn) this.deleteBtn.disabled = !has;
    if (this.transferBtn) this.transferBtn.disabled = !has;
    if (this.undoBtn) this.undoBtn.hidden = !(this.deleted.length);
    if (this.clearBtn) this.clearBtn.hidden = !this.transferred;
  }

  async run() {
    if (this.busy) return;
    const context = this.getContext?.() || {};
    if (!context.sessionId) {
      this._message(t("analysis.empty"));
      return;
    }

    this.busy = true;
    if (this.runBtn) this.runBtn.disabled = true;
    if (this.exportBtn) this.exportBtn.disabled = true;
    if (this.spinner) this.spinner.hidden = false;
    if (this.statusEl) this.statusEl.textContent = t("analysis.running");
    try {
      const result = await this.request("/api/cells/analyze", {
        method: "POST",
        body: {
          session_id: context.sessionId,
          height_channel: this.heightSelect?.value || context.height || null,
          second_channel: this.secondSelect?.value || null,
        },
      });
      this.result = result;
      this.lastSessionId = context.sessionId;
      this.selected = 0;
      this.transferred = false;
      this.render();
      this._syncButtons();
      this.onResult?.();
      if (this.statusEl) this.statusEl.textContent = t("analysis.done");
    } catch (error) {
      this._message(error.message || t("analysis.failed"));
      if (this.statusEl) this.statusEl.textContent = "";
      this.toast(error.message || t("analysis.failed"), "error");
    } finally {
      this.busy = false;
      if (this.runBtn) this.runBtn.disabled = false;
      if (this.spinner) this.spinner.hidden = true;
    }
  }

  /** Перерисовать окно и подписи после смены языка. */
  refreshLanguage() {
    if (!this.result) return;
    this.render();
    this._syncButtons();
    if (this.statusEl) {
      this.statusEl.textContent = this.busy ? t("analysis.running") : t("analysis.done");
    }
  }

  /** Клик по точке ИИ на карте: подсветить её в списке точек. */
  selectPoint(index) {
    const cells = this.result?.cells || [];
    const cell = cells[Math.min(this.selected, cells.length - 1)];
    const points = cell?.points || [];
    if (index < 0 || index >= points.length) return;
    this.selectedPoint = index;
    this.render();
  }

  selectCell(index) {
    if (!this.result) return;
    const cells = this.result.cells || [];
    if (!cells.length) return;
    this.selected = Math.max(0, Math.min(index, cells.length - 1));
    this.selectedPoint = -1;
    if (this.transferred) this.onSelect?.(this.selected);
    this.render();
  }

  render() {
    if (!this.body) return;
    const result = this.result;
    if (!result) {
      this._message(t("analysis.empty"));
      return;
    }
    const summary = result.summary || {};
    const cells = result.cells || [];
    this.body.replaceChildren();

    // Сводка по снимку.
    const head = node("div", "analysis-summary");
    const strong = node("strong", null, t("analysis.summary", {
      cells: summary.cells ?? 0,
      alive: summary.alive ?? 0,
      dead: summary.dead ?? 0,
    }));
    head.append(strong);
    const meta = node("div", "analysis-meta");
    meta.append(
      node("span", "badge", summary.monolayer ? t("analysis.monolayer") : t("analysis.isolated")),
      node("span", null, t("analysis.meanArea", { area: summary.mean_area_um2 ?? 0 })),
      node("span", "muted", summary.engine || ""),
    );
    if (summary.elapsed_ms) meta.append(node("span", "muted", `${summary.elapsed_ms} мс`));
    head.append(meta);
    if (summary.warning === "scan_too_small") {
      head.append(node("p", "analysis-warning", t("analysis.warning.smallScan")));
    }
    this.body.append(head);

    if (!cells.length) {
      this.body.append(node("p", "analysis-empty", t("analysis.noCells")));
      this._drawPreview();
      return;
    }

    const cell = cells[Math.min(this.selected, cells.length - 1)];
    // Показ на текущем языке: тип, особенности, правила и точки приходят
    // с сервера по-русски, клиент переводит их по словарю и шаблонам.
    const view = localizeCell(cell);

    // Карточка выбранной клетки.
    const card = node("div", "analysis-cell-card");
    const cardHead = node("div", "analysis-card-head");
    cardHead.append(
      node("span", "analysis-cell-num", String(this.selected + 1)),
      node("strong", null, view.type_label
        ? view.type_label.charAt(0).toUpperCase() + view.type_label.slice(1)
        : "—"),
      node("span", "badge", cell.alive ? t("analysis.alive") : t("analysis.dead")),
    );
    card.append(cardHead);
    // Длинное описание сервер собирает по-русски. Для be/en показываем ту же
    // сводку короткой фразой на текущем языке: чисел и состояния достаточно,
    // а русский абзац в переводе не остаётся.
    const description = getLang() === "ru"
      ? tl(cell.description || "")
      : cellSummary(cell);
    card.append(node("p", "analysis-text", description));

    const grid = node("div", "analysis-params");
    const params = [
      [t("analysis.param.area"), tl(`${Number(cell.area_um2 || 0).toFixed(1)} мкм²`)],
      [t("analysis.param.axes"), tl(`${Number(cell.major_axis_um || 0).toFixed(1)} × ${Number(cell.minor_axis_um || 0).toFixed(1)} мкм`)],
      [t("analysis.param.aspect"), `${Number(cell.aspect || 1).toFixed(2)}`],
      [t("analysis.param.circularity"), `${Number(cell.circularity || 0).toFixed(2)}`],
      [t("analysis.param.solidity"), `${Number(cell.solidity || 0).toFixed(2)}`],
      [t("analysis.param.height"), tl(`${Math.round(Number(cell.mean_height_um || 0) * 1000)} нм`)],
      [t("analysis.param.core"), cell.core_area_um2
        ? tl(`${Number(cell.core_area_um2).toFixed(1)} мкм² · ${Math.round(Number(cell.core_height_um || 0) * 1000)} нм`)
        : "—"],
      [t("analysis.param.spread"), cell.spread_ratio
        ? `${Number(cell.spread_ratio).toFixed(1)}×`
        : "—"],
      [t("analysis.param.volume"), tl(`${Number(cell.volume_um3 || 0).toFixed(0)} мкм³`)],
      [t("analysis.param.fibers"), cell.fiber_coherence >= 0.4
        ? `${cell.fiber_coherence.toFixed(2)} · ${Math.round(cell.fiber_angle_deg || 0)}°`
        : `${cell.fiber_coherence.toFixed(2)}`],
      [t("analysis.param.protrusions"), String(cell.protrusions ?? 0)],
      [t("analysis.param.confidence"), `${Math.round(Number(cell.confidence || 0) * 100)} %`],
    ];
    for (const [label, value] of params) {
      const row = node("div", "analysis-param");
      row.append(node("span", "analysis-key", label), node("span", "analysis-value", value));
      grid.append(row);
    }
    card.append(grid);

    const features = Array.isArray(view.features) ? view.features : [];
    if (features.length) {
      const block = node("div", "analysis-features");
      block.append(node("span", "analysis-key", t("analysis.features")));
      for (const feature of features) block.append(node("span", "analysis-chip", feature));
      card.append(block);
    }

    const points = view.points || [];
    if (points.length) {
      const block = node("div", "analysis-points");
      block.append(node("span", "analysis-key", t("analysis.points")));
      for (const [index, point] of points.entries()) {
        // Точка кликабельна: подсвечивается на 2D-карте и на 3D-рельефе.
        const chip = node(
          "button",
          "analysis-point",
          `${index + 1}. ${tl(point.label)}${Number.isFinite(point.value) ? ` · ${point.value}` : ""}`,
        );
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

    if (view.rules?.length) {
      const rules = node("details", "analysis-rules");
      rules.append(node("summary", null, t("analysis.rules")));
      const list = node("ul", "analysis-rule-list");
      for (const rule of [...view.rules, ...(view.viability_rules || [])]) {
        list.append(node("li", null, rule));
      }
      rules.append(list);
      card.append(rules);
    }
    const report = cell.report || result.report;
    if (report?.sections?.length || report?.narrative?.length) {
      card.append(this._renderReport(localizeReport(report, cell)));
    }
    const footer = node("div", "analysis-card-actions");
    const remove = node("button", "btn dangerous small", t("analysis.deleteCell"));
    remove.type = "button";
    remove.addEventListener("click", () => this.deleteSelected());
    footer.append(remove);
    card.append(footer);
    this.body.append(card);

    if (cells.length > 1) {
      const list = node("div", "analysis-cells");
      list.append(node("span", "analysis-key", t("analysis.cells")));
      cells.slice(0, 80).forEach((item, index) => {
        const button = node("button", "analysis-cell");
        button.type = "button";
        button.classList.toggle("active", index === Math.min(this.selected, cells.length - 1));
        button.append(
          node("span", "analysis-cell-num", String(index + 1)),
          node("span", "analysis-cell-name", localizeText(item.type_label || "")),
          node(
            "span",
            "analysis-cell-meta",
            tl(`${Number(item.area_um2 || 0).toFixed(1)} мкм²`) + ` · ${item.alive ? t("analysis.alive") : t("analysis.dead")}`,
          ),
        );
        button.addEventListener("click", () => {
          this.selected = index;
          this.selectedPoint = -1;
          this.render();
        });
        list.append(button);
      });
      this.body.append(list);
    }
    this._drawPreview();
  }

  /** 2D-снимок скана с контурами клеток — только внутри вкладки ИИ-анализа. */
  _drawPreview() {
    const canvas = this.canvas;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const width = Math.max(1, Math.round(rect.width * dpr));
    const height = Math.max(1, Math.round(rect.height * dpr));
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    const ctx = canvas.getContext("2d");
    ctx.clearRect(0, 0, width, height);
    ctx.fillStyle = "#101512";
    ctx.fillRect(0, 0, width, height);
    const source = this.getMapCanvas?.();
    const { cols, rows } = this.getDimensions();
    // Карта квадратная, а окно — нет: вписываем по пропорциям с полями,
    // иначе 2D-изображение клетки сплющивается.
    let drawX = 0;
    let drawY = 0;
    let drawW = width;
    let drawH = height;
    if (source && source.width && source.height) {
      const scale = Math.min(width / source.width, height / source.height);
      drawW = Math.max(1, Math.round(source.width * scale));
      drawH = Math.max(1, Math.round(source.height * scale));
      drawX = Math.round((width - drawW) / 2);
      drawY = Math.round((height - drawH) / 2);
      ctx.drawImage(source, drawX, drawY, drawW, drawH);
    }
    this._previewBox = { x: drawX, y: drawY, width: drawW, height: drawH, dpr };
    const cells = this.result?.cells || [];
    if (!cells.length || !cols || !rows) return;
    const sx = drawW / cols;
    const sy = drawH / rows;
    ctx.save();
    ctx.lineWidth = Math.max(1.4, dpr * 1.3);
    ctx.font = `600 ${Math.round(10 * dpr)}px ui-monospace, monospace`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    cells.forEach((cell, index) => {
      const contour = Array.isArray(cell.contour) ? cell.contour : [];
      if (contour.length < 3) return;
      const selected = index === Math.min(this.selected, cells.length - 1);
      ctx.fillStyle = selected ? "rgba(159, 206, 148, 0.22)" : "rgba(231, 187, 112, 0.12)";
      ctx.strokeStyle = selected ? "#9fce94" : "#e7bb70";
      ctx.beginPath();
      ctx.moveTo(drawX + contour[0][0] * sx, drawY + contour[0][1] * sy);
      for (let i = 1; i < contour.length; i += 1) {
        ctx.lineTo(drawX + contour[i][0] * sx, drawY + contour[i][1] * sy);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      const centroid = Array.isArray(cell.centroid) ? cell.centroid : null;
      if (centroid) {
        const x = drawX + centroid[0] * sx;
        const y = drawY + centroid[1] * sy;
        ctx.fillStyle = selected ? "#9fce94" : "rgba(231, 187, 112, 0.9)";
        ctx.beginPath();
        ctx.arc(x, y, Math.round(9 * dpr), 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#101512";
        ctx.fillText(String(index + 1), x, y + 0.5);
      }
    });

    // Интерактивные точки выбранной клетки: пик, впадина, адгезия, волокна,
    // выпячивание. Клик по ромбу выбирает точку в списке разбора.
    const activeCell = cells[Math.min(this.selected, cells.length - 1)];
    const points = activeCell?.points || [];
    points.forEach((point, index) => {
      if (!Number.isFinite(point.col) || !Number.isFinite(point.row)) return;
      const x = drawX + point.col * sx;
      const y = drawY + point.row * sy;
      const active = index === this.selectedPoint;
      const color = point.key === "protrusion" ? "#e7bb70" : "#5ee9c6";
      if (active) {
        ctx.fillStyle = "rgba(95, 233, 198, 0.28)";
        ctx.beginPath();
        ctx.arc(x, y, Math.round(13 * dpr), 0, Math.PI * 2);
        ctx.fill();
      }
      const size = Math.round((active ? 6.5 : 5.5) * dpr);
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(Math.PI / 4);
      ctx.fillStyle = color;
      ctx.fillRect(-size / 2, -size / 2, size, size);
      ctx.restore();
      ctx.fillStyle = "#101512";
      ctx.font = `600 ${Math.round(7.5 * dpr)}px ui-monospace, monospace`;
      ctx.fillText(String(index + 1), x, y + 0.5);
      ctx.font = `600 ${Math.round(10 * dpr)}px ui-monospace, monospace`;
    });
    ctx.restore();
  }

  _pickCell(event) {
    const cells = this.result?.cells || [];
    if (!cells.length) return;
    const rect = this.canvas.getBoundingClientRect();
    const { cols, rows } = this.getDimensions();
    if (!cols || !rows) return;
    const box = this._previewBox;
    if (!box) return;
    // Переводим координаты окна в координаты карты с учётом полей вписывания.
    const px = (event.clientX - rect.left) * (this.canvas.width / rect.width);
    const py = (event.clientY - rect.top) * (this.canvas.height / rect.height);
    if (px < box.x || py < box.y || px > box.x + box.width || py > box.y + box.height) return;
    const point = {
      col: ((px - box.x) / box.width) * cols,
      row: ((py - box.y) / box.height) * rows,
    };
    // Сначала точки выбранной клетки: они лежат поверх контура.
    const active = cells[Math.min(this.selected, cells.length - 1)];
    const points = active?.points || [];
    const tolerance = (12 * box.dpr) / Math.max(1, box.width);
    for (let i = points.length - 1; i >= 0; i -= 1) {
      const mark = points[i];
      if (!Number.isFinite(mark.col) || !Number.isFinite(mark.row)) continue;
      const dx = (point.col - mark.col) / Math.max(1, cols);
      const dy = (point.row - mark.row) / Math.max(1, rows);
      if (Math.hypot(dx, dy) <= tolerance) {
        this.selectedPoint = i;
        this.onPointSelect?.(i);
        this.render();
        return;
      }
    }
    for (let i = cells.length - 1; i >= 0; i -= 1) {
      const contour = Array.isArray(cells[i].contour) ? cells[i].contour : [];
      if (contour.length < 3) continue;
      if (this._inside(point, contour)) {
        this.selectCell(i);
        return;
      }
    }
  }

  _inside(point, polygon) {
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

  /** Отправить контуры и точки на 2D-карту и в 3D-сцену. */
  transfer() {
    if (!this.result?.cells?.length) return;
    this.transferred = true;
    this._pushToScene();
    this._syncButtons();
    this.toast?.(t("analysis.transferred"), "success");
  }

  _pushToScene() {
    const cells = this.result?.cells || [];
    this.onCells(cells);
    const points = [];
    for (const cell of cells) {
      for (const point of cell.points || []) points.push(point);
    }
    this.onPoints(points);
    this.onSelect?.(this.selected);
  }

  /** Полный отчёт ИИ: разделы по клетке, текст и ссылка на статью. */
  _renderReport(report) {
    const box = node("section", "cell-report");
    box.append(node("h4", "cell-report-title", t("report.title")));
    for (const section of report.sections || []) {
      if (!section?.rows?.length) continue;
      const block = node("div", "cell-report-section");
      block.append(node("span", "analysis-key", section.title || ""));
      for (const row of section.rows) {
        const line = node("div", "analysis-param");
        line.append(node("span", "analysis-key", row.label || ""));
        line.append(node("span", "analysis-value", String(row.value ?? "—")));
        block.append(line);
      }
      box.append(block);
    }
    for (const text of report.narrative || []) {
      if (text) box.append(node("p", "analysis-text", text));
    }
    if (report.reference?.url) {
      const ref = node("div", "cell-reference");
      ref.append(node("span", "analysis-key", t("report.reference")));
      const link = node("a", "cell-report-link", report.reference.title || report.reference.url);
      link.href = report.reference.url;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      ref.append(link);
      if (report.reference.note) ref.append(node("span", "cell-report-note", report.reference.note));
      box.append(ref);
    }
    return box;
  }

  exportCsv() {
    const cells = this.result?.cells || [];
    if (!cells.length) return;
    const header = [
      "#", tl("Тип"), tl("Живая"), tl("Площадь, мкм²"), tl("Большая ось, мкм"), tl("Малая ось, мкм"),
      tl("Удлинение"), tl("Округлость"), tl("Цельность"), tl("Высота, нм"), tl("Объём, мкм³"),
      tl("Когерентность волокон"), tl("Угол волокон, °"), tl("Выпячивания"), tl("Уверенность, %"),
      tl("Особенности"),
    ];
    const rows = cells.map((cell, index) => [
      index + 1,
      cell.type_label || "",
      cell.alive ? tl(tl("живая")) : tl(tl("мёртвая")),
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
      (cell.features || []).join("; "),
    ]);
    const localized = header.map((item) => tl(item));
    const csv = [localized, ...rows]
      .map((row) => row.map((value) => `"${String(value).replace(/"/g, '""')}"`).join(","))
      .join("\n");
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
    if (!cells?.length) return;
    const index = this.selected;
    if (index < 0 || index >= cells.length) return;
    const removed = cells.splice(index, 1)[0];
    this.deleted.push({ index, cell: removed });
    const summary = this.result.summary || {};
    summary.cells = cells.length;
    summary.alive = cells.filter((c) => c.alive).length;
    summary.dead = cells.length - summary.alive;
    const types = {};
    for (const c of cells) types[c.type_label] = (types[c.type_label] || 0) + 1;
    summary.types = types;
    this.result.summary = summary;
    this.selected = cells.length ? Math.min(index, cells.length - 1) : -1;
    if (this.transferred) this._pushToScene();
    this.render();
    this._syncButtons();
    this.onResult?.();
    this.toast?.(t("analysis.deleted"), "info");
  }

  undoDelete() {
    if (!this.deleted.length || !this.result) return;
    const last = this.deleted.pop();
    const cells = this.result.cells;
    const insertAt = Math.min(last.index, cells.length);
    cells.splice(insertAt, 0, last.cell);
    const summary = this.result.summary || {};
    summary.cells = cells.length;
    summary.alive = cells.filter((c) => c.alive).length;
    summary.dead = cells.length - summary.alive;
    const types = {};
    for (const c of cells) types[c.type_label] = (types[c.type_label] || 0) + 1;
    summary.types = types;
    this.result.summary = summary;
    this.selected = insertAt;
    if (this.transferred) this._pushToScene();
    this.render();
    this._syncButtons();
    this.onResult?.();
  }

  exportGeoJson() {
    const cells = this.result?.cells || [];
    if (!cells.length) return;
    const features = [];
    for (const [index, cell] of cells.entries()) {
      const contour = Array.isArray(cell.contour) ? cell.contour : [];
      if (contour.length < 3) continue;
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
          confidence: cell.confidence,
        },
        geometry: { type: "Polygon", coordinates: [coords] },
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
