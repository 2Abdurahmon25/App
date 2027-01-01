import mongoose from "mongoose";
import UserActivity from "../models/UserActivity.js";

const SENSITIVE_KEYS = new Set([
  "password",
  "token",
  "accesstoken",
  "refreshtoken",
  "secret",
  "authorization",
  "cookie",
  "otp",
  "code",
]);

export function sanitizeActivityMetadata(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return {};
  }
  const clean = {};
  for (const [key, value] of Object.entries(input)) {
    if (SENSITIVE_KEYS.has(key.toLowerCase())) {
      continue;
    }
    if (value && typeof value === "object" && !Array.isArray(value)) {
      clean[key] = sanitizeActivityMetadata(value);
    } else {
      clean[key] = value;
    }
  }
  return clean;
}

/**
 * Record a user activity event without throwing so logging never breaks requests.
 */
export async function logUserActivity({
  user,
  userRole = "unknown",
  eventType,
  method = "",
  path = "",
  statusCode = null,
  durationMs = null,
  metadata = {},
  ipAddress = "",
  userAgent = "",
}) {
  try {
    if (!user || !eventType) return null;
    if (mongoose.connection.readyState !== 1) return null;

    return await UserActivity.create({
      user,
      userRole: String(userRole || "unknown").slice(0, 60),
      eventType: String(eventType).trim().slice(0, 120),
      method: method ? String(method).toUpperCase().slice(0, 16) : "",
      path: path ? String(path).slice(0, 255) : "",
      statusCode: Number.isFinite(statusCode) ? statusCode : null,
      durationMs: Number.isFinite(durationMs) ? Math.max(0, Math.round(durationMs)) : null,
      metadata: sanitizeActivityMetadata(metadata),
      ipAddress: ipAddress ? String(ipAddress).slice(0, 100) : "",
      userAgent: userAgent ? String(userAgent).slice(0, 300) : "",
    });
  } catch {
    return null;
  }
}

/**
 * Fetch paginated user activity records.
 */
export async function getUserActivities({
  userId = "",
  eventType = "",
  page = 1,
  limit = 20,
} = {}) {
  const safePage = Math.max(1, Number.parseInt(page, 10) || 1);
  const safeLimit = Math.min(100, Math.max(1, Number.parseInt(limit, 10) || 20));
  const filter = {};

  if (userId && mongoose.isValidObjectId(userId)) {
    filter.user = userId;
  }
  if (eventType && typeof eventType === "string") {
    filter.eventType = eventType.trim();
  }

  const [items, total] = await Promise.all([
    UserActivity.find(filter)
      .sort({ createdAt: -1 })
      .skip((safePage - 1) * safeLimit)
      .limit(safeLimit)
      .lean(),
    UserActivity.countDocuments(filter),
  ]);

  return {
    items,
    total,
    page: safePage,
    limit: safeLimit,
    totalPages: Math.max(1, Math.ceil(total / safeLimit)),
  };
}
