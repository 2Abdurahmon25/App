
import mongoose from "mongoose";

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 80,
    },

    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },

    emailVerified: {
      type: Boolean,
      default: false,
    },

    emailVerificationCodeHash: {
      type: String,
      select: false,
    },

    emailVerificationTokenHash: {
      type: String,
      select: false,
    },

    emailVerificationExpiresAt: {
      type: Date,
      select: false,
    },

    emailVerificationAttempts: {
      type: Number,
      default: 0,
      select: false,
    },

    lastVerificationEmailSentAt: {
      type: Date,
      select: false,
    },

    passwordResetCodeHash: {
      type: String,
      select: false,
    },

    passwordResetTokenHash: {
      type: String,
      select: false,
    },

    passwordResetExpiresAt: {
      type: Date,
      select: false,
    },

    passwordResetAttempts: {
      type: Number,
      default: 0,
      select: false,
    },

    refreshTokens: {
      type: [
        {
          tokenHash: { type: String, required: true },
          familyId: { type: String, required: true },
          expiresAt: { type: Date, required: true },
          rememberMe: { type: Boolean, default: false },
          revokedAt: { type: Date, default: null },
          createdAt: { type: Date, default: Date.now },
        },
      ],
      default: [],
      select: false,
    },

    password: {
      type: String,
      required: true,
      select: false,
    },

    role: {
      type: String,
      enum: ["student", "teacher", "admin", "instructor"],
      default: "student",
    },
  },
  {
    timestamps: true,
  }
);

userSchema.index({ emailVerificationTokenHash: 1 }, { sparse: true });
userSchema.index({ passwordResetCodeHash: 1 }, { sparse: true });
userSchema.index({ "refreshTokens.tokenHash": 1 });

const User = mongoose.model("User", userSchema);

export default User;
