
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

    passwordResetExpiresAt: {
      type: Date,
      select: false,
    },

    passwordResetSentAt: {
      type: Date,
      select: false,
    },

    passwordResetAttempts: {
      type: Number,
      default: 0,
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

    profile: {
      avatarColor: {
        type: String,
        enum: ["forest", "ocean", "violet", "amber", "rose", "slate"],
        default: "forest",
      },
      avatarIcon: {
        type: String,
        enum: ["", "🎓", "📚", "♟️", "💡", "🚀", "🌱", "🎨", "🏆"],
        default: "",
      },
      bio: {
        type: String,
        trim: true,
        maxlength: 240,
        default: "",
      },
      theme: {
        type: String,
        enum: ["light", "dark"],
        default: "light",
      },
      language: {
        type: String,
        enum: ["uz", "ru", "en"],
        default: "uz",
      },
    },
  },
  {
    timestamps: true,
  }
);

userSchema.index({ emailVerificationTokenHash: 1 }, { sparse: true });
userSchema.index({ passwordResetCodeHash: 1 }, { sparse: true });

const User = mongoose.model("User", userSchema);

export default User;
