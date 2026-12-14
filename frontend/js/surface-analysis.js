/*
 * Анализ поверхности в духе Bruker NanoScope Analysis.
 *
 * Пять вкладок одного окна:
 *   Опорная кривая — Bearing: доля площади выше плоскости z и глубины уровней;
 *   Глубина и ширина — два пика гистограммы высот (Depth / Width);
 *   Спектр — PSD: |FFT|² с усреднением по кольцам;
 *   Частицы — порог по высоте, связные области, count-based морфология;
 *   Качество — спайки и сбойные строки (упрощённый Tip Qualification).
 *
 * Все числа считает сервер по текущим данным канала. Окно только показывает
 * результат: сводка, график и таблица.
 */

import { t, tl } from "./i18n.js";

function node(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined && text !== null) element.textContent = tl(text);
  return element;
}

function fixed(value, digits = 2) {
  const number = Number(value);
  return Number.isFinite(number) ? number.toFixed(digits) : "—";
}

export class SurfaceAnalysisPanel {
  constructor({
    dialog,
    closeBtn,
    tabsEl,
    controlsEl,
    bodyEl,
    statusEl,
    spinner,
    exportBtn,
    request,
    getContext,
    toast,
    onChange,
  }) {
    this.dialog = dialog;
    this.closeBtn = closeBtn;
    this.tabsEl = tabsEl;
    this.controlsEl = controlsEl;
    this.bodyEl = bodyEl;
    this.statusEl = statusEl;
    this.spinner = spinner;
    this.exportBtn = exportBtn;
    this.request = request;
    this.getContext = getContext;
    this.toast = toast || (() => {});
    this.onChange = onChange || (() => {});

    this.tab = "bearing";
    this.result = null;
    this.busy = false;
    this.sessionId = null;
    this.channel = null;
    this.params = {
      threshold: 55,
      direction: "above",
      neighborhood: 3,
      pixelsOff: 1,
      boundary: true,
      filterSigma: 3,
      qualitySigma: 3,
      depthCutoff: 1,
      depthFraction: 50,
    };

    this.closeBtn?.addEventListener("click", () => this.close());
    this.dialog?.addEventListener("click", (event) => {
      if (event.target === this.dialog) this.close();
    });
    this.tabsEl?.addEventListener("click", (event) => {
      const button = event.target.closest("button[data-stab]");
      if (button) this.setTab(button.dataset.stab);
    });
    this.exportBtn?.addEventListener("click", () => this.exportCsv());
  }

  get isOpen() {
    return Boolean(this.dialog && !this.dialog.hidden);
  }

  open(tab = "bearing") {
    if (!this.dialog) return;
    this.dialog.hidden = false;
    this.onChange(true);
    this.setTab(tab);
  }

  close() {
    if (this.dialog) this.dialog.hidden = true;
    this.onChange(false);
  }

  setTab(tab) {
    this.tab = ["bearing", "depth", "psd", "particles", "quality"].includes(tab) ? tab : "bearing";
    this.tabsEl?.querySelectorAll("button[data-stab]").forEach((button) => {
      button.classList.toggle("active", button.dataset.stab === this.tab);
    });
    this.result = null;
    this._syncExport();
    this._renderControls();
    const context = this.getContext?.() || {};
    if (!context.sessionId) {
      this._message(t("surface.empty"));
      return;
    }
    if (this.tab === "bearing" || this.tab === "depth" || this.tab === "psd") this.run();
    else this._message(t("surface.hint"));
  }

  _renderControls() {
    if (!this.controlsEl) return;
    this.controlsEl.replaceChildren();
    const context = this.getContext?.() || {};
    const label = context.labels?.[context.channel] || context.channel || "—";
    const head = node("div", "analysis-meta");
    head.append(node("span", "badge", `${t("surface.channel")}: ${label}`));
    this.controlsEl.append(head);

    if (this.tab === "particles") {
      const row = node("div", "analysis-channel-row");
      row.append(
        this._field(t("surface.particles.threshold"), this._range("threshold", 0, 100, 1, this.params.threshold, (value) => `${value} %`)),
        this._select("direction", t("surface.particles.direction"), [
          ["above", t("surface.particles.above")],
          ["below", t("surface.particles.below")],
        ], this.params.direction),
      );
      this.controlsEl.append(row);

      // Тонкие настройки спрятаны: главное — порог и направление.
      const more = document.createElement("details");
      more.className = "group surface-more";
      more.append(node("summary", "group-title", t("surface.more")));
      const moreBody = node("div", "group-body");
      const row2 = node("div", "analysis-channel-row");
      row2.append(
        this._select("neighborhood", t("surface.particles.neighborhood"), [
          ["3", "3 × 3"],
          ["5", "5 × 5"],
          ["7", "7 × 7"],
        ], String(this.params.neighborhood)),
        this._field(t("surface.particles.off"), this._range("pixelsOff", 1, 9, 1, this.params.pixelsOff, (value) => String(value))),
      );
      const row3 = node("div", "analysis-channel-row");
      row3.append(
        this._field(t("surface.particles.filter"), this._range("filterSigma", 0, 5, 0.5, this.params.filterSigma, (value) => `${value} σ`)),
        this._field(t("surface.particles.boundary"), this._check("boundary", this.params.boundary)),
      );
      moreBody.append(row2, row3);
      more.append(moreBody);
      this.controlsEl.append(more);

      const run = node("button", "btn primary", t("surface.run"));
      run.type = "button";
      run.addEventListener("click", () => this.run());
      this.controlsEl.append(run);
    } else if (this.tab === "depth") {
      const row = node("div", "analysis-channel-row");
      row.append(
        this._field(t("surface.depth.cutoff"), this._range("depthCutoff", 0.5, 10, 0.5, this.params.depthCutoff, (value) => `${value} σ`)),
        this._field(t("surface.depth.fraction"), this._range("depthFraction", 10, 90, 5, this.params.depthFraction, (value) => `${value} %`)),
      );
      const run = node("button", "btn primary", t("surface.run"));
      run.type = "button";
      run.addEventListener("click", () => this.run());
      row.append(run);
      this.controlsEl.append(row);
    } else if (this.tab === "quality") {
      const row = node("div", "analysis-channel-row");
      row.append(
        this._field(t("surface.quality.sigma"), this._range("qualitySigma", 1, 6, 0.5, this.params.qualitySigma, (value) => `${value} σ`)),
      );
      const run = node("button", "btn primary", t("surface.run"));
      run.type = "button";
      run.addEventListener("click", () => this.run());
      row.append(run);
      this.controlsEl.append(row);
    }
  }

  _field(label, control) {
    const wrapper = node("label", "field");
    wrapper.append(node("span", null, label), control);
    return wrapper;
  }

  _range(key, min, max, step, value, format) {
    const wrapper = node("div", "slider-inline");
    const input = document.createElement("input");
    input.type = "range";
    input.min = String(min);
    input.max = String(max);
    input.step = String(step);
    input.value = String(value);
    const output = node("output", null, format(value));
    input.addEventListener("input", () => {
      this.params[key] = Number(input.value);
      output.textContent = format(input.value);
    });
    wrapper.append(input, output);
    return wrapper;
  }

  _select(key, label, options, value) {
    const select = document.createElement("select");
    for (const [optionValue, optionLabel] of options) {
      select.append(new Option(optionLabel, optionValue));
    }
    select.value = value;
    select.addEventListener("change", () => {
      this.params[key] = key === "neighborhood" ? Number(select.value) : select.value;
    });
    return this._field(label, select);
  }

  _check(key, checked) {
    const input = document.createElement("input");
    input.type = "checkbox";
    input.checked = Boolean(checked);
    input.addEventListener("change", () => {
      this.params[key] = input.checked;
    });
    return input;
  }

  _message(text) {
    if (!this.bodyEl) return;
    this.bodyEl.replaceChildren(node("p", "analysis-empty", text));
  }

  _syncExport() {
    if (this.exportBtn) this.exportBtn.disabled = !this.result;
  }

  _endpoint() {
    if (this.tab === "bearing") return "/api/bearing";
    if (this.tab === "depth") return "/api/depth";
    if (this.tab === "psd") return "/api/psd";
    if (this.tab === "particles") return "/api/particles";
    return "/api/quality";
  }

  _payload(context) {
    const payload = { session_id: context.sessionId, channel: context.channel };
    if (this.tab === "particles") {
      payload.threshold_percent = this.params.threshold;
      payload.direction = this.params.direction;
      payload.neighborhood = this.params.neighborhood;
      payload.pixels_off = this.params.pixelsOff;
      payload.include_boundary = this.params.boundary;
      payload.filter_sigma = this.params.filterSigma;
    } else if (this.tab === "depth") {
      payload.cutoff = this.params.depthCutoff;
      payload.peak_fraction = this.params.depthFraction / 100;
    } else if (this.tab === "quality") {
      payload.sigma = this.params.qualitySigma;
    }
    return payload;
  }

  async run() {
    if (this.busy) return;
    const context = this.getContext?.() || {};
    if (!context.sessionId) {
      this._message(t("surface.empty"));
      return;
    }
    this.busy = true;
    if (this.spinner) this.spinner.hidden = false;
    if (this.statusEl) this.statusEl.textContent = t("surface.running");
    try {
      const result = await this.request(this._endpoint(), {
        method: "POST",
        body: this._payload(context),
      });
      this.result = result;
      this.sessionId = context.sessionId;
      this.channel = context.channel;
      this.render();
      if (this.statusEl) this.statusEl.textContent = t("surface.done");
    } catch (error) {
      this.result = null;
      this._message(error.message || t("surface.failed"));
      if (this.statusEl) this.statusEl.textContent = "";
      this.toast(error.message || t("surface.failed"), "error");
    } finally {
      this.busy = false;
      if (this.spinner) this.spinner.hidden = true;
      this._syncExport();
    }
  }

  render() {
    if (!this.bodyEl) return;
    const result = this.result;
    if (!result) {
      this._message(t("surface.noData"));
      return;
    }
    this.bodyEl.replaceChildren();
    if (this.tab === "bearing") this._renderBearing(result);
    else if (this.tab === "depth") this._renderDepth(result);
    else if (this.tab === "psd") this._renderPsd(result);
    else if (this.tab === "particles") this._renderParticles(result);
    else this._renderQuality(result);
  }

  _summary(title, badges) {
    const head = node("div", "analysis-summary");
    head.append(node("strong", null, title));
    const meta = node("div", "analysis-meta");
    for (const text of badges) meta.append(node("span", "badge", text));
    head.append(meta);
    this.bodyEl.append(head);
  }

  _params(rows) {
    const grid = node("div", "analysis-params");
    for (const [label, value] of rows) {
      const row = node("div", "analysis-param");
      row.append(node("span", "analysis-key", label), node("span", "analysis-value", value));
      grid.append(row);
    }
    this.bodyEl.append(grid);
  }

  _renderBearing(result) {
    const stats = result.stats || {};
    const unit = result.unit || "";
    this._summary(t("surface.bearing.curve"), [
      `Ra ${fixed(stats.Ra, 3)} ${unit}`,
      `Rq ${fixed(stats.Rq, 3)} ${unit}`,
    ]);
    this._params([
      ["Ra", `${fixed(stats.Ra, 3)} ${unit}`],
      ["Rq", `${fixed(stats.Rq, 3)} ${unit}`],
      ["Rsk", fixed(stats.Rsk, 2)],
      ["Rku", fixed(stats.Rku, 2)],
      [`Z, ${unit}`, `${fixed(stats.min, 2)} … ${fixed(stats.max, 2)}`],
    ]);
    this._chart(result.curve || [], {
      xLabel: t("surface.bearing.percent"),
      yLabel: `${t("surface.bearing.height")}, ${unit}`,
    });

    const table = node("table", "params-table");
    const head = node("thead");
    const headRow = node("tr");
    headRow.append(
      node("th", null, t("surface.bearing.percent")),
      node("th", null, `${t("surface.bearing.height")}, ${unit}`),
      node("th", null, `${t("surface.bearing.depth")}, ${unit}`),
    );
    head.append(headRow);
    const body = node("tbody");
    for (const level of result.levels || []) {
      const row = node("tr");
      row.append(
        node("td", null, `${fixed(level.percent, 0)} %`),
        node("td", null, fixed(level.height, 2)),
        node("td", null, fixed(level.depth, 2)),
      );
      body.append(row);
    }
    table.append(head, body);
    this.bodyEl.append(table);
  }

  _renderDepth(result) {
    const unit = result.unit || "";
    const peaks = result.peaks || [];
    const found = peaks.length === 2 && Number.isFinite(result.depth);
    this._summary(
      found ? `${t("surface.depth.depth")}: ${fixed(result.depth, 2)} ${unit}` : t("surface.depth.none"),
      found
        ? [
            `${t("surface.depth.width")} ${fixed(result.width, 2)} ${unit}`,
            `${t("surface.depth.span")} ${fixed(result.span, 2)} ${unit}`,
          ]
        : [`${t("surface.depth.span")} ${fixed(result.span, 2)} ${unit}`],
    );
    this._params([
      [t("surface.depth.depth"), found ? `${fixed(result.depth, 2)} ${unit}` : "—"],
      [t("surface.depth.width"), found ? `${fixed(result.width, 2)} ${unit}` : "—"],
      [t("surface.bearing.height"), `${fixed(result.bins?.[0], 2)} … ${fixed(result.bins?.[result.bins.length - 1], 2)} ${unit}`],
      [t("surface.depth.cutoff"), `${fixed(result.cutoff, 1)} σ`],
      [t("surface.depth.fraction"), `${fixed((result.peak_fraction || 0) * 100, 0)} %`],
    ]);

    if (result.bins?.length) {
      this._bars(result.bins, result.counts || [], {
        xLabel: `${t("surface.bearing.height")}, ${unit}`,
        yLabel: t("surface.depth.count"),
      });
    }

    if (found) {
      const table = node("table", "params-table");
      const head = node("thead");
      const headRow = node("tr");
      headRow.append(
        node("th", null, t("surface.depth.peak")),
        node("th", null, `${t("surface.bearing.height")}, ${unit}`),
        node("th", null, t("surface.depth.count")),
      );
      head.append(headRow);
      const body = node("tbody");
      peaks.forEach((peak, index) => {
        const row = node("tr");
        row.append(
          node("td", null, String(index + 1)),
          node("td", null, fixed(peak.height, 2)),
          node("td", null, String(peak.count ?? "")),
        );
        body.append(row);
      });
      table.append(head, body);
      this.bodyEl.append(table);
    }
    this.bodyEl.append(node("p", "hint", t("surface.depth.hint")));
  }

  _renderPsd(result) {
    const unit = result.unit || "";
    this._summary(t("surface.psd.title"), [
      `${t("surface.psd.slope")} ${fixed(result.slope, 2)}`,
      `RMS ${fixed(result.rms, 3)}`,
    ]);
    this._params([
      [t("surface.psd.slope"), fixed(result.slope, 2)],
      [t("surface.psd.rms"), fixed(result.rms, 3)],
      [t("surface.psd.freq"), `${fixed(result.freqs?.[0], 3)} … ${fixed(result.nyquist, 3)} ${unit}`],
    ]);
    const points = (result.freqs || []).map((freq, index) => [freq, result.psd[index]]);
    this._chart(points, {
      xLabel: `${t("surface.psd.freq")}, ${unit}`,
      yLabel: "PSD",
      logX: true,
      logY: true,
    });
  }

  _renderParticles(result) {
    const summary = result.summary || {};
    const unit = result.unit || "";
    this._summary(`${t("surface.particles.count")}: ${summary.count ?? 0}`, [
      `${t("surface.particles.coverage")} ${fixed((summary.coverage || 0) * 100, 1)} %`,
      `${t("surface.particles.meanArea")} ${fixed(summary.mean_area_um2, 2)} мкм²`,
      `${t("surface.particles.meanDiameter")} ${fixed(summary.mean_diameter_um, 2)} мкм`,
    ]);
    this._params([
      [t("surface.particles.threshold"), `${fixed(summary.threshold_percent, 0)} % · ${fixed(summary.threshold, 2)} ${unit}`],
      [t("surface.particles.meanArea"), `${fixed(summary.mean_area_um2, 2)} мкм²`],
      [t("surface.particles.meanDiameter"), `${fixed(summary.mean_diameter_um, 2)} мкм`],
      [t("surface.particles.removed"), String(summary.removed_small ?? 0)],
    ]);

    const histogram = result.histogram || {};
    if (histogram.bins?.length) {
      this._bars(histogram.bins, histogram.counts, {
        xLabel: `${t("surface.particles.area")}`,
        yLabel: t("surface.particles.count"),
      });
    }

    const table = node("table", "params-table");
    const head = node("thead");
    const headRow = node("tr");
    headRow.append(
      node("th", null, "#"),
      node("th", null, t("surface.particles.area")),
      node("th", null, t("surface.particles.diameter")),
      node("th", null, `${t("surface.particles.height")}, ${unit}`),
      node("th", null, t("surface.particles.edge")),
    );
    head.append(headRow);
    const body = node("tbody");
    for (const item of (result.particles || []).slice(0, 20)) {
      const row = node("tr");
      row.append(
        node("td", null, String(item.index)),
        node("td", null, fixed(item.area_um2, 2)),
        node("td", null, fixed(item.diameter_um, 2)),
        node("td", null, fixed(item.mean_height, 2)),
        node("td", null, item.boundary ? "•" : ""),
      );
      body.append(row);
    }
    table.append(head, body);
    this.bodyEl.append(table);
  }

  _renderQuality(result) {
    const verdictKey = `surface.quality.${result.verdict || "suspect"}`;
    this._summary(t("surface.quality.verdict"), [
      t(verdictKey),
      `${t("surface.quality.spikes")}: ${result.spikes ?? 0}`,
      `${t("surface.quality.rows")}: ${(result.bad_rows || []).length}`,
    ]);
    this._params([
      [t("surface.quality.spikes"), `${result.spikes ?? 0} (${fixed((result.spike_share || 0) * 100, 2)} %)`],
      [t("surface.quality.rows"), (result.bad_rows || []).join(", ") || t("surface.quality.none")],
    ]);
    this.bodyEl.append(node("p", "hint", t("surface.quality.hint")));
  }

  _chart(points, { xLabel = "", yLabel = "", logX = false, logY = false, invertX = false } = {}) {
    const canvas = document.createElement("canvas");
    canvas.className = "surface-chart";
    const cssW = 960;
    const cssH = 360;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(cssW * dpr);
    canvas.height = Math.round(cssH * dpr);
    this.bodyEl.append(canvas);
    const context = canvas.getContext("2d");
    context.setTransform(dpr, 0, 0, dpr, 0, 0);
    const width = cssW;
    const height = cssH;
    const pad = { left: 64, right: 16, top: 16, bottom: 40 };

    const clean = points.filter(
      (point) => Number.isFinite(point[0]) && Number.isFinite(point[1]) && point[1] > 0,
    );
    if (!clean.length) return;

    const tx = (value) => (logX ? Math.log10(Math.max(value, 1e-12)) : value);
    const ty = (value) => (logY ? Math.log10(Math.max(value, 1e-12)) : value);
    const xs = clean.map((point) => tx(point[0]));
    const ys = clean.map((point) => ty(point[1]));
    let xMin = Math.min(...xs);
    let xMax = Math.max(...xs);
    let yMin = Math.min(...ys);
    let yMax = Math.max(...ys);
    if (xMax - xMin < 1e-9) xMax = xMin + 1;
    if (yMax - yMin < 1e-9) yMax = yMin + 1;

    // Красивые деления: округление шага к 1/2/5.
    const xTicks = this._axisTicks(xMin, xMax, 5, logX);
    const yTicks = this._axisTicks(yMin, yMax, 5, logY);
    xMin = xTicks.min; xMax = xTicks.max;
    yMin = yTicks.min; yMax = yTicks.max;

    const px = (value) => {
      const ratio = (tx(value) - xMin) / (xMax - xMin);
      const flipped = invertX ? 1 - ratio : ratio;
      return pad.left + flipped * (width - pad.left - pad.right);
    };
    const py = (value) =>
      height - pad.bottom - ((ty(value) - yMin) / (yMax - yMin)) * (height - pad.top - pad.bottom);

    const styles = getComputedStyle(document.body);
    const ink = styles.getPropertyValue("--muted").trim() || "#8a8f86";
    const grid = styles.getPropertyValue("--line-2").trim() || ink;
    const accent = styles.getPropertyValue("--moss").trim() || "#7fae7a";

    context.clearRect(0, 0, width, height);

    // Сетка и подписи по Y.
    context.strokeStyle = grid;
    context.lineWidth = 1;
    context.fillStyle = ink;
    context.font = "10.5px 'IBM Plex Mono', monospace";
    context.textAlign = "right";
    context.textBaseline = "middle";
    for (const tick of yTicks.values) {
      const y = py(logY ? Math.pow(10, tick) : tick);
      context.beginPath();
      context.moveTo(pad.left, y);
      context.lineTo(width - pad.right, y);
      context.stroke();
      const label = logY ? this._tick(Math.pow(10, tick)) : this._tick(tick);
      context.fillText(label, pad.left - 6, y);
    }
    // Сетка и подписи по X.
    context.textAlign = "center";
    context.textBaseline = "top";
    for (const tick of xTicks.values) {
      const x = px(logX ? Math.pow(10, tick) : tick);
      context.beginPath();
      context.moveTo(x, pad.top);
      context.lineTo(x, height - pad.bottom);
      context.stroke();
      const label = logX ? this._tick(Math.pow(10, tick)) : this._tick(tick);
      context.fillText(label, x, height - pad.bottom + 6);
    }

    // Оси.
    context.strokeStyle = ink;
    context.lineWidth = 1.2;
    context.beginPath();
    context.moveTo(pad.left, pad.top);
    context.lineTo(pad.left, height - pad.bottom);
    context.lineTo(width - pad.right, height - pad.bottom);
    context.stroke();

    // Кривая.
    context.strokeStyle = accent;
    context.lineWidth = 2;
    context.beginPath();
    clean.forEach((point, index) => {
      const x = px(point[0]);
      const y = py(point[1]);
      if (index === 0) context.moveTo(x, y);
      else context.lineTo(x, y);
    });
    context.stroke();

    // Подписи осей.
    context.fillStyle = ink;
    context.font = "bold 12px 'IBM Plex Mono', monospace";
    context.textAlign = "center";
    context.textBaseline = "alphabetic";
    context.fillText(xLabel, width / 2, height - 6);
    context.save();
    context.translate(14, height / 2);
    context.rotate(-Math.PI / 2);
    context.textAlign = "center";
    context.fillText(yLabel, 0, 0);
    context.restore();
  }

  _bars(bins, counts, { xLabel = "", yLabel = "" } = {}) {
    const canvas = document.createElement("canvas");
    canvas.className = "surface-chart";
    const cssW = 960;
    const cssH = 300;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(cssW * dpr);
    canvas.height = Math.round(cssH * dpr);
    this.bodyEl.append(canvas);
    const context = canvas.getContext("2d");
    context.setTransform(dpr, 0, 0, dpr, 0, 0);
    const width = cssW;
    const height = cssH;
    const pad = { left: 52, right: 16, top: 16, bottom: 40 };
    const max = Math.max(1, ...counts);
    const styles = getComputedStyle(document.body);
    const accent = styles.getPropertyValue("--moss").trim() || "#7fae7a";
    const ink = styles.getPropertyValue("--muted").trim() || "#8a8f86";
    const grid = styles.getPropertyValue("--line-2").trim() || ink;

    context.clearRect(0, 0, width, height);
    // Ось Y с делениями.
    context.strokeStyle = grid;
    context.lineWidth = 1;
    context.fillStyle = ink;
    context.font = "10.5px 'IBM Plex Mono', monospace";
    context.textAlign = "right";
    context.textBaseline = "middle";
    const yTicks = this._axisTicks(0, max, 4, false);
    for (const tick of yTicks.values) {
      const y = height - pad.bottom - (tick / (yTicks.max || 1)) * (height - pad.top - pad.bottom);
      context.beginPath();
      context.moveTo(pad.left, y);
      context.lineTo(width - pad.right, y);
      context.stroke();
      context.fillText(this._tick(tick), pad.left - 6, y);
    }
    context.strokeStyle = ink;
    context.lineWidth = 1.2;
    context.beginPath();
    context.moveTo(pad.left, pad.top);
    context.lineTo(pad.left, height - pad.bottom);
    context.lineTo(width - pad.right, height - pad.bottom);
    context.stroke();

    context.fillStyle = accent;
    const barWidth = (width - pad.left - pad.right) / Math.max(1, counts.length);
    counts.forEach((count, index) => {
      const barHeight = (count / max) * (height - pad.top - pad.bottom);
      context.fillRect(
        pad.left + index * barWidth + 1,
        height - pad.bottom - barHeight,
        Math.max(1, barWidth - 2),
        barHeight,
      );
    });

    // Подписи X (бины) — только несколько, чтобы не слипались.
    context.fillStyle = ink;
    context.font = "10.5px 'IBM Plex Mono', monospace";
    context.textAlign = "center";
    context.textBaseline = "top";
    const step = Math.max(1, Math.ceil(counts.length / 6));
    bins.forEach((bin, index) => {
      if (index % step !== 0) return;
      const x = pad.left + (index + 0.5) * barWidth;
      context.fillText(this._tick(bin), x, height - pad.bottom + 6);
    });

    context.font = "bold 12px 'IBM Plex Mono', monospace";
    context.textAlign = "center";
    context.textBaseline = "alphabetic";
    context.fillText(xLabel, width / 2, height - 6);
    context.save();
    context.translate(14, height / 2);
    context.rotate(-Math.PI / 2);
    context.fillText(yLabel, 0, 0);
    context.restore();
  }

  /** Формат числа для подписи деления. */
  _tick(value) {
    if (!Number.isFinite(value)) return "";
    const abs = Math.abs(value);
    if (abs === 0) return "0";
    if (abs >= 1000) return value.toExponential(1);
    if (abs >= 100) return value.toFixed(0);
    if (abs >= 10) return value.toFixed(1);
    if (abs >= 1) return value.toFixed(2).replace(/\.?0+$/, "");
    if (abs >= 0.01) return value.toFixed(3).replace(/\.?0+$/, "");
    return value.toExponential(1);
  }

  /** Рассчитать красивые деления от min до max (nice numbers). */
  _axisTicks(min, max, count = 5, log = false) {
    // В логарифмическом режиме работаем в лог-пространстве.
    const lo = log ? Math.log10(Math.max(min, 1e-12)) : min;
    const hi = log ? Math.log10(Math.max(max, 1e-12)) : max;
    if (hi - lo < 1e-12) {
      const v = lo;
      return { min: v, max: v + 1, values: [v] };
    }
    const range = hi - lo;
    const rough = range / Math.max(2, count);
    const mag = Math.pow(10, Math.floor(Math.log10(rough)));
    const norm = rough / mag;
    let step;
    if (norm <= 1.5) step = 1 * mag;
    else if (norm <= 3) step = 2 * mag;
    else if (norm <= 7) step = 5 * mag;
    else step = 10 * mag;
    const niceMin = Math.floor(lo / step) * step;
    const niceMax = Math.ceil(hi / step) * step;
    const values = [];
    for (let v = niceMin; v <= niceMax + step * 0.5; v += step) {
      values.push(Number(v.toFixed(12)));
    }
    return { min: niceMin, max: niceMax, values };
  }

  exportCsv() {
    if (!this.result) return;
    let rows = [];
    if (this.tab === "bearing") {
      rows = [[tl("Доля площади, %"), tl("Высота"), tl("Глубина")]];
      for (const level of this.result.levels || []) {
        rows.push([level.percent, level.height, level.depth]);
      }
      rows.push([]);
      rows.push([tl("Доля площади, %"), tl("Высота")]);
      for (const point of this.result.curve || []) rows.push(point);
    } else if (this.tab === "psd") {
      rows = [[tl("Частота"), "PSD"]];
      (this.result.freqs || []).forEach((freq, index) => {
        rows.push([freq, this.result.psd[index]]);
      });
    } else if (this.tab === "depth") {
      rows = [[tl("Высота"), tl("Точек")]];
      (this.result.bins || []).forEach((center, index) => {
        rows.push([center, this.result.counts?.[index] ?? 0]);
      });
      rows.push([]);
      rows.push([tl("Глубина"), this.result.depth ?? ""]);
      rows.push([tl("Ширина"), this.result.width ?? ""]);
      for (const peak of this.result.peaks || []) rows.push([tl("Пик"), peak.height, peak.count]);
    } else if (this.tab === "particles") {
      rows = [["#", tl("Площадь, мкм²"), tl("Диаметр, мкм"), tl("Средняя высота"), tl("Максимум"), tl("Край")]];
      for (const item of this.result.particles || []) {
        rows.push([item.index, item.area_um2, item.diameter_um, item.mean_height, item.max_height, item.boundary ? 1 : 0]);
      }
    } else {
      rows = [[tl("Спайки"), this.result.spikes], [tl("Сбойные строки"), (this.result.bad_rows || []).join(" ")]];
    }

    const csv = rows
      .map((row) => row.map((value) => `"${String(value ?? "").replace(/"/g, '""')}"`).join(","))
      .join("\n");
    const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `surface_${this.tab}_${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }
}
