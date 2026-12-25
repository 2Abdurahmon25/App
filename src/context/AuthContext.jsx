import { useCallback, useEffect, useRef, useState } from "react";
import AuthContext from "./authContext.js";
import { ApiError, sendApiRequest } from "../api/client.js";

function getCsrfToken() {
  if (typeof document === "undefined") return "";
  const match = document.cookie.match(/(?:^|;\s*)academia_csrf=([^;]+)/);
  return match ? decodeURIComponent(match[1]) : "";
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
  const csrfTokenRef = useRef("");
  const refreshPromiseRef = useRef(null);

  const captureCsrfToken = useCallback((response) => {
    const headerToken = response?.headers?.get?.("X-CSRF-Token");
    if (headerToken) {
      csrfTokenRef.current = headerToken;
    }
  }, []);

  const getActiveCsrfToken = useCallback(
    () => csrfTokenRef.current || getCsrfToken(),
    [],
  );

  const updateSession = useCallback((session) => {
    accessTokenRef.current = session?.accessToken || null;
    if (!session) {
      csrfTokenRef.current = "";
    }
    setAccessToken(accessTokenRef.current);
    setUser(session?.user || null);
  }, []);

  const refreshSession = useCallback(() => {
    if (!refreshPromiseRef.current) {
      refreshPromiseRef.current = sendApiRequest("/auth/refresh", {
        method: "POST",
        csrfToken: getActiveCsrfToken(),
      })
        .then(({ response, data }) => {
          captureCsrfToken(response);
          if (response.status === 401 || response.status === 403) {
            setSessionError("");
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
  }, [captureCsrfToken, getActiveCsrfToken, updateSession]);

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
    { method = "GET", body, authenticated = true, retry = true, signal } = {},
  ) => {
    let result = await sendApiRequest(path, {
      method,
      body,
      accessToken: authenticated ? accessTokenRef.current : null,
      signal,
    });
    captureCsrfToken(result.response);

    if (result.response.status === 401 && authenticated && retry) {
      const session = await refreshSession();
      if (session?.accessToken) {
        result = await sendApiRequest(path, {
          method,
          body,
          accessToken: session.accessToken,
          signal,
        });
        captureCsrfToken(result.response);
      }
    }

    throwForError(result.response, result.data);
    return result.data;
  }, [captureCsrfToken, refreshSession]);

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
      await sendApiRequest("/auth/logout", {
        method: "POST",
        csrfToken: getCsrfToken(),
      });
    } finally {
      updateSession(null);
    }
  }, [updateSession]);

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

  const updateProfile = useCallback(async (updates) => {
    const body = typeof updates === "string" ? { name: updates } : (updates || {});
    const data = await request("/auth/profile", {
      method: "PATCH",
      body,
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

