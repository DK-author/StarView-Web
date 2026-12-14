/*
 * StarView Studio — аккаунты, пространства, библиотека, публикации и классы.
 *
 * Один глобальный аккаунт. Права приходят с сервера для каждого пространства:
 * personal / LAB / CLASS / public / guest. Интерфейс только показывает то, что
 * разрешено набором capabilities.
 */
import { apiBase, decodeFloat32 } from "./api.js";
import { getLang, t, tl } from "./i18n.js";
import { localizeServerError } from "./report-i18n.js";
import { uiConfirm, uiPrompt } from "./ui-dialog.js";

const TOKEN_KEY = "starview-token";
const AVATAR_KEY = "starview-avatar";
const COVER_KEY = "starview-cover";
const COVERS = {
  olive: "linear-gradient(120deg, #26301f, #4b5a34 55%, #9fce94)",
  graphite: "linear-gradient(120deg, #1b1d1e, #3a3f42 60%, #8a9499)",
  brass: "linear-gradient(120deg, #2a2417, #6b5430 55%, #e7bb70)",
  sea: "linear-gradient(120deg, #152529, #2f5560 55%, #8fd0d8)",
};
const LICENSES = [
  ["CC BY 4.0", "CC BY 4.0 — свободное использование с указанием автора"],
  ["CC BY-NC 4.0", "CC BY-NC 4.0 — только некоммерческое использование"],
  ["CC BY-SA 4.0", "CC BY-SA 4.0 — производные под той же лицензией"],
  ["CC0 1.0", "CC0 1.0 — общественное достояние"],
  ["all-rights-reserved", "Все права защищены"],
];
const MEDIA = [["air", "Воздух"], ["liquid", "Жидкость"], ["vacuum", "Вакуум"]];
const ROLE_TITLES = {
  owner: "Руководитель", admin: "Администратор", researcher: "Исследователь",
  viewer: "Наблюдатель", instructor: "Преподаватель", student: "Студент",
  personal: "Владелец",
};

function node(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  // Подписи окон — русские строки в коде, tl() отдаёт текущий язык.
  if (text !== undefined && text !== null) element.textContent = tl(String(text));
  return element;
}

function button(label, className = "hub-btn", onClick = null) {
  const element = node("button", className, label);
  element.type = "button";
  if (onClick) element.addEventListener("click", onClick);
  return element;
}

function field(label, input, hint = "") {
  const wrap = node("label", "hub-field");
  wrap.append(node("span", "hub-field-label", label), input);
  if (hint) wrap.append(node("span", "hub-hint", hint));
  return wrap;
}

function input(value = "", type = "text", placeholder = "") {
  const element = node("input");
  element.type = type;
  element.value = value || "";
  element.placeholder = tl(placeholder);
  element.autocomplete = "off";
  return element;
}

function select(options, value = "") {
  const element = node("select");
  for (const [key, label] of options) {
    const option = node("option", null, label);
    option.value = key;
    if (key === value) option.selected = true;
    element.append(option);
  }
  return element;
}

function fmtBytes(value) {
  const size = Number(value) || 0;
  if (size >= 1024 ** 3) return tl(`${(size / 1024 ** 3).toFixed(2)} ${tl("ГБ")}`);
  if (size >= 1024 ** 2) return tl(`${(size / 1024 ** 2).toFixed(1)} ${tl("МБ")}`);
  if (size >= 1024) return tl(`${(size / 1024).toFixed(0)} ${tl("КБ")}`);
  return `${size} ${tl("Б")}`;
}

const DATE_LOCALES = { ru: "ru-RU", be: "be-BY", en: "en-GB" };

function fmtDate(value) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString(DATE_LOCALES[getLang()] || "ru-RU", {
    day: "2-digit", month: "2-digit", year: "numeric",
  });
}

function badge(text, tone = "") {
  return node("span", `hub-badge ${tone}`.trim(), text);
}

export class Account {
  constructor(options = {}) {
    this.options = options;
    this.elements = options.elements || {};
    this.callbacks = options.callbacks || {};
    this.token = localStorage.getItem(TOKEN_KEY) || "";
    this.user = null;
    this.contexts = { personal: null, workspaces: [] };
    this.workspace = { kind: "personal", id: null, name: "Личная библиотека", role: "personal" };
    this.file = null;
    this.lib = { folder: "", scope: "all", query: "", sort: "date", view: "grid", files: [] };
    this.libSettings = this._loadLibSettings();
    this.root = null;
    this.openModals = [];
    this._events = false;
  }

  /* ------------------------------ сеть ------------------------------ */

  async api(path, { method = "GET", body } = {}) {
    const base = await apiBase();
    const request = async () => {
      const headers = {};
      if (this.token) headers.Authorization = `Bearer ${this.token}`;
      let payload;
      if (body instanceof FormData) payload = body;
      else if (body !== undefined) {
        headers["Content-Type"] = "application/json";
        payload = JSON.stringify(body);
      }
      const response = await fetch(`${base}${path}`, {
        method, headers, body: payload, credentials: "include", cache: "no-store",
      });
      const data = await response.json().catch(() => ({}));
      return { response, data };
    };
    let { response, data } = await request();
    if (response.status === 401 && this.token && path !== "/api/auth/refresh") {
      const refreshed = await this._refresh();
      if (refreshed) ({ response, data } = await request());
    }
    if (!response.ok) {
      const detail = data?.detail;
      throw new Error(localizeServerError(typeof detail === "string" ? detail : tl("Не удалось выполнить запрос")));

    }
    return data;
  }

  async _refresh() {
    try {
      const base = await apiBase();
      const response = await fetch(`${base}/api/auth/refresh`, {
        method: "POST", credentials: "include",
      });
      if (!response.ok) return false;
      const data = await response.json();
      if (!data?.token) return false;
      this.token = data.token;
      localStorage.setItem(TOKEN_KEY, data.token);
      this.user = data.user;
      return true;
    } catch {
      return false;
    }
  }

  /* ------------------------------ запуск ------------------------------ */

  async init() {
    this.root = document.getElementById("hub-root");
    this._bindHeader();
    this._bindLibraryUpload();
    if (this.token) {
      try {
        const data = await this.api("/api/auth/me");
        this.user = data.user;
        this.contexts = data.contexts || { personal: null, workspaces: [] };
      } catch {
        this.token = "";
        localStorage.removeItem(TOKEN_KEY);
      }
    }
    this.render();
    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && this.openModals.length) this.close();
    });
  }

  _bindHeader() {
    const el = this.elements;
    el.button?.addEventListener("click", (event) => {
      event.stopPropagation();
      this._profileMenu();
    });
    document.getElementById("hub-workspace-button")?.addEventListener("click", (event) => {
      event.stopPropagation();
      this._workspaceMenu();
    });
    document.getElementById("hub-globe")?.addEventListener("click", () => this.openShowcase());
    el.saveLibrary?.addEventListener("click", () => this.saveCurrentSession());
  }

  _bindLibraryUpload() {
    const bind = (id, folderMode) => {
      const input = document.getElementById(id);
      if (!input || input._svBound) return;
      input._svBound = true;
      input.addEventListener("change", () => {
        const files = Array.from(input.files || []);
        input.value = "";
        if (files.length) this._uploadLibraryFiles(files, folderMode);
      });
    };
    // Один файл или сразу целая папка: во втором случае папка сохраняется.
    bind("library-input", false);
    bind("library-folder-input", true);
  }

  async _uploadLibraryFiles(files, folderMode = false) {
    if (this._uploadBusy) return;
    const spm = files.filter((file) => file.name.toLowerCase().endsWith(".spm"));
    if (!spm.length) {
      this._toast(tl("Только файлы .spm"), "error");
      return;
    }
    this._uploadBusy = true;
    const uploadBtn = document.querySelector(".lib-upload-btn");
    if (uploadBtn) uploadBtn.disabled = true;
    let saved = 0;
    try {
      for (const [index, file] of spm.entries()) {
        this._toast(t("Загрузка {n}/{total}: {name}", { n: index + 1, total: spm.length, name: file.name }));
        const form = new FormData();
        form.append("file", file);
        const session = await this.api("/api/upload", { method: "POST", body: form });
        const relative = folderMode ? (file.webkitRelativePath || "") : "";
        const parts = relative.split("/").filter(Boolean);
        const folder = parts.length > 1 ? parts.slice(0, -1).join("/") : (this.lib.folder || "");
        await this.api(`/api/library/from-session/${session.session_id}`, {
          method: "POST",
          body: {
            workspace_kind: this.workspace.kind,
            workspace_id: this.workspace.id,
            folder,
            is_public: false,
          },
        });
        saved += 1;
      }
      if (this._libMain) await this._reloadLibrary();
      this._toast(t("Добавлено в библиотеку: {count}", { count: saved }), "success");
    } catch (error) {
      this._toast(error.message, "error");
      if (this._libMain) await this._reloadLibrary();
    } finally {
      this._uploadBusy = false;
      if (uploadBtn) uploadBtn.disabled = false;
    }
  }

  /* ------------------------------ шапка ------------------------------ */

  render() {
    const el = this.elements;
    document.body.dataset.workspaceKind = this.workspace.kind;
    const name = this.user ? this.user.display_name : tl("Войти");
    if (el.name) el.name.textContent = tl(name);
    if (el.avatar) {
      el.avatar.innerHTML = "";
      if (this.user) {
        this._paintAvatar(el.avatar);
      }
    }
    const label = document.getElementById("hub-workspace-label");
    const kind = document.getElementById("hub-workspace-kind");
    // «Личная библиотека» хранится по-русски и переводится при выводе;
    // названия лабораторий и классов остаются как их задал владелец.
    if (label) label.textContent = this.workspace.kind === "personal" ? tl(this.workspace.name) : this.workspace.name;
    if (kind) {
      kind.textContent = this.workspace.kind === "personal" ? "" :
        this.workspace.kind === "lab" ? "[ LAB ]" : "[ CLASS ]";
      kind.hidden = this.workspace.kind === "personal";
    }
    const bar = document.getElementById("hub-workspace");
    if (bar) bar.hidden = !this.user;
    this._renderClassBar();
  }

  _workspaceMenu() {
    const existing = document.getElementById("hub-ws-menu");
    if (existing) { existing.remove(); return; }
    const menu = node("div", "hub-menu");
    menu.id = "hub-ws-menu";
    const add = (entry) => {
      const item = node("button", "hub-menu-item");
      item.type = "button";
      const mark = entry.kind === "personal" ? "●" : entry.kind === "LAB" ? "LAB" : "CLASS";
      item.append(node("span", "hub-menu-mark", mark), node("span", "hub-menu-text", tl(entry.name)));
      if (entry.role) item.append(node("span", "hub-menu-role", tl(ROLE_TITLES[entry.role] || entry.role)));
      item.classList.toggle("active", this.workspace.kind === entry.kind.toLowerCase() &&
        (this.workspace.id || null) === (entry.id || null));
      item.addEventListener("click", () => {
        this.setWorkspace(entry.kind.toLowerCase(), entry.id || null, entry.name);
        menu.remove();
      });
      menu.append(item);
    };
    add({ kind: "personal", name: "Личная библиотека", id: null, role: "personal" });
    for (const workspace of this.contexts.workspaces || []) add(workspace);
    if (!this.user) {
      menu.append(node("p", "hub-menu-note", tl("Войдите, чтобы открыть группы")));

    }
    const foot = node("div", "hub-menu-foot");
    foot.append(
      button(`+ ${tl("Создать группу")}`, "hub-btn small", () => { menu.remove(); this.openGroupActions("create"); }),
      button(tl("Войти по коду"), "hub-btn small", () => { menu.remove(); this.openGroupActions("join"); }),
    );
    menu.append(foot);
    this._popup(menu, document.getElementById("hub-workspace-button"));
  }

  _profileMenu() {
    const existing = document.getElementById("hub-profile-menu");
    if (existing) { existing.remove(); return; }
    const menu = node("div", "hub-menu");
    menu.id = "hub-profile-menu";
    if (this.user) {
      const head = node("div", "hub-menu-head");
      head.append(node("strong", null, this.user.display_name), node("span", "hub-hint", this.user.email));
      if (this.user.orcid_id) head.append(node("span", "hub-mono", `ORCID ${this.user.orcid_id}`));
      menu.append(head);
      const item = (label, action) => {
        const element = button(label, "hub-menu-item", () => { menu.remove(); action(); });
        menu.append(element);
      };
      item(tl("Мой профиль и ORCID"), () => this.openProfile("profile"));
      item(tl("Настройки аккаунта"), () => this.openProfile("settings"));
      item(tl("Выйти"), () => this.logout());
    } else {
      menu.append(button("Войти", "hub-menu-item", () => { menu.remove(); this.openAuth("login"); }));
      menu.append(button("Регистрация", "hub-menu-item", () => { menu.remove(); this.openAuth("register"); }));
    }
    this._popup(menu, this.elements.button);
  }

  _popup(menu, anchor) {
    document.querySelectorAll(".hub-menu").forEach((item) => item.remove());
    if (!anchor) return;
    document.body.append(menu);
    const rect = anchor.getBoundingClientRect();
    menu.style.position = "fixed";
    menu.style.top = `${rect.bottom + 6}px`;
    menu.style.right = `${Math.max(8, window.innerWidth - rect.right)}px`;
    // Меню не должно уезжать за край экрана на телефоне: считаем фактический
    // левый край после расстановки и прижимаем его к отступу 8 px.
    const box = menu.getBoundingClientRect();
    if (box.left < 8) {
      menu.style.right = "auto";
      menu.style.left = "8px";
    }
    if (box.width > window.innerWidth - 16) {
      menu.style.maxWidth = `${window.innerWidth - 16}px`;
    }
    const close = (event) => {
      if (menu.contains(event.target)) return;
      menu.remove();
      document.removeEventListener("click", close, true);
    };
    setTimeout(() => document.addEventListener("click", close, true), 0);
  }

  _toggleTheme() {
    const dark = !document.body.classList.contains("dark-theme");
    document.body.classList.toggle("dark-theme", dark);
    localStorage.setItem("starviewTheme", dark ? "dark" : "light");
    const select = document.getElementById("theme-select");
    if (select) select.value = dark ? "dark" : "light";
  }

  /* --------------------------- модальные окна --------------------------- */

  _modal({ title, subtitle = "", wide = false, onClose = null }) {
    this.close();
    const root = node("div", "hub-modal");
    root.setAttribute("role", "dialog");
    root.setAttribute("aria-modal", "true");
    const win = node("div", `hub-window${wide ? " wide" : ""}`);
    const head = node("header", "hub-head");
    const text = node("div", "hub-head-text");
    text.append(node("h2", "hub-title", title));
    if (subtitle) text.append(node("p", "hub-sub", subtitle));
    const closeBtn = button("", "hub-close", () => this.close());
    closeBtn.setAttribute("aria-label", tl("Закрыть"));
    closeBtn.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true" focusable="false"><path d="M6.6 6.6l10.8 10.8M17.4 6.6L6.6 17.4"/></svg>';
    head.append(text, closeBtn);
    const body = node("div", "hub-body");
    win.append(head, body);
    root.append(win);
    root.addEventListener("click", (event) => { if (event.target === root) this.close(); });
    (this.root || document.body).append(root);
    this.openModals = [root];
    this._onClose = onClose;
    return { root, win, body };
  }

  close() {
    for (const modal of this.openModals) modal.remove();
    this.openModals = [];
    if (this._onClose) { const run = this._onClose; this._onClose = null; run(); }
  }

  _columns(body, navWidth = "220px") {
    const wrap = node("div", "hub-cols");
    const nav = node("aside", "hub-nav");
    const main = node("section", "hub-main");
    nav.style.width = navWidth;
    wrap.append(nav, main);
    body.append(wrap);
    return { wrap, nav, main };
  }

  /** Уведомление на текущем языке интерфейса. */
  _toast(message, tone) {
    this.callbacks.toast?.(tl(message), tone);
  }

  _status(main, text) {
    const footer = node("footer", "hub-foot");
    footer.append(node("span", "hub-mono", text || ""));
    main.append(footer);
    return footer;
  }

  /* --------------------------- вход и регистрация --------------------------- */

  requireAuth(action = "") {
    if (this.user) return true;
    this.openAuth("login", action);
    return false;
  }

  openAuth(tab = "login", after = "") {
    const { body } = this._modal({
      title: tab === "register" ? "Регистрация" : "Вход",
      subtitle: "Единый аккаунт StarView Studio",
    });
    const wrap = node("div", "hub-auth");
    const tabs = node("div", "hub-tabs");
    const loginTab = button("ВХОД", "hub-tab", () => this.openAuth("login", after));
    const regTab = button("РЕГИСТРАЦИЯ", "hub-tab", () => this.openAuth("register", after));
    loginTab.classList.toggle("active", tab === "login");
    regTab.classList.toggle("active", tab === "register");
    tabs.append(loginTab, regTab);
    wrap.append(tabs);

    if (after) {
      wrap.append(node("p", "hub-note", "Текущий скан и настройки вида сохранятся в вашу библиотеку после входа."));
    }

    const form = node("form", "hub-form");
    const email = input("", "email", "name@university.edu");
    const password = input("", "password", "Не короче 6 символов");
    const name = input("", "text", "Имя и Фамилия");
    const academic = node("details", "hub-details");
    academic.append(node("summary", null, "+ Академический профиль"));
    const institution = input("", "text", "Университет, институт, лаборатория");
    const orcid = input("", "text", "0000-0000-0000-0000");
    if (tab === "register") {
      form.append(field("Имя и Фамилия", name));
    }
    form.append(field("Email", email));
    form.append(field("Пароль", password));
    if (tab === "register") {
      academic.append(field("Организация", institution), field("ORCID", orcid));
      form.append(academic);
      const hint = node("p", "hub-hint", "");
      email.addEventListener("input", () => {
        const domain = email.value.split("@")[1] || "";
        const academicMail = /\.edu|\.ac\.|\.ras\.ru|universit/i.test(domain);
        hint.textContent = academicMail && domain ? tl(`Академический домен распознан: ${domain}`) : "";
        hint.classList.toggle("ok", academicMail);
      });
      form.append(hint);
    }
    const submit = button(tab === "register" ? "Создать аккаунт" : "Войти", "hub-btn primary wide");
    submit.type = "submit";
    form.append(submit);

    const oauth = node("div", "hub-oauth");
    oauth.append(node("span", "hub-hint", "Вход через внешний сервис"));
    const row = node("div", "hub-oauth-row");
    for (const name of ["Google", "GitHub", "ORCID"]) {
      const btn = button(name, "hub-btn small");
      btn.disabled = true;
      btn.title = tl("Подключение появится позже");
      row.append(btn);
    }
    oauth.append(row);
    wrap.append(form, oauth);
    body.append(wrap);

    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      submit.disabled = true;
      try {
        const payload = tab === "register"
          ? { email: email.value, password: password.value, name: name.value.split(" ")[0] || "",
              surname: name.value.split(" ").slice(1).join(" "), institution: institution.value,
              orcid_id: orcid.value }
          : { email: email.value, password: password.value };
        const data = await this.api(`/api/auth/${tab}`, { method: "POST", body: payload });
        this.token = data.token;
        localStorage.setItem(TOKEN_KEY, data.token);
        this.user = data.user;
        await this._reload();
        this.close();
        this._toast(tl("Вы вошли в аккаунт"), "success");
        this.callbacks.onAuthChange?.(this.user);
        if (after === "save") this.saveCurrentSession();
        if (after === "library") this.openLibrary();
      } catch (error) {
        submit.disabled = false;
        this._error(body, error.message);
      }
    });
  }

  _error(body, message) {
    const old = body.querySelector(".hub-error");
    if (old) old.remove();
    const box = node("p", "hub-error", message);
    body.prepend(box);
  }

  async _reload() {
    const data = await this.api("/api/auth/me");
    this.user = data.user;
    this.contexts = data.contexts || { personal: null, workspaces: [] };
    if (this.workspace.kind !== "personal" && this.workspace.id) {
      const exists = (this.contexts.workspaces || []).find((item) => item.id === this.workspace.id);
      if (!exists) this.workspace = { kind: "personal", id: null, name: "Личная библиотека", role: "personal" };
    }
    this.render();
  }

  async logout() {
    try { await this.api("/api/auth/logout", { method: "POST" }); } catch { /* тихо */ }
    this.token = "";
    localStorage.removeItem(TOKEN_KEY);
    this.user = null;
    this.contexts = { personal: null, workspaces: [] };
    this.workspace = { kind: "personal", id: null, name: "Личная библиотека", role: "personal" };
    this.render();
    this.callbacks.onAuthChange?.(null);
  }

  /* --------------------------- пространства --------------------------- */

  setWorkspace(kind, id, name) {
    this.workspace = { kind, id: id || null, name, role: "member" };
    const found = (this.contexts.workspaces || []).find((item) => item.id === id);
    if (found) this.workspace.role = found.role;
    this.lib.folder = "";
    this.lib.scope = "all";
    this.render();
    this.callbacks.onWorkspace?.({ kind, id, name });
    this._toast(t("Пространство: {name}", { name }));
  }

  openGroupActions(tab = "create") {
    if (!this.requireAuth("group")) return;
    const { body } = this._modal({
      title: "Группы",
      subtitle: "Научная лаборатория или учебный класс",
      wide: true,
    });
    const tabs = node("div", "hub-tabs");
    const createTab = button("СОЗДАТЬ ГРУППУ", "hub-tab", () => this.openGroupActions("create"));
    const joinTab = button("ВОЙТИ В ГРУППУ", "hub-tab", () => this.openGroupActions("join"));
    createTab.classList.toggle("active", tab === "create");
    joinTab.classList.toggle("active", tab === "join");
    tabs.append(createTab, joinTab);
    body.append(tabs);

    if (tab === "create") {
      const form = node("form", "hub-form");
      const name = input("", "text", "Например: Лаборатория наноструктур");
      const kind = node("div", "hub-choice");
      let selected = "LAB";
      const cards = [];
      for (const [value, title, text] of [
        ["LAB", "НАУЧНАЯ ЛАБОРАТОРИЯ (LAB)", "Общие файлы, роли: руководитель, администратор, исследователь, наблюдатель."],
        ["CLASS", "УЧЕБНЫЙ КЛАСС (CLASS)", "Общие материалы класса и изоляция файлов студентов."],
      ]) {
        const card = node("button", "hub-choice-card");
        card.type = "button";
        card.append(node("strong", null, title), node("span", "hub-hint", text));
        card.classList.toggle("active", value === selected);
        card.addEventListener("click", () => {
          selected = value;
          cards.forEach((item) => item.classList.toggle("active", item === card));
        });
        cards.push(card);
        kind.append(card);
      }
      const publicBox = input("", "checkbox");
      publicBox.type = "checkbox";
      const publicLabel = node("label", "hub-check");
      publicLabel.append(publicBox, node("span", null, "Показывать лабораторию в публичном каталоге"));
      form.append(field("Название группы", name), kind, publicLabel);
      const submit = button("Создать", "hub-btn primary wide");
      submit.type = "submit";
      form.append(submit);
      body.append(form);
      form.addEventListener("submit", async (event) => {
        event.preventDefault();
        try {
          const workspace = await this.api("/api/workspaces", {
            method: "POST", body: { kind: selected, name: name.value, is_public: publicBox.checked },
          });
          await this._reload();
          this.close();
          this.setWorkspace(workspace.kind.toLowerCase(), workspace.id, workspace.name);
          this._toast(t("Группа «{name}» создана", { name: workspace.name }), "success");
        } catch (error) { this._error(body, error.message); }
      });
      return;
    }

    const form = node("form", "hub-form");
    const code = input("", "text", "AFM-849 или токен приглашения");
    const preview = node("div", "hub-preview");
    const joinBtn = button("Присоединиться", "hub-btn primary wide");
    joinBtn.type = "submit";
    form.append(field("Код класса или токен", code), preview, joinBtn);
    body.append(form);
    code.addEventListener("input", () => {
      preview.innerHTML = "";
      const value = code.value.trim();
      if (!value) return;
      preview.append(node("p", "hub-mono", `Код: ${value.toUpperCase()}`));
      preview.append(node("p", "hub-hint", "Нажмите «Присоединиться» — сервер проверит срок и лимит."));
    });
    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      const value = code.value.trim();
      try {
        let workspace;
        if (/^[A-Za-z]{3}-?\d{3}$/.test(value) || value.length === 6) {
          workspace = await this.api("/api/workspaces/join", { method: "POST", body: { code: value } });
        } else {
          workspace = await this.api("/api/workspaces/accept-invite", { method: "POST", body: { token: value } });
        }
        await this._reload();
        this.close();
        this.setWorkspace(workspace.kind.toLowerCase(), workspace.id, workspace.name);
        this._toast(tl("Вы вошли в группу"), "success");
      } catch (error) { this._error(body, error.message); }
    });
  }

  /* --------------------------- менеджер библиотеки --------------------------- */

  async openLibrary() {
    if (!this.requireAuth("library")) return;
    const { body } = this._modal({
      title: "Библиотека и файлы",
      subtitle: "Личная библиотека, группы и опубликованные данные",
      wide: true,
    });
    const { nav, main } = this._columns(body);
    this._libNav = nav;
    this._libMain = main;
    main.append(node("div", "hub-loading", "Загрузка…"));
    try {
      await this._loadFiles();
      this._renderLibrary();
    } catch (error) {
      main.innerHTML = "";
      main.append(node("p", "hub-error", error.message));
    }
  }

  async _loadFiles() {
    const params = new URLSearchParams({
      workspace_kind: this.workspace.kind, scope: this.lib.scope, query: this.lib.query,
    });
    if (this.workspace.id) params.set("workspace_id", this.workspace.id);
    const data = await this.api(`/api/library?${params}`);
    this.lib.files = data.files || [];
  }

  _loadLibSettings() {
    try { return JSON.parse(localStorage.getItem("starview-library-settings") || "{}"); }
    catch { return {}; }
  }

  _saveLibSettings(settings) {
    this.libSettings = { ...(this.libSettings || {}), ...settings };
    localStorage.setItem("starview-library-settings", JSON.stringify(this.libSettings));
  }

  _libSetting(key, fallback) {
    return (this.libSettings || {})[key] ?? fallback;
  }

  _renderLibrary() {
    const nav = this._libNav;
    const main = this._libMain;
    if (!nav || !main) return;
    nav.innerHTML = "";
    main.innerHTML = "";

    const head = node("div", "hub-space-head");
    head.append(node("strong", null,
      this.workspace.kind === "personal" ? tl(this.workspace.name) : this.workspace.name));
    const kindBadge = this.workspace.kind === "personal" ? tl("ЛИЧНАЯ") : this.workspace.kind === "lab" ? "LAB" : "CLASS";
    head.append(badge(kindBadge, this.workspace.kind === "class" ? "warn" : "accent"));
    if (this.workspace.id) {
      head.append(button("⚙ Настройки группы", "hub-btn small", () => this.openGroupSettings()));
    }
    nav.append(head);

    const filters = node("div", "hub-nav-group");
    for (const [key, label] of [["all", "Все файлы"], ["public", "Опубликованные"], ["forks", "Клонированные"]]) {
      const item = button(label, "hub-nav-item", async () => {
        this.lib.scope = key;
        this.lib.folder = "";
        await this._reloadLibrary();
      });
      item.classList.toggle("active", this.lib.scope === key);
      filters.append(item);
    }
    nav.append(filters);

    const classNav = this.workspace.kind === "class";
    {
      const folders = classNav
        ? []
        : [...new Set(this.lib.files.map((file) => file.folder).filter(Boolean))].sort();
      const group = node("div", "hub-nav-group");
      group.append(node("span", "hub-nav-label", "ПАПКИ"));
      const root = button("Корень", "hub-nav-item", () => { this.lib.folder = ""; this._renderLibrary(); });
      root.classList.toggle("active", !this.lib.folder);
      group.append(root);
      for (const folder of folders) {
        const item = button(folder, "hub-nav-item", () => { this.lib.folder = folder; this._renderLibrary(); });
        item.classList.toggle("active", this.lib.folder === folder);
        group.append(item);
      }
      if (!classNav) {
        const newFolder = button("+ Новая папка", "hub-nav-item subtle", async () => {
          const name = await uiPrompt({ title: "Новая папка", label: "Название папки" });
          if (!name) return;
          this.lib.folder = name.trim();
          this._renderLibrary();
        });
        group.append(newFolder);
      }
      nav.append(group);
    }

    const collections = node("div", "hub-nav-group");
    collections.append(node("span", "hub-nav-label", "КОЛЛЕКЦИИ"));
    const collBtn = button("Мои коллекции", "hub-nav-item", () => this.openCollections());
    collections.append(collBtn);
    nav.append(collections);

    /* панель управления */
    const bar = node("div", "hub-toolbar");
    const search = input(this.lib.query, "search", "Поиск по названию или тегам");
    search.addEventListener("input", () => {
      this.lib.query = search.value;
      clearTimeout(this._searchTimer);
      this._searchTimer = setTimeout(() => this._reloadLibrary(), 250);
    });
    const sort = select([
      ["date", "Сортировка: дата"], ["name", "Сортировка: имя"],
      ["size", "Сортировка: размер"], ["ra", "Сортировка: Ra"],
    ], this.lib.sort);
    sort.addEventListener("change", () => { this.lib.sort = sort.value; this._renderLibrary(); });
    const view = button(this.lib.view === "grid" ? "▦ Сетка" : "☰ Таблица", "hub-btn small", () => {
      this.lib.view = this.lib.view === "grid" ? "table" : "grid";
      this._renderLibrary();
    });
         const upload = button("+ Загрузить .spm", "hub-btn primary lib-upload-btn", () => {
      document.getElementById("library-input")?.click();
    });
    const uploadFolder = button("📁 Папка", "hub-btn", () => {
      document.getElementById("library-folder-input")?.click();
    });
    uploadFolder.title = tl("Загрузить целую папку .spm — подпапки сохранятся");
    const settings = button("⚙ Настройки", "hub-btn small", () => this.openLibrarySettings());
    bar.append(search, sort, view, upload, uploadFolder, settings);
    main.append(bar);

    let files = [...this.lib.files];
    if (this.workspace.kind !== "class" && this.lib.folder) {
      files = files.filter((file) => file.folder === this.lib.folder);
    }
    if (this.lib.sort === "name") files.sort((a, b) => a.filename.localeCompare(b.filename));
    if (this.lib.sort === "size") files.sort((a, b) => b.size_bytes - a.size_bytes);
    if (this.lib.sort === "ra") files.sort((a, b) => (a.scale || 0) - (b.scale || 0));

    if (!files.length) {
      main.append(node("div", "hub-empty", "Файлов нет. Загрузите .spm — исходник станет версией v.0 Raw."));
    } else if (this.lib.view === "table") {
      main.append(this._fileTable(files));
    } else {
      const grid = node("div", "hub-grid");
      for (const file of files) grid.append(this._fileCard(file));
      main.append(grid);
    }

    const quota = this.user ? `${tl("Квота")}: ${fmtBytes(this.user.storage_used_bytes)} / ${fmtBytes(this.user.storage_quota_bytes)}` : "";
    this._status(main, `${files.length} файл(ов) · ${quota}`);
  }

  async _reloadLibrary() {
    try {
      await this._loadFiles();
      this._renderLibrary();
    } catch (error) {
      this._toast(error.message, "error");
    }
  }

  _fileTable(files) {
    const table = node("table", "hub-table");
    const head = node("tr");
    for (const title of ["Файл", "Разрешение", "Масштаб", "Версия", "Статус", "Действия"]) {
      head.append(node("th", null, title));
    }
    const thead = node("thead");
    thead.append(head);
    table.append(thead);
    const tbody = node("tbody");
    for (const file of files) {
      const row = node("tr");
      row.append(node("td", "hub-mono", file.filename));
      row.append(node("td", "hub-mono", `${file.cols}×${file.rows}`));
      row.append(node("td", "hub-mono", file.scale ? `${file.scale.toFixed(2)} ${tl("нм/px")}` : "—"));
      row.append(node("td", "hub-mono", `v.${file.version}`));
      row.append(node("td", null, this._fileBadges(file)));
      const actions = node("td", "hub-row-actions");
      actions.append(
        button("Открыть", "hub-btn small", () => this.callbacks.onOpenLibrary?.(file)),
        button("···", "hub-btn small", () => this._fileMenu(file)),
      );
      row.append(actions);
      tbody.append(row);
    }
    table.append(tbody);
    return table;
  }

  _fileBadges(file) {
    const wrap = node("span", "hub-badges");
    if (file.visibility === "public") wrap.append(badge("PUBLIC", "accent"));
    // У чужих публикаций версия не приходит — пустой бейдж не рисуем.
    if (file.version !== undefined && file.version !== null && file.version !== "") {
      wrap.append(badge(`v.${file.version}`));
    }
    if (file.pins_count) wrap.append(badge(`PIN: ${file.pins_count}`));
    return wrap;
  }

  openLibrarySettings() {
    const { body, close } = this._modal({ title: "Настройки библиотеки", subtitle: "Вид превью, сортировка и подсказки", wide: false });
    const form = node("div", "hub-form-grid");

    const scheme = select([
      ["amber", "Янтарь (по умолчанию)"],
      ["moss", "Мох"],
      ["blue", "Синяя сталь"],
      ["mono", "Монохром"],
    ], this._libSetting("previewScheme", "amber"));
    form.append(field("Цветовая схема превью клеток", scheme));

    const size = select([
      ["normal", "Обычные карточки"],
      ["compact", "Компактные карточки"],
    ], this._libSetting("cardSize", "normal"));
    form.append(field("Размер карточек", size));

    const sort = select([
      ["date", "По дате"],
      ["name", "По имени"],
      ["size", "По размеру"],
    ], this._libSetting("defaultSort", "date"));
    form.append(field("Сортировка по умолчанию", sort));

    const scaleToggle = document.createElement("input");
    scaleToggle.type = "checkbox";
    scaleToggle.checked = this._libSetting("showScale", true);
    const scaleRow = node("label", "hub-checkbox-row");
    scaleRow.append(scaleToggle, node("span", null, "Показывать масштаб нм/px на карточках"));
    form.append(scaleRow);

    const save = button("Сохранить", "hub-btn primary", () => {
      this._saveLibSettings({
        previewScheme: scheme.value,
        cardSize: size.value,
        defaultSort: sort.value,
        showScale: scaleToggle.checked,
      });
      this.lib.sort = sort.value;
      close();
      this._renderLibrary();
      this._toast(tl("Настройки библиотеки сохранены"), "success");
    });
    body.append(form, save);
  }

  _thumbCanvas(file, size = 148) {
    const canvas = this._blankThumb(size);
    this._paintThumb(canvas, file?.thumb, size);
    return canvas;
  }

  /** Пустой холст-заглушка: превью догружается отдельным запросом. */
  _blankThumb(size = 148) {
    const canvas = node("canvas", "hub-thumb is-loading");
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#141512";
    ctx.fillRect(0, 0, size, size);
    return canvas;
  }

  /** Нарисовать миниатюру из JSON-строки или готового объекта thumb. */
  _paintThumb(canvas, raw, size = canvas.width) {
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#141512";
    ctx.fillRect(0, 0, size, size);
    canvas.classList.remove("is-loading");
    try {
      const thumb = typeof raw === "string" ? (raw ? JSON.parse(raw) : null) : raw;
      if (!thumb?.data_b64) return;
      const values = decodeFloat32(thumb.data_b64, thumb.rows, thumb.cols);
      const min = Number(thumb.min);
      const max = Number(thumb.max);
      const span = max - min || 1;
      const cw = size / thumb.cols;
      const ch = size / thumb.rows;
      const scheme = this._libSetting("previewScheme", "amber");
      for (let row = 0; row < thumb.rows; row += 1) {
        for (let col = 0; col < thumb.cols; col += 1) {
          const t = Math.max(0, Math.min(1, (values[row * thumb.cols + col] - min) / span));
          let r = 0; let g = 0; let b = 0;
          if (scheme === "moss") { r = Math.round(20 + t * 120); g = Math.round(40 + t * 180); b = Math.round(30 + t * 90); }
          else if (scheme === "blue") { r = Math.round(20 + t * 80); g = Math.round(40 + t * 120); b = Math.round(60 + t * 180); }
          else if (scheme === "mono") { const v = Math.round(30 + t * 210); r = g = b = v; }
          else { r = Math.round(24 + t * 180); g = Math.round(30 + t * 165); b = Math.round(22 + t * 120); }
          ctx.fillStyle = `rgb(${r},${g},${b})`;
          ctx.fillRect(col * cw, row * ch, Math.ceil(cw), Math.ceil(ch));
        }
      }
    } catch { /* без превью */ }
  }

  /** Догрузить превью публичного файла и запомнить в памяти списка. */
  async _loadPublicThumb(file, canvas) {
    if (file._thumbState === "loading" || file._thumbState === "done") return;
    file._thumbState = "loading";
    try {
      const data = await this.api(`/api/public/thumb/${file.id}`);
      file.thumb = data.thumb || "";
      file._thumbState = "done";
      this._paintThumb(canvas, file.thumb);
    } catch {
      file._thumbState = "done";
      canvas.classList.remove("is-loading");
    }
  }

  /** Догрузить превью скана каталога AFMcatalog. */
  async _loadCatalogThumb(slug, name, canvas) {
    try {
      const data = await this.api(`/api/catalog/${slug}/${encodeURIComponent(name)}/thumb`);
      this._paintThumb(canvas, data.thumb);
    } catch {
      canvas.classList.remove("is-loading");
    }
  }

  _fileCard(file) {
    const card = node("article", "hub-card");
    card.append(this._thumbCanvas(file));
    const info = node("div", "hub-card-info");
    info.append(node("strong", "hub-mono", file.filename));
    info.append(node("span", "hub-mono dim", `${file.cols}×${file.rows} · ${file.scale ? `${file.scale.toFixed(2)} ${tl("нм/px")}` : tl("масштаб ?")}`));
    info.append(this._fileBadges(file));
    card.append(info);
    const actions = node("div", "hub-card-actions");
    actions.append(button("Открыть в сцене", "hub-btn small primary", () => this.callbacks.onOpenLibrary?.(file)));
    actions.append(button("···", "hub-btn small", () => this._fileMenu(file)));
    card.append(actions);
    return card;
  }

  _fileMenu(file) {
    const existing = document.getElementById("hub-file-menu");
    if (existing) existing.remove();
    const menu = node("div", "hub-menu");
    menu.id = "hub-file-menu";
    const item = (label, action, disabled = false) => {
      const element = button(label, "hub-menu-item", () => { menu.remove(); action(); });
      element.disabled = disabled;
      menu.append(element);
    };
    item("Открыть в сцене", () => this.callbacks.onOpenLibrary?.(file));
    item("Опубликовать в сеть", () => this.openPublish(file), this.workspace.kind === "class");
    if (file.visibility === "public") item("Снять с публикации", async () => {
      try {
        await this.api(`/api/library/${file.id}/unpublish`, { method: "POST" });
        this._toast(tl("Файл снят с публикации"), "success");
        await this._reloadLibrary();
      } catch (error) { this._toast(error.message, "error"); }
    });
    item("Копировать в группу", () => this.forkFile(file), file.visibility !== "public" || !file.allow_fork);
    item("В коллекцию", () => this.addToCollection(file), file.visibility !== "public");
    item("Скачать .spm с пометками", () => this.exportAnnotated(file));
    if (file.workspace_kind !== "class" || this.workspace.role !== "student") {
      item("Удалить", () => this.deleteFile(file));
    }
    menu.style.position = "fixed";
    menu.style.top = "45%";
    menu.style.left = "55%";
    (this.root || document.body).append(menu);
    setTimeout(() => {
      const away = (event) => {
        if (menu.contains(event.target)) return;
        menu.remove();
        document.removeEventListener("click", away, true);
      };
      document.addEventListener("click", away, true);
    }, 0);
  }

  async exportAnnotated(file) {
    try {
      const base = await apiBase();
      const response = await fetch(`${base}/api/library/${file.id}/annotated`, {
        method: "POST",
        headers: this.token ? { Authorization: `Bearer ${this.token}` } : {},
        credentials: "include",
        cache: "no-store",
      });
      if (!response.ok) throw new Error("Не удалось собрать файл с пометками");
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `annotated-${file.filename || "scan.spm"}`;
      document.body.append(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 2000);
      this._toast(tl("Файл с пометками скачан"), "success");
    } catch (error) {
      this._toast(error.message, "error");
    }
  }

  async deleteFile(file) {
    if (!(await uiConfirm({ title: "Удалить файл", text: `Удалить «${file.filename}»? Это действие не отменить.` }))) return;
    try {
      await this.api(`/api/library/${file.id}`, { method: "DELETE" });
      this._toast(tl("Файл удалён"), "success");
      await this._reloadLibrary();
    } catch (error) { this._toast(error.message, "error"); }
  }

  /* --------------------------- сохранение из сцены --------------------------- */

  async saveCurrentSession() {
    if (!this.requireAuth("save")) return;
    const file = this.callbacks.getFile?.() || {};
    if (!file.sessionId) {
      this._toast(tl("Сначала откройте файл .spm"), "error");
      return;
    }
    try {
      const record = await this.api(`/api/library/from-session/${file.sessionId}`, {
        method: "POST",
        body: {
          workspace_kind: this.workspace.kind,
          workspace_id: this.workspace.id,
          folder: this.lib.folder || "",
          processing: {},
        },
      });
      this.file = { ...file, libraryId: record.id };
      this.callbacks.onSaved?.(record);
      this._toast(tl("Сохранено в библиотеку как v.0 Raw"), "success");
      this.callbacks.onAuthChange?.(this.user);
    } catch (error) {
      this._toast(error.message, "error");
    }
  }

  /** Гость вошёл: текущий скан уходит в личную библиотеку как v.0 Raw. */
  async claimSession(sessionId) {
    if (!this.user || !sessionId || this.file?.libraryId) return;
    try {
      const record = await this.api(`/api/library/from-session/${sessionId}`, {
        method: "POST",
        body: { workspace_kind: "personal", workspace_id: null, processing: {} },
      });
      this.file = { ...(this.file || {}), libraryId: record.id };
      this.callbacks.onClaimed?.(record);
      this._toast(tl("Скан сохранён в личную библиотеку"), "success");
      await this._reload();
    } catch { /* гость мог не хотеть сохранять — молча пропускаем */ }
  }

  /* --------------------------- публикация --------------------------- */

  async openPublish(file) {
    if (!this.requireAuth("publish")) return;
    let versions = [];
    try {
      versions = (await this.api(`/api/library/${file.id}/versions`)).versions || [];
    } catch { /* без версий */ }
    const { body } = this._modal({
      title: "Мастер публикации",
      subtitle: "Публичный репозиторий StarView",
      wide: true,
    });
    const wrap = node("div", "hub-publish");
    const left = node("div", "hub-publish-left");
    left.append(node("span", "hub-nav-label", "ПРЕВЬЮ"));
    left.append(this._thumbCanvas(file, 260));
    left.append(field("Версия для публикации", select(
      versions.map((item) => [String(item.version), `v.${item.version} · ${item.label || "обработка"}`]),
      String(file.version || 0),
    )));
    const raw = input("", "checkbox"); raw.checked = true;
    const fork = input("", "checkbox"); fork.checked = true;
    const comments = input("", "checkbox"); comments.checked = true;
    for (const [box, label] of [[raw, "Разрешить скачивание .spm"], [fork, "Разрешить клонирование (Fork)"], [comments, "Разрешить пин-комментарии"]]) {
      const line = node("label", "hub-check");
      line.append(box, node("span", null, label));
      left.append(line);
    }

    const right = node("div", "hub-publish-right");
    const passport = (file.passport && typeof file.passport === "object") ? file.passport : {};
    const title = input(passport.title || "", "text", "Например: плёнка ЛБ на кремнии");
    const description = node("textarea");
    description.rows = 3;
    description.value = passport.description || "";
    const material = input(passport.material || "", "text", "Si, HOPG, плёнка…");
    const scanMode = input(passport.scan_mode || "", "text", "Tapping, Contact, PeakForce");
    const medium = select(MEDIA, passport.medium || "air");
    const probe = input(passport.probe || "", "text", "Модель и серия зонда");
    const license = select(LICENSES, passport.license || "CC BY 4.0");
    right.append(
      field("Название образца *", title),
      field("Описание *", description),
      field("Материал *", material),
      field("Режим АСМ *", scanMode),
      field("Среда измерения *", medium),
      field("Модель зонда *", probe),
      field("Лицензия *", license),
    );
    const submit = button("Опубликовать", "hub-btn primary wide", async () => {
      try {
        const record = await this.api(`/api/library/${file.id}/publish`, {
          method: "POST",
          body: {
            title: title.value, description: description.value, material: material.value,
            scan_mode: scanMode.value, medium: medium.value, probe: probe.value,
            license: license.value, allow_raw_download: raw.checked,
            allow_fork: fork.checked, allow_comments: comments.checked,
          },
        });
        this._publishResult(body, record);
      } catch (error) {
        this._toast(error.message, "error");
      }
    });
    right.append(submit);
    wrap.append(left, right);
    body.append(wrap);
  }

  _publishResult(body, record) {
    body.innerHTML = "";
    const url = `${location.origin}/?file=${record.id}`;
    const wrap = node("div", "hub-result");
    wrap.append(node("h3", null, "Опубликовано"));
    wrap.append(node("p", "hub-hint", "Постоянная ссылка на интерактивный просмотр:"));
    wrap.append(node("code", "hub-code", url));
    wrap.append(node("p", "hub-hint", "Embed-код для внешнего сайта:"));
    const iframe = `<iframe src="${url}" width="960" height="620" style="border:1px solid #33362d" loading="lazy" title="${record.filename}"></iframe>`;
    wrap.append(node("code", "hub-code", iframe));
    const actions = node("div", "hub-row-actions");
    actions.append(
      button("Копировать ссылку", "hub-btn", () => navigator.clipboard?.writeText(url)),
      button("Копировать iframe", "hub-btn", () => navigator.clipboard?.writeText(iframe)),
      button("Открыть каталог", "hub-btn primary", () => this.openShowcase()),
    );
    wrap.append(actions);
    body.append(wrap);
  }

  async forkFile(file) {
    if (!this.requireAuth("fork")) return;
    try {
      const copy = await this.api(`/api/library/${file.id}/fork`, {
        method: "POST",
        body: { workspace_kind: this.workspace.kind, workspace_id: this.workspace.id },
      });
      this._toast(t("Клонировано: {name}", { name: copy.filename }), "success");
      if (this._libMain) await this._reloadLibrary();
    } catch (error) { this._toast(error.message, "error"); }
  }

  /* --------------------------- коллекции --------------------------- */

  async addToCollection(file) {
    if (!this.requireAuth("collection")) return;
    try {
      const data = await this.api("/api/collections");
      const items = data.collections || [];
      const { body } = this._modal({ title: "В коллекцию", subtitle: file.filename });
      if (!items.length) body.append(node("p", "hub-hint", "Коллекций пока нет."));
      for (const collection of items) {
        body.append(button(`${collection.title} · ${collection.items}`, "hub-nav-item", async () => {
          try {
            await this.api(`/api/collections/${collection.id}/items`, {
              method: "POST", body: { file_id: file.id },
            });
            this.close();
            this._toast(tl("Добавлено в коллекцию"), "success");
          } catch (error) { this._toast(error.message, "error"); }
        }));
      }
      const form = node("form", "hub-form");
      const title = input("", "text", "Новая коллекция");
      const submit = button("Создать и добавить", "hub-btn primary");
      submit.type = "submit";
      form.append(field("Название", title), submit);
      form.addEventListener("submit", async (event) => {
        event.preventDefault();
        try {
          const collection = await this.api("/api/collections", {
            method: "POST", body: { title: title.value, is_public: true },
          });
          await this.api(`/api/collections/${collection.id}/items`, {
            method: "POST", body: { file_id: file.id },
          });
          this.close();
          this._toast(tl("Коллекция создана"), "success");
        } catch (error) { this._toast(error.message, "error"); }
      });
      body.append(form);
    } catch (error) { this._toast(error.message, "error"); }
  }

  async openCollections() {
    try {
      const data = await this.api("/api/collections");
      const { body } = this._modal({ title: "Мои коллекции", subtitle: "Тематические подборки публичных сканов" });
      const create = node("form", "hub-form");
      const titleInput = input("", "text", "Например: HUVEC после облучения");
      const publicBox = input("", "checkbox");
      publicBox.type = "checkbox";
      publicBox.checked = true;
      const publicLine = node("label", "hub-check");
      publicLine.append(publicBox, node("span", null, "Показывать коллекцию в публичном каталоге"));
      const submit = button("Создать коллекцию", "hub-btn primary wide");
      submit.type = "submit";
      const errorLine = node("p", "hub-error", "Введите название — не короче 2 символов");
      errorLine.hidden = true;
      create.append(field("Новая коллекция", titleInput), publicLine, submit, errorLine);
      body.append(create);
      create.addEventListener("submit", async (event) => {
        event.preventDefault();
        if (titleInput.value.trim().length < 2) {
          errorLine.hidden = false;
          titleInput.focus();
          return;
        }
        errorLine.hidden = true;
        submit.disabled = true;
        try {
          await this.api("/api/collections", {
            method: "POST",
            body: { title: titleInput.value.trim(), is_public: publicBox.checked },
          });
          this._toast(tl("Коллекция создана"), "success");
          this.openCollections();
        } catch (error) {
          submit.disabled = false;
          this._toast(error.message, "error");
        }
      });
      const items = data.collections || [];
      if (!items.length) body.append(node("p", "hub-hint", "Коллекций пока нет. Создайте первую или добавьте скан через меню файла."));
      for (const collection of items) {
        const row = node("div", "hub-list-row");
        const info = node("div");
        info.append(node("strong", null, collection.title), node("span", "hub-hint", `${collection.items} файл(ов)`));
        row.append(info);
        row.append(button("Открыть", "hub-btn small", async () => {
          const files = (await this.api(`/api/collections/${collection.id}`)).files || [];
          body.innerHTML = "";
          body.append(node("h3", null, collection.title));
          for (const file of files) body.append(this._fileCard(file));
        }));
        row.append(button("Удалить", "hub-btn small danger", async () => {
          if (!(await uiConfirm({ title: "Удалить коллекцию", text: `Удалить «${collection.title}»?` }))) return;
          try {
            await this.api(`/api/collections/${collection.id}`, { method: "DELETE" });
            this._toast(tl("Коллекция удалена"), "success");
            this.openCollections();
          } catch (error) { this._toast(error.message, "error"); }
        }));
        body.append(row);
      }
    } catch (error) { this._toast(error.message, "error"); }
  }

  /* --------------------------- настройки группы --------------------------- */

  async openGroupSettings() {
    if (!this.workspace.id) return;
    let workspace;
    try {
      workspace = await this.api(`/api/workspaces/${this.workspace.id}`);
    } catch (error) {
      this._toast(error.message, "error");
      return;
    }
    const { body } = this._modal({
      title: `Настройки группы`,
      subtitle: workspace.name,
      wide: true,
    });
    const { nav, main } = this._columns(body, "180px");
    const sections = [["members", "01 / УЧАСТНИКИ"], ["params", "02 / ПАРАМЕТРЫ"]];
    let active = "members";
    const render = () => {
      nav.innerHTML = "";
      for (const [key, label] of sections) {
        const item = button(label, "hub-nav-item", () => { active = key; render(); });
        item.classList.toggle("active", active === key);
        nav.append(item);
      }
      main.innerHTML = "";
      if (active === "members") this._groupMembers(main, workspace);
      else this._groupParams(main, workspace);
    };
    render();
  }

  _groupMembers(main, workspace) {
    const canManage = (workspace.capabilities || []).includes("member.manage");
    if (!canManage) main.append(node("p", "hub-hint", "Управление участниками доступно руководителю."));
    if (workspace.kind === "CLASS") {
      const codeBox = node("div", "hub-code-box");
      codeBox.append(node("span", "hub-nav-label", "КОД ДОСТУПА КЛАССА"));
      codeBox.append(node("strong", "hub-mono big", workspace.code || "—"));
      if (workspace.code_expires_at) codeBox.append(node("span", "hub-hint", `Действует до ${fmtDate(workspace.code_expires_at)}`));
      const img = node("img", "hub-qr");
      img.alt = "QR-код класса";
      codeBox.append(img);
      const refresh = async (ttl, limit) => {
        try {
          const result = await this.api(`/api/workspaces/${workspace.id}/code`, {
            method: "POST", body: { ttl_hours: ttl, limit },
          });
          workspace.code = result.code;
          img.src = `https://api.qrserver.com/v1/create-qr-code/?size=180x180&data=${encodeURIComponent(result.code)}`;
          this._toast(t("Код обновлён: {code}", { code: result.code }), "success");
        } catch (error) { this._toast(error.message, "error"); }
      };
      img.src = `https://api.qrserver.com/v1/create-qr-code/?size=180x180&data=${encodeURIComponent(workspace.code || "AFM-000")}`;
      const actions = node("div", "hub-row-actions");
      actions.append(
        button("Код на 2 часа", "hub-btn small", () => refresh(2, 0)),
        button("Ограничить 30 студентов", "hub-btn small", () => refresh(2, 30)),
      );
      codeBox.append(actions);
      main.append(codeBox);
    }

    if (canManage) {
      const invite = node("form", "hub-invite");
      const email = input("", "email", "kollega@university.edu");
      const role = select(workspace.kind === "LAB"
        ? [["researcher", "Исследователь"], ["viewer", "Наблюдатель"], ["admin", "Администратор"]]
        : [["student", "Студент"], ["instructor", "Ассистент-преподаватель"]]);
      const submit = button("Пригласить по Email", "hub-btn primary");
      submit.type = "submit";
      invite.append(email, role, submit);
      invite.addEventListener("submit", async (event) => {
        event.preventDefault();
        try {
          const token = await this.api(`/api/workspaces/${workspace.id}/invites`, {
            method: "POST", body: { email: email.value, role: role.value },
          });
          this._toast(t("Приглашение создано. Токен: {token}…", { token: token.token.slice(0, 12) }), "success");
          email.value = "";
        } catch (error) { this._toast(error.message, "error"); }
      });
      main.append(invite);
    }

    if ((workspace.requests || []).length) {
      main.append(node("h4", "hub-section", "ЗАЯВКИ"));
      for (const request of workspace.requests) {
        const row = node("div", "hub-list-row");
        const info = node("div");
        info.append(node("strong", null, request.display_name || request.email));
        info.append(node("span", "hub-hint", request.email));
        row.append(info);
        if (canManage) {
          row.append(
            button("Принять", "hub-btn small primary", async () => {
              await this.api(`/api/workspaces/${workspace.id}/requests/${request.id}/decide`, {
                method: "POST", body: { approve: true, role: workspace.kind === "LAB" ? "researcher" : "student" },
              });
              this.openGroupSettings();
            }),
            button("Отклонить", "hub-btn small", async () => {
              await this.api(`/api/workspaces/${workspace.id}/requests/${request.id}/decide`, {
                method: "POST", body: { approve: false },
              });
              this.openGroupSettings();
            }),
          );
        }
        main.append(row);
      }
    }

    main.append(node("h4", "hub-section", "УЧАСТНИКИ"));
    const table = node("table", "hub-table stacked");
    const head = node("tr");
    for (const title of ["Имя", "Email / ORCID", "Роль", "Вступил", ""]) head.append(node("th", null, title));
    const thead = node("thead");
    thead.append(head);
    table.append(thead);
    const tbody = node("tbody");
    // На телефоне таблица раскладывается карточками: подписи колонок
    // переносятся в data-label и показываются перед значением.
    const cell = (label) => {
      const td = node("td");
      td.dataset.label = tl(label);
      return td;
    };
    for (const member of workspace.members || []) {
      const row = node("tr");
      const nameCell = cell("Участник");
      nameCell.textContent = member.display_name;
      row.append(nameCell);
      const contact = cell("Email / ORCID");
      contact.append(node("span", null, member.email));
      if (member.orcid_id) contact.append(node("span", "hub-mono", member.orcid_id));
      row.append(contact);
      const roleCell = cell("Роль");
      if (canManage && member.user_id !== this.user?.id && member.role !== "owner" && member.role !== "instructor") {
        const roleSelect = select(
          workspace.kind === "LAB"
            ? [["admin", "Администратор"], ["researcher", "Исследователь"], ["viewer", "Наблюдатель"]]
            : [["student", "Студент"], ["instructor", "Преподаватель"]],
          member.role,
        );
        roleSelect.addEventListener("change", async () => {
          try {
            await this.api(`/api/workspaces/${workspace.id}/members/${member.user_id}/role`, {
              method: "POST", body: { role: roleSelect.value },
            });
            this._toast(tl("Роль изменена"), "success");
          } catch (error) { this._toast(error.message, "error"); }
        });
        roleCell.append(roleSelect);
      } else {
        roleCell.append(node("span", "hub-hint", member.role_title || member.role));
      }
      row.append(roleCell);
      const joined = cell("Вступил");
      joined.className = "hub-mono dim";
      joined.textContent = fmtDate(member.joined_at);
      row.append(joined);
      const actionCell = cell("Действия");
      if (canManage && member.role !== "owner" && member.user_id !== this.user?.id) {
        actionCell.append(button("Исключить", "hub-btn small danger", async () => {
          if (!(await uiConfirm({ title: "Исключить участника", text: `Исключить ${member.display_name}?`, ok: "Исключить" }))) return;
          try {
            await this.api(`/api/workspaces/${workspace.id}/members/${member.user_id}`, { method: "DELETE" });
            this.openGroupSettings();
          } catch (error) { this._toast(error.message, "error"); }
        }));
      }
      row.append(actionCell);
      tbody.append(row);
    }
    table.append(tbody);
    main.append(table);
  }

  _groupParams(main, workspace) {
    const form = node("form", "hub-form");
    const name = input(workspace.name);
    const publicBox = input("", "checkbox");
    publicBox.type = "checkbox";
    publicBox.checked = workspace.is_public;
    publicBox.disabled = workspace.kind !== "LAB";
    const publicLine = node("label", "hub-check");
    publicLine.append(publicBox, node("span", null, "Показывать в публичном каталоге"));
    form.append(field("Название", name), publicLine);
    const save = button("Сохранить", "hub-btn primary");
    save.type = "submit";
    form.append(save);
    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      try {
        const updated = await this.api(`/api/workspaces/${workspace.id}`, {
          method: "PATCH", body: { name: name.value, is_public: publicBox.checked },
        });
        workspace.name = updated.name;
        await this._reload();
        this._toast(tl("Параметры сохранены"), "success");
      } catch (error) { this._toast(error.message, "error"); }
    });
    main.append(form);
    if ((workspace.capabilities || []).includes("workspace.delete")) {
      main.append(button("Удалить группу", "hub-btn danger wide", async () => {
        if (!(await uiConfirm({ title: "Удалить группу", text: `Удалить группу «${workspace.name}»?` }))) return;
        try {
          await this.api(`/api/workspaces/${workspace.id}`, { method: "DELETE" });
          await this._reload();
          this.close();
          this.setWorkspace("personal", null, "Личная библиотека");
        } catch (error) { this._toast(error.message, "error"); }
      }));
    }
  }

  /* --------------------------- публичный каталог --------------------------- */

  async openShowcase() {
    const { body } = this._modal({
      title: "Публичный репозиторий",
      subtitle: "Открытые сканы StarView: 2D/3D, паспорт образца, форки",
      wide: true,
    });
    const state = { query: "", medium: "", verified: false, raw: false, tab: "files" };
    const tabs = node("div", "hub-tabs");
    const filesTab = button("ВСЕ ПУБЛИКАЦИИ", "hub-tab", () => { state.tab = "files"; render(); });
    const collTab = button("КОЛЛЕКЦИИ", "hub-tab", () => { state.tab = "collections"; render(); });
    const catalogTab = button("КАТАЛОГ AFM", "hub-tab", () => { state.tab = "catalog"; render(); });
    tabs.append(filesTab, collTab, catalogTab);
    body.append(tabs);
    const bar = node("div", "hub-toolbar");
    const search = input("", "search", "Название, материал или ORCID");
    search.addEventListener("input", () => { state.query = search.value; clearTimeout(this._sTimer); this._sTimer = setTimeout(render, 250); });
    const chips = node("div", "hub-chips");
    const chipDefs = [
      ["verified", "✓ Верифицированный ORCID"],
      ["raw", "Доступен исходник .spm"],

    ];
    const grid = node("div", "hub-main-inner");
    bar.append(search, chips);
    body.append(bar, grid);

    const render = async () => {
      filesTab.classList.toggle("active", state.tab === "files");
      collTab.classList.toggle("active", state.tab === "collections");
      catalogTab.classList.toggle("active", state.tab === "catalog");
      grid.innerHTML = "";
      if (state.tab === "catalog") {
        await this._catalogView(grid);
        return;
      }
      if (state.tab === "collections") {
        try {
          const data = await this.api("/api/collections?public=1");
          const items = data.collections || [];
          if (!items.length) grid.append(node("p", "hub-hint", "Публичных коллекций пока нет."));
          for (const collection of items) {
            const row = node("div", "hub-list-row");
            const info = node("div");
            info.append(node("strong", null, collection.title));
            info.append(node("span", "hub-hint", `${collection.owner_name} · ${collection.items} файл(ов)`));
            row.append(info);
            row.append(button("Открыть", "hub-btn small", async () => {
              const files = (await this.api(`/api/collections/${collection.id}`)).files || [];
              grid.innerHTML = "";
              for (const file of files) grid.append(this._publicCard(file));
            }));
            grid.append(row);
          }
        } catch (error) { grid.append(node("p", "hub-error", error.message)); }
        return;
      }
      chips.innerHTML = "";
      for (const [key, label] of chipDefs) {
        const active = key === "verified" ? state.verified : key === "raw" ? state.raw : state.medium === key;
        const chip = button(label, "hub-chip", () => {
          if (key === "verified") state.verified = !state.verified;
          else if (key === "raw") state.raw = !state.raw;
          else state.medium = state.medium === key ? "" : key;
          render();
        });
        chip.classList.toggle("active", active);
        chips.append(chip);
      }
      const params = new URLSearchParams({ query: state.query, medium: state.medium });
      if (state.verified) params.set("verified", "true");
      if (state.raw) params.set("raw_only", "true");
      try {
        const data = await this.api(`/api/public/files?${params}`);
        const files = data.files || [];
        if (!files.length) grid.append(node("p", "hub-hint", "Ничего не найдено."));
        const cards = node("div", "hub-grid");
        for (const file of files) cards.append(this._publicCard(file));
        grid.append(cards);
      } catch (error) { grid.append(node("p", "hub-error", error.message)); }
    };
    render();
  }

  /** Репозитории каталога AFMcatalog: папки по типу клетки. */
  async _catalogView(grid) {
    try {
      const data = await this.api("/api/catalog");
      const repos = data.repositories || [];
      if (!repos.length) {
        grid.append(node("p", "hub-hint", "Каталог пуст: добавьте папки в AFMcatalog."));
        return;
      }
      grid.append(node("p", "hub-hint", "Первый публичный репозиторий StarView: сканы клеток из папки AFMcatalog. Выберите репозиторий, чтобы открыть скан."));
      for (const repo of repos) {
        const card = node("div", "hub-list-row");
        const info = node("div");
        info.append(node("strong", null, repo.title));
        info.append(node("span", "hub-hint", `${repo.note} · файлов: ${repo.files}`));
        card.append(info);
        const open = button("Открыть репозиторий", "hub-btn small", async () => {
          grid.innerHTML = "";
          const back = button("← Все репозитории", "hub-btn small", () => this._catalogView(grid));
          grid.append(back);
          try {
            const listing = await this.api(`/api/catalog/${repo.slug}`);
            const files = listing.files || [];
            if (!files.length) grid.append(node("p", "hub-hint", "В репозитории нет .spm."));
            const cards = node("div", "hub-grid");
            for (const file of files) {
              const card = node("article", "hub-card");
              // Превью клетки грузится лениво и кэшируется на сервере.
              const thumb = this._blankThumb();
              card.append(thumb);
              this._loadCatalogThumb(repo.slug, file.name, thumb);
              const info = node("div", "hub-card-info");
              info.append(node("strong", "hub-mono", file.name));
                             info.append(node("span", "hub-hint", `${(file.size_bytes / 1024 / 1024).toFixed(1)} ${tl("МБ")}`));
              card.append(info);
              const actions = node("div", "hub-card-actions");
              actions.append(button("Открыть в сцене", "hub-btn small primary", async () => {
                try {
                  const result = await this.api(`/api/catalog/${repo.slug}/${encodeURIComponent(file.name)}/open`);
                  this.close();
                  this.callbacks.onOpenResult?.(result);
                } catch (error) { this._toast(error.message, "error"); }
              }));
              card.append(actions);
              cards.append(card);
            }
            grid.append(cards);
          } catch (error) { grid.append(node("p", "hub-error", error.message)); }
        });
        card.append(open);
        grid.append(card);
      }
    } catch (error) {
      grid.append(node("p", "hub-error", error.message));
    }
  }

  _publicCard(file) {
    const card = node("article", "hub-card");
    // Список приходит без base64-превью — карточка тянет его сама.
    const thumb = this._blankThumb();
    card.append(thumb);
    if (file.thumb) this._paintThumb(thumb, file.thumb);
    else this._loadPublicThumb(file, thumb);
    const info = node("div", "hub-card-info");
    const title = node("strong", "hub-mono");
    title.append(node("span", null, file.passport?.title || file.filename));
    if (file.author?.is_verified_researcher) title.append(node("span", "hub-verified", " ✓"));
    info.append(title);
    info.append(node("span", "hub-hint", `${file.author?.display_name || "Автор"} · ${file.passport?.material || "материал ?"}`));
    const params = [`${file.cols}×${file.rows}`];
    if (file.passport?.scan_mode) params.push(file.passport.scan_mode);
    if (file.passport?.medium) params.push(MEDIA.find((item) => item[0] === file.passport.medium)?.[1] || file.passport.medium);
    info.append(node("span", "hub-mono dim", params.join(" · ")));
    info.append(node("span", "hub-mono dim", `Просмотры: ${file.views} · Форки: ${file.forks}`));
    info.append(this._fileBadges(file));
    card.append(info);
    const actions = node("div", "hub-card-actions");
    actions.append(button("Открыть в 3D", "hub-btn small primary", () => this._openPublic(file)));
    actions.append(button("Клонировать", "hub-btn small", () => this.forkFile(file)));
    actions.append(button("В коллекцию", "hub-btn small", () => this.addToCollection(file)));
    card.append(actions);
    return card;
  }

  async _openPublic(file) {
    try {
      const result = await this.api(`/api/library/${file.id}/open`);
      this.close();
      this.callbacks.onOpenLibrary?.(result.library ? { ...result.library, id: file.id } : file);
    } catch (error) {
      this._toast(error.message, "error");
    }
  }

  /* --------------------------- профиль --------------------------- */

  openProfile(tab = "profile") {
    if (!this.requireAuth("profile")) return;
    const { body } = this._modal({
      title: "Профиль",
      subtitle: "Академические данные и хранилище",
      wide: true,
    });
    const tabs = node("div", "hub-tabs");
    const profileTab = button("ПРОФИЛЬ", "hub-tab", () => this.openProfile("profile"));
    const settingsTab = button("НАСТРОЙКИ", "hub-tab", () => this.openProfile("settings"));
    profileTab.classList.toggle("active", tab === "profile");
    settingsTab.classList.toggle("active", tab === "settings");
    tabs.append(profileTab, settingsTab);
    body.append(tabs);
    if (tab === "profile") this._profileBody(body);
    else this._settingsBody(body);
  }

  _profileBody(body) {
    const head = node("div", "hub-profile-head");
    head.style.background = COVERS[localStorage.getItem(COVER_KEY)] || COVERS.olive;
    const avatar = node("div", "hub-avatar");
    this._paintAvatar(avatar);
    const info = node("div");
    info.append(node("strong", null, this.user.display_name), node("span", "hub-hint", this.user.email));
    if (this.user.orcid_id) {
      const orcid = node("span", "hub-mono");
      orcid.append(node("span", null, `ORCID ${this.user.orcid_id} `));
      if (this.user.is_verified_researcher) orcid.append(node("span", "hub-verified", "✓"));
      info.append(orcid);
    }
    if (this.user.institution) info.append(node("span", "hub-hint", this.user.institution));
    head.append(avatar, info);
    body.append(head);

    const form = node("form", "hub-form");
    const name = input(this.user.display_name);
    const institution = input(this.user.institution || "", "text", "Организация");
    const orcid = input(this.user.orcid_id || "", "text", "0000-0000-0000-0000");
    const bio = node("textarea");
    bio.rows = 3;
    bio.value = this.user.bio || "";
    const save = button("Сохранить профиль", "hub-btn primary");
    save.type = "submit";
    form.append(
      field("Имя и Фамилия", name),
      field("Организация", institution),
      field("ORCID", orcid, "Привязка ORCID отмечает аккаунт как верифицированного исследователя"),
      field("О себе", bio),
      save,
    );
    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      try {
        this.user = await this.api("/api/auth/me", {
          method: "PATCH",
          body: { display_name: name.value, institution: institution.value, orcid_id: orcid.value, bio: bio.value },
        });
        this.render();
        this._toast(tl("Профиль обновлён"), "success");
      } catch (error) { this._toast(error.message, "error"); }
    });
    body.append(form);

    body.append(node("h4", "hub-section", "ХРАНИЛИЩЕ"));
    const quota = Number(this.user.storage_quota_bytes) || 1;
    const used = Number(this.user.storage_used_bytes) || 0;
    const meter = node("div", "hub-meter");
    const fill = node("span");
    fill.style.width = `${Math.min(100, (used / quota) * 100).toFixed(1)}%`;
    meter.append(fill);
    body.append(meter, node("p", "hub-mono dim", `${fmtBytes(used)} / ${fmtBytes(quota)}`));

  }

  _settingsBody(body) {
    body.append(node("h4", "hub-section", "ВНЕШНИЙ ВИД ПРОФИЛЯ"));

    const avatarRow = node("div", "hub-appearance-row");
    const preview = node("div", "hub-avatar large");
    this._paintAvatar(preview);
    const avatarText = node("div", "hub-appearance-text");
    avatarText.append(
      node("strong", null, "Аватарка"),
      node("span", "hub-hint", "Загрузите картинку — она видна в шапке и профиле."),
    );
    const avatarActions = node("div", "hub-inline-actions");
    const avatarInput = document.createElement("input");
    avatarInput.type = "file";
    avatarInput.accept = "image/*";
    avatarInput.hidden = true;
    const pickAvatar = button("Загрузить", "hub-btn small", () => avatarInput.click());
    const resetAvatar = button("Сбросить", "hub-btn small", () => {
      localStorage.removeItem(AVATAR_KEY);
      this._paintAvatar(preview);
      this.render();
    });
    avatarActions.append(pickAvatar, resetAvatar, avatarInput);
    avatarInput.addEventListener("change", () => {
      const file = avatarInput.files?.[0];
      if (!file) return;
      if (file.size > 2 * 1024 * 1024) {
                 this._toast(tl("Картинка больше 2 МБ"), "error");
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        localStorage.setItem(AVATAR_KEY, String(reader.result));
        this._paintAvatar(preview);
        this.render();
        this._toast(tl("Аватарка обновлена"), "success");
      };
      reader.readAsDataURL(file);
    });
    avatarText.append(avatarActions);
    avatarRow.append(preview, avatarText);
    body.append(avatarRow);

    body.append(node("h4", "hub-section", "ФОН ПРОФИЛЯ"));
    const covers = [
      ["olive", "linear-gradient(120deg, #26301f, #4b5a34 55%, #9fce94)"],
      ["graphite", "linear-gradient(120deg, #1b1d1e, #3a3f42 60%, #8a9499)"],
      ["brass", "linear-gradient(120deg, #2a2417, #6b5430 55%, #e7bb70)"],
      ["sea", "linear-gradient(120deg, #152529, #2f5560 55%, #8fd0d8)"],
    ];
    const coverRow = node("div", "hub-cover-row");
    const currentCover = localStorage.getItem(COVER_KEY) || "olive";
    for (const [name, value] of covers) {
      const swatch = node("button", "hub-cover-swatch");
      swatch.type = "button";
      swatch.title = name;
      swatch.style.background = value;
      swatch.classList.toggle("active", currentCover === name);
      swatch.addEventListener("click", () => {
        localStorage.setItem(COVER_KEY, name);
        coverRow.querySelectorAll(".hub-cover-swatch").forEach((item) => item.classList.remove("active"));
        swatch.classList.add("active");
        this._toast(tl("Фон профиля обновлён"), "success");
      });
      coverRow.append(swatch);
    }
    body.append(coverRow);

    body.append(node("h4", "hub-section", "СТАТИСТИКА"));
    const info = node("div", "hub-profile-stats");
    const rows = [
      ["Почта", this.user.email || "—"],
      ["Имя", this.user.display_name || "—"],
      ["Организация", this.user.institution || "—"],
      ["Роль", this.user.is_admin ? "администратор" : "исследователь"],
      ["ORCID", this.user.orcid_id || "не указан"],
    ];
    for (const [label, value] of rows) {
      const line = node("div", "hub-stat");
      line.append(node("span", "hub-hint", label), node("span", null, value));
      info.append(line);
    }
    body.append(info);

    body.append(node("h4", "hub-section", "СЕССИЯ"));
    body.append(button("Выйти из аккаунта", "hub-btn danger", () => { this.close(); this.logout(); }));
  }

  _paintAvatar(element) {
    const saved = localStorage.getItem(AVATAR_KEY);
    if (saved) {
      element.style.backgroundImage = `url("${saved}")`;
      element.textContent = "";
      element.classList.add("has-image");
    } else {
      element.style.backgroundImage = "";
      element.textContent = this.user?.avatar_initials || "?";
      element.classList.remove("has-image");
    }
  }

  /* --------------------------- пины --------------------------- */

  setFile(file) {
    this.file = file || null;
  }

  openAnnotationDialog(point = {}) {
    if (!this.requireAuth("pin")) return;
    if (!this.file?.libraryId) {
      this._toast(tl("Сохраните файл в библиотеку, чтобы ставить метки"), "error");
      return;
    }
    const el = this.elements;
    if (!el.annotationDialog) return;
    this._pinPoint = point;
    this._pinEdit = null;
    el.annotationPoint.textContent = `X ${Math.round(point.col || 0)} · Y ${Math.round(point.row || 0)}`
      + (point.width ? ` · ${Math.round(point.width)}×${Math.round(point.height)}` : "");
    el.annotationTitle.value = "";
    el.annotationBody.value = "";
    el.annotationDialog.hidden = false;
    el.annotationTitle.focus();
    this._bindAnnotationSave();
  }

  openAnnotationEdit(mark) {
    const el = this.elements;
    if (!el.annotationDialog || !mark) return;
    this._pinEdit = mark;
    this._pinPoint = { col: mark.x, row: mark.y };
    el.annotationPoint.textContent = `X ${Math.round(mark.x)} · Y ${Math.round(mark.y)}`;
    el.annotationTitle.value = mark.title || "";
    el.annotationBody.value = mark.body || "";
    el.annotationDialog.hidden = false;
    this._bindAnnotationSave();
  }

  closeAnnotationDialog() {
    if (this.elements.annotationDialog) this.elements.annotationDialog.hidden = true;
  }

  _bindAnnotationSave() {
    const el = this.elements;
    if (this._annotationBound) return;
    this._annotationBound = true;
    el.annotationCancel?.addEventListener("click", () => this.closeAnnotationDialog());
    el.annotationSave?.addEventListener("click", async () => {
      if (!this.file?.libraryId) return;
      const title = (el.annotationTitle?.value || "").trim();
      const body = (el.annotationBody?.value || "").trim();
      if (!title) {
        this._toast(tl("Укажите короткий заголовок"), "error");
        return;
      }
      try {
        if (this._pinEdit) {
          await this.api(`/api/pins/${this._pinEdit.id}`, {
            method: "PATCH",
            body: { title, body, x: this._pinEdit.x, y: this._pinEdit.y, z: this._pinEdit.z || 0,
                    version: this._pinEdit.version || 0, camera: this._pinEdit.camera || {},
                    resolved: this._pinEdit.resolved },
          });
          const updated = { ...this._pinEdit, title, body };
          this.callbacks.onAnnotationUpdated?.(updated);
        } else {
          const mark = await this.api(`/api/library/${this.file.libraryId}/pins`, {
            method: "POST",
            body: { x: this._pinPoint?.col || 0, y: this._pinPoint?.row || 0, z: 0,
                    width: this._pinPoint?.width || 0, height: this._pinPoint?.height || 0,
                    title, body, version: 0, camera: {} },
          });
          this.callbacks.onAnnotationAdded?.(mark);
        }
        this.closeAnnotationDialog();
        this._toast(tl("Метка сохранена"), "success");
      } catch (error) { this._toast(error.message, "error"); }
    });
  }

  _renderClassBar() {
    const bar = document.getElementById("class-bar");
    if (!bar) return;
    bar.innerHTML = "";
    if (this.workspace.kind !== "class" || !this.workspace.id) {
      bar.hidden = true;
      return;
    }
    bar.hidden = false;
    bar.append(node("span", "hub-mono", `КЛАСС · ${this.workspace.name}`));
    bar.append(node("span", "hub-spacer"));
  }

  /* --------------------------- совместимость --------------------------- */

  open(tab = "profile") {
    if (tab === "library") return this.openLibrary();
    if (tab === "profile" || tab === "settings") return this.openProfile(tab);
    return this.openProfile("profile");
  }

  setTab() { /* вкладки теперь внутри профиля */ }
  renderFile() { this.render(); }
}
