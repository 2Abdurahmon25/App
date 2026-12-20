const apiBaseUrl = (import.meta.env.VITE_API_URL || "/api").replace(/\/+$/, "");
const apiUnavailableMessage =
  "Serverga ulanib bo‘lmadi. API serveri ishlayotganini va VITE_API_URL manzili to‘g‘ri sozlanganini tekshiring.";
const invalidApiUrlMessage =
  "VITE_API_URL faqat /api kabi yo‘l yoki http:// yoki https:// manzili bo‘lishi kerak.";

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
    throw new ApiError(invalidApiUrlMessage, 0, "INVALID_API_URL");
  }

  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new ApiError(invalidApiUrlMessage, 0, "INVALID_API_URL");
  }

  return url.href;
}

async function readJson(response) {
  const text = await response.text();
  if (!text) return {};

  try {
    return JSON.parse(text);
  } catch {
    throw new ApiError("Server noto‘g‘ri javob qaytardi.", response.status);
  }
}

export async function sendApiRequest(
  path,
  { method = "GET", body, accessToken, csrfToken, signal } = {},
) {
  const headers = {};
  const isFormData = typeof FormData !== "undefined" && body instanceof FormData;
  if (body !== undefined && !isFormData) {
    headers["Content-Type"] = "application/json";
  }
  if (accessToken) headers.Authorization = `Bearer ${accessToken}`;
  if (csrfToken) headers["X-CSRF-Token"] = csrfToken;

  let response;
  try {
    response = await fetch(getApiUrl(path), {
      method,
      headers,
      credentials: "include",
      signal,
      ...(body !== undefined
        ? { body: isFormData ? body : JSON.stringify(body) }
        : {}),
    });
  } catch (error) {
    if (signal?.aborted || error?.name === "AbortError") {
      throw error;
    }
    throw new ApiError(apiUnavailableMessage, 0, "API_UNAVAILABLE");
  }

  const data = await readJson(response);
  return { response, data };
}

export async function apiRequest(path, options) {
  const { response, data } = await sendApiRequest(path, options);
  if (!response.ok) {
    throw new ApiError(
      data.message || "So‘rovni bajarib bo‘lmadi.",
      response.status,
      data.code,
    );
  }
  return data;
}
