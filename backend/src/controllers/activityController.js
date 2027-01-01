import { getUserActivities, logUserActivity } from "../services/activityLoggerService.js";

export async function recordCustomActivity(req, res) {
  const eventType = typeof req.body?.eventType === "string" ? req.body.eventType.trim() : "";
  if (!eventType || eventType.length > 120) {
    return res.status(400).json({ message: "eventType majburiy (1-120 belgi)." });
  }

  const entry = await logUserActivity({
    user: req.user.id,
    userRole: req.user.role,
    eventType,
    method: req.method,
    path: typeof req.body?.path === "string" ? req.body.path : req.originalUrl,
    metadata: req.body?.metadata,
    ipAddress: req.ip || "",
    userAgent: req.get("user-agent") || "",
  });

  if (!entry) {
    return res.status(503).json({ message: "Faoliyat jurnalini saqlab bo‘lmadi." });
  }

  return res.status(201).json(entry);
}

export async function listMyActivity(req, res, next) {
  try {
    const result = await getUserActivities({
      userId: req.user.id,
      eventType: req.query.eventType,
      page: req.query.page,
      limit: req.query.limit,
    });
    return res.json(result);
  } catch (error) {
    return next(error);
  }
}

export async function listAllActivity(req, res, next) {
  try {
    const result = await getUserActivities({
      userId: req.query.userId,
      eventType: req.query.eventType,
      page: req.query.page,
      limit: req.query.limit,
    });
    return res.json(result);
  } catch (error) {
    return next(error);
  }
}
