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

import { t } from "./i18n.js";

function node(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined && text !== null) element.textContent = text;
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
    spinner,
    body,
    status,
    request,
    getContext,
    onPoints,
    onCells,
    onSelect,
    toast,
  }) {
    this.dialog = dialog;
    this.closeBtn = closeBtn;
    this.heightSelect = heightSelect;
    this.secondSelect = secondSelect;
    this.runBtn = runBtn;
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
    this.toast = toast || (() => {});

    this.result = null;
    this.lastSessionId = null;
    this.selected = 0;
    this.selectedPoint = -1;
    this.onPointSelect = null;
    this.busy = false;
    this.deleted = [];

    this.closeBtn?.addEventListener("click", () => this.close());
    this.dialog?.addEventListener("click", (event) => {
      if (event.target === this.dialog) this.close();
    });
    this.runBtn?.addEventListener("click", () => this.run());
    this.exportBtn?.addEventListener("click", () => this.exportCsv());
    this.geoBtn?.addEventListener("click", () => this.exportGeoJson());
    this.deleteBtn?.addEventListener("click", () => this.deleteSelected());
    this.undoBtn?.addEventListener("click", () => this.undoDelete());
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
      this.onCells(result.cells || []);
      this.onSelect(0);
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
    if (this.undoBtn) this.undoBtn.hidden = !(this.deleted.length);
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
      this.onCells(result.cells || []);
      this.onSelect(0);
      this.render();
      this._syncButtons();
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
    const cell = cells[this.selected];
    this.onPoints(cell.points || []);
    this.onSelect(this.selected);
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
      this.onPoints([]);
      this.onCells([]);
      return;
    }

    const cell = cells[Math.min(this.selected, cells.length - 1)];
    this.onPoints(cell.points || []);

    // Карточка выбранной клетки.
    const card = node("div", "analysis-cell-card");
    const cardHead = node("div", "analysis-card-head");
    cardHead.append(
      node("span", "analysis-cell-num", String(this.selected + 1)),
      node("strong", null, cell.type_label || "—"),
      node("span", "badge", cell.alive ? t("analysis.alive") : t("analysis.dead")),
    );
    card.append(cardHead);
    card.append(node("p", "analysis-text", cell.description || ""));

    const grid = node("div", "analysis-params");
    const params = [
      [t("analysis.param.area"), `${Number(cell.area_um2 || 0).toFixed(1)} мкм²`],
      [t("analysis.param.axes"), `${Number(cell.major_axis_um || 0).toFixed(1)} × ${Number(cell.minor_axis_um || 0).toFixed(1)} мкм`],
      [t("analysis.param.aspect"), `${Number(cell.aspect || 1).toFixed(2)}`],
      [t("analysis.param.circularity"), `${Number(cell.circularity || 0).toFixed(2)}`],
      [t("analysis.param.solidity"), `${Number(cell.solidity || 0).toFixed(2)}`],
      [t("analysis.param.height"), `${Math.round(Number(cell.mean_height_um || 0) * 1000)} нм`],
      [t("analysis.param.core"), cell.core_area_um2
        ? `${Number(cell.core_area_um2).toFixed(1)} мкм² · ${Math.round(Number(cell.core_height_um || 0) * 1000)} нм`
        : "—"],
      [t("analysis.param.spread"), cell.spread_ratio
        ? `${Number(cell.spread_ratio).toFixed(1)}×`
        : "—"],
      [t("analysis.param.volume"), `${Number(cell.volume_um3 || 0).toFixed(0)} мкм³`],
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

    const features = Array.isArray(cell.features) ? cell.features : [];
    if (features.length) {
      const block = node("div", "analysis-features");
      block.append(node("span", "analysis-key", t("analysis.features")));
      for (const feature of features) block.append(node("span", "analysis-chip", feature));
      card.append(block);
    }

    const points = cell.points || [];
    if (points.length) {
      const block = node("div", "analysis-points");
      block.append(node("span", "analysis-key", t("analysis.points")));
      for (const [index, point] of points.entries()) {
        // Точка кликабельна: подсвечивается на 2D-карте и на 3D-рельефе.
        const chip = node(
          "button",
          "analysis-point",
          `${index + 1}. ${point.label}${Number.isFinite(point.value) ? ` · ${point.value}` : ""}`,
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

    if (cell.rules?.length) {
      const rules = node("details", "analysis-rules");
      rules.append(node("summary", null, t("analysis.rules")));
      const list = node("ul", "analysis-rule-list");
      for (const rule of [...cell.rules, ...(cell.viability_rules || [])]) {
        list.append(node("li", null, rule));
      }
      rules.append(list);
      card.append(rules);
    }
    const report = cell.report || result.report;
    if (report?.sections?.length || report?.narrative?.length) {
      card.append(this._renderReport(report));
    }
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
          node("span", "analysis-cell-name", item.type_label || ""),
          node(
            "span",
            "analysis-cell-meta",
            `${Number(item.area_um2 || 0).toFixed(1)} мкм² · ${item.alive ? t("analysis.alive") : t("analysis.dead")}`,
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
      "#", "Тип", "Живая", "Площадь, мкм²", "Большая ось, мкм", "Малая ось, мкм",
      "Удлинение", "Округлость", "Цельность", "Высота, нм", "Объём, мкм³",
      "Когерентность волокон", "Угол волокон, °", "Выпячивания", "Уверенность, %",
      "Особенности",
    ];
    const rows = cells.map((cell, index) => [
      index + 1,
      cell.type_label || "",
      cell.alive ? "живая" : "мёртвая",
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
    const csv = [header, ...rows]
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
    this.onCells(cells);
    if (this.selected >= 0) this.onSelect(this.selected);
    else this.onPoints([]);
    this.render();
    this._syncButtons();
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
    this.onCells(cells);
    this.onSelect(this.selected);
    this.render();
    this._syncButtons();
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
