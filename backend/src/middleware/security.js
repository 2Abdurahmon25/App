import rateLimit from "express-rate-limit";
import { MongoRateLimitStore } from "../services/mongoRateLimitStore.js";

function isTestEnvironment() {
  return process.env.NODE_ENV === "test";
}

function limiterOptions(prefix, windowMs, limit, message) {
  return {
    windowMs,
    limit: isTestEnvironment() ? 100_000 : limit,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    store: new MongoRateLimitStore(prefix),
    message: { message },
  };
}

export const apiLimiter = rateLimit(
  limiterOptions(
    "api",
    15 * 60 * 1000,
    600,
    "So‘rovlar soni juda ko‘p. Birozdan keyin qayta urinib ko‘ring.",
  ),
);

const writeOnlyLimiter = rateLimit(
  limiterOptions(
    "write",
    15 * 60 * 1000,
    120,
    "O‘zgartirish so‘rovlari soni juda ko‘p. Birozdan keyin qayta urinib ko‘ring.",
  ),
);

export function writeLimiter(req, res, next) {
  if (req.method === "GET" || req.method === "HEAD" || req.method === "OPTIONS") {
    return next();
  }
  return writeOnlyLimiter(req, res, next);
}

function hasUnsafeMongoKey(value) {
  if (value === null || typeof value !== "object") {
    return false;
  }
  if (Array.isArray(value)) {
    return value.some(hasUnsafeMongoKey);
  }
  for (const key of Object.keys(value)) {
    if (key.startsWith("$") || key.includes(".")) {
      return true;
    }
    if (hasUnsafeMongoKey(value[key])) {
      return true;
    }
  }
  return false;
}

export function rejectUnsafeMongoKeys(req, res, next) {
  if (hasUnsafeMongoKey(req.body) || hasUnsafeMongoKey(req.query) || hasUnsafeMongoKey(req.params)) {
    return res.status(400).json({
      message: "So‘rovda ruxsat etilmagan maydon nomlari bor.",
    });
  }
  return next();
}
