import { translateMessage } from "../utils/i18n.js";

const defaultApiUrl = import.meta.env.PROD
  ? "https://academia-api-hit0.onrender.com/api"
  : "/api";
const apiBaseUrl = (import.meta.env.VITE_API_URL || defaultApiUrl).replace(/\/+$/, "");
const apiUnavailableMessage = () => translateMessage("api.unavailable");
const invalidApiUrlMessage = () => translateMessage("api.invalidUrl");

export class ApiError extends Error {
  constructor(message, status = 0, code) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
  }
}

function getApiUrl(path) {
  let url;
  try {
    url = new URL(`${apiBaseUrl}${path}`, window.location.origin);
  } catch {
    throw new ApiError(invalidApiUrlMessage(), 0, "INVALID_API_URL");
  }

  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new ApiError(invalidApiUrlMessage(), 0, "INVALID_API_URL");
  }

  return url.href;
}

async function readJson(response) {
  const text = await response.text();
  if (!text) return {};

  try {
    return JSON.parse(text);
  } catch {
    throw new ApiError(translateMessage("api.invalidResponse"), response.status);
  }
}

const DEFAULT_TIMEOUT_MS = 15_000;
const RETRYABLE_STATUSES = new Set([502, 503, 504]);

function combineSignals(userSignal, timeoutSignal) {
  if (!userSignal) return timeoutSignal;
  if (typeof AbortSignal !== "undefined" && typeof AbortSignal.any === "function") {
    return AbortSignal.any([userSignal, timeoutSignal]);
  }
  return userSignal;
}

export async function sendApiRequest(
  path,
  { method = "GET", body, accessToken, csrfToken, signal, timeoutMs = DEFAULT_TIMEOUT_MS } = {},
) {
  const headers = {
    "X-Requested-With": "XMLHttpRequest",
  };
  const isFormData = typeof FormData !== "undefined" && body instanceof FormData;
  if (body !== undefined && !isFormData) {
    headers["Content-Type"] = "application/json";
  }
  if (accessToken) headers.Authorization = `Bearer ${accessToken}`;
  if (csrfToken) headers["X-CSRF-Token"] = csrfToken;

  const isIdempotent = method.toUpperCase() === "GET" || method.toUpperCase() === "HEAD";
  const maxAttempts = isIdempotent ? 2 : 1;
  const targetUrl = getApiUrl(path);

  let lastError;
  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    const timeoutController = new AbortController();
    const timerId = setTimeout(() => timeoutController.abort(), timeoutMs);
    const mergedSignal = combineSignals(signal, timeoutController.signal);

    try {
      const response = await fetch(targetUrl, {
        method,
        headers,
        credentials: "include",
        signal: mergedSignal,
        ...(body !== undefined
          ? { body: isFormData ? body : JSON.stringify(body) }
          : {}),
      });

      if (isIdempotent && attempt < maxAttempts && RETRYABLE_STATUSES.has(response.status)) {
        await new Promise((resolve) => setTimeout(resolve, 300));
        continue;
      }

      const data = await readJson(response);
      return { response, data };
    } catch (error) {
      if (signal?.aborted) {
        throw error;
      }
      if (timeoutController.signal.aborted) {
        lastError = new ApiError(apiUnavailableMessage(), 408, "REQUEST_TIMEOUT");
      } else if (error?.name === "AbortError") {
        throw error;
      } else {
        lastError = new ApiError(apiUnavailableMessage(), 0, "API_UNAVAILABLE");
      }

      if (isIdempotent && attempt < maxAttempts) {
        await new Promise((resolve) => setTimeout(resolve, 300));
        continue;
      }
      throw lastError;
    } finally {
      clearTimeout(timerId);
    }
  }

  throw lastError;
}

export async function apiRequest(path, options) {
  const { response, data } = await sendApiRequest(path, options);
  if (!response.ok) {
    throw new ApiError(
      data.message || translateMessage("api.requestFailed"),
      response.status,
      data.code,
    );
  }
  return data;
}
