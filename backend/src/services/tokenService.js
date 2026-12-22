import crypto from "node:crypto";
import RefreshSession from "../models/RefreshSession.js";
import {
  getPasswordResetHmacSecret,
  getRefreshCookieSameSite,
  getRefreshTokenLifetimeMs,
} from "../config/auth.js";

export const REFRESH_COOKIE_NAME = "academia_refresh";
export const CSRF_COOKIE_NAME = "academia_csrf";
const SHORT_SESSION_LIFETIME_MS = 24 * 60 * 60 * 1000;

export function hashToken(token) {
  return crypto.createHash("sha256").update(token).digest("hex");
}

export function hashPasswordResetCode(code) {
  return crypto
    .createHmac("sha256", getPasswordResetHmacSecret())
    .update(String(code))
    .digest("hex");
}

export function getRefreshCookieOptions(rememberMe = false) {
  const isProduction = process.env.NODE_ENV === "production";
  const sameSite = getRefreshCookieSameSite();
  const options = {
    httpOnly: true,
    secure: isProduction || sameSite === "none",
    sameSite,
    path: "/api/auth",
  };

  if (rememberMe) {
    options.maxAge = getRefreshTokenLifetimeMs();
  }

  return options;
}

// Double-submit CSRF token for split-origin (SameSite=None) deployments.
// It must be readable by the SPA, so it is not HttpOnly and uses the root path.
export function getCsrfCookieOptions() {
  const isProduction = process.env.NODE_ENV === "production";
  const sameSite = getRefreshCookieSameSite();
  return {
    httpOnly: false,
    secure: isProduction || sameSite === "none",
    sameSite,
    path: "/",
  };
}

export function createCsrfToken() {
  return crypto.randomBytes(32).toString("base64url");
}

export function getSessionExpiryDate(rememberMe = false) {
  const lifetimeMs = rememberMe
    ? getRefreshTokenLifetimeMs()
    : SHORT_SESSION_LIFETIME_MS;
  return new Date(Date.now() + lifetimeMs);
}

export async function createRefreshSession({
  userId,
  familyId = crypto.randomUUID(),
  rememberMe = false,
}) {
  // Keep the established 43-character base64url format expected by
  // tokenHasValidFormat() in authController.
  const refreshToken = crypto.randomBytes(32).toString("base64url");
  const tokenHash = hashToken(refreshToken);
  const expiresAt = getSessionExpiryDate(rememberMe);

  await RefreshSession.create({
    user: userId,
    tokenHash,
    familyId,
    rememberMe: Boolean(rememberMe),
    expiresAt,
    revokedAt: null,
  });

  return { refreshToken, tokenHash, familyId, expiresAt };
}

export async function revokeSessionFamily(userId, familyId) {
  await RefreshSession.updateMany(
    { user: userId, familyId, revokedAt: null },
    { $set: { revokedAt: new Date() } },
  );
}

export async function revokeAllUserSessions(userId, { exceptFamilyId } = {}) {
  const filter = { user: userId, revokedAt: null };
  if (exceptFamilyId) {
    filter.familyId = { $ne: exceptFamilyId };
  }
  await RefreshSession.updateMany(filter, { $set: { revokedAt: new Date() } });
}

export async function hasActiveSessionFamily(userId, familyId) {
  if (!userId || !familyId) {
    return false;
  }
  const session = await RefreshSession.findOne({
    user: userId,
    familyId,
    revokedAt: null,
    expiresAt: { $gt: new Date() },
  })
    .select("_id")
    .lean();

  return Boolean(session);
}
