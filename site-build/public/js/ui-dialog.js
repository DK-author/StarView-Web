// Подтверждение и ввод имени в стиле сайта вместо window.confirm/prompt.
// Возвращает Promise: true/false для подтверждения, строку или null для ввода.

import { tl } from "./i18n.js";

function box({ title, text, label, value, placeholder, ok, cancel, danger, withInput }) {
  return new Promise((resolve) => {
    const root = document.createElement("div");
    root.className = "dialog ui-dialog";
    root.setAttribute("role", "dialog");
    root.setAttribute("aria-modal", "true");

    const win = document.createElement("div");
    win.className = "dialog-box narrow-box";

    const head = document.createElement("header");
    head.className = "dialog-head";
    const textWrap = document.createElement("div");
    textWrap.className = "dialog-head-text";
    const h2 = document.createElement("h2");
    h2.className = "dialog-title";
    h2.textContent = tl(title);
    textWrap.append(h2);
    const close = document.createElement("button");
    close.type = "button";
    close.className = "btn icon";
    close.setAttribute("aria-label", tl("Закрыть"));
    close.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true" focusable="false"><path d="M6.6 6.6l10.8 10.8M17.4 6.6L6.6 17.4"/></svg>';
    head.append(textWrap, close);

    const body = document.createElement("div");
    body.className = "dialog-body";
    if (text) {
      const p = document.createElement("p");
      p.className = "ui-dialog-text";
      p.textContent = tl(text);
      body.append(p);
    }
    let field = null;
    if (withInput) {
      const labelEl = document.createElement("label");
      labelEl.className = "field";
      if (label) {
        const span = document.createElement("span");
        span.textContent = tl(label);
        labelEl.append(span);
      }
      field = document.createElement("input");
      field.type = "text";
      field.value = value || "";
      field.placeholder = tl(placeholder || "");
      field.autocomplete = "off";
      labelEl.append(field);
      body.append(labelEl);
    }

    const actions = document.createElement("div");
    actions.className = "dialog-actions";
    const cancelBtn = document.createElement("button");
    cancelBtn.type = "button";
    cancelBtn.className = "btn";
    cancelBtn.textContent = tl(cancel);
    const okBtn = document.createElement("button");
    okBtn.type = "button";
    okBtn.className = `btn ${danger ? "danger" : "primary"}`;
    okBtn.textContent = tl(ok);
    actions.append(cancelBtn, okBtn);
    body.append(actions);

    win.append(head, body);
    root.append(win);
    document.body.append(root);

    const finish = (result) => {
      document.removeEventListener("keydown", onKey, true);
      root.remove();
      resolve(result);
    };
    const accept = () => finish(withInput ? (field.value.trim() || null) : true);
    const onKey = (event) => {
      if (event.key === "Escape") finish(withInput ? null : false);
      if (event.key === "Enter" && withInput) accept();
    };

    close.addEventListener("click", () => finish(withInput ? null : false));
    cancelBtn.addEventListener("click", () => finish(withInput ? null : false));
    okBtn.addEventListener("click", accept);
    root.addEventListener("click", (event) => {
      if (event.target === root) finish(withInput ? null : false);
    });
    document.addEventListener("keydown", onKey, true);
    (field || okBtn).focus();
    field?.select();
  });
}

export function uiConfirm({ title = tl("Подтвердите действие"), text = "", ok = tl("Удалить"), cancel = tl("Отмена"), danger = true } = {}) {
  return box({ title, text, ok, cancel, danger, withInput: false });
}

export function uiPrompt({ title = tl("Введите значение"), label = "", value = "", placeholder = "", ok = tl("Сохранить"), cancel = tl("Отмена") } = {}) {
  return box({ title, label, value, placeholder, ok, cancel, danger: false, withInput: true });
}
