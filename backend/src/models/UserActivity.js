import mongoose from "mongoose";

const userActivitySchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    userRole: {
      type: String,
      trim: true,
      default: "unknown",
    },
    eventType: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },
    method: {
      type: String,
      trim: true,
      uppercase: true,
      default: "",
    },
    path: {
      type: String,
      trim: true,
      maxlength: 255,
      default: "",
    },
    statusCode: {
      type: Number,
      default: null,
    },
    durationMs: {
      type: Number,
      default: null,
    },
    metadata: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
    ipAddress: {
      type: String,
      trim: true,
      default: "",
    },
    userAgent: {
      type: String,
      trim: true,
      maxlength: 300,
      default: "",
    },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
  },
);

userActivitySchema.index({ user: 1, createdAt: -1 });
userActivitySchema.index({ eventType: 1, createdAt: -1 });
userActivitySchema.index({ createdAt: -1 });

const UserActivity = mongoose.model("UserActivity", userActivitySchema);

export default UserActivity;
