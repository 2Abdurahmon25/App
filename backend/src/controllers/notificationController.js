import mongoose from "mongoose";
import Notification from "../models/Notification.js";

// GET /api/notifications
export async function listMyNotifications(req, res, next) {
  try {
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 20));
    const skip = (page - 1) * limit;
    const unreadOnly = req.query.unreadOnly === "true";

    const filter = { recipient: req.user.id };
    if (unreadOnly) {
      filter.read = false;
    }

    const [notifications, total, unreadCount] = await Promise.all([
      Notification.find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      Notification.countDocuments(filter),
      Notification.countDocuments({ recipient: req.user.id, read: false }),
    ]);

    return res.status(200).json({
      notifications,
      unreadCount,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    });
  } catch (error) {
    return next(error);
  }
}

// PATCH /api/notifications/:notificationId/read
export async function markNotificationRead(req, res, next) {
  const { notificationId } = req.params;
  if (!mongoose.isObjectIdOrHexString(notificationId)) {
    return res.status(400).json({ message: "Bildirishnoma ID raqami noto‘g‘ri." });
  }

  try {
    const notification = await Notification.findOneAndUpdate(
      { _id: notificationId, recipient: req.user.id },
      { $set: { read: true, readAt: new Date() } },
      { new: true },
    ).lean();

    if (!notification) {
      return res.status(404).json({ message: "Bildirishnoma topilmadi." });
    }

    return res.status(200).json({ notification });
  } catch (error) {
    return next(error);
  }
}

// PATCH /api/notifications/read-all
export async function markAllNotificationsRead(req, res, next) {
  try {
    await Notification.updateMany(
      { recipient: req.user.id, read: false },
      { $set: { read: true, readAt: new Date() } },
    );
    return res.status(200).json({ ok: true });
  } catch (error) {
    return next(error);
  }
}
