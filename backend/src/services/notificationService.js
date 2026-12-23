import mongoose from "mongoose";
import Notification from "../models/Notification.js";

/**
 * Create a notification for a single user.
 * Skips DB write if Mongoose is not connected (e.g. unit tests).
 */
export async function createNotification({
  recipient,
  type = "system",
  title,
  message,
  link = "",
  metadata = {},
}) {
  try {
    if (!recipient || !title || !message) return null;
    if (mongoose.connection.readyState !== 1) return null;
    return await Notification.create({
      recipient,
      type,
      title,
      message,
      link,
      metadata,
    });
  } catch {
    return null;
  }
}

/**
 * Broadcast a notification to multiple recipients.
 */
export async function broadcastNotification(recipients, payload) {
  try {
    if (!Array.isArray(recipients) || recipients.length === 0) return [];
    if (mongoose.connection.readyState !== 1) return [];
    const docs = recipients.map((recipient) => ({
      recipient,
      type: payload.type || "system",
      title: payload.title,
      message: payload.message,
      link: payload.link || "",
      metadata: payload.metadata || {},
    }));
    return await Notification.insertMany(docs, { ordered: false });
  } catch {
    return [];
  }
}
