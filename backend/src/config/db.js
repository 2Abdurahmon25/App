import mongoose from "mongoose";
import User from "../models/User.js";
import { ensureQuizAttemptIndexes } from "../services/quizAttemptIndexes.js";

export default async function connectDB() {
  const mongoUri = process.env.MONGO_URI?.trim();

  if (!mongoUri) {
    throw new Error("MONGO_URI is required to connect to MongoDB.");
  }

  mongoose.set("sanitizeFilter", true);

  await mongoose.connect(mongoUri, {
    serverSelectionTimeoutMS: 10000,
  });

  // Wait for model indexes, including the unique email index.
  await User.init();
  await ensureQuizAttemptIndexes();
  // Auto-expire stale shared rate-limit counters.
  await mongoose.connection.db
    .collection("ratelimits")
    .createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 });

  console.log("Connected to MongoDB successfully!");
}
