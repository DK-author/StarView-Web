/*
 * Публикация в репозиторий и клонирование.
 *
 * Файл нельзя открыть «в один клик»: сервер отвечает 422 с кодом
 * passport_required, пока не заполнены паспорт данных и три флага приватности.
 * Диалог собирает эти поля и отправляет их в /api/hub/files/{id}/publish.
 */

import { t } from "./i18n.js";

function node(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined && text !== null) element.textContent = text;
  return element;
}

function field(label, input) {
  const box = node("label", "field");
  box.append(node("span", null, label), input);
  return box;
}

function stripExtension(name) {
  return String(name || "").replace(/\.spm$/i, "");
}

/** Диалог паспорта данных. Возвращает сохранённую запись или null. */
export function openPassport({ api, item, toast, onDone }) {
  const overlay = node("div", "dialog");
  overlay.style.zIndex = "70";
  const box = node("div", "dialog-box");
  box.style.maxWidth = "460px";

  const head = node("header", "dialog-head");
  const headText = node("div", "dialog-head-text");
  headText.append(
    node("h3", "dialog-title", t("hub.publish.title")),
    node("p", "dialog-sub", item.filename || ""),
  );
  const close = node("button", "icon-btn", "×");
  close.type = "button";
  head.append(headText, close);

  const body = node("div", "dialog-body");
  body.append(node("p", "hint", t("hub.publish.hint")));

  const form = node("form", "profile-form");
  const title = node("input");
  title.value = item.public_title || stripExtension(item.filename);
  title.maxLength = 200;
  title.required = true;

  const description = node("textarea");
  description.rows = 3;
  description.maxLength = 4000;
  description.value = item.public_description || "";
  description.required = true;

  const material = node("input");
  material.maxLength = 200;
  material.value = item.material || "";
  material.placeholder = t("hub.publish.materialHint");
  material.required = true;

  const medium = node("select");
  for (const value of ["air", "liquid", "vacuum"]) {
    medium.append(new Option(t(`hub.medium.${value}`), value));
  }
  medium.value = item.medium || "air";

  const probe = node("input");
  probe.maxLength = 200;
  probe.value = item.probe_type || "";
  probe.placeholder = t("hub.publish.probeHint");
  probe.required = true;

  const license = node("select");
  const licenses = ["CC BY 4.0", "CC BY-NC 4.0", "CC BY-SA 4.0", "CC0 1.0", "all-rights-reserved"];
  for (const value of licenses) license.append(new Option(t(`hub.license.${value}`), value));
  license.value = item.license && licenses.includes(item.license) ? item.license : "CC BY 4.0";

  const flag = (labelText, checked) => {
    const row = node("label", "field checkbox");
    const input = node("input");
    input.type = "checkbox";
    input.checked = checked;
    row.append(input, node("span", null, labelText));
    return { row, input };
  };
  const raw = flag(t("hub.publish.raw"), Boolean(item.allow_raw_download));
  const fork = flag(t("hub.publish.fork"), item.allow_fork !== false);
  const comments = flag(t("hub.publish.comments"), item.allow_comments !== false);

  const submit = node("button", "btn primary wide", t("hub.publish.submit"));
  submit.type = "submit";

  form.append(
    field(t("hub.publish.field.title"), title),
    field(t("hub.publish.field.description"), description),
    field(t("hub.publish.field.material"), material),
    field(t("hub.publish.field.medium"), medium),
    field(t("hub.publish.field.probe"), probe),
    field(t("hub.publish.field.license"), license),
    raw.row,
    fork.row,
    comments.row,
    submit,
  );

  let finished = false;
  const closeDialog = () => {
    overlay.remove();
    close.removeEventListener("click", closeDialog);
    document.removeEventListener("keydown", onKey);
  };
  function onKey(event) {
    if (event.key === "Escape") closeDialog();
  }
  close.addEventListener("click", closeDialog);
  overlay.addEventListener("click", (event) => {
    if (event.target === overlay) closeDialog();
  });
  document.addEventListener("keydown", onKey);

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (finished) return;
    finished = true;
    submit.disabled = true;
    try {
      const saved = await api(`/api/hub/files/${item.id}/publish`, {
        method: "POST",
        body: {
          title: title.value.trim(),
          description: description.value.trim(),
          material: material.value.trim(),
          medium: medium.value,
          probe_type: probe.value.trim(),
          license: license.value,
          allow_raw_download: raw.input.checked,
          allow_fork: fork.input.checked,
          allow_comments: comments.input.checked,
        },
      });
      closeDialog();
      toast?.(t("hub.publish.done"), "success");
      onDone?.(saved);
    } catch (error) {
      finished = false;
      submit.disabled = false;
      toast?.(error.message, "error");
    }
  });

  body.append(form);
  box.append(head, body);
  overlay.append(box);
  document.body.append(overlay);
  setTimeout(() => title.focus(), 30);
  return overlay;
}

/** Клонировать опубликованный файл в личную библиотеку. */
export async function forkPublicFile({ api, item, toast, onDone }) {
  try {
    const copy = await api(`/api/hub/files/${item.id}/fork`, { method: "POST" });
    toast?.(t("hub.fork.done", { name: copy.filename }), "success");
    onDone?.(copy);
    return copy;
  } catch (error) {
    toast?.(error.message, "error");
    return null;
  }
}

/** Убрать файл из публичного репозитория. */
export async function unpublishFile({ api, item, toast, onDone }) {
  try {
    const updated = await api(`/api/hub/files/${item.id}/unpublish`, { method: "POST" });
    toast?.(t("hub.unpublished"), "success");
    onDone?.(updated);
    return updated;
  } catch (error) {
    toast?.(error.message, "error");
    return null;
  }
}
