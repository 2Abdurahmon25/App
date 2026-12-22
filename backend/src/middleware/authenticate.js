import User from "../models/User.js";
import { verifyAccessToken } from "../config/auth.js";
import { hasActiveSessionFamily } from "../services/tokenService.js";
import { sanitizeProfile } from "../services/profileSanitizers.js";
import {
  ACCENT_THEME_IDS,
  BACKGROUND_IDS,
  CERTIFICATE_THEME_IDS,
  DEFAULT_ACCENT_THEME,
  DEFAULT_BACKGROUND,
  DEFAULT_CERTIFICATE_THEME,
  DEFAULT_FRAME,
  FRAME_IDS,
} from "../config/rewardsCatalog.js";

export default async function authenticate(req, res, next) {
  const authorization = req.get("authorization") || "";
  const match = /^Bearer ([^\s]+)$/i.exec(authorization);

  if (!match) {
    return res.status(401).json({ message: "Tizimga kirish talab qilinadi." });
  }

  try {
    const payload = verifyAccessToken(match[1]);
    if (
      typeof payload !== "object" ||
      typeof payload.sub !== "string" ||
      typeof payload.sid !== "string"
    ) {
      return res.status(401).json({ message: "Kirish tokeni noto‘g‘ri yoki muddati tugagan." });
    }

    const user = await User.findById(payload.sub)
      .select("name email role emailVerified region sparksBalance sparksEarnedTotal streakCurrent streakBest dailyGoalLessons perks unlockedBadges profile");
    const activeSession = user
      ? await hasActiveSessionFamily(user.id || String(user._id), payload.sid)
      : false;
    if (
      !user ||
      !user.emailVerified ||
      !activeSession
    ) {
      return res.status(401).json({ message: "Kirish tokeni noto‘g‘ri yoki muddati tugagan." });
    }

    const rawProfile = user.profile && typeof user.profile === "object" ? user.profile : {};
    const allCosmeticIds = [...FRAME_IDS, ...BACKGROUND_IDS, ...ACCENT_THEME_IDS, ...CERTIFICATE_THEME_IDS];
    const ownedCosmetics = Array.isArray(rawProfile.ownedCosmetics)
      ? rawProfile.ownedCosmetics.filter((item) => allCosmeticIds.includes(item))
      : [];
    const perks = user.perks && typeof user.perks === "object" ? user.perks : {};
    req.user = {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role === "instructor" ? "teacher" : user.role,
      region: typeof user.region === "string" ? user.region : "",
      sparksBalance: Number(user.sparksBalance) || 0,
      sparksEarnedTotal: Number(user.sparksEarnedTotal) || 0,
      streakCurrent: Number(user.streakCurrent) || 0,
      streakBest: Number(user.streakBest) || 0,
      dailyGoalLessons: Number(user.dailyGoalLessons) || 1,
      hintTokens: Number(perks.hintTokens) || 0,
      streakFreezes: Number(perks.streakFreezes) || 0,
      unlockedPracticePacks: Array.isArray(perks.unlockedPracticePacks) ? perks.unlockedPracticePacks : [],
      unlockedBadges: Array.isArray(user.unlockedBadges) ? user.unlockedBadges : [],
      equippedFrame: [DEFAULT_FRAME, ...FRAME_IDS].includes(rawProfile.equippedFrame)
        ? rawProfile.equippedFrame
        : DEFAULT_FRAME,
      equippedBackground: [DEFAULT_BACKGROUND, ...BACKGROUND_IDS].includes(rawProfile.equippedBackground)
        ? rawProfile.equippedBackground
        : DEFAULT_BACKGROUND,
      equippedAccentTheme: ACCENT_THEME_IDS.includes(rawProfile.equippedAccentTheme)
        ? rawProfile.equippedAccentTheme
        : DEFAULT_ACCENT_THEME,
      equippedCertificateTheme: CERTIFICATE_THEME_IDS.includes(rawProfile.equippedCertificateTheme)
        ? rawProfile.equippedCertificateTheme
        : DEFAULT_CERTIFICATE_THEME,
      ownedCosmetics: [...new Set(ownedCosmetics)],
      profile: sanitizeProfile(user.profile),
    };
    req.sessionFamilyId = payload.sid;

    return next();
  } catch (error) {
    if (error?.name === "JsonWebTokenError" || error?.name === "TokenExpiredError") {
      return res.status(401).json({ message: "Kirish tokeni noto‘g‘ri yoki muddati tugagan." });
    }

    return next(error);
  }
}

export async function optionalAuthenticate(req, res, next) {
  const authorization = req.get("authorization") || "";
  const match = /^Bearer ([^\s]+)$/i.exec(authorization);

  if (!match) {
    return next();
  }

  try {
    const payload = verifyAccessToken(match[1]);
    if (
      typeof payload === "object" &&
      typeof payload.sub === "string" &&
      typeof payload.sid === "string"
    ) {
      const user = await User.findById(payload.sub)
        .select("name email role emailVerified");
      const activeSession = user
        ? await hasActiveSessionFamily(user.id || String(user._id), payload.sid)
        : false;
      if (user && user.emailVerified && activeSession) {
        req.user = {
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role === "instructor" ? "teacher" : user.role,
        };
      }
    }
  } catch {
    // Ignore invalid optional token
  }

  return next();
}
