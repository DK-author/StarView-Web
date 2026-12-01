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

const TOKEN_KEY = "starview-token";
const ACTIONS = ["Open", "Favorite", "Delete", "Share"];

function node(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined && text !== null) element.textContent = text;
  return element;
}

function sizeText(bytes) {
  if (!Number.isFinite(bytes) || bytes <= 0) return "—";
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} КБ`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} МБ`;
}

function initials(name) {
  return (name || "?")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join("");
}

export class Account {
  constructor({ elements, callbacks }) {
    this.el = elements;
    this.callbacks = callbacks || {};
    this.token = null;
    this.user = null;
    this.classes = [];
    this.counts = { library: 0, favorites: 0, classes: 0 };
    this.library = [];
    this.scope = "mine";
    this.classId = null;
    this.classDetail = null;
    this.authMode = "login";
    this.tab = "profile";
    this.currentFile = null;
    this.pendingPoint = null;
    this._ownedLibrary = [];
    this._libraryLoaded = false;
    this._ownedLoaded = false;
    this.busy = false;

    try {
      this.token = localStorage.getItem(TOKEN_KEY);
    } catch (err) {
      this.token = null; /* приватный режим браузера */
    }

    this._bind();
  }

  /* ------------------------------- запросы ------------------------------- */

  async api(path, { method = "GET", body } = {}) {
    const base = await apiBase();
    const headers = { Accept: "application/json" };
    if (body !== undefined) headers["Content-Type"] = "application/json";
    if (this.token) headers.Authorization = `Bearer ${this.token}`;

    const response = await fetch(`${base}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      cache: "no-store",
    });

    let payload = null;
    try {
      payload = await response.json();
    } catch (err) {
      payload = null;
    }

    if (response.status === 401 && this.token) {
      this._clearToken();
    }
    if (!response.ok) {
      const detail = payload && payload.detail ? payload.detail : `HTTP ${response.status}`;
      throw new Error(typeof detail === "string" ? detail : t("account.error"));
    }
    return payload;
  }

  get isAuthed() {
    return Boolean(this.user);
  }

  _clearToken() {
    this.token = null;
    this.user = null;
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
      this.updateHeader();
      return;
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
    return data;
  }

  updateHeader() {
    const button = this.el.button;
    if (!button) return;
    const name = this.el.name;
    const avatar = this.el.avatar;
    if (this.user) {
      button.classList.add("signed-in");
      name.textContent = this.user.name;
      avatar.textContent = initials(this.user.name);
      avatar.dataset.role = this.user.role;
      button.title = `${this.user.name} · ${t(`account.role.${this.user.role}`)}`;
    } else {
      button.classList.remove("signed-in");
      name.textContent = t("account.signin");
      avatar.textContent = "?";
      delete avatar.dataset.role;
      button.title = t("account.title");
    }
    if (this.el.saveLibrary) {
      this.el.saveLibrary.hidden = !this.user || !this.callbacks.getFile?.()?.sessionId;
    }
  }

  /* ------------------------------- диалог ------------------------------- */

  _bind() {
    this.el.button?.addEventListener("click", () => this.open("profile"));
    this.el.close?.addEventListener("click", () => this.close());
    this.el.dialog?.addEventListener("click", (event) => {
      if (event.target === this.el.dialog) this.close();
    });
    this.el.tabs?.addEventListener("click", (event) => {
      const button = event.target.closest("button[data-tab]");
      if (button) this.setTab(button.dataset.tab);
    });
    this.el.saveLibrary?.addEventListener("click", () => this.saveCurrent());
    this.el.annotationSave?.addEventListener("click", () => this.saveAnnotation());
    this.el.annotationCancel?.addEventListener("click", () => this.closeAnnotationDialog());
  }

  open(tab) {
    this.el.dialog.hidden = false;
    this._libraryLoaded = false;
    this._ownedLoaded = false;
    this.setTab(tab || this.tab);
    if (this.user) this.refresh().then(() => this.render()).catch(() => this.render());
    else this.render();
  }

  close() {
    this.el.dialog.hidden = true;
    this.classId = null;
  }

  setTab(tab) {
    this.tab = tab;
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
    }
    this.el.body.replaceChildren();

    if (!authed) {
      this._renderAuth();
      return;
    }

    if (this.tab === "profile") this._renderProfile();
    else if (this.tab === "library") this._renderLibrary();
    else if (this.tab === "classes") this._renderClasses();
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
      this.authName.autocomplete = "name";
      this.authName.required = true;
      this.authName.minLength = 2;
      form.append(field(t("account.name"), this.authName));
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

    if (this.authMode === "register") {
      this.authRole = node("select", null);
      this.authRole.append(
        new Option(t("account.role.student"), "student"),
        new Option(t("account.role.teacher"), "teacher"),
      );
      const roleField = node("label", "field");
      roleField.append(node("span", null, t("account.role")), this.authRole);
      form.append(roleField);
      form.append(node("p", "hint", t("account.role.hint")));
    }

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
            role: this.authRole?.value || "student",
          },
        });
      } else {
        data = await this.api("/api/auth/login", {
          method: "POST",
          body: { email, password },
        });
      }
      this.token = data.token;
      try {
        localStorage.setItem(TOKEN_KEY, this.token);
      } catch (err) {
        /* токен проживёт до перезагрузки */
      }
      this.user = data.user;
      await this.refresh();
      this.tab = "profile";
      this.callbacks.onAuthChange?.(this.user);
      this.callbacks.toast?.(`${t("account.login")}: ${this.user.name}`, "success");
      this.render();
    } catch (error) {
      this.callbacks.toast?.(error.message, "error");
    } finally {
      this.busy = false;
    }
  }

  _renderProfile() {
    const wrap = node("div", "profile-pane");

    const user = node("div", "profile-user");
    const avatar = node("span", "avatar large", initials(this.user.name));
    avatar.dataset.role = this.user.role;
    const info = node("div", "profile-info");
    info.append(
      node("strong", null, this.user.name),
      node("span", "muted", this.user.email),
      node("span", "badge", t(`account.role.${this.user.role}`)),
    );
    user.append(avatar, info);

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

    const roleSelect = node("select", null);
    roleSelect.append(
      new Option(t("account.role.student"), "student"),
      new Option(t("account.role.teacher"), "teacher"),
    );
    roleSelect.value = this.user.role;
    const roleField = node("label", "field");
    roleField.append(node("span", null, t("account.role")), roleSelect);

    const save = node("button", "btn primary", t("action.save"));
    save.type = "submit";
    form.append(nameField, roleField, save);
    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      try {
        const updated = await this.api("/api/auth/me", {
          method: "PATCH",
          body: { name: nameInput.value.trim(), role: roleSelect.value },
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

    wrap.append(user, stats, form, logout);
    this.el.body.append(wrap);
  }

  _scopeButtons() {
    const row = node("div", "segmented small");
    for (const scope of ["mine", "favorites", "public"]) {
      const button = node("button", null, t(`account.scope.${scope}`));
      button.type = "button";
      button.classList.toggle("active", this.scope === scope);
      button.addEventListener("click", () => {
        this.scope = scope;
        this._libraryLoaded = false;
        this._loadLibrary();
      });
      row.append(button);
    }
    return row;
  }

  _renderLibrary() {
    if (!this._libraryLoaded) {
      this._loadLibrary();
      return;
    }
    const wrap = node("div", "library-pane");
    const tool = node("div", "pane-toolbar");
    const current = this.callbacks.getFile?.();
    if (current?.sessionId) {
      const save = node("button", "btn primary", t("account.saveCurrent"));
      save.type = "button";
      save.addEventListener("click", () => this.saveCurrent());
      tool.append(save);
    }
    tool.append(this._scopeButtons());
    wrap.append(tool);

    const grid = node("div", "library-grid");
    if (!this.library.length) {
      grid.append(node("p", "empty-note", t("account.empty.library")));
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

    const fav = node("button", `btn small icon${item.favorite ? " active" : ""}`, item.favorite ? "★" : "☆");
    fav.type = "button";
    fav.title = t(item.favorite ? "account.unfavorite" : "account.favorite");
    fav.addEventListener("click", async () => {
      try {
        const result = await this.api(`/api/library/${item.id}/favorite`, { method: "POST" });
        item.favorite = result.favorite;
        this._loadLibrary();
      } catch (error) {
        this.callbacks.toast?.(error.message, "error");
      }
    });
    actions.append(fav);

    if (item.owner_id === this.user?.id) {
      const pub = node("button", "btn small icon", item.is_public ? "◎" : "◌");
      pub.type = "button";
      pub.title = t(item.is_public ? "account.makePrivate" : "account.makePublic");
      pub.addEventListener("click", async () => {
        try {
          await this.api(`/api/library/${item.id}`, {
            method: "PATCH",
            body: { is_public: !item.is_public },
          });
          this._loadLibrary();
        } catch (error) {
          this.callbacks.toast?.(error.message, "error");
        }
      });
      actions.append(pub);

      const remove = node("button", "btn small icon danger", "✕");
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
    }

    body.append(actions);
    card.append(thumb, body);
    return card;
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
      context.imageSmoothingEnabled = true;
      context.drawImage(buffer, 0, 0, canvas.width, canvas.height);
    } catch (err) {
      canvas.classList.add("empty");
    }
  }

  async _loadLibrary() {
    try {
      this.library = await this.api(`/api/library?scope=${this.scope}`);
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

    if (this.user.role === "teacher") {
      const form = node("form", "class-form");
      const name = node("input", null);
      name.placeholder = t("class.name");
      name.required = true;
      name.minLength = 2;
      const subject = node("input", null);
      subject.placeholder = t("class.subject");
      const submit = node("button", "btn primary", t("class.createBtn"));
      submit.type = "submit";
      form.append(name, subject, submit);
      form.addEventListener("submit", async (event) => {
        event.preventDefault();
        try {
          const created = await this.api("/api/classes", {
            method: "POST",
            body: { name: name.value.trim(), subject: subject.value.trim() },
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
    code.placeholder = t("class.code");
    code.maxLength = 12;
    code.autocomplete = "off";
    const join = node("button", "btn", t("class.joinBtn"));
    join.type = "submit";
    joinForm.append(code, join);
    joinForm.addEventListener("submit", async (event) => {
      event.preventDefault();
      try {
        const joined = await this.api("/api/classes/join", {
          method: "POST",
          body: { code: code.value.trim() },
        });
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
    title.append(node("h3", null, detail.name), node("p", "muted", detail.subject || ""));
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
        const remove = node("button", "btn small icon danger", "✕");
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

    if (detail.is_owner) {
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
      body.append(
        node("strong", null, mark.title),
        node("span", "mark-coord", t("marks.point", {
          col: formatValue(mark.col),
          row: formatValue(mark.row),
        })),
        mark.body ? node("p", null, mark.body) : null,
        node("span", "muted", t("marks.by", { name: mark.author_name })),
      );
      card.append(indexBadge, body);
      if (mark.author_id === this.user.id || file.ownerId === this.user.id) {
        const remove = node("button", "btn small icon danger", "✕");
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

  openAnnotationDialog(point) {
    if (!this.currentFile?.libraryId) return;
    this.pendingPoint = point;
    this.el.annotationPoint.textContent = t("marks.point", {
      col: formatValue(point.col),
      row: formatValue(point.row),
    });
    this.el.annotationTitle.value = "";
    this.el.annotationBody.value = "";
    this.el.annotationDialog.hidden = false;
    setTimeout(() => this.el.annotationTitle.focus(), 30);
  }

  closeAnnotationDialog() {
    this.el.annotationDialog.hidden = true;
    this.pendingPoint = null;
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
    try {
      const mark = await this.api(`/api/library/${file.libraryId}/annotations`, {
        method: "POST",
        body: {
          col: point.col,
          row: point.row,
          title,
          body: this.el.annotationBody.value.trim(),
          channel: file.channel || "",
        },
      });
      this.callbacks.onAnnotationAdded?.(mark);
      this.callbacks.toast?.(t("marks.saved"), "success");
      this.closeAnnotationDialog();
    } catch (error) {
      this.callbacks.toast?.(error.message, "error");
    }
  }
}
