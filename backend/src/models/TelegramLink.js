import mongoose from "mongoose";

const telegramLinkSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      unique: true,
    },
    telegramId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    telegramUsername: {
      type: String,
      trim: true,
      default: "",
    },
    language: {
      type: String,
      enum: ["en", "uz", "ru"],
      default: "uz",
    },
    reminderPreferences: {
      dailyLearning: { type: Boolean, default: true },
      incompleteCourses: { type: Boolean, default: true },
      upcomingQuizzes: { type: Boolean, default: true },
      announcements: { type: Boolean, default: true },
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    linkedAt: {
      type: Date,
      default: Date.now,
    },
    lastActiveAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: true,
  },
);

telegramLinkSchema.index({ isActive: 1, lastActiveAt: -1 });

const TelegramLink = mongoose.model("TelegramLink", telegramLinkSchema);

export default TelegramLink;
