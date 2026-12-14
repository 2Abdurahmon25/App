import { useCallback, useEffect, useRef, useState } from "react";
import AuthContext from "./authContext.js";
const apiBaseUrl = (
  import.meta.env.VITE_API_URL || "/api"
).replace(/\/+$/, "");
const apiUnavailableMessage =
  "Serverga ulanib bo‘lmadi. API serveri ishlayotganini va VITE_API_URL manzili to‘g‘ri sozlanganini tekshiring.";
const invalidApiUrlMessage =
  "VITE_API_URL faqat /api kabi yo‘l yoki http:// yoki https:// manzili bo‘lishi kerak.";

class ApiError extends Error {
  constructor(message, status, code) {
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
    throw new Error("Server noto‘g‘ri javob qaytardi.");
  }
}

async function sendRequest(path, { method = "GET", body, accessToken } = {}) {
  const headers = {};
  const isFormData = typeof FormData !== "undefined" && body instanceof FormData;
  if (body !== undefined && !isFormData) {
    headers["Content-Type"] = "application/json";
  }
  if (accessToken) headers.Authorization = `Bearer ${accessToken}`;

  const url = getApiUrl(path);
  let response;
  try {
    response = await fetch(url, {
      method,
      headers,
      credentials: "include",
      ...(body !== undefined
        ? { body: isFormData ? body : JSON.stringify(body) }
        : {}),
    });
  } catch {
    throw new ApiError(apiUnavailableMessage, 0, "API_UNAVAILABLE");
  }
  const data = await readJson(response);
  return { response, data };
}

function throwForError(response, data) {
  if (!response.ok) {
    throw new ApiError(
      data.message || "So‘rovni bajarib bo‘lmadi.",
      response.status,
      data.code,
    );
  }
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [accessToken, setAccessToken] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [sessionError, setSessionError] = useState("");
  const accessTokenRef = useRef(null);
  const refreshPromiseRef = useRef(null);

  const updateSession = useCallback((session) => {
    accessTokenRef.current = session?.accessToken || null;
    setAccessToken(accessTokenRef.current);
    setUser(session?.user || null);
  }, []);

  const refreshSession = useCallback(() => {
    if (!refreshPromiseRef.current) {
      refreshPromiseRef.current = sendRequest("/auth/refresh", { method: "POST" })
        .then(({ response, data }) => {
          if (response.status === 401 || response.status === 403) {
            updateSession(null);
            return null;
          }
          throwForError(response, data);
          updateSession(data);
          setSessionError("");
          return data;
        })
        .finally(() => {
          refreshPromiseRef.current = null;
        });
    }

    return refreshPromiseRef.current;
  }, [updateSession]);

  useEffect(() => {
    let active = true;
    refreshSession()
      .catch((error) => {
        if (active) setSessionError(error.message || "Sessiyani tiklab bo‘lmadi.");
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [refreshSession]);

  const request = useCallback(async (
    path,
    { method = "GET", body, authenticated = true, retry = true } = {},
  ) => {
    let result = await sendRequest(path, {
      method,
      body,
      accessToken: authenticated ? accessTokenRef.current : null,
    });

    if (result.response.status === 401 && authenticated && retry) {
      const session = await refreshSession();
      if (session?.accessToken) {
        result = await sendRequest(path, {
          method,
          body,
          accessToken: session.accessToken,
        });
      }
    }

    throwForError(result.response, result.data);
    return result.data;
  }, [refreshSession]);

  const login = useCallback(async ({ email, password, rememberMe }) => {
    const data = await request("/auth/login", {
      method: "POST",
      body: { email, password, rememberMe },
      authenticated: false,
      retry: false,
    });
    updateSession(data);
    setSessionError("");
    return data.user;
  }, [request, updateSession]);

  const register = useCallback(
    ({ name, email, password, role }) => request("/auth/register", {
      method: "POST",
      body: { name, email, password, role },
      authenticated: false,
      retry: false,
    }),
    [request],
  );

  const quickAccount = useCallback(
    async ({ name, email, password, role }) => {
      const data = await request("/auth/quick-account", {
        method: "POST",
        body: { name, email, password, role },
        authenticated: false,
        retry: false,
      });
      updateSession(data);
      setSessionError("");
      return data.user;
    },
    [request, updateSession],
  );

  const logout = useCallback(async () => {
    try {
      await request("/auth/logout", {
        method: "POST",
        authenticated: false,
        retry: false,
      });
    } finally {
      updateSession(null);
    }
  }, [request, updateSession]);

  const verifyEmail = useCallback(
    (token) => request("/auth/verify-email", {
      method: "POST",
      body: { token },
      authenticated: false,
      retry: false,
    }),
    [request],
  );

  const resendVerification = useCallback(
    (email) => request("/auth/resend-verification", {
      method: "POST",
      body: { email },
      authenticated: false,
      retry: false,
    }),
    [request],
  );

  const forgotPassword = useCallback(
    (email) => request("/auth/forgot-password", {
      method: "POST",
      body: { email },
      authenticated: false,
      retry: false,
    }),
    [request],
  );

  const resetPassword = useCallback(
    (email, code, password) => request("/auth/reset-password", {
      method: "POST",
      body: { email, code, password },
      authenticated: false,
      retry: false,
    }),
    [request],
  );

  const updateProfile = useCallback(async (name) => {
    const data = await request("/auth/profile", {
      method: "PATCH",
      body: { name },
    });
    setUser(data.user);
    return data.user;
  }, [request]);

  const updatePassword = useCallback(
    (currentPassword, newPassword) => request("/auth/password", {
      method: "PATCH",
      body: { currentPassword, newPassword },
    }),
    [request],
  );

  const value = {
    user,
    accessToken,
    isLoading,
    sessionError,
    login,
    register,
    quickAccount,
    logout,
    request,
    verifyEmail,
    resendVerification,
    forgotPassword,
    resetPassword,
    updateProfile,
    updatePassword,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

