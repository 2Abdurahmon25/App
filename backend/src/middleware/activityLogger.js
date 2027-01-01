import { logUserActivity } from "../services/activityLoggerService.js";

const IGNORED_PATH_PREFIXES = ["/api/health", "/api/docs", "/api/activity"];

function shouldSkipLogging(path) {
  return IGNORED_PATH_PREFIXES.some((prefix) => path.startsWith(prefix));
}

/**
 * Middleware that automatically records authenticated user API requests
 * after the response finishes.
 */
export default function activityLogger(req, res, next) {
  const startedAt = Date.now();
  const cleanPath = (req.originalUrl || req.url || "").split("?")[0];

  if (shouldSkipLogging(cleanPath)) {
    return next();
  }

  res.on("finish", () => {
    const userId = req.user?.id || req.user?._id;
    if (!userId) {
      return;
    }

    logUserActivity({
      user: userId,
      userRole: req.user?.role || "unknown",
      eventType: "api.request",
      method: req.method,
      path: cleanPath,
      statusCode: res.statusCode,
      durationMs: Date.now() - startedAt,
      ipAddress: req.ip || "",
      userAgent: req.get?.("user-agent") || "",
    });
  });

  return next();
}
