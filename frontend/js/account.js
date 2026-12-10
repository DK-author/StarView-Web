/*
 * StarView Studio — аккаунты, пространства, библиотека, публикации и классы.
 *
 * Один глобальный аккаунт. Права приходят с сервера для каждого пространства:
 * personal / LAB / CLASS / public / guest. Интерфейс только показывает то, что
 * разрешено набором capabilities.
 */
import { apiBase, decodeFloat32 } from "./api.js";

const TOKEN_KEY = "starview-token";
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
  if (text !== undefined && text !== null) element.textContent = String(text);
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
  element.placeholder = placeholder;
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
  if (size >= 1024 ** 3) return `${(size / 1024 ** 3).toFixed(2)} ГБ`;
  if (size >= 1024 ** 2) return `${(size / 1024 ** 2).toFixed(1)} МБ`;
  if (size >= 1024) return `${(size / 1024).toFixed(0)} КБ`;
  return `${size} Б`;
}

function fmtDate(value) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString("ru-RU", { day: "2-digit", month: "2-digit", year: "numeric" });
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
    this.tasks = [];
    this.workspace = { kind: "personal", id: null, name: "Личная библиотека", role: "personal" };
    this.file = null;
    this.lib = { folder: "", scope: "all", query: "", sort: "date", view: "grid", files: [] };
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
      throw new Error(typeof detail === "string" ? detail : "Не удалось выполнить запрос");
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
        this.tasks = data.tasks || [];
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
    const input = document.getElementById("library-input");
    if (!input || this._libraryUploadBound) return;
    this._libraryUploadBound = true;
    input.addEventListener("change", () => {
      const files = Array.from(input.files || []);
      input.value = "";
      if (files.length) this._uploadLibraryFiles(files);
    });
  }

  async _uploadLibraryFiles(files) {
    if (this._uploadBusy) return;
    const spm = files.filter((file) => file.name.toLowerCase().endsWith(".spm"));
    if (!spm.length) {
      this.callbacks.toast?.("Только файлы .spm", "error");
      return;
    }
    this._uploadBusy = true;
    const uploadBtn = [...document.querySelectorAll("button")].find((btn) => btn.textContent?.trim() === "+ Загрузить .spm");
    if (uploadBtn) uploadBtn.disabled = true;
    let saved = 0;
    try {
      for (const [index, file] of spm.entries()) {
        this.callbacks.toast?.(`Загрузка ${index + 1}/${spm.length}: ${file.name}`);
        const form = new FormData();
        form.append("file", file);
        const session = await this.api("/api/upload", { method: "POST", body: form });
        await this.api(`/api/library/from-session/${session.session_id}`, {
          method: "POST",
          body: {
            workspace_kind: this.workspace.kind,
            workspace_id: this.workspace.id,
            folder: this.lib.folder && !["assignments", "works"].includes(this.lib.folder) ? this.lib.folder : "",
            is_public: false,
          },
        });
        saved += 1;
      }
      if (this._libMain) await this._reloadLibrary();
      this.callbacks.toast?.(`Добавлено в библиотеку: ${saved}`, "success");
    } catch (error) {
      this.callbacks.toast?.(error.message, "error");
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
    const name = this.user ? this.user.display_name : "Войти";
    if (el.name) el.name.textContent = name;
    if (el.avatar) {
      el.avatar.innerHTML = "";
      if (this.user) el.avatar.textContent = this.user.avatar_initials || "?";
    }
    const label = document.getElementById("hub-workspace-label");
    const kind = document.getElementById("hub-workspace-kind");
    if (label) label.textContent = this.workspace.name;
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
      item.append(node("span", "hub-menu-mark", mark), node("span", "hub-menu-text", entry.name));
      if (entry.role) item.append(node("span", "hub-menu-role", ROLE_TITLES[entry.role] || entry.role));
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
      menu.append(node("p", "hub-menu-note", "Войдите, чтобы открыть группы"));
    }
    const foot = node("div", "hub-menu-foot");
    foot.append(
      button("+ Создать группу", "hub-btn small", () => { menu.remove(); this.openGroupActions("create"); }),
      button("Войти по коду", "hub-btn small", () => { menu.remove(); this.openGroupActions("join"); }),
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
      item("Мой профиль и ORCID", () => this.openProfile("profile"));
      item("Настройки аккаунта", () => this.openProfile("settings"));
      item("Сменить тему", () => this._toggleTheme());
      item("Выйти", () => this.logout());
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
    const closeBtn = button("[ X ]", "hub-close", () => this.close());
    closeBtn.setAttribute("aria-label", "Закрыть");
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
        hint.textContent = academicMail && domain ? `Академический домен распознан: ${domain}` : "";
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
      btn.title = "Подключение появится позже";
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
        this.callbacks.toast?.("Вы вошли в аккаунт", "success");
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
    this.tasks = data.tasks || [];
    if (this.workspace.kind !== "personal" && this.workspace.id) {
      const exists = (this.contexts.workspaces || []).find((item) => item.id === this.workspace.id);
      if (!exists) this.workspace = { kind: "personal", id: null, name: "Личная библиотека", role: "personal" };
    }
    this.render();
    this.callbacks.onTasks?.(this.tasks);
  }

  async logout() {
    try { await this.api("/api/auth/logout", { method: "POST" }); } catch { /* тихо */ }
    this.token = "";
    localStorage.removeItem(TOKEN_KEY);
    this.user = null;
    this.contexts = { personal: null, workspaces: [] };
    this.tasks = [];
    this.workspace = { kind: "personal", id: null, name: "Личная библиотека", role: "personal" };
    this.render();
    this.callbacks.onAuthChange?.(null);
    this.callbacks.onTasks?.([]);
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
    this.callbacks.toast?.(`Пространство: ${name}`);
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
        ["CLASS", "УЧЕБНЫЙ КЛАСС (CLASS)", "Изоляция работ студентов, задания, эталоны и проверка преподавателем."],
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
          this.callbacks.toast?.(`Группа «${workspace.name}» создана`, "success");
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
        this.callbacks.toast?.("Вы вошли в группу", "success");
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

  _renderLibrary() {
    const nav = this._libNav;
    const main = this._libMain;
    if (!nav || !main) return;
    nav.innerHTML = "";
    main.innerHTML = "";

    const head = node("div", "hub-space-head");
    head.append(node("strong", null, this.workspace.name));
    const kindBadge = this.workspace.kind === "personal" ? "ЛИЧНАЯ" : this.workspace.kind === "lab" ? "LAB" : "CLASS";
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

    if (this.workspace.kind === "class") {
      const system = node("div", "hub-nav-group");
      const student = this.workspace.role === "student";
      const items = [
        ["assignments", "01 / ЗАДАНИЯ КУРСА"],
        ["works", student ? "02 / МОИ РАБОТЫ" : "02 / РАБОТЫ СТУДЕНТОВ"],
      ];
      for (const [key, label] of items) {
        const item = button(label, "hub-nav-item", () => {
          this.lib.folder = key;
          this._renderLibrary();
        });
        item.classList.toggle("active", this.lib.folder === key);
        system.append(item);
      }
      nav.append(system);
    } else {
      const folders = [...new Set(this.lib.files.map((file) => file.folder).filter(Boolean))].sort();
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
      const newFolder = button("+ Новая папка", "hub-nav-item subtle", () => {
        const name = window.prompt("Название папки");
        if (!name) return;
        this.lib.folder = name.trim();
        this._renderLibrary();
      });
      group.append(newFolder);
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
    const upload = button("+ Загрузить .spm", "hub-btn primary", () => {
      document.getElementById("library-input")?.click();
    });
    bar.append(search, sort, view, upload);
    main.append(bar);

    let files = [...this.lib.files];
    if (this.workspace.kind === "class") {
      if (this.lib.folder === "assignments") files = files.filter((file) => file.is_template);
      if (this.lib.folder === "works") files = files.filter((file) => !file.is_template);
    } else if (this.lib.folder) {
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

    const quota = this.user ? `Квота: ${fmtBytes(this.user.storage_used_bytes)} / ${fmtBytes(this.user.storage_quota_bytes)}` : "";
    const footer = this._status(main, `${files.length} файл(ов) · ${quota}`);
    if (this.workspace.kind === "class") {
      footer.append(button("Задания класса", "hub-btn small", () => this.openClassWork()));
    }
  }

  async _reloadLibrary() {
    try {
      await this._loadFiles();
      this._renderLibrary();
    } catch (error) {
      this.callbacks.toast?.(error.message, "error");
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
      row.append(node("td", "hub-mono", file.scale ? `${file.scale.toFixed(2)} нм/px` : "—"));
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
    wrap.append(badge(`v.${file.version}`));
    if (file.pins_count) wrap.append(badge(`PIN: ${file.pins_count}`));
    if (file.submission_state === "submitted") wrap.append(badge("НА ПРОВЕРКЕ", "warn"));
    if (file.submission_state === "accepted") wrap.append(badge("ПРИНЯТО", "ok"));
    if (file.submission_state === "revision") wrap.append(badge("НА ДОРАБОТКЕ", "danger"));
    return wrap;
  }

  _thumbCanvas(file, size = 148) {
    const canvas = node("canvas", "hub-thumb");
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#141512";
    ctx.fillRect(0, 0, size, size);
    try {
      const thumb = file.thumb ? JSON.parse(file.thumb) : null;
      if (!thumb?.data_b64) return canvas;
      const values = decodeFloat32(thumb.data_b64, thumb.rows, thumb.cols);
      const min = Number(thumb.min);
      const max = Number(thumb.max);
      const span = max - min || 1;
      const cw = size / thumb.cols;
      const ch = size / thumb.rows;
      for (let row = 0; row < thumb.rows; row += 1) {
        for (let col = 0; col < thumb.cols; col += 1) {
          const t = Math.max(0, Math.min(1, (values[row * thumb.cols + col] - min) / span));
          const r = Math.round(24 + t * 180);
          const g = Math.round(30 + t * 165);
          const b = Math.round(22 + t * 120);
          ctx.fillStyle = `rgb(${r},${g},${b})`;
          ctx.fillRect(col * cw, row * ch, Math.ceil(cw), Math.ceil(ch));
        }
      }
    } catch { /* без превью */ }
    return canvas;
  }

  _fileCard(file) {
    const card = node("article", "hub-card");
    card.append(this._thumbCanvas(file));
    const info = node("div", "hub-card-info");
    info.append(node("strong", "hub-mono", file.filename));
    info.append(node("span", "hub-mono dim", `${file.cols}×${file.rows} · ${file.scale ? `${file.scale.toFixed(2)} нм/px` : "масштаб ?"}`));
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
        this.callbacks.toast?.("Файл снят с публикации", "success");
        await this._reloadLibrary();
      } catch (error) { this.callbacks.toast?.(error.message, "error"); }
    });
    item("Копировать в группу", () => this.forkFile(file), file.visibility !== "public" || !file.allow_fork);
    item("В коллекцию", () => this.addToCollection(file), file.visibility !== "public");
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

  async deleteFile(file) {
    if (!window.confirm(`Удалить «${file.filename}»? Это действие не отменить.`)) return;
    try {
      await this.api(`/api/library/${file.id}`, { method: "DELETE" });
      this.callbacks.toast?.("Файл удалён", "success");
      await this._reloadLibrary();
    } catch (error) { this.callbacks.toast?.(error.message, "error"); }
  }

  /* --------------------------- сохранение из сцены --------------------------- */

  async saveCurrentSession() {
    if (!this.requireAuth("save")) return;
    const file = this.callbacks.getFile?.() || {};
    if (!file.sessionId) {
      this.callbacks.toast?.("Сначала откройте файл .spm", "error");
      return;
    }
    try {
      const record = await this.api(`/api/library/from-session/${file.sessionId}`, {
        method: "POST",
        body: {
          workspace_kind: this.workspace.kind,
          workspace_id: this.workspace.id,
          folder: this.lib.folder && !["assignments", "works"].includes(this.lib.folder) ? this.lib.folder : "",
          processing: {},
        },
      });
      this.file = { ...file, libraryId: record.id };
      this.callbacks.onSaved?.(record);
      this.callbacks.toast?.(`Сохранено в библиотеку как v.0 Raw`, "success");
      this.callbacks.onAuthChange?.(this.user);
    } catch (error) {
      this.callbacks.toast?.(error.message, "error");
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
      this.callbacks.toast?.("Скан сохранён в личную библиотеку", "success");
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
        this.callbacks.toast?.(error.message, "error");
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
      this.callbacks.toast?.(`Клонировано: ${copy.filename}`, "success");
      if (this._libMain) await this._reloadLibrary();
    } catch (error) { this.callbacks.toast?.(error.message, "error"); }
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
            this.callbacks.toast?.("Добавлено в коллекцию", "success");
          } catch (error) { this.callbacks.toast?.(error.message, "error"); }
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
          this.callbacks.toast?.("Коллекция создана", "success");
        } catch (error) { this.callbacks.toast?.(error.message, "error"); }
      });
      body.append(form);
    } catch (error) { this.callbacks.toast?.(error.message, "error"); }
  }

  async openCollections() {
    try {
      const data = await this.api("/api/collections");
      const { body } = this._modal({ title: "Мои коллекции", subtitle: "Тематические подборки публичных сканов" });
      const items = data.collections || [];
      if (!items.length) body.append(node("p", "hub-hint", "Коллекций пока нет. Добавьте публичный скан через меню файла."));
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
        body.append(row);
      }
    } catch (error) { this.callbacks.toast?.(error.message, "error"); }
  }

  /* --------------------------- настройки группы --------------------------- */

  async openGroupSettings() {
    if (!this.workspace.id) return;
    let workspace;
    try {
      workspace = await this.api(`/api/workspaces/${this.workspace.id}`);
    } catch (error) {
      this.callbacks.toast?.(error.message, "error");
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
          this.callbacks.toast?.(`Код обновлён: ${result.code}`, "success");
        } catch (error) { this.callbacks.toast?.(error.message, "error"); }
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
          this.callbacks.toast?.(`Приглашение создано. Токен: ${token.token.slice(0, 12)}…`, "success");
          email.value = "";
        } catch (error) { this.callbacks.toast?.(error.message, "error"); }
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
    const table = node("table", "hub-table");
    const head = node("tr");
    for (const title of ["Имя", "Email / ORCID", "Роль", "Вступил", ""]) head.append(node("th", null, title));
    const thead = node("thead");
    thead.append(head);
    table.append(thead);
    const tbody = node("tbody");
    for (const member of workspace.members || []) {
      const row = node("tr");
      row.append(node("td", null, member.display_name));
      const contact = node("td", "hub-mono dim");
      contact.append(node("span", null, member.email));
      if (member.orcid_id) contact.append(node("span", "hub-mono", member.orcid_id));
      row.append(contact);
      const roleCell = node("td");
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
            this.callbacks.toast?.("Роль изменена", "success");
          } catch (error) { this.callbacks.toast?.(error.message, "error"); }
        });
        roleCell.append(roleSelect);
      } else {
        roleCell.append(node("span", "hub-hint", member.role_title || member.role));
      }
      row.append(roleCell);
      row.append(node("td", "hub-mono dim", fmtDate(member.joined_at)));
      const actionCell = node("td");
      if (canManage && member.role !== "owner" && member.user_id !== this.user?.id) {
        actionCell.append(button("Исключить", "hub-btn small danger", async () => {
          if (!window.confirm(`Исключить ${member.display_name}?`)) return;
          try {
            await this.api(`/api/workspaces/${workspace.id}/members/${member.user_id}`, { method: "DELETE" });
            this.openGroupSettings();
          } catch (error) { this.callbacks.toast?.(error.message, "error"); }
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
        this.callbacks.toast?.("Параметры сохранены", "success");
      } catch (error) { this.callbacks.toast?.(error.message, "error"); }
    });
    main.append(form);
    if ((workspace.capabilities || []).includes("workspace.delete")) {
      main.append(button("Удалить группу", "hub-btn danger wide", async () => {
        if (!window.confirm(`Удалить группу «${workspace.name}»?`)) return;
        try {
          await this.api(`/api/workspaces/${workspace.id}`, { method: "DELETE" });
          await this._reload();
          this.close();
          this.setWorkspace("personal", null, "Личная библиотека");
        } catch (error) { this.callbacks.toast?.(error.message, "error"); }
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
    tabs.append(filesTab, collTab);
    body.append(tabs);
    const bar = node("div", "hub-toolbar");
    const search = input("", "search", "Название, материал, автор или ORCID");
    search.addEventListener("input", () => { state.query = search.value; clearTimeout(this._sTimer); this._sTimer = setTimeout(render, 250); });
    const chips = node("div", "hub-chips");
    const chipDefs = [
      ["verified", "✓ Верифицированный ORCID"],
      ["raw", "Доступен исходник .spm"],
      ["air", "Среда: воздух"],
      ["liquid", "Среда: жидкость"],
      ["vacuum", "Среда: вакуум"],
    ];
    const grid = node("div", "hub-main-inner");
    bar.append(search, chips);
    body.append(bar, grid);

    const render = async () => {
      filesTab.classList.toggle("active", state.tab === "files");
      collTab.classList.toggle("active", state.tab === "collections");
      grid.innerHTML = "";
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

  _publicCard(file) {
    const card = node("article", "hub-card");
    card.append(this._thumbCanvas(file));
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
      this.callbacks.toast?.(error.message, "error");
    }
  }

  /* --------------------------- профиль --------------------------- */

  openProfile(tab = "profile") {
    if (!this.requireAuth("profile")) return;
    const { body } = this._modal({
      title: "Профиль",
      subtitle: "Академические данные, хранилище и задания",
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
    const avatar = node("div", "hub-avatar", this.user.avatar_initials || "?");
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
        this.callbacks.toast?.("Профиль обновлён", "success");
      } catch (error) { this.callbacks.toast?.(error.message, "error"); }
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

    body.append(node("h4", "hub-section", "МОИ ЗАДАНИЯ"));
    if (!this.tasks.length) body.append(node("p", "hub-hint", "Заданий пока нет."));
    for (const task of this.tasks) {
      const row = node("div", "hub-list-row");
      const info = node("div");
      info.append(node("strong", null, task.title), node("span", "hub-hint", task.workspace_name));
      if (task.submission) {
        info.append(badge(
          task.submission.status === "accepted" ? "ПРИНЯТО" : task.submission.status === "revision" ? "НА ДОРАБОТКЕ" : "НА ПРОВЕРКЕ",
          task.submission.status === "accepted" ? "ok" : task.submission.status === "revision" ? "danger" : "warn",
        ));
      }
      row.append(info);
      row.append(button("Открыть класс", "hub-btn small", () => {
        this.close();
        this.setWorkspace("class", task.workspace_id, task.workspace_name);
        this.openLibrary();
      }));
      body.append(row);
    }
  }

  _settingsBody(body) {
    const form = node("form", "hub-form");
    const oldPassword = input("", "password", "Старый пароль");
    const newPassword = input("", "password", "Новый пароль");
    const submit = button("Сменить пароль", "hub-btn primary");
    submit.type = "submit";
    form.append(field("Старый пароль", oldPassword), field("Новый пароль", newPassword), submit);
    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      try {
        await this.api("/api/auth/password", {
          method: "POST", body: { old_password: oldPassword.value, new_password: newPassword.value },
        });
        this.callbacks.toast?.("Пароль изменён", "success");
        oldPassword.value = "";
        newPassword.value = "";
      } catch (error) { this.callbacks.toast?.(error.message, "error"); }
    });
    body.append(form);
    body.append(node("h4", "hub-section", "ТЕМА"));
    const theme = button(document.body.classList.contains("dark-theme") ? "Светлая тема" : "Тёмная тема", "hub-btn", () => this._toggleTheme());
    body.append(theme);
    body.append(node("h4", "hub-section", "СЕССИЯ"));
    body.append(button("Выйти из аккаунта", "hub-btn danger", () => { this.close(); this.logout(); }));
  }

  /* --------------------------- пины --------------------------- */

  setFile(file) {
    this.file = file || null;
  }

  openAnnotationDialog(point = {}) {
    if (!this.requireAuth("pin")) return;
    if (!this.file?.libraryId) {
      this.callbacks.toast?.("Сохраните файл в библиотеку, чтобы ставить метки", "error");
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
        this.callbacks.toast?.("Укажите короткий заголовок", "error");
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
                    title, body, version: 0, camera: {} },
          });
          this.callbacks.onAnnotationAdded?.(mark);
        }
        this.closeAnnotationDialog();
        this.callbacks.toast?.("Метка сохранена", "success");
      } catch (error) { this.callbacks.toast?.(error.message, "error"); }
    });
  }

  /* --------------------------- задания класса --------------------------- */

  async openClassWork() {
    if (this.workspace.kind !== "class" || !this.workspace.id) return;
    const isStudent = this.workspace.role === "student";
    const data = isStudent
      ? await this.api(`/api/class/tasks?workspace_id=${this.workspace.id}`)
      : { submissions: (await this.api(`/api/workspaces/${this.workspace.id}/submissions`)).submissions };
    const items = isStudent ? data.tasks || [] : data.submissions || [];
    const { body } = this._modal({
      title: isStudent ? "Задания курса" : "Работы студентов",
      subtitle: this.workspace.name,
      wide: true,
    });
    if (!items.length) body.append(node("p", "hub-hint", isStudent ? "Заданий пока нет." : "Работ пока нет."));
    for (const item of items) {
      const row = node("div", "hub-list-row");
      const info = node("div");
      info.append(node("strong", null, isStudent ? item.title : `${item.title} · ${item.student_name}`));
      if (isStudent) {
        info.append(node("span", "hub-hint", item.description || "Без описания"));
        if (item.submission) {
          const deviation = Object.entries(item.submission.deviation || {})
            .map(([key, value]) => `${key}: ${value.delta_pct > 0 ? "+" : ""}${value.delta_pct}% ${value.ok ? "OK" : "!"}`)
            .join(" · ");
          info.append(badge(item.submission.status === "accepted" ? "ПРИНЯТО" :
            item.submission.status === "revision" ? "НА ДОРАБОТКЕ" : "НА ПРОВЕРКЕ",
          item.submission.status === "accepted" ? "ok" : item.submission.status === "revision" ? "danger" : "warn"));
          if (deviation) info.append(node("span", "hub-mono dim", deviation));
          if (item.submission.feedback) info.append(node("span", "hub-hint", item.submission.feedback));
        }
      } else {
        const deviation = Object.entries(item.deviation || {})
          .map(([key, value]) => `${key}: ${value.delta_pct > 0 ? "+" : ""}${value.delta_pct}% ${value.ok ? "OK" : "!"}`)
          .join(" · ");
        info.append(node("span", "hub-mono dim", deviation || "замеров нет"));
        info.append(badge(item.status === "accepted" ? "ПРИНЯТО" : item.status === "revision" ? "НА ДОРАБОТКЕ" : "НА ПРОВЕРКЕ",
          item.status === "accepted" ? "ok" : item.status === "revision" ? "danger" : "warn"));
      }
      row.append(info);
      if (isStudent && item.submission?.file_id) {
        row.append(button("Открыть работу", "hub-btn small primary", async () => {
          const record = await this.api(`/api/library/${item.submission.file_id}`);
          this.close();
          this.callbacks.onOpenLibrary?.(record);
        }));
      }
      if (!isStudent) {
        const actions = node("div", "hub-row-actions");
        actions.append(
          button("Принять", "hub-btn small primary", () => this._review(item.id, "accepted")),
          button("На доработку", "hub-btn small danger", () => this._review(item.id, "revision")),
        );
        row.append(actions);
      }
      body.append(row);
    }
  }

  async _review(submissionId, status) {
    try {
      await this.api(`/api/submissions/${submissionId}/review`, {
        method: "POST", body: { status, feedback: status === "accepted" ? "Принято" : "Вернитесь к замерам" },
      });
      this.callbacks.toast?.(status === "accepted" ? "Работа принята" : "Работа возвращена", "success");
      this.openClassWork();
    } catch (error) { this.callbacks.toast?.(error.message, "error"); }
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
    const student = this.workspace.role === "student";
    bar.append(node("span", "hub-mono", `${student ? "ЗАДАНИЕ" : "КЛАСС"} · ${this.workspace.name}`));
    const task = student ? this.tasks.find((item) => item.workspace_id === this.workspace.id) : null;
    if (task) bar.append(node("span", "hub-hint", task.title));
    bar.append(node("span", "hub-spacer"));
    if (student && task) {
      bar.append(button("Сдать работу", "hub-btn small primary", () => this._submitTask(task)));
    }
    bar.append(button(student ? "Мои работы" : "Работы студентов", "hub-btn small", () => this.openClassWork()));
  }

  async _submitTask(task) {
    if (!this.file?.libraryId) {
      this.callbacks.toast?.("Откройте свою работу, затем сдайте её", "error");
      return;
    }
    try {
      const result = await this.api(`/api/assessments/${task.id}/submit`, {
        method: "POST",
        body: { file_id: this.file.libraryId, measurements: this.callbacks.getMeasurements?.() || {} },
      });
      const deviation = Object.entries(result.deviation || {})
        .map(([key, value]) => `${key} ${value.delta_pct > 0 ? "+" : ""}${value.delta_pct}%`)
        .join(" · ");
      this.callbacks.toast?.(`Работа сдана. ${deviation || "Преподаватель проверит замеры."}`, "success");
      await this._reload();
    } catch (error) { this.callbacks.toast?.(error.message, "error"); }
  }

  /* --------------------------- совместимость --------------------------- */

  open(tab = "profile") {
    if (tab === "library") return this.openLibrary();
    if (tab === "profile" || tab === "settings") return this.openProfile(tab);
    if (tab === "assignments") return this.openClassWork();
    return this.openProfile("profile");
  }

  setTab() { /* вкладки теперь внутри профиля */ }
  renderFile() { this.render(); }
}
