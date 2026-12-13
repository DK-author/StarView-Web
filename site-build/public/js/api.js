/*
 * Клиент API.
 *
 * Главная ловушка: если страницу открыл Live Server (порт 5500) или она открыта
 * с диска (file://), то относительный запрос "/api/upload" уходит НЕ на FastAPI,
 * а в статический сервер — он отвечает 405/404. Поэтому адрес API определяется
 * динамически: сначала пробуем текущий origin, при неудаче — локальный backend.
 */

import { t } from "./i18n.js";
import { localizeServerError } from "./report-i18n.js";

const DEFAULT_BACKEND = "http://127.0.0.1:8000";
const PROBE_TIMEOUT_MS = 2500;

let resolvedBase = null;
let resolving = null;

function withTimeout(promise, ms) {
  return Promise.race([
    promise,
    new Promise((_, reject) => setTimeout(() => reject(new Error("timeout")), ms)),
  ]);
}

async function probe(base) {
  const url = base ? `${base}/api/health` : "/api/health";
  const response = await withTimeout(fetch(url, { method: "GET", cache: "no-store" }), PROBE_TIMEOUT_MS);
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const body = await response.json();
  if (!body || body.status !== "ok") throw new Error("bad health payload");
}

/** Определить базовый адрес API (с кэшированием). */
export function configuredApiBase() {
  try {
    const fromWindow = typeof window.STARVIEW_API_BASE === "string" ? window.STARVIEW_API_BASE.trim() : "";
    const fromMeta = document.querySelector('meta[name="starview-api-base"]')?.content?.trim() || "";
    const fromQuery = new URLSearchParams(window.location.search).get("api")?.trim() || "";
    const fromStorage = localStorage.getItem("starviewApiBase")?.trim() || "";
    const base = fromWindow || fromMeta || fromQuery || fromStorage;
    if (fromQuery) localStorage.setItem("starviewApiBase", fromQuery);
    return base.replace(/\/$/, "");
  } catch (err) {
    return "";
  }
}

export async function apiBase() {
  if (resolvedBase !== null) return resolvedBase;
  if (resolving) return resolving;

  resolving = (async () => {
    const configured = configuredApiBase();
    if (configured) {
      try {
        await probe(configured);
        resolvedBase = configured;
        return resolvedBase;
      } catch (err) {
        /* внешний backend недоступен — пробуем локальные варианты */
      }
    }
    const sameOrigin = window.location.protocol.startsWith("http");
    const isLocalOrigin =
      location.hostname === "localhost" ||
      location.hostname === "127.0.0.1" ||
      location.hostname === "" ||
      location.protocol === "file:";
    if (sameOrigin) {
      try {
        await probe("");
        resolvedBase = "";
        return resolvedBase;
      } catch (err) {
        /* страница на другом порту (Live Server) — пробуем локальный backend */
      }
    }
    // На удалённом origin (production) localhost-бэкенд недоступен физически —
    // не тратим 2.5 с на таймаут и не создаём ошибку сети в консоли посетителя.
    if (!isLocalOrigin) {
      resolvedBase = "";
      return resolvedBase;
    }
    try {
      await probe(DEFAULT_BACKEND);
      resolvedBase = DEFAULT_BACKEND;
      return resolvedBase;
    } catch (err) {
      resolvedBase = "";
      return resolvedBase;
    }
  })();

  try {
    return await resolving;
  } finally {
    resolving = null;
  }
}

/** Сбросить кэш адреса (например, после запуска сервера). */
export function resetApiBase() {
  resolvedBase = null;
}

/** Проверить доступность backend по указанному адресу. */
export async function checkApiBase(base = "") {
  const target = String(base || "").trim().replace(/\/+$/, "");
  const url = target ? `${target}/api/health` : "/api/health";
  const started = performance.now();
  try {
    const response = await withTimeout(fetch(url, { method: "GET", cache: "no-store" }), PROBE_TIMEOUT_MS);
    const latency = Math.round(performance.now() - started);
    const body = await response.json().catch(() => null);
    if (!response.ok || !body || body.status !== "ok") {
      throw new Error(body?.detail || `HTTP ${response.status}`);
    }
    return { ok: true, base: target || (window.location.origin), version: body.version, latency };
  } catch (error) {
    return { ok: false, base: target || (window.location.origin), error: error.message, latency: Math.round(performance.now() - started) };
  }
}

const REQUEST_TIMEOUT_MS = 120000;

async function request(path, options = {}) {
  const base = await apiBase();
  const url = `${base}${path}`;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  let response;
  try {
    response = await fetch(url, { ...options, signal: controller.signal });
  } catch (error) {
    if (error?.name === "AbortError") {
      throw new Error(
        t("api.timeout", { origin: base || location.origin }),
      );
    }
    throw new Error(
      t("api.connectionFailed", { origin: base || location.origin }),
    );
  } finally {
    clearTimeout(timeout);
  }

  const payload = await response.json().catch(() => null);
  if (!response.ok) {
    const detail = payload && payload.detail ? payload.detail : `HTTP ${response.status}`;
    const err = new Error(typeof detail === "string" ? localizeServerError(detail) : t("api.serverError"));
    err.status = response.status;
    throw err;
  }
  return payload;
}

function postJson(path, payload) {
  return request(path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
}

export async function uploadSpm(file) {
  const form = new FormData();
  form.append("file", file);
  return request("/api/upload", { method: "POST", body: form });
}

/** Миниатюра 2D-канала для галереи папки (без создания сессии). */
export async function previewSpm(file) {
  const form = new FormData();
  form.append("file", file);
  return request("/api/preview", { method: "POST", body: form });
}

export async function fetchChannel(sessionId, channel) {
  return request(`/api/files/${encodeURIComponent(sessionId)}/channel/${encodeURIComponent(channel)}`);
}

export async function requestRoughness(payload) {
  return postJson("/api/roughness", payload);
}

/** Фильтры канала: plane | median | smooth | reset | undo. */
export async function requestProcessing(payload) {
  return postJson("/api/processing", payload);
}

/** Профиль вдоль линии разреза. */
export async function requestProfile(payload) {
  return postJson("/api/profile", payload);
}

/** Расстояние и разница высот между точками. */
export async function requestDistance(payload) {
  return postJson("/api/distance", payload);
}

export async function deleteDocument(sessionId) {
  return request(`/api/files/${encodeURIComponent(sessionId)}`, { method: "DELETE" });
}

/** Base64 (float32, C-order) → Float32Array с проверкой размера. */
export function decodeFloat32(base64, rows, cols) {
  if (typeof base64 !== "string" || !base64) {
    throw new Error(t("api.emptyHeights"));
  }
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);

  if (bytes.byteLength % 4 !== 0) {
    throw new Error(t("api.badLength", { bytes: bytes.byteLength }));
  }
  const expected = rows * cols * 4;
  if (bytes.byteLength !== expected) {
    throw new Error(t("api.sizeMismatch", { bytes: bytes.byteLength, rows, cols, expected }));
  }
  return new Float32Array(bytes.buffer, bytes.byteOffset, rows * cols);
}
