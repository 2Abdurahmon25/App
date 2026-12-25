import mongoose from "mongoose";
import Enrollment from "../models/Enrollment.js";
import { CourseReview, LessonBookmark } from "../models/Learning.js";
import SparkTransaction from "../models/SparkTransaction.js";
import User from "../models/User.js";
import { ensureQuizAttemptIndexes } from "../services/quizAttemptIndexes.js";

let transactionsSupported = false;

export function isTransactionsSupported() {
  return transactionsSupported;
}

export function getDatabaseHealth() {
  const connected = mongoose.connection.readyState === 1;
  return {
    ok: connected,
    database: connected ? "connected" : "disconnected",
    transactionsSupported: connected ? transactionsSupported : false,
  };
}

export async function detectTransactionSupport() {
  try {
    const admin = mongoose.connection.db.admin();
    const info = await admin.command({ hello: 1 });
    transactionsSupported = Boolean(info?.setName || info?.msg === "isdbgrid");
  } catch {
    transactionsSupported = false;
  }

  if (!transactionsSupported) {
    console.warn(
      "[db] Warning: MongoDB is running in standalone mode without a replica set. Multi-document transactions are disabled. Configure a single-node replica set (e.g. rs.initiate()) for full transactional safety.",
    );
  }
  return transactionsSupported;
}

export default async function connectDB() {
  const mongoUri = process.env.MONGO_URI?.trim();

  if (!mongoUri) {
    throw new Error("MONGO_URI is required to connect to MongoDB.");
  }

  // Note: user-supplied Mongo operator keys ($ / .) are rejected by rejectUnsafeMongoKeys middleware.
  // Do not enable sanitizeFilter globally because internal queries use $ne, $gt, $in, etc.

  await mongoose.connect(mongoUri, {
    serverSelectionTimeoutMS: 10000,
  });

  // Verify all required Mongoose indexes on startup.
  await Promise.all([
    User.init(),
    Enrollment.init(),
    LessonBookmark.init(),
    CourseReview.init(),
    SparkTransaction.init(),
    ensureQuizAttemptIndexes(),
  ]);

  // Auto-expire stale shared rate-limit counters.
  await mongoose.connection.db
    .collection("ratelimits")
    .createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 });

  await detectTransactionSupport();
  console.log("Connected to MongoDB successfully!");
}
