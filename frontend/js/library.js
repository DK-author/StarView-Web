/*
 * Библиотека файлов.
 *
 * Это «папка» на сервере: сюда .spm попадает кнопкой «Сохранить в библиотеку»
 * или загрузкой прямо из диалога. Из библиотеки файл открывается в сцене и
 * публикуется — опубликованный видят другие пользователи.
 *
 * Миниатюры сервер хранит вместе с записью (thumb), поэтому сетка рисуется
 * без дополнительных запросов. Токен и адрес API берутся из Account через
 * переданный request(), чтобы не дублировать авторизацию.
 */

import { decodeFloat32, uploadSpm } from "./api.js";
import { t } from "./i18n.js";
import { palette, sampleColor } from "./palette.js";
import { icon } from "./icons.js";
import { uiConfirm } from "./ui-dialog.js";

function node(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined && text !== null) element.textContent = text;
  return element;
}

// Папка в стиле рейла: тонкий монолинейный контур и латунная звезда.
export function folderGlyph(className = "folder-glyph") {
  return (
    `<svg class="${className}" viewBox="0 0 24 24" fill="none" stroke="currentColor"` +
    ' stroke-width="1.25" stroke-linejoin="round" aria-hidden="true" focusable="false">' +
    '<path d="M2.9 7.6c0-.9.7-1.6 1.6-1.6h4.3l1.7 2h9c.9 0 1.6.7 1.6 1.6v8.5c0 .9-.7 1.6-1.6 1.6H4.5c-.9 0-1.6-.7-1.6-1.6z"/>' +
    '<path d="M3.1 10.6h17.8" opacity="0.5"/>' +
    '<path d="M19.2 1.4c.22 1.42.22 1.42 1.65 1.65-1.42.22-1.42.22-1.65 1.65-.22-1.42-.22-1.42-1.65-1.65 1.42-.22 1.42-.22 1.65-1.65z" fill="#e7bb70" stroke="none"/>' +
    "</svg>"
  );
}

export class LibraryDialog {
  constructor({
    dialog,
    grid,
    empty,
    count,
    search,
    sort,
    addBtn,
    localBtn,
    folderBtn,
    folderInput,
    foldersEl,
    foldersList,
    foldersCount,
    crumbsEl,
    barEl,
    closeBtn,
    input,
    status,
    request,
    onOpen,
    onLocal,
    toast,
    getColor,
  }) {
    this.dialog = dialog;
    this.grid = grid;
    this.empty = empty;
    this.countEl = count;
    this.searchEl = search;
    this.sortEl = sort;
    this.addBtn = addBtn;
    this.localBtn = localBtn;
    this.folderBtn = folderBtn;
    this.folderInput = folderInput;
    this.foldersEl = foldersEl;
    this.foldersList = foldersList || foldersEl;
    this.foldersCount = foldersCount || null;
    this.crumbsEl = crumbsEl || null;
    this.barEl = barEl || null;
    this.closeBtn = closeBtn;
    this.input = input;
    this.statusEl = status;
    this.request = request;
    this.onOpen = onOpen || (() => {});
    this.onLocal = onLocal || (() => {});
    this.toast = toast || (() => {});
    this.getColor = getColor || (() => palette("copper"));

    this.items = [];
    // Сохранённые папки приходят отдельным списком: у них есть id и флаг публикации.
    this.folders = [];
    this.sortMode = "date";
    this.busy = false;
    // Текущая папка библиотеки: "" — корень, иначе путь «Клетки/Серия 1».
    this.currentFolder = "";

    this.closeBtn?.addEventListener("click", () => this.close());
    this.dialog?.addEventListener("click", (event) => {
      if (event.target === this.dialog) this.close();
    });
    this.addBtn?.addEventListener("click", () => this.input?.click());
    this.input?.addEventListener("change", () => {
      const files = Array.from(this.input.files || []);
      this.input.value = "";
      if (files.length) this.addFiles(files);
    });
    this.localBtn?.addEventListener("click", () => {
      this.close();
      this.onLocal();
    });
    this.folderBtn?.addEventListener("click", () => this.folderInput?.click());
    this.folderInput?.addEventListener("change", () => {
      const files = Array.from(this.folderInput.files || []);
      this.folderInput.value = "";
      if (files.length) this.addFolder(files);
    });
    this.searchEl?.addEventListener("input", () => this.render());
    this.searchEl?.addEventListener("keydown", (event) => {
      if (event.key === "Escape") {
        event.stopPropagation();
        this.close();
      }
    });
    this.sortEl?.addEventListener("change", () => {
      this.sortMode = this.sortEl.value;
      this.render();
    });
  }

  get isOpen() {
    return Boolean(this.dialog && !this.dialog.hidden);
  }

  show() {
    if (!this.dialog) return;
    this.dialog.hidden = false;
    this.currentFolder = "";
    this.searchEl.value = "";
    this.statusEl.textContent = "";
    this.load();
    setTimeout(() => this.searchEl?.focus(), 40);
  }

  close() {
    if (!this.dialog) return;
    this.dialog.hidden = true;
    this.input.value = "";
  }

  async load() {
    this.statusEl.textContent = t("library.loading");
    try {
      const [items, folders] = await Promise.all([
        this.request("/api/library?scope=mine"),
        this.request("/api/folders?scope=mine"),
      ]);
      this.items = items || [];
      this.folders = folders || [];
    } catch (error) {
      this.items = [];
      this.folders = [];
      this.statusEl.textContent = error.message;
      this.toast(error.message, "error");
    }
    this.render();
  }

  render() {
    if (!this.grid) return;
    const query = (this.searchEl?.value || "").trim().toLowerCase();
    // Поиск идёт по всей библиотеке, без поиска — только текущая папка.
    const visible = this.sorted().filter((item) => {
      if (query) return String(item.filename || "").toLowerCase().includes(query);
      return (item.folder || "") === this.currentFolder;
    });

    const children = query ? [] : this.folderChildren(this.currentFolder);

    this.renderMenu(query);
    this.renderCrumbs(query);

    this.grid.replaceChildren();
    for (const child of children) this.grid.append(this.folderCard(child));
    for (const item of visible) this.grid.append(this.card(item));

    // «Нет .spm» — только если ниже по дереву файлов тоже нет.
    const prefix = this.currentFolder ? `${this.currentFolder}/` : "";
    const nestedFiles = this.folders.some(
      (folder) =>
        folder.files > 0 && (!this.currentFolder || folder.path.startsWith(prefix)),
    );
    const rootWithFiles = !query && !this.currentFolder && this.items.length > 0;
    this.empty.hidden = visible.length > 0 || nestedFiles || rootWithFiles;
    this.empty.textContent = query
      ? t("library.notFound")
      : this.items.length
        ? t("library.folderEmpty")
        : t("library.empty");
    this.countEl.textContent = visible.length
      ? t("library.count", { n: visible.length })
      : this.items.length
        ? this.currentFolder
          ? t("library.folderFiles", { n: 0 })
          : t("library.count", { n: this.items.length })
        : t("library.subtitle");
    if (!this.statusEl.textContent || this.statusEl.textContent === t("library.loading")) {
      this.statusEl.textContent = "";
    }
  }

  /** Папки-потомки текущего уровня дерева. */
  folderChildren(path) {
    const parent = path || "";
    return this.sortedFolders().filter(
      (folder) => folder.parent === parent && folder.path !== parent,
    );
  }

  sortedFolders() {
    return [...this.folders].sort((a, b) =>
      String(a.path).localeCompare(String(b.path), "ru", { numeric: true, sensitivity: "base" }),
    );
  }

  /** Меню сохранённых папок слева: дерево с счётчиками и публикацией. */
  renderMenu(query) {
    if (!this.foldersEl) return;
    const show = !query && this.folders.length > 0;
    this.foldersEl.hidden = !show;
    if (!show) {
      this.foldersList.replaceChildren();
      return;
    }
    if (this.foldersCount) this.foldersCount.textContent = String(this.folders.length);
    this.foldersList.replaceChildren();

    // Корень — «Все файлы»: из любой папки видно, куда вернуться.
    const rootRow = node("div", "library-folder-row");
    const rootButton = node("button", "library-folder-entry");
    rootButton.type = "button";
    rootButton.innerHTML = folderGlyph("folder-glyph small");
    rootButton.append(node("span", "library-folder-name", t("library.allFiles")));
    rootButton.append(node("span", "library-folder-count", String(this.items.length)));
    rootButton.classList.toggle("current", !this.currentFolder);
    rootButton.addEventListener("click", () => this.enterFolder(""));
    rootRow.append(rootButton);
    this.foldersList.append(rootRow);

    for (const folder of this.sortedFolders()) {
      const row = node("div", "library-folder-row");
      row.style.setProperty("--depth", String(folder.depth || 0));
      const entry = node("button", "library-folder-entry");
      entry.type = "button";
      entry.title = folder.path;
      entry.innerHTML = folderGlyph("folder-glyph small");
      entry.append(node("span", "library-folder-name", folder.name));
      entry.append(node("span", "library-folder-count", String(folder.files || 0)));
      entry.classList.toggle("current", folder.path === this.currentFolder);
      entry.addEventListener("click", () => this.enterFolder(folder.path));

      const eye = node("button", "library-folder-eye");
      eye.type = "button";
      eye.title = t(folder.is_public ? "library.folderUnpublish" : "library.folderPublish");
      eye.innerHTML = icon(folder.is_public ? "eye" : "eyeOff");
      eye.classList.toggle("on", Boolean(folder.is_public));
      eye.addEventListener("click", () => this.toggleFolder(folder));

      row.append(entry, eye);
      this.foldersList.append(row);
    }
  }

  /** Хлебные крошки пути — над сеткой, только внутри папки. */
  renderCrumbs(query) {
    if (!this.crumbsEl || !this.barEl) return;
    const show = !query && Boolean(this.currentFolder);
    this.barEl.hidden = !show;
    if (!show) {
      this.crumbsEl.replaceChildren();
      return;
    }
    this.crumbsEl.replaceChildren();
    const root = node("button", "library-crumb", t("library.folderRoot"));
    root.type = "button";
    root.addEventListener("click", () => this.enterFolder(""));
    this.crumbsEl.append(root);

    const segments = this.currentFolder.split("/");
    segments.forEach((segment, index) => {
      this.crumbsEl.append(node("span", "library-crumb-sep", "/"));
      const path = segments.slice(0, index + 1).join("/");
      const last = index === segments.length - 1;
      const button = node("button", "library-crumb", segment);
      button.type = "button";
      button.classList.toggle("current", last);
      if (!last) button.addEventListener("click", () => this.enterFolder(path));
      this.crumbsEl.append(button);
    });
  }

  /** Плитка папки: того же размера, что карточка файла. */
  folderCard(folder) {
    const card = node("button", "library-card folder-card");
    card.type = "button";
    card.title = folder.path;

    const thumb = node("div", "library-thumb folder-thumb");
    thumb.innerHTML = folderGlyph();

    const body = node("div", "library-card-body");
    body.append(node("strong", "library-title", folder.name));

    const meta = node("div", "library-meta");
    meta.append(node("span", null, t("library.folderFiles", { n: folder.files || 0 })));
    const subfolders = this.folderChildren(folder.path).length;
    if (subfolders) meta.append(node("span", null, t("library.subfolders", { n: subfolders })));
    if (folder.is_public) meta.append(node("span", "badge", t("library.publishedBadge")));
    body.append(meta);

    card.append(thumb, body);
    card.addEventListener("click", () => this.enterFolder(folder.path));
    return card;
  }

  /** Публикация папки: сервер помечает и её файлы, новые наследуют флаг. */
  async toggleFolder(folder) {
    const value = !folder.is_public;
    try {
      await this.request(`/api/folders/${folder.id}`, {
        method: "PATCH",
        body: { is_public: value },
      });
      await this.load();
      this.toast(
        t(value ? "library.folderPublished" : "library.folderUnpublished", {
          name: folder.name,
        }),
        "success",
      );
    } catch (error) {
      this.toast(error.message, "error");
    }
  }

  enterFolder(path) {
    this.currentFolder = path || "";
    this.render();
  }

  sorted() {
    const mode = this.sortMode;
    return [...this.items].sort((a, b) => {
      if (mode === "name") {
        return String(a.filename).localeCompare(String(b.filename), "ru", {
          numeric: true,
          sensitivity: "base",
        });
      }
      if (mode === "size") return Number(b.size_bytes || 0) - Number(a.size_bytes || 0);
      return String(b.created_at || "").localeCompare(String(a.created_at || ""));
    });
  }

  card(item) {
    const card = node("article", "library-card");

    const thumb = node("canvas", "library-thumb");
    thumb.width = 168;
    thumb.height = 112;
    this.paintThumb(thumb, item.thumb);

    const body = node("div", "library-card-body");
    const title = node("strong", "library-title", item.filename);
    title.title = item.filename;

    const meta = node("div", "library-meta");
    meta.append(
      node("span", null, `${item.rows}×${item.cols}`),
      node("span", null, sizeText(item.size_bytes)),
      node("span", null, item.unit || ""),
    );
    if (item.is_public) meta.append(node("span", "badge", t("library.publishedBadge")));
    // В результатах поиска видно, из какой папки файл.
    if (item.folder && (this.searchEl?.value || "").trim()) {
      meta.append(node("span", "muted", item.folder));
    }

    const actions = node("div", "card-actions");
    const open = node("button", "btn small primary", t("account.open"));
    open.type = "button";
    open.addEventListener("click", () => this.onOpen(item));
    actions.append(open);

    const pub = document.createElement("button");
    pub.type = "button";
    pub.className = "btn small icon";
    pub.title = t(item.is_public ? "library.unpublish" : "library.publish");
    pub.innerHTML = icon(item.is_public ? "eye" : "eyeOff");
    pub.addEventListener("click", () => this.setPublic(item, !item.is_public));
    actions.append(pub);

    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "btn small icon danger";
    remove.title = t("account.delete");
    remove.innerHTML = icon("trash");
    remove.addEventListener("click", () => this.remove(item));
    actions.append(remove);

    body.append(title, meta, actions);
    card.append(thumb, body);
    return card;
  }

  paintThumb(canvas, thumb) {
    if (!thumb || !thumb.data_b64) {
      canvas.classList.add("empty");
      return;
    }
    try {
      const values = decodeFloat32(thumb.data_b64, thumb.rows, thumb.cols);
      const context = canvas.getContext("2d");
      const image = context.createImageData(thumb.cols, thumb.rows);
      const fn = this.getColor();
      const lo = Number.isFinite(thumb.min) ? thumb.min : 0;
      const hi = Number.isFinite(thumb.max) ? thumb.max : 1;
      for (let i = 0; i < values.length; i += 1) {
        const { r, g, b } = sampleColor(fn, values[i], lo, hi, 0, 0);
        image.data[i * 4] = Math.round(Math.max(0, Math.min(1, r)) * 255);
        image.data[i * 4 + 1] = Math.round(Math.max(0, Math.min(1, g)) * 255);
        image.data[i * 4 + 2] = Math.round(Math.max(0, Math.min(1, b)) * 255);
        image.data[i * 4 + 3] = 255;
      }
      const buffer = document.createElement("canvas");
      buffer.width = thumb.cols;
      buffer.height = thumb.rows;
      buffer.getContext("2d").putImageData(image, 0, 0);

      // Пропорции скана сохраняются: квадратное превью не растягивает кадр.
      const scale = Math.min(canvas.width / thumb.cols, canvas.height / thumb.rows);
      const dw = Math.max(1, Math.round(thumb.cols * scale));
      const dh = Math.max(1, Math.round(thumb.rows * scale));
      context.fillStyle =
        getComputedStyle(document.body).getPropertyValue("--paper-2").trim() || "#e6e0d0";
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.imageSmoothingEnabled = true;
      context.drawImage(buffer, Math.round((canvas.width - dw) / 2), Math.round((canvas.height - dh) / 2), dw, dh);
    } catch (error) {
      canvas.classList.add("empty");
    }
  }

  async setPublic(item, value) {
    try {
      await this.request(`/api/library/${item.id}`, {
        method: "PATCH",
        body: { is_public: Boolean(value) },
      });
      await this.load();
      this.toast(
        t(value ? "library.published" : "library.unpublished", { name: item.filename }),
        "success",
      );
    } catch (error) {
      this.toast(error.message, "error");
    }
  }

  async remove(item) {
    if (!(await uiConfirm({ title: "Удалить файл", text: t("library.deleteConfirm", { name: item.filename }) }))) return;
    try {
      await this.request(`/api/library/${item.id}`, { method: "DELETE" });
      await this.load();
      this.toast(t("library.deleted", { name: item.filename }), "success");
    } catch (error) {
      this.toast(error.message, "error");
    }
  }

  /** Добавить локальные .spm: загрузка в сессию, затем запись в библиотеку. */
  async addFiles(files) {
    if (this.busy) return;
    const spm = files.filter((file) => file.name.toLowerCase().endsWith(".spm"));
    if (!spm.length) {
      this.toast(t("library.onlySpm"), "error");
      return;
    }

    this.busy = true;
    if (this.addBtn) this.addBtn.disabled = true;
    let saved = 0;
    try {
      for (const [index, file] of spm.entries()) {
        this.statusEl.textContent = t("library.uploading", {
          done: index + 1,
          total: spm.length,
          name: file.name,
        });
        const session = await uploadSpm(file);
        await this.request(`/api/library/from-session/${session.session_id}`, {
          method: "POST",
          body: { is_public: false },
        });
        saved += 1;
      }
      await this.load();
      this.toast(t("library.added", { n: saved }), "success");
    } catch (error) {
      this.toast(error.message, "error");
      await this.load();
    } finally {
      this.busy = false;
      if (this.addBtn) this.addBtn.disabled = false;
    }
  }

  /** Сохранить целую папку с подпапками: один выбор в проводнике. */
  async addFolder(files) {
    if (this.busy) return;
    const spm = files.filter((file) => file.name.toLowerCase().endsWith(".spm"));
    if (!spm.length) {
      this.toast(t("library.onlySpm"), "error");
      return;
    }

    this.busy = true;
    for (const button of [this.addBtn, this.folderBtn]) if (button) button.disabled = true;
    let saved = 0;
    let rootFolder = "";
    try {
      for (const [index, file] of spm.entries()) {
        this.statusEl.textContent = t("library.saving", {
          done: index + 1,
          total: spm.length,
          name: file.name,
        });
        const relative = file.webkitRelativePath || file.name;
        const parts = relative.split("/");
        const folder = parts.slice(0, -1).join("/");
        if (!rootFolder && parts.length > 1) rootFolder = parts[0];
        const session = await uploadSpm(file);
        await this.request(`/api/library/from-session/${session.session_id}`, {
          method: "POST",
          body: { is_public: false, folder },
        });
        saved += 1;
      }
      await this.load();
      if (rootFolder) this.enterFolder(rootFolder);
      this.toast(t("library.folderAdded", { n: saved }), "success");
    } catch (error) {
      this.toast(error.message, "error");
      await this.load();
    } finally {
      this.busy = false;
      for (const button of [this.addBtn, this.folderBtn]) if (button) button.disabled = false;
    }
  }

  /** Перечитать список: после сохранения текущего файла из кабинета. */
  reload() {
    if (this.isOpen) this.load();
  }
}

function sizeText(bytes) {
  const value = Number(bytes) || 0;
  if (!value) return "0 B";
  const units = ["B", "KB", "MB", "GB"];
  let size = value;
  let index = 0;
  while (size >= 1024 && index < units.length - 1) {
    size /= 1024;
    index += 1;
  }
  return `${size.toFixed(size >= 10 || index === 0 ? 0 : 1)} ${units[index]}`;
}
