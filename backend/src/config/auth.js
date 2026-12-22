import jwt from "jsonwebtoken";

const jwtIssuer = "academia-api";
const jwtAudience = "academia-web";

function positiveIntegerEnv(name, fallback, maximum) {
  const rawValue = process.env[name];
  if (rawValue === undefined || rawValue === "") {
    return fallback;
  }

  const value = Number(rawValue);
  if (!Number.isInteger(value) || value < 1 || value > maximum) {
    throw new Error(`${name} must be an integer between 1 and ${maximum}.`);
  }

  return value;
}

export function getAccessTokenSecret() {
  const secret = process.env.JWT_ACCESS_SECRET?.trim();
  if (!secret || Buffer.byteLength(secret, "utf8") < 32) {
    throw new Error("JWT_ACCESS_SECRET must be at least 32 characters.");
  }

  return secret;
}

export function getPasswordResetHmacSecret() {
  const secret = process.env.PASSWORD_RESET_HMAC_SECRET?.trim();
  if (secret && Buffer.byteLength(secret, "utf8") >= 32) {
    return secret;
  }
  if (process.env.NODE_ENV === "production") {
    throw new Error(
      "PASSWORD_RESET_HMAC_SECRET must be at least 32 characters in production.",
    );
  }
  return secret || "dev-only-password-reset-hmac-secret-change-in-production";
}

export function getAccessTokenExpiry() {
  const expiry = process.env.JWT_ACCESS_EXPIRES_IN?.trim() || "15m";
  const match = /^([1-9]\d*)(s|m|h)$/i.exec(expiry);
  if (!match) {
    throw new Error(
      "JWT_ACCESS_EXPIRES_IN must use seconds, minutes, or hours (for example, 15m).",
    );
  }

  const multiplier = { s: 1000, m: 60_000, h: 3_600_000 }[
    match[2].toLowerCase()
  ];
  if (Number(match[1]) * multiplier > 60 * 60 * 1000) {
    throw new Error("JWT_ACCESS_EXPIRES_IN cannot exceed one hour.");
  }

  return expiry;
}

export function getRefreshTokenLifetimeMs() {
  const days = positiveIntegerEnv("REFRESH_TOKEN_DAYS", 30, 90);
  return days * 24 * 60 * 60 * 1000;
}

export function getVerificationTokenLifetimeMs() {
  const hours = positiveIntegerEnv("EMAIL_VERIFICATION_TOKEN_HOURS", 24, 168);
  return hours * 60 * 60 * 1000;
}

export function getPasswordResetTokenLifetimeMs() {
  const minutes = positiveIntegerEnv("PASSWORD_RESET_TOKEN_MINUTES", 30, 120);
  return minutes * 60 * 1000;
}

export function signAccessToken(user, familyId) {
  return jwt.sign(
    {
      role: user.role === "instructor" ? "teacher" : user.role,
      sid: familyId,
    },
    getAccessTokenSecret(),
    {
      algorithm: "HS256",
      audience: jwtAudience,
      expiresIn: getAccessTokenExpiry(),
      issuer: jwtIssuer,
      subject: user.id || String(user._id),
    },
  );
}

export function verifyAccessToken(token) {
  return jwt.verify(token, getAccessTokenSecret(), {
    algorithms: ["HS256"],
    audience: jwtAudience,
    issuer: jwtIssuer,
  });
}

export function getAllowedFrontendOrigins() {
  const rawValue = process.env.FRONTEND_ORIGIN?.trim();
  if (!rawValue) {
    if (process.env.NODE_ENV === "production") {
      throw new Error("FRONTEND_ORIGIN is required in production.");
    }
    return ["http://localhost:5173"];
  }

  const origins = rawValue
    .split(",")
    .map((entry) => entry.trim())
    .filter(Boolean)
    .map((entry) => {
      const parsed = new URL(entry);
      if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
        throw new Error(
          "FRONTEND_ORIGIN entries must use http:// or https://.",
        );
      }
      return parsed.origin;
    });

  if (!origins.length) {
    throw new Error("FRONTEND_ORIGIN must include at least one valid origin.");
  }

  return [...new Set(origins)];
}

export function getRefreshCookieSameSite() {
  const value = process.env.COOKIE_SAME_SITE?.trim().toLowerCase() || "lax";
  if (!["lax", "strict", "none"].includes(value)) {
    throw new Error("COOKIE_SAME_SITE must be 'lax', 'strict', or 'none'.");
  }
  return value;
}

export function assertAuthConfiguration() {
  getAccessTokenSecret();
  getPasswordResetHmacSecret();
  getAccessTokenExpiry();
  getRefreshTokenLifetimeMs();
  getVerificationTokenLifetimeMs();
  getPasswordResetTokenLifetimeMs();
  getAllowedFrontendOrigins();
  getRefreshCookieSameSite();
}
