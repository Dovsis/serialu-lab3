// access zetonas laikomas tik atmintyje (ne localStorage), refresh - HttpOnly cookie
import { translateError, translateFieldError } from "./errors.js";

let accessToken = null;
let onSessionExpired = () => {};

export function setAccessToken(token) {
  accessToken = token;
}

export function setSessionExpiredHandler(handler) {
  onSessionExpired = handler;
}

export class ApiError extends Error {
  constructor(status, message, fieldErrors = {}) {
    super(message);
    this.status = status;
    this.fieldErrors = fieldErrors;
  }
}

async function parseError(response) {
  let body = null;
  try {
    body = await response.json();
  } catch {/* body gali buti tuscias */}
  const detail = body?.detail;

  // 422 - klaidos pagal laukus
  if (Array.isArray(detail)) {
    const fieldErrors = {};
    for (const err of detail) {
      const field = err.loc?.[err.loc.length - 1];
      if (field && !fieldErrors[field]) fieldErrors[field] = translateFieldError(err);
    }
    return new ApiError(response.status, "Patikrinkite pažymėtus laukus", fieldErrors);
  }
  return new ApiError(response.status, translateError(response.status, detail));
}

let refreshPromise = null;

async function doRefresh() {
  const response = await fetch("/api/auth/refresh", { method: "POST", credentials: "same-origin" });
  if (!response.ok) throw await parseError(response);
  return response.json();
}

// refresh zetonas vienkartinis: viena uzklausa vienu metu (ir tarp korteliu - Web Locks)
export function refreshSession() {
  if (!refreshPromise) {
    const run = () => doRefresh();
    const locked = navigator.locks ? navigator.locks.request("serialai-refresh", run) : run();
    refreshPromise = locked
      .then((data) => {
        setAccessToken(data.access_token);
        return data;
      })
      .finally(() => {
        refreshPromise = null;
      });
  }
  return refreshPromise;
}

export async function apiFetch(path, { method = "GET", body, retry = true } = {}) {
  const headers = { Accept: "application/json" };
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (accessToken) headers.Authorization = `Bearer ${accessToken}`;

  const response = await fetch(path, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
    credentials: "same-origin",
  });

  // pasibaiges access - refresh ir kartojam viena karta
  if (response.status === 401 && accessToken && retry) {
    try {
      await refreshSession();
    } catch {
      setAccessToken(null);
      onSessionExpired();
      throw new ApiError(401, "Sesija baigėsi. Prisijunkite iš naujo.");
    }
    return apiFetch(path, { method, body, retry: false });
  }

  if (!response.ok) throw await parseError(response);
  if (response.status === 204) return null;
  return response.json();
}

export const api = {
  get: (path) => apiFetch(path),
  post: (path, body) => apiFetch(path, { method: "POST", body }),
  put: (path, body) => apiFetch(path, { method: "PUT", body }),
  del: (path) => apiFetch(path, { method: "DELETE" }),
};

export function qs(params) {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== "") search.set(key, value);
  }
  const s = search.toString();
  return s ? `?${s}` : "";
}
