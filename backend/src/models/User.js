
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

    telegramId: { type: String, select: false },
    telegramLinkCodeHash: { type: String, select: false },
    telegramLinkExpiresAt: { type: Date, select: false },
    telegramLinkAttempts: { type: Number, default: 0, select: false },
    telegramLinkLastSentAt: { type: Date, select: false },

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

    sparksBalance: {
      type: Number,
      default: 0,
      min: 0,
    },

    sparksEarnedTotal: {
      type: Number,
      default: 0,
      min: 0,
    },

    region: {
      type: String,
      trim: true,
      maxlength: 60,
      default: "",
    },

    streakCurrent: {
      type: Number,
      default: 0,
      min: 0,
    },

    streakBest: {
      type: Number,
      default: 0,
      min: 0,
    },

    lastActivityDate: {
      type: Date,
      default: null,
    },

    dailyGoalLessons: {
      type: Number,
      default: 1,
      min: 1,
      max: 10,
    },

    unlockedBadges: {
      type: [{
        key: { type: String, trim: true, maxlength: 60 },
        unlockedAt: { type: Date, default: Date.now },
      }],
      default: [],
    },

    perks: {
      hintTokens: {
        type: Number,
        default: 1,
        min: 0,
        max: 20,
      },
      streakFreezes: {
        type: Number,
        default: 0,
        min: 0,
        max: 2,
      },
      unlockedPracticePacks: {
        type: [String],
        default: [],
      },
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
      equippedFrame: {
        type: String,
        enum: ["none", "bronze", "silver", "gold", "emerald", "aurora", "obsidian"],
        default: "none",
      },
      equippedBackground: {
        type: String,
        enum: ["default", "paper", "forest", "dusk", "amber", "slate", "ocean"],
        default: "default",
      },
      equippedAccentTheme: {
        type: String,
        enum: ["forest", "dark_emerald", "midnight_indigo", "warm_paper", "ocean_slate", "amber_studio"],
        default: "forest",
      },
      equippedCertificateTheme: {
        type: String,
        enum: ["classic", "emerald_foil", "midnight_gold", "minimal_ivory"],
        default: "classic",
      },
      ownedCosmetics: {
        type: [String],
        default: [],
      },
    },
  },
  {
    timestamps: true,
  }
);

userSchema.index({ sparksEarnedTotal: -1, createdAt: 1 });
userSchema.index({ emailVerificationTokenHash: 1 }, { sparse: true });
userSchema.index({ passwordResetCodeHash: 1 }, { sparse: true });
userSchema.index({ telegramId: 1 }, { unique: true, sparse: true });

const User = mongoose.model("User", userSchema);

export default User;
