/*
 * Личный кабинет: вход, библиотека файлов, классы и пометки преподавателя.
 *
 * Модуль самодостаточен: он рисует содержимое диалога и обращается к API,
 * а приложение даёт ему три вещи — текущий файл, способ открыть файл из
 * библиотеки и переключение режима «пометка» на 2D-карте.
 */
import { apiBase, decodeFloat32 } from "./api.js";
import { palette, sampleColor } from "./palette.js";
import { t } from "./i18n.js";
import { formatValue } from "./profile.js";
import { icon } from "./icons.js";
import { folderGlyph } from "./library.js";
import { forkPublicFile, openPassport, unpublishFile } from "./hub.js";

const TOKEN_KEY = "starview-token";
const ACTIONS = ["Open", "Favorite", "Delete", "Share"];

function node(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined && text !== null) element.textContent = text;
  return element;
}

// Кнопка-иконка: значок рисуется SVG в стиле рейла, подпись остаётся в title.
function iconButton(className, name) {
  const button = node("button", className);
  button.innerHTML = icon(name);
  return button;
}

function sizeText(bytes) {
  if (!Number.isFinite(bytes) || bytes <= 0) return "—";
  if (bytes < 1024) return `${bytes} ${t("unit.bytes")}`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} ${t("unit.kb")}`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} ${t("unit.mb")}`;
}

// Аватар без входа: монолинейный силуэт вместо знака вопроса.
const AVATAR_PERSON =
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><circle cx="12" cy="8.4" r="3.5"></circle><path d="M4.8 19.6a7.2 7.2 0 0 1 14.4 0"></path></svg>';

function initials(name) {
  return (name || "?")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join("");
}

function fullName(user) {
  return [user?.name, user?.surname].filter(Boolean).join(" ").trim() || user?.name || "";
}

// Управление классом: владелец или приглашённый преподаватель/ассистент.
function canManageClass(cls) {
  return Boolean(cls && (cls.is_owner || ["owner", "co_teacher", "assistant"].includes(cls.my_staff_role)));
}

const STATUS_KEYS = {
  draft: "assignment.draft",
  published: "assignment.published",
  closed: "assignment.closed",
  submitted: "assignment.submitted",
  graded: "assignment.graded",
  returned: "assignment.returned",
  not_started: "assignment.notStarted",
  needs_revision: "assignment.needsRevision",
};

function statusText(status) {
  return t(STATUS_KEYS[status] || status);
}

// Действия журнала приходят кодами вида class.join — показываем понятный текст.
function auditText(action) {
  const key = `audit.${action}`;
  const label = t(key);
  return label === key ? action : label;
}

export class Account {
  constructor({ elements, callbacks }) {
    this.el = elements;
    this.callbacks = callbacks || {};
    this.token = null;
    this.user = null;
    this.classes = [];
    this.myTasks = [];
    this.counts = { library: 0, favorites: 0, classes: 0 };
    this.library = [];
    // Сохранённые папки: в кабинете их можно публиковать и снимать с публикации.
    this.folders = [];
    this.scope = "mine";
    this.classId = null;
    this.classDetail = null;
    this.authMode = "login";
    this.tab = "profile";
    this.showcase = false;
    this.currentFile = null;
    this.pendingPoint = null;
    this.editingId = null;
    this._ownedLibrary = [];
    this._libraryLoaded = false;
    this._ownedLoaded = false;
    this._progressClassId = null;
    this._assignClassId = null;
    this._annClassId = null;
    this._recoveryCodes = [];
    this.busy = false;

    // Access-токен живёт только в памяти; вход восстанавливает refresh-cookie.
    this.token = null;
    this._refreshPromise = null;
    this.workspace = null;
    this.workspaces = null;
    this._restoreWorkspace();
    try {
      localStorage.removeItem(TOKEN_KEY);
    } catch (err) {
      /* ничего */
    }

    this._bind();
  }

  /* ------------------------------- запросы ------------------------------- */

  async api(path, { method = "GET", body } = {}) {
    const base = await apiBase();
    this._apiBase = base;
    const headers = { Accept: "application/json" };
    if (body !== undefined) headers["Content-Type"] = "application/json";
    if (this.token) headers.Authorization = `Bearer ${this.token}`;

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 30000);
    let response;
    try {
      response = await fetch(`${base}${path}`, {
        method,
        headers,
        body: body === undefined ? undefined : JSON.stringify(body),
        cache: "no-store",
        credentials: "include",
        signal: controller.signal,
      });
    } catch (error) {
      clearTimeout(timeout);
      if (error?.name === "AbortError") {
        throw new Error(t("account.timeout"));
      }
      throw new Error(t("account.connectionFailed", { origin: base || location.origin }));
    }
    clearTimeout(timeout);

    let payload = null;
    try {
      payload = await response.json();
    } catch (err) {
      payload = null;
    }

    if (response.status === 401 && this.token && path !== "/api/auth/refresh") {
      const refreshed = await this._refreshSession(base);
      if (refreshed) {
        return this.api(path, { method, body });
      }
      this._clearToken();
    }
    if (!response.ok) {
      const detail = payload && payload.detail ? payload.detail : `HTTP ${response.status}`;
      throw new Error(typeof detail === "string" ? detail : t("account.error"));
    }
    return payload;
  }

  async _refreshSession(base) {
    if (this._refreshPromise) return this._refreshPromise;
    this._refreshPromise = (async () => {
      try {
        const response = await fetch(`${base}/api/auth/refresh`, {
          method: "POST",
          headers: { Accept: "application/json" },
          credentials: "include",
          cache: "no-store",
        });
        if (!response.ok) return false;
        const data = await response.json();
        this.token = data.token || null;
        this.user = data.user || this.user;
        return Boolean(this.token);
      } catch (err) {
        return false;
      } finally {
        this._refreshPromise = null;
      }
    })();
    return this._refreshPromise;
  }

  /** Адрес аватара с учётом выбранного backend (Live Server, внешний API). */
  _avatarSrc() {
    if (!this.user?.avatar) return "";
    return `${this._apiBase || ""}/api/account/avatar/${encodeURIComponent(this.user.avatar)}`;
  }

  get isAuthed() {
    return Boolean(this.user);
  }

  _restoreWorkspace() {
    try {
      const raw = localStorage.getItem("starview-workspace");
      this.workspace = raw ? JSON.parse(raw) : null;
    } catch (err) {
      this.workspace = null;
    }
  }

  _clearToken() {
    this.token = null;
    this.user = null;
    this.workspace = null;
    this.workspaces = null;
    try {
      localStorage.removeItem("starview-workspace");
    } catch (err) {
      /* ничего */
    }
    this._syncWorkspace();
    // После выхода показываем вход, а не форму регистрации.
    this.authMode = "login";
    try {
      localStorage.removeItem(TOKEN_KEY);
    } catch (err) {
      /* ничего */
    }
    this.updateHeader();
  }

  /* ------------------------------ начальный ------------------------------ */

  async init() {
    if (!this.token) {
      const base = await apiBase().catch(() => "");
      const restored = await this._refreshSession(base || "");
      if (!restored) {
        this.updateHeader();
        return;
      }
    }
    try {
      await this.refresh();
    } catch (err) {
      this._clearToken();
    }
  }

  async refresh() {
    const data = await this.api("/api/auth/me");
    this.user = data.user;
    this.classes = data.classes || [];
    this.counts = data.counts || this.counts;
    this.updateHeader();
    await this._loadWorkspaces();
    await this._loadTasks();
    return data;
  }

  async _loadWorkspaces() {
    if (!this.user) {
      this.workspaces = null;
      this.workspace = null;
      this._syncWorkspace();
      return;
    }
    try {
      // Хаб отдаёт контексты (личный, лаборатории, классы, репозиторий).
      const data = await this.api("/api/hub/contexts");
      this.workspaces = {
        personal: { id: 0, kind: "personal", role: "owner", name: data.personal?.name || this.user.name },
        labs: (data.labs || []).map((item) => ({ ...item, kind: "research" })),
        courses: (data.classes || []).map((item) => ({ ...item, kind: "educational" })),
        public: data.public || { id: 0, kind: "public", role: "public", name: t("workspace.public") },
      };
    } catch (err) {
      this.workspaces = { personal: { id: 0, kind: "personal", role: "owner" }, labs: [], courses: [] };
    }
    this._ensureWorkspace();
    this._syncWorkspace();
  }

  workspaceList() {
    if (!this.workspaces) return [];
    const list = [{ ...this.workspaces.personal, group: "personal" }];
    for (const item of this.workspaces.labs || []) list.push({ ...item, group: "labs" });
    for (const item of this.workspaces.courses || []) list.push({ ...item, group: "courses" });
    return list;
  }

  setWorkspace(workspace) {
    this.workspace = workspace || null;
    try {
      if (workspace) localStorage.setItem("starview-workspace", JSON.stringify(workspace));
      else localStorage.removeItem("starview-workspace");
    } catch (err) {
      /* ничего */
    }
    this._syncWorkspace();
    this.callbacks.onWorkspace?.(this.workspace);
    this.render();
  }

  _toggleWorkspaceMenu(force) {
    const menu = this.el.workspaceMenu;
    if (!menu) return;
    const open = force !== undefined ? force : menu.hidden;
    if (open) this._renderWorkspaceMenu();
    menu.hidden = !open;
    this.el.workspaceCurrent?.setAttribute("aria-expanded", String(open));
  }

  _renderWorkspaceMenu() {
    const menu = this.el.workspaceMenu;
    if (!menu) return;
    menu.replaceChildren();
    const groups = [
      ["personal", t("workspace.personal")],
      ["labs", t("workspace.labs")],
      ["courses", t("workspace.courses")],
      ["public", t("workspace.public")],
    ];
    const items = this.workspaceList();
    for (const [group, label] of groups) {
      if (group === "public" && this.workspaces?.public) {
        const entry = this.workspaces.public;
        const button = node("button", "workspace-item");
        button.type = "button";
        button.dataset.publicShowcase = "1";
        const iconEl = node("span", "workspace-icon", "◎");
        const text = node("span", "workspace-text");
        text.append(
          node("span", "workspace-name", entry.name || t("workspace.public")),
          node("span", "workspace-role", t("hub.views") + ": " + (entry.files || 0)),
        );
        button.append(iconEl, text);
        menu.append(node("div", "workspace-group", label), button);
        continue;
      }
      const inGroup = items.filter((w) => w.group === group);
      if (!inGroup.length) continue;
      menu.append(node("div", "workspace-group", label));
      for (const item of inGroup) {
        const button = node("button", "workspace-item");
        button.type = "button";
        button.dataset.workspaceId = String(item.id ?? 0);
        button.setAttribute("role", "menuitemradio");
        button.setAttribute("aria-checked", String(Boolean(this.workspace && Number(this.workspace.id) === Number(item.id))));
        button.classList.toggle("active", Boolean(this.workspace && Number(this.workspace.id) === Number(item.id)));
        const iconEl = node("span", "workspace-icon", item.kind === "research" ? "⚛" : item.kind === "educational" ? "🎓" : "●");
        const text = node("span", "workspace-text");
        text.append(node("span", "workspace-name", item.name || ""), node("span", "workspace-role", item.role ? t(`workspace.role.${item.role}`) : ""));
        button.append(iconEl, text);
        menu.append(button);
      }
    }
    if (!items.length) menu.append(node("p", "empty-note", t("workspace.empty")));
  }

  _syncWorkspace() {
    const bar = this.el.workspaceBar;
    if (!bar) return;
    const current = this.workspace;
    bar.hidden = !this.user || !current;
    bar.dataset.kind = current?.kind || "personal";
    const iconEl = bar.querySelector(".workspace-icon");
    const nameEl = bar.querySelector(".workspace-name");
    const roleEl = bar.querySelector(".workspace-role");
    if (iconEl) iconEl.textContent = current?.kind === "research" ? "⚛" : current?.kind === "educational" ? "🎓" : "●";
    if (nameEl) nameEl.textContent = current?.name || this.user?.name || "";
    if (roleEl) roleEl.textContent = current?.role ? t(`workspace.role.${current.role}`) : "";
  }

  _ensureWorkspace() {
    if (this.workspace) return this.workspace;
    const list = this.workspaceList();
    const restored = list.find((w) => Number(w.id) === Number(this.workspace?.id));
    this.workspace = restored || list[0] || (this.workspaces ? this.workspaces.personal : null);
    return this.workspace;
  }

  /* Задания, адресованные пользователю: шапка показывает кнопку только при них. */
  async _loadTasks() {
    if (!this.user) {
      this.myTasks = [];
      this.callbacks.onTasks?.([]);
      return;
    }
    try {
      const data = await this.api("/api/account/assignments");
      this.myTasks = data?.tasks || [];
    } catch (error) {
      this.myTasks = [];
    }
    this.callbacks.onTasks?.(this.myTasks);
  }

  updateHeader() {
    const button = this.el.button;
    if (!button) return;
    const name = this.el.name;
    const avatar = this.el.avatar;
    if (this.user) {
      button.classList.add("signed-in");
      name.textContent = fullName(this.user);
      if (this.user.avatar) {
        avatar.textContent = "";
        const img = document.createElement("img");
        img.alt = fullName(this.user);
        img.src = this._avatarSrc();
        avatar.append(img);
      } else {
        avatar.textContent = initials(this.user.name);
      }
      avatar.dataset.role = this.user.role;
      button.title = `${this.user.name} · ${t(`account.role.${this.user.role}`)}`;
    } else {
      button.classList.remove("signed-in");
      name.textContent = t("account.signin");
      avatar.innerHTML = AVATAR_PERSON;
      delete avatar.dataset.role;
      button.title = t("account.title");
    }
    if (this.el.saveLibrary) {
      this.el.saveLibrary.hidden = !this.user || !this.callbacks.getFile?.()?.sessionId;
    }
    if (!this.user) {
      this.myTasks = [];
      this.callbacks.onTasks?.([]);
    }
  }

  /* ------------------------------ аватар ------------------------------ */

  async _avatarDataUrl(file) {
    const url = URL.createObjectURL(file);
    try {
      const img = await new Promise((resolve, reject) => {
        const image = new Image();
        image.onload = () => resolve(image);
        image.onerror = () => reject(new Error(t("account.avatar.bad")));
        image.src = url;
      });
      const size = 256;
      const canvas = document.createElement("canvas");
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext("2d");
      const scale = Math.max(size / img.width, size / img.height);
      const w = img.width * scale;
      const h = img.height * scale;
      const x = (size - w) / 2;
      const y = (size - h) / 2;
      ctx.drawImage(img, x, y, w, h);
      let quality = 0.86;
      let dataUrl = canvas.toDataURL("image/jpeg", quality);
      while (dataUrl.length * 0.75 > 400 * 1024 && quality > 0.45) {
        quality -= 0.08;
        dataUrl = canvas.toDataURL("image/jpeg", quality);
      }
      if (dataUrl.length * 0.75 > 400 * 1024) {
        throw new Error(t("account.avatar.tooBig") || "Файл больше 400 КБ");
      }
      return dataUrl;
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  /* ------------------------------- диалог ------------------------------- */

  _bind() {
    this.el.button?.addEventListener("click", () => this.open("activity"));
    this.el.workspaceCurrent?.addEventListener("click", () => this._toggleWorkspaceMenu());
    this.el.workspaceMenu?.addEventListener("click", (event) => {
      if (event.target.closest("button[data-public-showcase]")) {
        this._toggleWorkspaceMenu(false);
        this.showcase = true;
        this.setTab("published");
        this.open("published");
        return;
      }
      const button = event.target.closest("button[data-workspace-id]");
      if (!button) return;
      const id = Number(button.dataset.workspaceId);
      const item = this.workspaceList().find((w) => Number(w.id) === id);
      this.setWorkspace(item || null);
      this._toggleWorkspaceMenu(false);
    });
    document.addEventListener("click", (event) => {
      if (this.el.workspaceBar && !this.el.workspaceBar.contains(event.target)) {
        if (this.el.workspaceMenu) this.el.workspaceMenu.hidden = true;
        this.el.workspaceCurrent?.setAttribute("aria-expanded", "false");
      }
    });
    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && this.el.workspaceMenu) this._toggleWorkspaceMenu(false);
    });
    this.el.close?.addEventListener("click", () => this.close());
    this.el.dialog?.addEventListener("click", (event) => {
      if (event.target === this.el.dialog) this.close();
    });
    this.el.tabs?.addEventListener("click", (event) => {
      const button = event.target.closest("button[data-tab]");
      if (button) {
        this.showcase = false;
        this.setTab(button.dataset.tab);
      }
    });
    this.el.saveLibrary?.addEventListener("click", () => this.saveCurrent());
    this.el.annotationSave?.addEventListener("click", () => this.saveAnnotation());
    this.el.annotationCancel?.addEventListener("click", () => this.closeAnnotationDialog());
  }

  open(tab) {
    this.el.dialog.hidden = false;
    this._libraryLoaded = false;
    this._ownedLoaded = false;
    this.setTab(tab || this.tab || "activity");
    if (this.user) this.refresh().then(() => this.render()).catch(() => this.render());
    else this.render();
  }

  close() {
    this.el.dialog.hidden = true;
    this.classId = null;
  }

  setTab(tab) {
    this.tab = tab;
    this.showcase = tab === "published" ? Boolean(this.showcase) : false;
    this.classId = null;
    this._libraryLoaded = false;
    this._ownedLoaded = false;
    this.render();
  }

  /* ------------------------------- отрисовка ------------------------------- */

  render() {
    if (!this.el.body) return;
    const authed = this.isAuthed;
    if (this.el.tabs) {
      this.el.tabs.hidden = !authed;
      this.el.tabs.querySelectorAll("button[data-tab]").forEach((button) => {
        button.classList.toggle("active", authed && button.dataset.tab === this.tab);
      });
      // «Задания» нужны студенту с заданием и преподавателю со своими классами.
      const assigns = this.el.tabs.querySelector('button[data-tab="assignments"]');
      if (assigns) {
        const manages = this.classes.some((c) => c.is_owner || c.my_staff_role);
        assigns.hidden = !authed || !(this.myTasks.length || manages);
      }
      // «Логи аккаунтов» — только для администратора сайта.
      const auditTab = this.el.tabs.querySelector('button[data-tab="audit"]');
      if (auditTab) auditTab.hidden = !authed || !this.user?.is_admin;
    }
    this.el.body.replaceChildren();

    if (!authed) {
      this._renderAuth();
      return;
    }

    if (this.tab === "activity") this._renderActivity();
    else if (this.tab === "profile") this._renderProfile();
    else if (this.tab === "published") this._renderLibrary();
    else if (this.tab === "classes") this._renderClasses();
    else if (this.tab === "notifications") this._renderNotifications();
    else if (this.tab === "assignments") this._renderAssignments();
    else if (this.tab === "announcements") this._renderAnnouncements();
    else if (this.tab === "progress") this._renderProgress();
    else if (this.tab === "audit") this._renderAudit();
    else this._renderMarks();
  }

  _renderAuth() {
    const wrap = node("div", "auth-wrap");
    const intro = node("div", "auth-intro");
    intro.append(
      node("h3", null, t("account.guest.title")),
      node("p", "hint", t("account.guest.body")),
      node("p", "hint subtle", t("account.local")),
    );

    const form = node("form", "auth-form");
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      this._submitAuth();
    });

    const field = (label, input) => {
      const box = node("label", "field");
      box.append(node("span", null, label), input);
      return box;
    };

    if (this.authMode === "register") {
      this.authName = node("input", null);
      this.authName.autocomplete = "given-name";
      this.authName.required = true;
      this.authName.minLength = 2;
      form.append(field(t("account.name"), this.authName));

      this.authSurname = node("input", null);
      this.authSurname.autocomplete = "family-name";
      form.append(field(t("account.surname"), this.authSurname));
    }

    this.authEmail = node("input", null);
    this.authEmail.type = "email";
    this.authEmail.autocomplete = "email";
    this.authEmail.required = true;
    form.append(field(t("account.email"), this.authEmail));

    this.authPassword = node("input", null);
    this.authPassword.type = "password";
    this.authPassword.autocomplete = this.authMode === "register" ? "new-password" : "current-password";
    this.authPassword.required = true;
    this.authPassword.minLength = 6;
    form.append(field(t("account.password"), this.authPassword));

    this.authTotp = null;
    if (this.authMode !== "register") {
      this.authTotp = node("input", null);
      this.authTotp.inputMode = "numeric";
      this.authTotp.autocomplete = "one-time-code";
      this.authTotp.placeholder = "123456";
      form.append(field(t("account.2fa.code"), this.authTotp));
    }

    // Роль выбирается при создании класса/группы, а не при регистрации аккаунта.

    const submit = node("button", "btn primary wide", t(this.authMode === "register" ? "account.register" : "account.login"));
    submit.type = "submit";
    form.append(submit);

    const toggle = node(
      "button",
      "btn ghost wide",
      t(this.authMode === "register" ? "account.haveAccount" : "account.noAccount"),
    );
    toggle.type = "button";
    toggle.addEventListener("click", () => {
      this.authMode = this.authMode === "register" ? "login" : "register";
      this.render();
    });
    form.append(toggle);

    wrap.append(intro, form);
    this.el.body.append(wrap);
    setTimeout(() => this.authEmail?.focus(), 30);
  }

  async _submitAuth() {
    if (this.busy) return;
    const email = (this.authEmail?.value || "").trim();
    const password = this.authPassword?.value || "";
    this.busy = true;
    try {
      let data;
      if (this.authMode === "register") {
        data = await this.api("/api/auth/register", {
          method: "POST",
          body: {
            email,
            password,
            name: (this.authName?.value || "").trim(),
            surname: (this.authSurname?.value || "").trim(),
          },
        });
      } else {
        data = await this.api("/api/auth/login", {
          method: "POST",
          body: { email, password, totp_code: (this.authTotp?.value || "").trim() },
        });
      }
      this.token = data.token;
      this.user = data.user;
      this.authMode = "login";
      await this.refresh();
      // Гость открыл файл с диска — после входа сохраняем его в личную библиотеку.
      const openFile = this.callbacks.getFile?.();
      if (openFile?.sessionId && !openFile.libraryId) {
        this._claimed = this._claimed || new Set();
        if (!this._claimed.has(openFile.sessionId)) {
          this._claimed.add(openFile.sessionId);
          try {
            await this.api("/api/hub/guest/claim", {
              method: "POST",
              body: { session_id: openFile.sessionId },
            });
            this.callbacks.toast?.(t("hub.claim.done"), "success");
            await this.refresh();
          } catch (err) {
            /* файл мог быть уже сохранён */
          }
        }
      }
      this.tab = "activity";
      this.callbacks.onAuthChange?.(this.user);
      this.callbacks.toast?.(`${t("account.login")}: ${this.user.name}`, "success");
      this.render();
    } catch (error) {
      this.callbacks.toast?.(error.message, "error");
    } finally {
      this.busy = false;
    }
  }

  async _renderActivity() {
    const wrap = node("div", "activity-pane");
    wrap.append(node("h3", null, t("account.tab.activity")));
    try {
      const data = await this.api("/api/activity");
      const tasks = data.tasks || [];
      const notes = data.notifications || [];
      const taskBox = node("section", "activity-box");
      taskBox.append(node("h4", null, t("activity.tasks")));
      if (!tasks.length) taskBox.append(node("p", "empty-note", t("activity.noTasks")));
      for (const task of tasks.slice(0, 10)) {
        const row = node("div", "activity-row");
        const due = task.deadline ? t("activity.deadline", { date: String(task.deadline).slice(0, 10) }) : "";
        row.append(
          node("span", "activity-title", task.title || ""),
          node("span", "activity-meta", [task.class_name || "", due, statusText(task.status)].filter(Boolean).join(" · ")),
        );
        taskBox.append(row);
      }
      const noteBox = node("section", "activity-box");
      noteBox.append(node("h4", null, t("activity.notifications")));
      if (!notes.length) noteBox.append(node("p", "empty-note", t("activity.noNotifications")));
      for (const item of notes.slice(0, 10)) {
        const row = node("div", "activity-row");
        row.append(node("span", "activity-title", item.title || ""), node("span", "activity-meta", (item.body || "").slice(0, 120)));
        noteBox.append(row);
      }
      wrap.append(taskBox, noteBox);
    } catch (err) {
      wrap.append(node("p", "empty-note", err.message));
    }
    if (this.tab === "activity" && this.el.body) {
      this.el.body.replaceChildren(wrap);
    }
  }

  _renderProfile() {
    const wrap = node("div", "profile-pane");

    const user = node("div", "profile-user");
    const avatar = node("span", "avatar large");
    avatar.dataset.role = this.user.role;
    if (this.user.avatar) {
      const img = document.createElement("img");
      img.alt = fullName(this.user);
      img.src = this._avatarSrc();
      avatar.append(img);
    } else {
      avatar.textContent = initials(this.user.name);
    }
    const info = node("div", "profile-info");
    info.append(
      node("strong", null, fullName(this.user)),
      node("span", "muted", this.user.email),
      node("span", "badge", t(`account.role.${this.user.role}`)),
    );
    user.append(avatar, info);

    const avatarActions = node("div", "avatar-actions");
    const uploadBtn = node("button", "btn small", t("account.avatar.upload"));
    uploadBtn.type = "button";
    const fileInput = node("input", null);
    fileInput.type = "file";
    // Принимаем любой формат, который умеет декодировать браузер: на сервер всё
    // равно уходит квадратный JPEG после обрезки на canvas.
    fileInput.accept = "image/*";
    fileInput.hidden = true;
    uploadBtn.addEventListener("click", () => fileInput.click());
    fileInput.addEventListener("change", async () => {
      const file = fileInput.files?.[0];
      if (!file) return;
      uploadBtn.disabled = true;
      try {
        const dataUrl = await this._avatarDataUrl(file);
        const updated = await this.api("/api/account/avatar", { method: "POST", body: { image: dataUrl } });
        this.user = updated;
        this.updateHeader();
        this.callbacks.onAuthChange?.(this.user);
        this.callbacks.toast?.(t("account.profileSaved"), "success");
        this.render();
      } catch (error) {
        this.callbacks.toast?.(error.message, "error");
      } finally {
        uploadBtn.disabled = false;
        fileInput.value = "";
      }
    });
    avatarActions.append(uploadBtn, fileInput);
    if (this.user.avatar) {
      const removeBtn = node("button", "btn small ghost", t("account.avatar.remove"));
      removeBtn.type = "button";
      removeBtn.addEventListener("click", async () => {
        try {
          const updated = await this.api("/api/account/avatar", { method: "DELETE" });
          this.user = updated;
          this.updateHeader();
          this.callbacks.onAuthChange?.(this.user);
          this.callbacks.toast?.(t("account.profileSaved"), "success");
          this.render();
        } catch (error) {
          this.callbacks.toast?.(error.message, "error");
        }
      });
      avatarActions.append(removeBtn);
    }

    const stats = node("div", "stat-grid");
    for (const [label, value] of [
      [t("account.stats.files"), this.counts.library],
      [t("account.stats.favorites"), this.counts.favorites],
      [t("account.stats.classes"), this.counts.classes],
    ]) {
      const card = node("div", "stat");
      card.append(node("span", "stat-value", String(value ?? 0)), node("span", "stat-label", label));
      stats.append(card);
    }

    const form = node("form", "profile-form");
    const nameInput = node("input", null);
    nameInput.value = this.user.name;
    nameInput.maxLength = 60;
    const nameField = node("label", "field");
    nameField.append(node("span", null, t("account.name")), nameInput);

    const surnameInput = node("input", null);
    surnameInput.value = this.user.surname || "";
    surnameInput.maxLength = 60;
    const surnameField = node("label", "field");
    surnameField.append(node("span", null, t("account.surname")), surnameInput);

    const roleSelect = node("select", null);
    // Администратора не предлагаем: эту роль выдаёт только администратор.
    const roles = ["student", "assistant", "teacher", "observer"];
    if (this.user.is_admin) roles.push("admin");
    for (const r of roles) {
      roleSelect.append(new Option(t(`account.role.${r}`), r));
    }
    roleSelect.value = this.user.role;
    const roleField = node("label", "field");
    roleField.append(node("span", null, t("account.role")), roleSelect);

    const bioInput = node("textarea", null);
    bioInput.value = this.user.bio || "";
    bioInput.maxLength = 500;
    bioInput.rows = 3;
    const bioField = node("label", "field");
    bioField.append(node("span", null, t("account.bio")), bioInput);

    const groupInput = node("input", null);
    groupInput.value = this.user.group_name || "";
    groupInput.maxLength = 80;
    const groupField = node("label", "field");
    groupField.append(node("span", null, t("account.group")), groupInput);

    const colorInput = node("input", null);
    colorInput.value = this.user.avatar_color || "";
    colorInput.maxLength = 20;
    colorInput.placeholder = "#58a6ff";
    const colorField = node("label", "field");
    colorField.append(node("span", null, t("account.avatarColor")), colorInput);

    const localeSelect = node("select", null);
    for (const l of ["ru", "be", "en"]) {
      localeSelect.append(new Option(l.toUpperCase(), l));
    }
    localeSelect.value = this.user.locale || "ru";
    const localeField = node("label", "field");
    localeField.append(node("span", null, t("account.locale")), localeSelect);

    const save = node("button", "btn primary", t("action.save"));
    save.type = "submit";
    form.append(nameField, surnameField, roleField, bioField, groupField, colorField, localeField, save);
    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      try {
        const updated = await this.api("/api/auth/me", {
          method: "PATCH",
          body: {
            name: nameInput.value.trim(),
            surname: surnameInput.value.trim(),
            role: roleSelect.value,
            bio: bioInput.value.trim(),
            group_name: groupInput.value.trim(),
            avatar_color: colorInput.value.trim(),
            locale: localeSelect.value,
          },
        });
        this.user = updated;
        this.updateHeader();
        this.callbacks.onAuthChange?.(this.user);
        this.callbacks.toast?.(t("account.profileSaved"), "success");
        this.render();
      } catch (error) {
        this.callbacks.toast?.(error.message, "error");
      }
    });

    const logout = node("button", "btn ghost wide", t("account.logout"));
    logout.type = "button";
    logout.addEventListener("click", async () => {
      try {
        await this.api("/api/auth/logout", { method: "POST" });
      } catch (err) {
        /* сессия всё равно удаляется локально */
      }
      this._clearToken();
      this.callbacks.onAuthChange?.(null);
      this.tab = "profile";
      this.render();
    });

    // 2FA
    const tfa = node("div", "profile-form");
    const tfaTitle = node("h4", null, t("account.2fa.title"));
    const tfaStatus = node("p", "muted", this.user.totp_enabled ? t("account.2fa.enabled") : t("account.2fa.disabled"));
    tfa.append(tfaTitle, tfaStatus);
    if (!this.user.totp_enabled) {
      const enableBtn = node("button", "btn", t("account.2fa.enable"));
      enableBtn.type = "button";
      enableBtn.addEventListener("click", async () => {
        try {
          const res = await this.api("/api/auth/2fa/setup", { method: "POST" });
          const box = node("div", "profile-form");
          const qr = node("img");
          qr.src = "https://api.qrserver.com/v1/create-qr-code/?size=160x160&data=" + encodeURIComponent(res.otpauth);
          qr.alt = "QR";
          // Без интернета внешний генератор QR недоступен — показываем подсказку.
          qr.addEventListener("error", () => {
            qr.remove();
            box.append(node("p", "muted", t("account.2fa.qrHint")));
          });
          const secret = node("code", null, res.secret);
          const codeInput = node("input", null);
          codeInput.placeholder = "123456";
          const verifyBtn = node("button", "btn", t("account.2fa.verify"));
          verifyBtn.type = "button";
          verifyBtn.addEventListener("click", async () => {
            try {
              const updated = await this.api("/api/auth/2fa/verify", { method: "POST", body: { code: codeInput.value.trim() } });
              this.user = updated.user || updated;
              this.updateHeader();
              this.callbacks.onAuthChange?.(this.user);
              this.callbacks.toast?.(t("account.2fa.verified"), "success");
              // Коды переживают перерисовку: показываем их в блоке 2FA.
              this._recoveryCodes = Array.isArray(updated.recovery_codes) ? updated.recovery_codes : [];
              this.render();
            } catch (e) { this.callbacks.toast?.(e.message, "error"); }
          });
          box.append(qr, node("p", "muted", t("account.2fa.secret") + ": "), secret, codeInput, verifyBtn);
          tfa.append(box);
        } catch (e) { this.callbacks.toast?.(e.message, "error"); }
      });
      tfa.append(enableBtn);
    } else {
      const passInput = node("input", null);
      passInput.type = "password";
      passInput.placeholder = t("account.password");
      const disableBtn = node("button", "btn ghost", t("account.2fa.disable"));
      disableBtn.type = "button";
      disableBtn.addEventListener("click", async () => {
        try {
          const updated = await this.api("/api/auth/2fa/disable", { method: "POST", body: { password: passInput.value, code: "" } });
          this.user = updated.user || updated;
          this.updateHeader();
          this.callbacks.onAuthChange?.(this.user);
          this.callbacks.toast?.(t("account.2fa.disabledOk"), "success");
          this.render();
        } catch (e) { this.callbacks.toast?.(e.message, "error"); }
      });
      const regenBtn = node("button", "btn ghost", t("account.2fa.regen"));
      regenBtn.type = "button";
      regenBtn.addEventListener("click", async () => {
        const pwd = window.prompt(t("account.password")) || "";
        try {
          const res = await this.api("/api/auth/2fa/recovery/regenerate", { method: "POST", body: { password: pwd } });
          this._recoveryCodes = res.recovery_codes || [];
          this.render();
          this.callbacks.toast?.(t("account.2fa.regenOk"), "success");
        } catch (e) { this.callbacks.toast?.(e.message, "error"); }
      });
      tfa.append(passInput, disableBtn, regenBtn);
    }
    // Свежие резервные коды остаются на экране, пока их не скроют.
    if (this._recoveryCodes.length) {
      const rc = node("div", "profile-form");
      rc.append(node("h4", null, t("account.2fa.recovery")));
      const list = node("ul", "member-list");
      for (const c of this._recoveryCodes) list.append(node("li", null, c));
      const hide = node("button", "btn ghost small", t("account.2fa.hideCodes"));
      hide.type = "button";
      hide.addEventListener("click", () => {
        this._recoveryCodes = [];
        this.render();
      });
      rc.append(list, node("p", "muted", t("account.2fa.recoveryHint")), hide);
      tfa.append(rc);
    }
    // Сессии
    const sess = node("div", "profile-form");
    sess.append(node("h4", null, t("account.sessions.title")));
    const sessList = node("ul", "member-list");
    sess.append(sessList);
    const revokeOthers = node("button", "btn ghost small", t("account.sessions.revokeOthers"));
    revokeOthers.type = "button";
    revokeOthers.addEventListener("click", async () => {
      try {
        await this.api("/api/auth/sessions/revoke-others", { method: "POST" });
        this.callbacks.toast?.(t("account.sessions.revoked"), "success");
        this.render();
      } catch (e) { this.callbacks.toast?.(e.message, "error"); }
    });
    sess.append(revokeOthers);
    (async () => {
      try {
        const res = await this.api("/api/auth/sessions");
        sessList.replaceChildren();
        for (const s of (res.sessions || [])) {
          const item = node("li", "member");
          const ua = (s.user_agent || "").slice(0, 60);
          const who = node("span", "member-name", ua || t("account.sessions.unknown"));
          const ip = s.ip ? ` · ${s.ip}` : "";
          const seen = s.last_seen_at ? ` · ${t("account.sessions.seen")}: ${s.last_seen_at}` : "";
          const current = s.is_current ? ` · ${t("account.sessions.current")}` : "";
          const when = node("span", "muted small", ` · ${s.created_at}${current}${ip}${seen}`);
          item.append(who, when);
          if (!s.is_current) {
            const rev = iconButton("btn small icon danger", "close");
            rev.type = "button";
            rev.addEventListener("click", async () => {
              try {
                await this.api(`/api/auth/sessions/${encodeURIComponent(s.token_hash)}`, { method: "DELETE" });
                this.render();
              } catch (e) { this.callbacks.toast?.(e.message, "error"); }
            });
            item.append(rev);
          }
          sessList.append(item);
        }
        if (!(res.sessions || []).length) sessList.append(node("li", "empty-note", t("account.sessions.empty")));
      } catch (e) { sessList.replaceChildren(node("li", "empty-note", e.message)); }
    })();
    // Смена пароля
    const pw = node("div", "profile-form");
    pw.append(node("h4", null, t("account.password.change")));
    const oldPw = node("input", "input"); oldPw.type = "password"; oldPw.placeholder = t("account.password.old");
    const newPw = node("input", "input"); newPw.type = "password"; newPw.placeholder = t("account.password.new");
    const changeBtn = node("button", "btn", t("account.password.btn"));
    changeBtn.type = "button";
    changeBtn.addEventListener("click", async () => {
      try {
        await this.api("/api/auth/password", { method: "POST", body: { old_password: oldPw.value, new_password: newPw.value } });
        oldPw.value = ""; newPw.value = "";
        this.callbacks.toast?.(t("account.password.changed"), "success");
      } catch (e) { this.callbacks.toast?.(e.message, "error"); }
    });
    pw.append(oldPw, newPw, changeBtn);
    // Удаление аккаунта
    const danger = node("div", "profile-form");
    danger.append(node("h4", null, t("account.delete.title")));
    const deleteBtn = node("button", "btn danger", t("account.delete.btn"));
    deleteBtn.type = "button";
    deleteBtn.addEventListener("click", async () => {
      const ok = window.confirm(t("account.delete.confirm"));
      if (!ok) return;
      const pwd = window.prompt(t("account.password")) || "";
      try {
        await this.api("/api/auth/me", { method: "DELETE", body: { password: pwd } });
        this.token = "";
        this.user = null;
        this.callbacks.onAuthChange?.(null);
        this.callbacks.toast?.(t("account.delete.done"), "success");
        this.render();
      } catch (e) { this.callbacks.toast?.(e.message, "error"); }
    });
    danger.append(deleteBtn, node("p", "muted small", t("account.delete.hint")));
    // Академический профиль хаба: ORCID или академический домен почты
    // включают отметку подтверждённого исследователя.
    const academic = node("form", "profile-form");
    academic.append(node("h4", null, t("hub.profile.title")));
    const orcidInput = node("input", null);
    orcidInput.value = this.user.orcid || "";
    orcidInput.placeholder = "0000-0000-0000-0000";
    orcidInput.maxLength = 19;
    const affiliationInput = node("input", null);
    affiliationInput.value = this.user.affiliation || "";
    affiliationInput.maxLength = 160;
    const interestsInput = node("input", null);
    interestsInput.value = this.user.research_interests || "";
    interestsInput.maxLength = 400;
    const publicProfile = node("input", null);
    publicProfile.type = "checkbox";
    publicProfile.checked = this.user.profile_public !== false;
    const publicRow = node("label", "field checkbox");
    publicRow.append(publicProfile, node("span", null, t("hub.profile.public")));
    const verifiedNote = node(
      "p",
      this.user.is_verified_researcher ? "badge" : "muted small",
      this.user.is_verified_researcher ? t("hub.profile.verified") : t("hub.profile.notVerified"),
    );
    const academicSave = node("button", "btn primary", t("action.save"));
    academicSave.type = "submit";
    const orcidField = node("label", "field");
    orcidField.append(node("span", null, t("hub.profile.orcid")), orcidInput);
    const affiliationField = node("label", "field");
    affiliationField.append(node("span", null, t("hub.profile.affiliation")), affiliationInput);
    const interestsField = node("label", "field");
    interestsField.append(node("span", null, t("hub.profile.interests")), interestsInput);
    academic.append(orcidField, affiliationField, interestsField, publicRow, verifiedNote, academicSave);
    academic.addEventListener("submit", async (event) => {
      event.preventDefault();
      try {
        const updated = await this.api("/api/hub/profile", {
          method: "PATCH",
          body: {
            orcid: orcidInput.value.trim(),
            affiliation: affiliationInput.value.trim(),
            research_interests: interestsInput.value.trim(),
            profile_public: publicProfile.checked,
          },
        });
        this.user = { ...this.user, ...updated };
        this.updateHeader();
        this.callbacks.onAuthChange?.(this.user);
        this.callbacks.toast?.(t("account.profileSaved"), "success");
        this.render();
      } catch (error) {
        this.callbacks.toast?.(error.message, "error");
      }
    });

    wrap.append(user, avatarActions, stats, form, academic, tfa, sess, pw, logout, danger);
    this.el.body.append(wrap);
  }

  /** В кабинете — только то, что пользователь опубликовал сам. */
  _renderLibrary() {
    if (!this._libraryLoaded) {
      this._loadLibrary();
      return;
    }
    const wrap = node("div", "library-pane");
    wrap.append(node("p", "hint", this.showcase ? t("hub.showcaseHint") : t("account.publishedHint")));

    if (this.folders.length) {
      const block = node("section", "cabinet-folders-block");
      block.append(node("h4", null, `${t("library.foldersMenu")} · ${this.folders.length}`));
      const list = node("div", "cabinet-folders");
      for (const folder of this.folders) list.append(this._folderCard(folder));
      block.append(list);
      wrap.append(block);
    }

    const grid = node("div", "library-grid");
    if (!this.library.length) {
      grid.append(node("p", "empty-note", t("account.empty.published")));
    }
    for (const item of this.library) grid.append(this._libraryCard(item));
    wrap.append(grid);
    this.el.body.append(wrap);
  }

  _libraryCard(item) {
    const card = node("article", "library-card");
    const thumb = node("canvas", "library-thumb");
    thumb.width = 168;
    thumb.height = 112;
    this._paintThumb(thumb, item.thumb);
    const body = node("div", "library-card-body");
    const title = node("strong", "library-title", item.filename);
    title.title = item.filename;
    const meta = node("div", "library-meta");
    meta.append(
      node("span", null, `${item.rows}×${item.cols}`),
      node("span", null, sizeText(item.size_bytes)),
      node("span", null, item.unit || ""),
    );
    if (item.is_public) {
      const badge = node("span", "badge", t("account.public"));
      meta.append(badge);
    }
    if (item.owner_name && item.owner_id !== this.user?.id) {
      meta.append(node("span", "muted", item.owner_name));
    }
    body.append(title, meta);

    const actions = node("div", "card-actions");
    const open = node("button", "btn small primary", t("account.open"));
    open.type = "button";
    open.addEventListener("click", () => this.callbacks.onOpenLibrary?.(item));
    actions.append(open);

    const isPublic = item.visibility === "public" || item.is_public;
    if (item.owner_id === this.user?.id) {
      const pub = iconButton("btn small icon", isPublic ? "eye" : "eyeOff");
      pub.type = "button";
      pub.title = t(isPublic ? "account.makePrivate" : "account.makePublic");
      pub.addEventListener("click", () => {
        if (isPublic) {
          unpublishFile({ api: (path, options) => this.api(path, options), item, toast: this.callbacks.toast, onDone: () => this._loadLibrary() });
        } else {
          openPassport({ api: (path, options) => this.api(path, options), item, toast: this.callbacks.toast, onDone: () => this._loadLibrary() });
        }
      });
      actions.append(pub);

      const remove = iconButton("btn small icon danger", "trash");
      remove.type = "button";
      remove.title = t("account.delete");
      remove.addEventListener("click", async () => {
        if (!window.confirm(`${t("account.delete")}: ${item.filename}?`)) return;
        try {
          await this.api(`/api/library/${item.id}`, { method: "DELETE" });
          this._loadLibrary();
        } catch (error) {
          this.callbacks.toast?.(error.message, "error");
        }
      });
      actions.append(remove);
    } else if (isPublic && item.allow_fork) {
      const clone = iconButton("btn small icon", "copy");
      clone.type = "button";
      clone.title = t("hub.fork");
      clone.addEventListener("click", () =>
        forkPublicFile({
          api: (path, options) => this.api(path, options),
          item,
          toast: this.callbacks.toast,
          onDone: () => {
            this.refresh();
          },
        }),
      );
      actions.append(clone);
    }

    body.append(actions);
    card.append(thumb, body);
    return card;
  }

  /** Карточка папки для кабинета: иконка, счётчик и публикация. */
  _folderCard(folder) {
    const card = node("article", "library-card folder-card static");
    const thumb = node("div", "library-thumb folder-thumb");
    thumb.innerHTML = folderGlyph();

    const body = node("div", "library-card-body");
    const title = node("strong", "library-title", folder.path);
    title.title = folder.path;

    const meta = node("div", "library-meta");
    meta.append(node("span", null, t("library.folderFiles", { n: folder.files || 0 })));
    meta.append(
      folder.is_public
        ? node("span", "badge", t("account.public"))
        : node("span", "muted", t("account.folderPrivate")),
    );

    const actions = node("div", "card-actions");
    // Папка не публикуется целиком: у каждого файла свой паспорт данных.
    actions.append(node("span", "muted small", t("hub.folder.publishHint")));

    body.append(title, meta, actions);
    card.append(thumb, body);
    return card;
  }

  async toggleFolder(folder) {
    try {
      await this.api(`/api/folders/${folder.id}`, {
        method: "PATCH",
        body: { is_public: !folder.is_public },
      });
      this._loadLibrary();
    } catch (error) {
      this.callbacks.toast?.(error.message, "error");
    }
  }

  _paintThumb(canvas, thumb) {
    if (!thumb || !thumb.data_b64) {
      canvas.classList.add("empty");
      return;
    }
    try {
      const values = decodeFloat32(thumb.data_b64, thumb.rows, thumb.cols);
      const context = canvas.getContext("2d");
      const image = context.createImageData(thumb.cols, thumb.rows);
      const fn = palette(this.callbacks.cmap?.() || "copper");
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
      // Сохраняем пропорции скана: не сплющиваем квадратные/неквадратные превью.
      const scale = Math.min(canvas.width / thumb.cols, canvas.height / thumb.rows);
      const dw = Math.max(1, Math.round(thumb.cols * scale));
      const dh = Math.max(1, Math.round(thumb.rows * scale));
      const dx = Math.round((canvas.width - dw) / 2);
      const dy = Math.round((canvas.height - dh) / 2);
      context.fillStyle = getComputedStyle(document.body).getPropertyValue("--paper-2").trim() || "#e6e0d0";
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.imageSmoothingEnabled = true;
      context.drawImage(buffer, dx, dy, dw, dh);
    } catch (err) {
      canvas.classList.add("empty");
    }
  }

  async _loadLibrary() {
    try {
      if (this.showcase) {
        const data = await this.api("/api/hub/public?limit=120");
        this.library = data.items || [];
        this.folders = [];
        this._libraryLoaded = true;
        this.render();
        return;
      }
      const [items, folders] = await Promise.all([
        this.api("/api/library?scope=public"),
        this.api("/api/folders?scope=mine"),
      ]);
      this.library = (items || []).filter((item) => item.owner_id === this.user?.id);
      this.folders = folders || [];
      this._libraryLoaded = true;
      this.render();
    } catch (error) {
      this.callbacks.toast?.(error.message, "error");
    }
  }

  async saveCurrent() {
    const file = this.callbacks.getFile?.();
    if (!this.user) {
      this.open("profile");
      return;
    }
    if (!file?.sessionId) {
      this.callbacks.toast?.(t("account.noFile"), "error");
      return;
    }
    try {
      const saved = await this.api(`/api/library/from-session/${file.sessionId}`, {
        method: "POST",
        body: { is_public: false },
      });
      this.callbacks.toast?.(t("account.saved", { name: saved.filename }), "success");
      await this.refresh();
      if (this.el.dialog.hidden) return;
      this.scope = "mine";
      this._loadLibrary();
    } catch (error) {
      this.callbacks.toast?.(error.message || t("account.saveFailed"), "error");
    }
  }

  _renderClasses() {
    if (this.classId) {
      this._renderClassDetail();
      return;
    }
    const wrap = node("div", "classes-pane");

    if (["teacher", "assistant", "admin"].includes(this.user.role)) {
      const form = node("form", "class-form");
      const name = node("input", null);
      name.placeholder = t("class.name");
      name.required = true;
      name.minLength = 2;
      const subject = node("input", null);
      subject.placeholder = t("class.subject");
      const kind = node("select", null);
      kind.append(
        new Option(t("class.kind.educational"), "educational"),
        new Option(t("class.kind.research"), "research"),
      );
      const submit = node("button", "btn primary", t("class.createBtn"));
      submit.type = "submit";
      form.append(name, subject, kind, submit);
      form.addEventListener("submit", async (event) => {
        event.preventDefault();
        try {
          // Лаборатория LAB входит по приглашению, класс CLASS — по коду.
          const created = await this.api("/api/hub/workspaces", {
            method: "POST",
            body: {
              name: name.value.trim(),
              subject: subject.value.trim(),
              group_type: kind.value === "research" ? "LAB" : "CLASS",
              join_policy: kind.value === "research" ? "invite" : "code",
            },
          });
          this.callbacks.toast?.(t("class.created", { name: created.name, code: created.code }), "success");
          name.value = "";
          subject.value = "";
          await this.refresh();
          this.render();
        } catch (error) {
          this.callbacks.toast?.(error.message, "error");
        }
      });
      wrap.append(form);
    }

    const joinForm = node("form", "class-form join");
    const code = node("input", "code-input");
    code.placeholder = t("hub.join.placeholder");
    // Одно поле принимает и короткий код класса, и длинный токен приглашения.
    code.maxLength = 64;
    code.autocomplete = "off";
    const join = node("button", "btn", t("class.joinBtn"));
    join.type = "submit";
    joinForm.append(code, join);
    joinForm.addEventListener("submit", async (event) => {
      event.preventDefault();
      try {
        const value = code.value.trim();
        const joined = value.length > 12
          ? await this.api("/api/hub/invites/accept", { method: "POST", body: { token: value } })
          : await this.api("/api/hub/join", { method: "POST", body: { code: value } });
        this.callbacks.toast?.(t("class.joined", { name: joined.name }), "success");
        code.value = "";
        await this.refresh();
        this.render();
      } catch (error) {
        this.callbacks.toast?.(error.message, "error");
      }
    });
    wrap.append(joinForm);

    const list = node("div", "class-list");
    if (!this.classes.length) {
      list.append(node("p", "empty-note", t("account.empty.classes")));
    }
    for (const item of this.classes) list.append(this._classCard(item));
    wrap.append(list);
    this.el.body.append(wrap);
  }

  _classCard(item) {
    const card = node("article", "class-card");
    const head = node("div", "class-head");
    const title = node("div", "class-title");
    title.append(
      node("strong", null, item.name),
      node("span", "muted", item.subject || t("class.myClasses")),
    );
    const code = node("button", "code-chip", item.code);
    code.type = "button";
    code.title = t("account.copyCode");
    code.addEventListener("click", () => {
      navigator.clipboard?.writeText(item.code).then(
        () => this.callbacks.toast?.(t("account.copied"), "success"),
        () => {},
      );
    });
    head.append(title, code);
    card.append(head);

    const meta = node("div", "class-meta");
    meta.append(
      node("span", null, `${t("class.members")}: ${item.members}`),
      node("span", null, `${t("class.files")}: ${item.files}`),
      node("span", "badge", item.is_owner ? t("class.owner") : this.user.name),
      node("span", "badge", t(`class.kind.${item.kind || "educational"}`)),
    );
    card.append(meta);

    const open = node("button", "btn small", t("class.details"));
    open.type = "button";
    open.addEventListener("click", () => this._openClass(item.id));
    card.append(open);
    return card;
  }

  async _openClass(classId) {
    try {
      this.classDetail = await this.api(`/api/classes/${classId}`);
      this.classId = classId;
      this.render();
    } catch (error) {
      this.callbacks.toast?.(error.message, "error");
    }
  }

  _renderClassDetail() {
    const detail = this.classDetail;
    if (!detail) return;
    const wrap = node("div", "class-detail");
    const back = node("button", "btn ghost small", `← ${t("class.back")}`);
    back.type = "button";
    back.addEventListener("click", () => {
      this.classId = null;
      this.classDetail = null;
      this.render();
    });
    wrap.append(back);

    const head = node("div", "class-detail-head");
    const title = node("div");
    title.append(node("h3", null, detail.name), node("p", "muted", detail.subject || ""), node("span", "badge", t(`class.kind.${detail.kind || "educational"}`)));
    const code = node("button", "code-chip big", detail.code);
    code.type = "button";
    code.title = t("account.copyCode");
    code.addEventListener("click", () => {
      navigator.clipboard?.writeText(detail.code).then(
        () => this.callbacks.toast?.(t("account.copied"), "success"),
        () => {},
      );
    });
    head.append(title, code);
    wrap.append(head);

    const filesBlock = node("section", "class-section");
    filesBlock.append(node("h4", null, `${t("class.files")} · ${detail.files_detail.length}`));
    const grid = node("div", "library-grid compact");
    if (!detail.files_detail.length) grid.append(node("p", "empty-note", t("class.emptyFiles")));
    for (const file of detail.files_detail) grid.append(this._libraryCard(file));
    filesBlock.append(grid);
    wrap.append(filesBlock);

    if (detail.is_owner) {
      const addForm = node("form", "class-form");
      const select = node("select", null);
      select.append(new Option(t("class.pickFile"), ""));
      for (const file of this._ownedLibrary) select.append(new Option(file.filename, String(file.id)));
      const add = node("button", "btn", t("class.addFile"));
      add.type = "submit";
      addForm.append(select, add);
      addForm.addEventListener("submit", async (event) => {
        event.preventDefault();
        if (!select.value) return;
        try {
          this.classDetail = await this.api(`/api/classes/${detail.id}/files`, {
            method: "POST",
            body: { library_id: Number(select.value) },
          });
          await this.refresh();
          this.render();
        } catch (error) {
          this.callbacks.toast?.(error.message, "error");
        }
      });
      wrap.append(addForm);
    }

    const members = node("section", "class-section");
    members.append(node("h4", null, `${t("class.members")} · ${detail.members_detail.length}`));
    const list = node("ul", "member-list");
    for (const member of detail.members_detail) {
      const row = node("li", "member");
      const avatar = node("span", "avatar small", initials(member.name));
      avatar.dataset.role = member.role;
      const who = node("span", "member-name", member.name);
      const role = node("span", "badge", t(`account.role.${member.role}`));
      row.append(avatar, who, role);
      if (detail.is_owner && member.id !== this.user.id) {
        const remove = iconButton("btn small icon danger", "trash");
        remove.type = "button";
        remove.title = t("class.removeMember");
        remove.addEventListener("click", async () => {
          try {
            this.classDetail = await this.api(`/api/classes/${detail.id}/members/${member.id}`, {
              method: "DELETE",
            });
            this.render();
          } catch (error) {
            this.callbacks.toast?.(error.message, "error");
          }
        });
        row.append(remove);
      }
      list.append(row);
    }
    members.append(list);
    wrap.append(members);

    // Журнал изменений группы (для преподавателя)
    if (detail.is_owner) {
      const logSection = node("section", "class-section");
      logSection.append(node("h4", null, t("class.log")));
      const logList = node("ul", "member-list");
      logSection.append(logList);
      wrap.append(logSection);
      (async () => {
        try {
          const entries = await this.api(`/api/audit?target_type=class&target_id=${detail.id}&limit=30`);
          logList.replaceChildren();
          if (!entries.length) {
            logList.append(node("li", "empty-note", t("class.logEmpty")));
            return;
          }
          for (const e of entries) {
            const item = node("li", "member");
            const who = node("span", "member-name", e.actor_name || "");
            const action = node("span", "muted", ` ${auditText(e.action)}`);
            const when = node("span", "muted small", ` · ${e.created_at}`);
            item.append(who, action, when);
            logList.append(item);
          }
        } catch (error) {
          logList.replaceChildren(node("li", "empty-note", error.message));
        }
      })();
    }

    if (detail.is_owner) {
      // Настройки класса
      const settings = node("section", "class-section");
      settings.append(node("h4", null, t("class.settings")));
      const settingsRow = node("div", "pane-toolbar");
      const archiveBtn = node("button", "btn small", detail.status === "archived" ? t("class.unarchive") : t("class.archive"));
      archiveBtn.type = "button";
      archiveBtn.addEventListener("click", async () => {
        try {
          if (detail.status === "archived") await this.api(`/api/classes/${detail.id}/unarchive`, { method: "POST" });
          else await this.api(`/api/classes/${detail.id}/archive`, { method: "POST" });
          this.classDetail = await this.api(`/api/classes/${detail.id}`);
          this.render();
        } catch (error) {
          this.callbacks.toast?.(error.message, "error");
        }
      });
      const regenBtn = node("button", "btn small", t("class.regenerateCode"));
      regenBtn.type = "button";
      regenBtn.addEventListener("click", async () => {
        try {
          const updated = await this.api(`/api/classes/${detail.id}/regenerate-code`, { method: "POST" });
          this.classDetail = updated;
          this.render();
        } catch (error) {
          this.callbacks.toast?.(error.message, "error");
        }
      });
      settingsRow.append(archiveBtn, regenBtn);
      settings.append(settingsRow);
      wrap.append(settings);

      // Преподаватели
      const staffSection = node("section", "class-section");
      staffSection.append(node("h4", null, `${t("class.staff")} · ${(detail.staff || []).length}`));
      const staffList = node("ul", "member-list");
      for (const s of detail.staff || []) {
        const row = node("li", "member");
        row.append(node("span", "member-name", s.name), node("span", "badge", s.role));
        const remove = iconButton("btn small icon danger", "trash");
        remove.type = "button";
        remove.addEventListener("click", async () => {
          try {
            this.classDetail = await this.api(`/api/classes/${detail.id}/staff/${s.user_id}`, { method: "DELETE" });
            this.render();
          } catch (error) {
            this.callbacks.toast?.(error.message, "error");
          }
        });
        row.append(remove);
        staffList.append(row);
      }
      staffSection.append(staffList);
      const addStaffForm = node("form", "class-form");
      const staffSelect = node("select", null);
      staffSelect.append(new Option(t("class.pickFile"), ""));
      for (const m of detail.members_detail) {
        if (m.id === this.user.id) continue;
        staffSelect.append(new Option(m.name, String(m.id)));
      }
      const staffRole = node("select", null);
      staffRole.append(
        new Option("co_teacher", "co_teacher"),
        new Option("assistant", "assistant"),
        new Option("observer", "observer"),
      );
      const addStaffBtn = node("button", "btn small", t("class.addStaff"));
      addStaffBtn.type = "submit";
      addStaffForm.append(staffSelect, staffRole, addStaffBtn);
      addStaffForm.addEventListener("submit", async (event) => {
        event.preventDefault();
        if (!staffSelect.value) return;
        try {
          this.classDetail = await this.api(`/api/classes/${detail.id}/staff`, {
            method: "POST",
            body: { user_id: Number(staffSelect.value), role: staffRole.value },
          });
          this.render();
        } catch (error) {
          this.callbacks.toast?.(error.message, "error");
        }
      });
      staffSection.append(addStaffForm);
      wrap.append(staffSection);

      // Приглашения в пространство: почта, роль и срок действия ссылки.
      const inviteSection = node("section", "class-section");
      inviteSection.append(node("h4", null, t("hub.invite.title")));
      const isLab = (detail.kind || "educational") === "research";
      const inviteForm = node("form", "class-form");
      const inviteEmail = node("input", null);
      inviteEmail.type = "email";
      inviteEmail.placeholder = t("hub.invite.email");
      inviteEmail.required = true;
      const inviteRole = node("select", null);
      for (const role of isLab ? ["researcher", "viewer"] : ["student", "viewer"]) {
        inviteRole.append(new Option(t(`hub.role.${role}`), role));
      }
      const inviteDays = node("input", null);
      inviteDays.type = "number";
      inviteDays.min = "1";
      inviteDays.max = "60";
      inviteDays.value = "7";
      inviteDays.title = t("hub.invite.days");
      const inviteBtn = node("button", "btn small", t("hub.invite.create"));
      inviteBtn.type = "submit";
      const inviteOut = node("p", "muted small", "");
      inviteForm.append(inviteEmail, inviteRole, inviteDays, inviteBtn);
      inviteForm.addEventListener("submit", async (event) => {
        event.preventDefault();
        try {
          const res = await this.api(`/api/hub/workspaces/${detail.id}/invites`, {
            method: "POST",
            body: {
              email: inviteEmail.value.trim(),
              role: inviteRole.value,
              days: Number(inviteDays.value) || 7,
              max_uses: 1,
            },
          });
          inviteOut.textContent = `${t("hub.invite.created", { email: res.email })} ${res.token}`;
          inviteEmail.value = "";
        } catch (error) {
          this.callbacks.toast?.(error.message, "error");
        }
      });
      inviteSection.append(inviteForm, inviteOut);
      wrap.append(inviteSection);

      // Группы
      const groupsSection = node("section", "class-section");
      groupsSection.append(node("h4", null, `${t("class.groups")} · ${(detail.groups || []).length}`));
      const groupsList = node("ul", "member-list");
      for (const g of detail.groups || []) {
        const row = node("li", "member");
        row.append(node("span", "member-name", g.name), node("span", "muted", `${g.members}`));
        const del = iconButton("btn small icon danger", "trash");
        del.type = "button";
        del.addEventListener("click", async () => {
          try {
            await this.api(`/api/classes/${detail.id}/groups/${g.id}`, { method: "DELETE" });
            this.classDetail = await this.api(`/api/classes/${detail.id}`);
            this.render();
          } catch (error) {
            this.callbacks.toast?.(error.message, "error");
          }
        });
        row.append(del);
        groupsList.append(row);
      }
      groupsSection.append(groupsList);
      const addGroupForm = node("form", "class-form");
      const groupName = node("input", null);
      groupName.placeholder = t("class.createGroup");
      const addGroupBtn = node("button", "btn small", t("class.createGroup"));
      addGroupBtn.type = "submit";
      addGroupForm.append(groupName, addGroupBtn);
      addGroupForm.addEventListener("submit", async (event) => {
        event.preventDefault();
        if (!groupName.value.trim()) return;
        try {
          await this.api(`/api/classes/${detail.id}/groups`, {
            method: "POST",
            body: { name: groupName.value.trim() },
          });
          groupName.value = "";
          this.classDetail = await this.api(`/api/classes/${detail.id}`);
          this.render();
        } catch (error) {
          this.callbacks.toast?.(error.message, "error");
        }
      });
      groupsSection.append(addGroupForm);
      wrap.append(groupsSection);

      // Быстрые ссылки
      const links = node("div", "pane-toolbar");
      const assignLink = node("button", "btn small", t("class.assignments"));
      assignLink.type = "button";
      assignLink.addEventListener("click", () => {
        this._assignClassId = detail.id;
        this.setTab("assignments");
      });
      const annLink = node("button", "btn small", t("class.announcements"));
      annLink.type = "button";
      annLink.addEventListener("click", () => {
        this._annClassId = detail.id;
        this.setTab("announcements");
      });
      const progressLink = node("button", "btn small", t("class.progress"));
      progressLink.type = "button";
      progressLink.addEventListener("click", () => {
        this._progressClassId = detail.id;
        this.setTab("progress");
      });
      links.append(assignLink, annLink, progressLink);
      wrap.append(links);

    const remove = node("button", "btn danger wide", t("class.delete"));
      remove.type = "button";
      remove.addEventListener("click", async () => {
        if (!window.confirm(t("class.deleteConfirm", { name: detail.name }))) return;
        try {
          await this.api(`/api/classes/${detail.id}`, { method: "DELETE" });
          this.classId = null;
          this.classDetail = null;
          await this.refresh();
          this.render();
        } catch (error) {
          this.callbacks.toast?.(error.message, "error");
        }
      });
      wrap.append(remove);
    }

    this.el.body.append(wrap);
    if (detail.is_owner && !this._ownedLoaded) {
      this._ownedLoaded = true;
      this.api("/api/library?scope=mine")
        .then((items) => {
          this._ownedLibrary = items;
          if (this.classId === detail.id) this.render();
        })
        .catch(() => {});
    }
  }

  _renderMarks() {
    const wrap = node("div", "marks-pane");
    const file = this.currentFile;
    if (!file || !file.libraryId) {
      wrap.append(node("p", "empty-note", t("marks.openFile")));
      this.el.body.append(wrap);
      return;
    }

    const head = node("div", "marks-head");
    head.append(
      node("strong", null, file.filename || t("account.currentFile")),
      node("span", "muted", t("marks.by", { name: this.user.name })),
    );
    const add = node(
      "button",
      "btn primary",
      this.user.role === "teacher" ? t("marks.add") : t("marks.teacherOnly"),
    );
    add.type = "button";
    add.disabled = this.user.role !== "teacher";
    add.addEventListener("click", () => this.callbacks.onRequestAnnotate?.());
    head.append(add);
    wrap.append(head);

    const list = node("div", "marks-list");
    const annotations = file.annotations || [];
    if (!annotations.length) list.append(node("p", "empty-note", t("account.empty.marks")));
    annotations.forEach((mark, index) => {
      const card = node("article", "mark");
      const indexBadge = node("span", "mark-index", String(index + 1));
      const body = node("div", "mark-body");
      const area = Number(mark.width) > 0 && Number(mark.height) > 0;
      body.append(
        node("strong", null, mark.title),
        node("span", "mark-coord", area
          ? t("marks.area", {
            w: formatValue(mark.width),
            h: formatValue(mark.height),
            col: formatValue(mark.col),
            row: formatValue(mark.row),
          })
          : t("marks.point", {
            col: formatValue(mark.col),
            row: formatValue(mark.row),
          })),
        ...(mark.body ? [node("p", null, mark.body)] : []),
        node("span", "muted", t("marks.by", { name: mark.author_name })),
      );
      card.append(indexBadge, body);
      if (mark.author_id === this.user.id || file.ownerId === this.user.id) {
        const remove = iconButton("btn small icon danger", "trash");
        remove.type = "button";
        remove.title = t("marks.delete");
        remove.addEventListener("click", async () => {
          try {
            await this.api(`/api/annotations/${mark.id}`, { method: "DELETE" });
            this.callbacks.onAnnotationRemoved?.(mark.id);
          } catch (error) {
            this.callbacks.toast?.(error.message, "error");
          }
        });
        card.append(remove);
      }
      list.append(card);
    });
    wrap.append(list);
    wrap.append(node("p", "hint", t("marks.hint")));
    this.el.body.append(wrap);
  }

  /* ----------------------------- уведомления ----------------------------- */

  async _renderNotifications() {
    const wrap = node("div", "notifications-pane");
    const toolbar = node("div", "pane-toolbar");
    const readAll = node("button", "btn small", t("notification.readAll"));
    readAll.type = "button";
    readAll.addEventListener("click", async () => {
      try {
        await this.api("/api/notifications/read-all", { method: "POST" });
        this.render();
      } catch (error) {
        this.callbacks.toast?.(error.message, "error");
      }
    });
    toolbar.append(readAll);
    wrap.append(toolbar);

    let items = [];
    try {
      items = await this.api("/api/notifications");
    } catch (error) {
      this.callbacks.toast?.(error.message, "error");
    }
    if (!items.length) {
      wrap.append(node("p", "empty-note", t("notification.empty")));
      this.el.body.append(wrap);
      return;
    }
    const list = node("div", "marks-list");
    for (const n of items) {
      const card = node("article", `mark${n.read ? "" : " unread"}`);
      const body = node("div", "mark-body");
      body.append(
        node("strong", null, n.title),
        ...(n.body ? [node("p", null, n.body)] : []),
        node("span", "muted", n.created_at),
      );
      card.append(body);
      if (!n.read) {
        const btn = iconButton("btn small icon", "check");
        btn.type = "button";
        btn.title = t("notification.readAll");
        btn.addEventListener("click", async () => {
          try {
            await this.api(`/api/notifications/${n.id}/read`, { method: "POST" });
            this.render();
          } catch (error) {
            this.callbacks.toast?.(error.message, "error");
          }
        });
        card.append(btn);
      }
      list.append(card);
    }
    wrap.append(list);
    this.el.body.append(wrap);
  }

  /* ----------------------------- прогресс ----------------------------- */

  async _renderProgress() {
    const wrap = node("div", "progress-pane");
    if (!this.classes.length) {
      wrap.append(node("p", "empty-note", t("account.empty.classes")));
      this.el.body.append(wrap);
      return;
    }
    // выбор класса
    const select = node("select", null);
    for (const c of this.classes) {
      select.append(new Option(c.name, String(c.id)));
    }
    if (this._progressClassId) select.value = String(this._progressClassId);
    else this._progressClassId = Number(select.value);
    select.addEventListener("change", () => {
      this._progressClassId = Number(select.value);
      this.render();
    });
    const toolbar = node("div", "pane-toolbar");
    toolbar.append(select);
    const scenario = node("button", "btn small", t("task.load"));
    scenario.type = "button";
    scenario.title = t("task.intro");
    scenario.addEventListener("click", () => this.callbacks.onTaskScenario?.());
    toolbar.append(scenario);
    const cls = this.classes.find((c) => c.id === this._progressClassId);
    if (canManageClass(cls)) {
      const exportBtn = node("button", "btn small", t("class.exportCsv"));
      exportBtn.type = "button";
      exportBtn.addEventListener("click", async () => {
        try {
          const base = await apiBase();
          const res = await fetch(`${base}/api/classes/${this._progressClassId}/export.csv`, {
            credentials: "include",
            headers: this.token ? { Authorization: `Bearer ${this.token}` } : {},
          });
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          const text = await res.text();
          const blob = new Blob([text], { type: "text/csv" });
          const url = URL.createObjectURL(blob);
          const a = document.createElement("a");
          a.href = url;
          a.download = `class-${this._progressClassId}.csv`;
          a.click();
          URL.revokeObjectURL(url);
        } catch (error) {
          this.callbacks.toast?.(error.message, "error");
        }
      });
      toolbar.append(exportBtn);
    }
    wrap.append(toolbar);

    const classId = this._progressClassId;
    if (canManageClass(cls)) {
      let data = null;
      try {
        data = await this.api(`/api/classes/${classId}/progress`);
      } catch (error) {
        this.callbacks.toast?.(error.message, "error");
      }
      if (data) {
        const table = node("table", "progress-table");
        const thead = node("thead");
        const headRow = node("tr");
        headRow.append(node("th", null, t("account.name")));
        for (const a of data.assignments) {
          headRow.append(node("th", null, a.title));
        }
        thead.append(headRow);
        table.append(thead);
        const tbody = node("tbody");
        for (const s of data.students) {
          const row = node("tr");
          row.append(node("td", null, s.student_name));
          for (const a of data.assignments) {
            const task = s.tasks[a.id] || {};
            const cell = node("td", null, statusText(task.status || "not_started"));
            if (task.grade != null) cell.textContent += ` (${task.grade})`;
            row.append(cell);
          }
          tbody.append(row);
        }
        table.append(tbody);
        wrap.append(table);
      }
    } else {
      let data = [];
      try {
        data = await this.api(`/api/progress/me?class_id=${classId}`);
      } catch (error) {
        this.callbacks.toast?.(error.message, "error");
      }
      const list = node("div", "marks-list");
      if (!data.length) list.append(node("p", "empty-note", t("account.empty.marks")));
      for (const item of data) {
        const card = node("article", "mark");
        const body = node("div", "mark-body");
        body.append(
          node("strong", null, item.title),
          node("span", null, `${t("progress.status")}: ${statusText(item.status)}${item.overdue ? " (" + t("assignment.overdue") + ")" : ""}`),
          ...(item.grade != null ? [node("span", null, `${t("progress.grade")}: ${item.grade}`)] : []),
          ...(item.deadline ? [node("span", "muted", item.deadline)] : []),
        );
        card.append(body);
        list.append(card);
      }
      wrap.append(list);
    }
    this.el.body.append(wrap);
  }

  /* ----------------------------- логи аккаунтов (админ) ----------------------------- */

  async _renderAudit() {
    const wrap = node("div", "audit-pane");
    wrap.append(node("h3", null, t("account.tab.audit")));
    let entries = [];
    try {
      entries = await this.api("/api/audit?limit=200");
    } catch (err) {
      wrap.append(node("p", "empty-note", err?.message || "error"));
      this.el.body.append(wrap);
      return;
    }
    if (!Array.isArray(entries) || !entries.length) {
      wrap.append(node("p", "empty-note", t("account.empty.audit") || "Логов пока нет"));
      this.el.body.append(wrap);
      return;
    }
    const list = node("div", "audit-list");
    entries.forEach((e) => {
      const card = node("article", "audit-entry");
      const head = node("div", "audit-head");
      head.append(
        node("strong", null, e.actor_name || (e.actor_id != null ? `#${e.actor_id}` : "—")),
        node("span", "muted", ` ${auditText(e.action)}`),
      );
      const meta = node("div", "audit-meta muted");
      meta.append(
        node("span", null, `${e.target_type || ""}${e.target_id != null ? " #" + e.target_id : ""}`),
        node("span", null, ` · ${e.created_at || ""}`),
      );
      card.append(head, meta);
      if (e.details && e.details !== "{}") {
        try {
          const d = JSON.parse(e.details);
          const pre = node("pre", "audit-details", JSON.stringify(d, null, 2));
          card.append(pre);
        } catch (err) {}
      }
      list.append(card);
    });
    wrap.append(list);
    this.el.body.append(wrap);
  }

  /* ----------------------------- задания ----------------------------- */

  async _renderAssignments() {
    const wrap = node("div", "assignments-pane");
    if (!this.classes.length) {
      wrap.append(node("p", "empty-note", t("account.empty.classes")));
      this.el.body.append(wrap);
      return;
    }
    const select = node("select", null);
    for (const c of this.classes) select.append(new Option(c.name, String(c.id)));
    if (this._assignClassId) select.value = String(this._assignClassId);
    else this._assignClassId = Number(select.value);
    select.addEventListener("change", () => {
      this._assignClassId = Number(select.value);
      this.render();
    });
    const toolbar = node("div", "pane-toolbar");
    toolbar.append(select);
    const cls = this.classes.find((c) => c.id === this._assignClassId);
    const manager = canManageClass(cls);
    if (manager) {
      const createBtn = node("button", "btn primary small", t("assignment.create"));
      createBtn.type = "button";
      createBtn.addEventListener("click", () => this._createAssignmentDialog());
      toolbar.append(createBtn);
    }
    wrap.append(toolbar);

    let items = [];
    try {
      items = await this.api(`/api/classes/${this._assignClassId}/assignments`);
    } catch (error) {
      this.callbacks.toast?.(error.message, "error");
    }
    const list = node("div", "marks-list");
    if (!items.length) list.append(node("p", "empty-note", t("account.empty.marks")));
    for (const a of items) {
      const card = node("article", "mark");
      const body = node("div", "mark-body");
      body.append(
        node("strong", null, a.title),
        ...(a.description ? [node("p", null, a.description)] : []),
        node("span", "muted", `${statusText(a.status)}${a.deadline ? " · " + a.deadline : ""}`),
      );
      card.append(body);
      const open = node("button", "btn small", t("account.open"));
      open.type = "button";
      open.addEventListener("click", () => this._openAssignment(a.id));
      card.append(open);
      if (manager) {
        const pub = node("button", "btn small", a.status === "draft" ? t("assignment.publish") : t("assignment.close"));
        pub.type = "button";
        pub.addEventListener("click", async () => {
          try {
            await this.api(`/api/assignments/${a.id}`, {
              method: "PATCH",
              body: { status: a.status === "draft" ? "published" : "closed" },
            });
            this.render();
          } catch (error) {
            this.callbacks.toast?.(error.message, "error");
          }
        });
        card.append(pub);
      }
      list.append(card);
    }
    wrap.append(list);
    this.el.body.append(wrap);
  }

  async _openAssignment(id) {
    let a = null;
    try {
      a = await this.api(`/api/assignments/${id}`);
    } catch (error) {
      this.callbacks.toast?.(error.message, "error");
      return;
    }
    const wrap = node("div", "assignment-detail");
    const back = node("button", "btn ghost small", `← ${t("class.back")}`);
    back.type = "button";
    back.addEventListener("click", () => this.render());
    wrap.append(back);
    wrap.append(node("h3", null, a.title));
    if (a.description) wrap.append(node("p", null, a.description));
    if (a.instructions) wrap.append(node("p", "hint", a.instructions));
    if (a.materials?.length) {
      const mats = node("div", "library-grid compact");
      for (const m of a.materials) mats.append(this._libraryCard(m));
      wrap.append(mats);
    }
    // сдача (для студента)
    const cls = this.classes.find((c) => c.id === a.class_id);
    const manager = canManageClass(cls);
    if (!manager) {
      const submitBtn = node("button", "btn primary", t("assignment.submit"));
      submitBtn.type = "button";
      submitBtn.addEventListener("click", async () => {
        try {
          await this.api(`/api/assignments/${a.id}/submit`, {
            method: "POST",
            body: { content: {}, as_draft: false },
          });
          this.callbacks.toast?.(t("account.saved"), "success");
          this._openAssignment(a.id);
        } catch (error) {
          this.callbacks.toast?.(error.message, "error");
        }
      });
      wrap.append(submitBtn);
    }
    // сдачи (для преподавателя)
    if (manager && a.submissions?.length) {
      const list = node("div", "marks-list");
      for (const s of a.submissions) {
        const card = node("article", "mark");
        const body = node("div", "mark-body");
        body.append(
          node("strong", null, s.student_name),
          node("span", null, `${statusText(s.status)}${s.grade != null ? " · " + s.grade : ""}`),
          ...(s.feedback ? [node("p", null, s.feedback)] : []),
        );
        card.append(body);
        const gradeBtn = node("button", "btn small", t("assignment.grade"));
        gradeBtn.type = "button";
        gradeBtn.addEventListener("click", async () => {
          const grade = window.prompt(t("progress.grade"), s.grade ?? "");
          if (grade === null) return;
          const feedback = window.prompt(t("assignment.graded"), s.feedback || "") || "";
          try {
            await this.api(`/api/submissions/${s.id}/grade`, {
              method: "POST",
              body: { grade: grade === "" ? null : Number(grade), feedback, status: "graded" },
            });
            this._openAssignment(a.id);
          } catch (error) {
            this.callbacks.toast?.(error.message, "error");
          }
        });
        card.append(gradeBtn);
        list.append(card);
      }
      wrap.append(list);
    }
    // заменить тело
    this.el.body.replaceChildren();
    this.el.body.append(wrap);
  }

  _createAssignmentDialog() {
    const title = window.prompt(t("assignment.title"), "");
    if (!title) return;
    const description = window.prompt(t("class.desc"), "") || "";
    const deadline = window.prompt(t("assignment.title") + " deadline", "") || "";
    this.api(`/api/classes/${this._assignClassId}/assignments`, {
      method: "POST",
      body: { title, description, deadline, status: "draft" },
    })
      .then(() => {
        this.callbacks.toast?.(t("status.created"), "success");
        this.render();
      })
      .catch((e) => this.callbacks.toast?.(e.message, "error"));
  }

  /* ----------------------------- объявления ----------------------------- */

  async _renderAnnouncements() {
    const wrap = node("div", "announcements-pane");
    if (!this.classes.length) {
      wrap.append(node("p", "empty-note", t("account.empty.classes")));
      this.el.body.append(wrap);
      return;
    }
    const select = node("select", null);
    for (const c of this.classes) select.append(new Option(c.name, String(c.id)));
    if (this._annClassId) select.value = String(this._annClassId);
    else this._annClassId = Number(select.value);
    select.addEventListener("change", () => {
      this._annClassId = Number(select.value);
      this.render();
    });
    const toolbar = node("div", "pane-toolbar");
    toolbar.append(select);
    const cls = this.classes.find((c) => c.id === this._annClassId);
    const manager = canManageClass(cls);
    if (manager) {
      const createBtn = node("button", "btn primary small", t("announcement.create"));
      createBtn.type = "button";
      createBtn.addEventListener("click", async () => {
        const title = window.prompt(t("announcement.title"), "");
        if (!title) return;
        const body = window.prompt(t("class.desc"), "") || "";
        try {
          await this.api(`/api/classes/${this._annClassId}/announcements`, {
            method: "POST",
            body: { title, body },
          });
          this.render();
        } catch (error) {
          this.callbacks.toast?.(error.message, "error");
        }
      });
      toolbar.append(createBtn);
    }
    wrap.append(toolbar);

    let items = [];
    try {
      items = await this.api(`/api/classes/${this._annClassId}/announcements`);
    } catch (error) {
      this.callbacks.toast?.(error.message, "error");
    }
    const list = node("div", "marks-list");
    if (!items.length) list.append(node("p", "empty-note", t("account.empty.marks")));
    for (const a of items) {
      const card = node("article", "mark");
      const body = node("div", "mark-body");
      body.append(
        node("strong", null, a.title),
        ...(a.body ? [node("p", null, a.body)] : []),
        node("span", "muted", `${a.author_name} · ${a.created_at}`),
      );
      card.append(body);
      if (manager) {
        const del = iconButton("btn small icon danger", "trash");
        del.type = "button";
        del.addEventListener("click", async () => {
          try {
            await this.api(`/api/announcements/${a.id}`, { method: "DELETE" });
            this.render();
          } catch (error) {
            this.callbacks.toast?.(error.message, "error");
          }
        });
        card.append(del);
      }
      list.append(card);
    }
    wrap.append(list);
    this.el.body.append(wrap);
  }

  /* ----------------------------- пометки ----------------------------- */

  setFile(file) {
    this.currentFile = file || null;
    if (!this.el.dialog.hidden && this.tab === "marks") this.render();
  }

  beginAnnotation() {
    if (!this.user || this.user.role !== "teacher") {
      this.callbacks.toast?.(t("marks.teacherOnly"), "error");
      return;
    }
    if (!this.currentFile?.libraryId) {
      this.callbacks.toast?.(t("marks.openFile"), "error");
      return;
    }
    this.close();
    this.callbacks.onStartAnnotate?.();
  }

  _annotationPointText(point) {
    const width = Number(point.width) || 0;
    const height = Number(point.height) || 0;
    return width > 0 && height > 0
      ? t("marks.area", {
        w: formatValue(width),
        h: formatValue(height),
        col: formatValue(point.col),
        row: formatValue(point.row),
      })
      : t("marks.point", {
        col: formatValue(point.col),
        row: formatValue(point.row),
      });
  }

  openAnnotationDialog(point) {
    if (!this.currentFile?.libraryId) return;
    this.editingId = null;
    this.pendingPoint = {
      col: point.col,
      row: point.row,
      width: Number(point.width) || 0,
      height: Number(point.height) || 0,
    };
    this.el.annotationPoint.textContent = this._annotationPointText(this.pendingPoint);
    this.el.annotationTitle.value = "";
    this.el.annotationBody.value = "";
    this.el.annotationDialog.hidden = false;
    setTimeout(() => this.el.annotationTitle.focus(), 30);
  }

  /** Редактирование существующей пометки преподавателем прямо из сцены. */
  openAnnotationEdit(mark) {
    if (!this.currentFile?.libraryId || !mark) return;
    this.editingId = mark.id;
    this.pendingPoint = {
      col: mark.col,
      row: mark.row,
      width: Number(mark.width) || 0,
      height: Number(mark.height) || 0,
    };
    this.el.annotationPoint.textContent = this._annotationPointText(this.pendingPoint);
    this.el.annotationTitle.value = mark.title || "";
    this.el.annotationBody.value = mark.body || "";
    this.el.annotationDialog.hidden = false;
    setTimeout(() => this.el.annotationTitle.focus(), 30);
  }

  closeAnnotationDialog() {
    this.el.annotationDialog.hidden = true;
    this.pendingPoint = null;
    this.editingId = null;
  }

  async saveAnnotation() {
    const point = this.pendingPoint;
    const file = this.currentFile;
    if (!point || !file?.libraryId) return;
    const title = this.el.annotationTitle.value.trim();
    if (!title) {
      this.callbacks.toast?.(t("marks.field.title"), "error");
      return;
    }
    const body = {
      col: point.col,
      row: point.row,
      width: Number(point.width) || 0,
      height: Number(point.height) || 0,
      title,
      body: this.el.annotationBody.value.trim(),
      channel: file.channel || "",
    };
    try {
      if (this.editingId) {
        const mark = await this.api(`/api/annotations/${this.editingId}`, {
          method: "PATCH",
          body,
        });
        this.callbacks.onAnnotationUpdated?.(mark);
        this.callbacks.toast?.(t("marks.updated"), "success");
      } else {
        const mark = await this.api(`/api/library/${file.libraryId}/annotations`, {
          method: "POST",
          body,
        });
        this.callbacks.onAnnotationAdded?.(mark);
        this.callbacks.toast?.(t("marks.saved"), "success");
      }
      this.closeAnnotationDialog();
    } catch (error) {
      this.callbacks.toast?.(error.message, "error");
    }
  }
}
