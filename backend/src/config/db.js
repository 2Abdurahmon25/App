import mongoose from "mongoose";
import User from "../models/User.js";

export default async function connectDB() {
  const mongoUri = process.env.MONGO_URI?.trim();

  if (!mongoUri) {
    throw new Error(
      "MONGO_URI is required to connect to MongoDB."
    );
  }

  await mongoose.connect(mongoUri, {
    serverSelectionTimeoutMS: 10000,
  });

  // Wait for model indexes, including the unique email index.
  await User.init();

  console.log("Connected to MongoDB successfully!");
}
