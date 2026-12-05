import mongoose from "mongoose";
import User from "../models/User.js";

export default async function connectDB() {
  const { MONGO_URI } = process.env;

  if (!MONGO_URI) {
    throw new Error("MONGO_URI is required to connect to MongoDB.");
  }

  await mongoose.connect(MONGO_URI);
  await User.init();
  console.log("Connected to MongoDB.");
}
