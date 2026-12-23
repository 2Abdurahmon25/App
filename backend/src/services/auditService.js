import mongoose from "mongoose";
import AuditLog from "../models/AuditLog.js";

const SENSITIVE_KEYS = new Set([
  "password",
  "token",
  "accesstoken",
  "refreshtoken",
  "secret",
  "authorization",
  "cookie",
]);

function sanitizeMetadata(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return {};
  }
  const clean = {};
  for (const [key, value] of Object.entries(input)) {
    if (SENSITIVE_KEYS.has(key.toLowerCase())) {
      continue;
    }
    clean[key] = value;
  }
  return clean;
}

/**
 * Record an important system or permission-sensitive action.
 * Never throws to avoid breaking primary request flows if logging fails.
 */
export async function recordAuditLog({
  actor,
  actorRole,
  action,
  targetType,
  targetId = "",
  metadata = {},
  ipAddress = "",
}) {
  try {
    if (!actor || !action || !targetType) return null;
    if (mongoose.connection.readyState !== 1) return null;
    return await AuditLog.create({
      actor,
      actorRole: actorRole || "unknown",
      action,
      targetType,
      targetId: targetId ? String(targetId) : "",
      metadata: sanitizeMetadata(metadata),
      ipAddress: ipAddress || "",
    });
  } catch {
    return null;
  }
}
