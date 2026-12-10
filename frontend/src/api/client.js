/**
 * API klientas: visos uzklausos i backend eina per apiFetch().
 *
 * Zetonu strategija naršyklėje:
 *  - ACCESS zetonas laikomas tik ATMINTYJE (kintamajame), ne localStorage.
 *    localStorage pasiekia bet koks JavaScript, todel XSS atveju zetona butu galima pavogti.
 *  - REFRESH zetonas - HttpOnly cookie, kuri naršyklė siunčia pati i /api/auth/*.
 *    JavaScript jo nemato ir neliecia.
 *  - Perkrovus puslapi access zetonas dingsta, todel aplikacija paleidziama kviečiant
 *    /api/auth/refresh (zr. AuthContext). Naudotojui nereikia jungtis is naujo 7 dienas.
 *  - Gavus 401, automatiskai kvieciamas /refresh ir uzklausa pakartojama VIENA karta.
 */
import { translateError, translateFieldError } from "./errors.js";

let accessToken = null;
let onSessionExpired = () => {};

export function setAccessToken(token) {
  accessToken = token;
}

/** AuthContext uzregistruoja, ka daryti, kai sesijos atnaujinti nepavyksta. */
export function setSessionExpiredHandler(handler) {
  onSessionExpired = handler;
}

/** Klaida su HTTP kodu, pranesimu lietuviskai ir lauku klaidomis (422). */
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
  } catch {
    /* body gali buti tuscias */
  }
  const detail = body?.detail;

  // 422: FastAPI grazina klaidu sarasa [{loc: ["body", "title"], type, msg, ctx}]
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

// ---------------------------------------------------------------- Refresh
let refreshPromise = null;

async function doRefresh() {
  const response = await fetch("/api/auth/refresh", { method: "POST", credentials: "same-origin" });
  if (!response.ok) throw await parseError(response);
  return response.json();
}

/**
 * Gauna nauja zetonu pora pagal refresh cookie.
 *
 * Svarbu: refresh zetonas tinka TIK VIENA karta (rotacija). Jei dvi uzklausos ji
 * panaudotu vienu metu, serveris palaikytu tai vagyste ir atjungtu visas sesijas. Todel:
 *  1) toje pacioje kortelėje - viena bendra uzklausa (refreshPromise);
 *  2) tarp kortelių - Web Locks API: kitos kortelės palaukia, kol pirma baigs,
 *     ir siuncia jau NAUJA cookie.
 */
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

// ---------------------------------------------------------------- Uzklausos
/**
 * apiFetch("/api/series", { method: "POST", body: {...} })
 * Grazina JSON (arba null, kai 204). Klaidos atveju meta ApiError.
 */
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

  // Access zetonas pasibaige -> atnaujinam ir kartojam uzklausa vieną kartą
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

/** Patogios trumpinės */
export const api = {
  get: (path) => apiFetch(path),
  post: (path, body) => apiFetch(path, { method: "POST", body }),
  put: (path, body) => apiFetch(path, { method: "PUT", body }),
  del: (path) => apiFetch(path, { method: "DELETE" }),
};

/** Sudaro uzklausos parametrus, praleidziant tuscias reiksmes: qs({page: 2, genre: ""}) -> "?page=2" */
export function qs(params) {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== "") search.set(key, value);
  }
  const s = search.toString();
  return s ? `?${s}` : "";
}
