import mongoose from "mongoose";

const telegramLinkTokenSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    tokenHash: {
      type: String,
      required: true,
      unique: true,
    },
    expiresAt: {
      type: Date,
      required: true,
    },
    used: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
  },
);

telegramLinkTokenSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
telegramLinkTokenSchema.index({ user: 1, used: 1 });

const TelegramLinkToken = mongoose.model("TelegramLinkToken", telegramLinkTokenSchema);

export default TelegramLinkToken;
