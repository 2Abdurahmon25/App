import bcrypt from "bcryptjs";
import {
  createHash,
  randomBytes,
  randomInt,
  randomUUID,
  timingSafeEqual,
} from "node:crypto";
import User from "../models/User.js";
import RefreshSession from "../models/RefreshSession.js";
import transporter from "../config/nodemailer.js";
import {
  getAllowedFrontendOrigins,
  getPasswordResetTokenLifetimeMs,
  getVerificationTokenLifetimeMs,
  signAccessToken,
} from "../config/auth.js";
import {
  createCsrfToken,
  createRefreshSession,
  CSRF_COOKIE_NAME,
  getCsrfCookieOptions,
  getRefreshCookieOptions,
  hashPasswordResetCode,
  hashToken as hashSessionToken,
  REFRESH_COOKIE_NAME,
  revokeAllUserSessions,
  revokeSessionFamily,
} from "../services/tokenService.js";
import { parseDailyGoalUpdate, parseProfileUpdate, parseRegionUpdate, sanitizeProfile } from "../services/profileSanitizers.js";
import {
  ACCENT_THEME_IDS,
  BACKGROUND_IDS,
  CERTIFICATE_THEME_IDS,
  DEFAULT_ACCENT_THEME,
  DEFAULT_BACKGROUND,
  DEFAULT_CERTIFICATE_THEME,
  DEFAULT_FRAME,
  FRAME_IDS,
  PRACTICE_PACK_IDS,
} from "../config/rewardsCatalog.js";

const saltRounds = 12;
const minimumPasswordLength = 8;
const maximumPasswordBytes = 72;
const verificationResendCooldownMs = 60 * 1000;
const refreshConcurrencyGraceMs = 10 * 1000;
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const verificationResponseMessage =
  "Agar bu manzil uchun tasdiqlanmagan hisob mavjud bo‘lsa, tasdiqlash xati yuboriladi.";
const passwordResetResponseMessage =
  "Agar bu manzil uchun tasdiqlangan hisob mavjud bo‘lsa, parolni tiklash kodi yuboriladi.";
const invalidPasswordResetCodeMessage =
  "Tiklash kodi noto‘g‘ri, muddati tugagan yoki urinishlar soni oshib ketgan.";
const maximumPasswordResetAttempts = 5;
const invalidCredentialsMessage =
  "Elektron pochta manzili yoki parol noto‘g‘ri.";

function isValidEmail(email) {
  return (
    typeof email === "string" &&
    email.trim().length <= 254 &&
    emailPattern.test(email.trim())
  );
}

function isValidPassword(password) {
  return (
    typeof password === "string" &&
    password.length >= minimumPasswordLength &&
    Buffer.byteLength(password, "utf8") <= maximumPasswordBytes
  );
}

function normalizeEmail(email) {
  return email.trim().toLowerCase();
}

function isRequestObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function hashToken(token) {
  return createHash("sha256").update(token).digest("hex");
}

function passwordResetCodeMatches(storedHash, code) {
  if (typeof storedHash !== "string" || !/^[\da-f]{64}$/i.test(storedHash)) {
    return false;
  }

  const expected = Buffer.from(storedHash, "hex");
  const actual = Buffer.from(hashPasswordResetCode(code), "hex");
  return timingSafeEqual(expected, actual);
}

function createToken() {
  return randomBytes(32).toString("base64url");
}

function tokenHasValidFormat(token) {
  return typeof token === "string" && /^[A-Za-z0-9_-]{43}$/.test(token);
}

function getPublicUser(user) {
  const rawProfile = user?.profile && typeof user.profile === "object" ? user.profile : {};
  const allCosmeticIds = [...FRAME_IDS, ...BACKGROUND_IDS, ...ACCENT_THEME_IDS, ...CERTIFICATE_THEME_IDS];
  const ownedCosmetics = Array.isArray(rawProfile.ownedCosmetics)
    ? rawProfile.ownedCosmetics.filter((item) => allCosmeticIds.includes(item))
    : [];
  const perks = user?.perks && typeof user.perks === "object" ? user.perks : {};
  return {
    id: user.id || String(user._id),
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
    unlockedPracticePacks: Array.isArray(perks.unlockedPracticePacks)
      ? perks.unlockedPracticePacks.filter((id) => PRACTICE_PACK_IDS.includes(id))
      : [],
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
}

function getFrontendOrigin() {
  return getAllowedFrontendOrigins()[0];
}

function emailIsConfigured() {
  return Boolean(
    process.env.EMAIL_USER?.trim() &&
    process.env.EMAIL_PASS?.replace(/\s+/g, ""),
  );
}

function emailConfigurationError() {
  return new Error(
    "Hisob xatlarini yuborish uchun EMAIL_USER va EMAIL_PASS sozlanishi kerak.",
  );
}

function verificationEmailText(name, token, reason) {
  const verificationUrl = new URL("/verify-email", getFrontendOrigin());
  verificationUrl.searchParams.set("token", token);
  const expiresInHours = getVerificationTokenLifetimeMs() / (60 * 60 * 1000);
  const requestText =
    reason === "registration"
      ? "Agar hisobni siz yaratmagan bo‘lsangiz, ushbu xatni e’tiborsiz qoldiring."
      : "Agar bu xatni siz so‘ramagan bo‘lsangiz, uni e’tiborsiz qoldiring.";

  return {
    subject: "Academia hisobingizni tasdiqlang",
    text: `Assalomu alaykum, ${name}!\n\nElektron pochta manzilingizni ushbu havola orqali tasdiqlang:\n${verificationUrl.href}\n\nHavola ${expiresInHours} soat ichida eskiradi. ${requestText}`,
  };
}

async function sendAccountEmail({ to, subject, text }) {
  if (!emailIsConfigured()) {
    throw emailConfigurationError();
  }

  try {
    const info = await transporter.sendMail({
      from: process.env.EMAIL_USER.trim(),
      to,
      subject,
      text,
    });

    const recipientAccepted =
      Array.isArray(info.accepted) &&
      info.accepted.some(
        (address) =>
          typeof address === "string" &&
          address.toLowerCase() === to.toLowerCase(),
      );
    if (!recipientAccepted) {
      console.error("Account email recipient was not accepted:", {
        responseCode: info.responseCode,
        acceptedRecipients: Array.isArray(info.accepted)
          ? info.accepted.length
          : 0,
        rejectedRecipients: Array.isArray(info.rejected)
          ? info.rejected.length
          : 0,
      });
      return false;
    }

    return true;
  } catch (error) {
    console.error("Account email delivery failed:", {
      code: error?.code,
      responseCode: error?.responseCode,
      command: error?.command,
    });
    return false;
  }
}

function setRefreshCookies(res, refreshToken, rememberMe) {
  const csrfToken = createCsrfToken();
  res.cookie(REFRESH_COOKIE_NAME, refreshToken, getRefreshCookieOptions(rememberMe));
  res.cookie(CSRF_COOKIE_NAME, csrfToken, getCsrfCookieOptions());
  res.setHeader("X-CSRF-Token", csrfToken);
  return csrfToken;
}

function clearRefreshCookie(res) {
  const options = getRefreshCookieOptions(false);
  delete options.maxAge;
  res.clearCookie(REFRESH_COOKIE_NAME, options);
  res.clearCookie(CSRF_COOKIE_NAME, getCsrfCookieOptions());
}

function getVerificationFields() {
  return "+emailVerificationTokenHash +emailVerificationExpiresAt +lastVerificationEmailSentAt";
}

// POST /api/auth/register
export async function register(req, res, next) {
  const body = req.body;
  if (!isRequestObject(body)) {
    return res.status(400).json({ message: "JSON obyekti talab qilinadi." });
  }

  const { name, email, password, role } = body;
  if (
    typeof name !== "string" ||
    !name.trim() ||
    name.trim().length > 80 ||
    !isValidEmail(email) ||
    typeof password !== "string"
  ) {
    return res.status(400).json({
      message:
        "Iltimos, to‘g‘ri ism, elektron pochta manzili va parol kiriting.",
    });
  }

  if (role !== undefined && role !== "student") {
    return res.status(400).json({
      message:
        "Ommaviy ro‘yxatdan o‘tish faqat 'student' roli uchun ruxsat etilgan.",
    });
  }

  if (!isValidPassword(password)) {
    return res.status(400).json({
      message:
        "Parol kamida 8 ta belgidan iborat bo‘lishi va UTF-8 formatida 72 baytdan oshmasligi kerak.",
    });
  }

  if (!emailIsConfigured()) {
    return res.status(503).json({
      message:
        "Elektron pochta xizmati sozlanmagan. Yordam xizmatiga murojaat qiling.",
    });
  }

  const normalizedEmail = normalizeEmail(email);
  const normalizedName = name.trim();

  try {
    const existingUser = await User.findOne({ email: normalizedEmail });
    if (existingUser) {
      return res.status(202).json({
        message: verificationResponseMessage,
      });
    }

    const token = createToken();
    const tokenHash = hashToken(token);
    const expiresAt = new Date(Date.now() + getVerificationTokenLifetimeMs());
    const user = await User.create({
      name: normalizedName,
      email: normalizedEmail,
      password: await bcrypt.hash(password, saltRounds),
      role: "student",
      emailVerified: false,
      emailVerificationTokenHash: tokenHash,
      emailVerificationExpiresAt: expiresAt,
      lastVerificationEmailSentAt: new Date(),
    });

    const verificationEmail = verificationEmailText(
      normalizedName,
      token,
      "registration",
    );
    const sent = await sendAccountEmail({
      to: normalizedEmail,
      ...verificationEmail,
    });

    if (!sent) {
      await User.updateOne(
        { _id: user._id, emailVerificationTokenHash: tokenHash },
        {
          $unset: {
            emailVerificationTokenHash: "",
            emailVerificationExpiresAt: "",
            lastVerificationEmailSentAt: "",
          },
        },
      );
      return res.status(201).json({
        message:
          "Hisobingiz yaratildi, ammo tasdiqlash xatini yuborib bo‘lmadi. Yangi xat so‘rang.",
        emailSent: false,
        user: getPublicUser(user),
      });
    }

    return res.status(201).json({
      message:
        "Ro‘yxatdan o‘tish muvaffaqiyatli yakunlandi. Tasdiqlash havolasi elektron pochtangizga yuborildi.",
      emailSent: true,
      user: getPublicUser(user),
    });
  } catch (error) {
    if (error?.code === 11000) {
      return res
        .status(409)
        .json({
          message: "Bu elektron pochta manzili bilan hisob allaqachon mavjud.",
        });
    }
    return next(error);
  }
}

// POST /api/auth/verify-email
export async function verifyEmail(req, res, next) {
  const { token } = req.body || {};
  if (!tokenHasValidFormat(token)) {
    return res
      .status(400)
      .json({ message: "Yaroqli tasdiqlash tokeni talab qilinadi." });
  }

  const tokenHash = hashToken(token);

  try {
    const user = await User.findOne({
      emailVerificationTokenHash: tokenHash,
    }).select(getVerificationFields());

    if (!user) {
      return res
        .status(400)
        .json({
          message: "Tasdiqlash havolasi noto‘g‘ri yoki uning muddati tugagan.",
        });
    }

    if (user.emailVerified) {
      return res.status(200).json({
        message: "Bu elektron pochta manzili avvaldan tasdiqlangan.",
        email: user.email,
      });
    }

    if (
      !user.emailVerificationExpiresAt ||
      user.emailVerificationExpiresAt.getTime() <= Date.now()
    ) {
      await User.updateOne(
        {
          _id: user._id,
          emailVerificationTokenHash: tokenHash,
          emailVerified: false,
        },
        {
          $unset: {
            emailVerificationTokenHash: "",
            emailVerificationExpiresAt: "",
          },
        },
      );
      return res
        .status(400)
        .json({
          message: "Tasdiqlash havolasi noto‘g‘ri yoki uning muddati tugagan.",
        });
    }

    const result = await User.updateOne(
      {
        _id: user._id,
        emailVerified: false,
        emailVerificationTokenHash: tokenHash,
        emailVerificationExpiresAt: { $gt: new Date() },
      },
      {
        $set: { emailVerified: true },
        $unset: {
          emailVerificationExpiresAt: "",
          lastVerificationEmailSentAt: "",
          emailVerificationCodeHash: "",
          emailVerificationAttempts: "",
        },
      },
    );

    if (result.modifiedCount !== 1) {
      const verifiedUser = await User.findOne({
        _id: user._id,
        emailVerified: true,
        emailVerificationTokenHash: tokenHash,
      });
      if (verifiedUser) {
        return res.status(200).json({
          message: "Bu elektron pochta manzili avvaldan tasdiqlangan.",
          email: user.email,
        });
      }

      return res
        .status(400)
        .json({
          message: "Tasdiqlash havolasi noto‘g‘ri yoki uning muddati tugagan.",
        });
    }

    return res.status(200).json({
      message: "Elektron pochta manzili muvaffaqiyatli tasdiqlandi.",
      email: user.email,
    });
  } catch (error) {
    return next(error);
  }
}

// POST /api/auth/resend-verification
export async function resendVerificationEmail(req, res, next) {
  const { email } = req.body || {};
  if (!isValidEmail(email)) {
    return res
      .status(400)
      .json({ message: "Yaroqli elektron pochta manzili talab qilinadi." });
  }

  if (!emailIsConfigured()) {
    return res
      .status(503)
      .json({
        message:
          "Elektron pochta xizmati sozlanmagan. Yordam xizmatiga murojaat qiling.",
      });
  }

  try {
    const user = await User.findOne({
      email: normalizeEmail(email),
      emailVerified: false,
    }).select(getVerificationFields());

    if (!user) {
      return res.status(200).json({ message: verificationResponseMessage });
    }

    const sentAt = user.lastVerificationEmailSentAt;
    if (
      sentAt &&
      sentAt.getTime() + verificationResendCooldownMs > Date.now()
    ) {
      return res.status(200).json({ message: verificationResponseMessage });
    }

    const token = createToken();
    const tokenHash = hashToken(token);
    const expiresAt = new Date(Date.now() + getVerificationTokenLifetimeMs());
    const previousState = {
      tokenHash: user.emailVerificationTokenHash,
      expiresAt: user.emailVerificationExpiresAt,
      sentAt: user.lastVerificationEmailSentAt,
    };

    const cooldownQuery = sentAt
      ? {
          lastVerificationEmailSentAt: {
            $lte: new Date(Date.now() - verificationResendCooldownMs),
          },
        }
      : {
          $or: [
            { lastVerificationEmailSentAt: { $exists: false } },
            { lastVerificationEmailSentAt: null },
          ],
        };
    const reservedUser = await User.findOneAndUpdate(
      { _id: user._id, emailVerified: false, ...cooldownQuery },
      {
        $set: {
          emailVerificationTokenHash: tokenHash,
          emailVerificationExpiresAt: expiresAt,
          lastVerificationEmailSentAt: new Date(),
        },
        $unset: {
          emailVerificationCodeHash: "",
          emailVerificationAttempts: "",
        },
      },
      { new: true },
    );

    if (!reservedUser) {
      return res.status(200).json({ message: verificationResponseMessage });
    }

    const verificationEmail = verificationEmailText(user.name, token, "resend");
    const sent = await sendAccountEmail({
      to: user.email,
      ...verificationEmail,
    });

    if (!sent) {
      const restore = {
        $unset: {},
        $set: {},
      };
      if (previousState.tokenHash) {
        restore.$set.emailVerificationTokenHash = previousState.tokenHash;
      } else {
        restore.$unset.emailVerificationTokenHash = "";
      }
      if (previousState.expiresAt) {
        restore.$set.emailVerificationExpiresAt = previousState.expiresAt;
      } else {
        restore.$unset.emailVerificationExpiresAt = "";
      }
      if (previousState.sentAt) {
        restore.$set.lastVerificationEmailSentAt = previousState.sentAt;
      } else {
        restore.$unset.lastVerificationEmailSentAt = "";
      }
      if (!Object.keys(restore.$set).length) delete restore.$set;
      if (!Object.keys(restore.$unset).length) delete restore.$unset;
      await User.updateOne(
        { _id: user._id, emailVerificationTokenHash: tokenHash },
        restore,
      );
      return res.status(503).json({
        message:
          "Tasdiqlash xatini yuborib bo‘lmadi. Keyinroq qayta urinib ko‘ring.",
      });
    }

    return res.status(200).json({ message: verificationResponseMessage });
  } catch (error) {
    return next(error);
  }
}

// POST /api/auth/quick-account (development/test helper without email verification)
export async function quickAccount(req, res, next) {
  const isDevelopmentOrTest =
    process.env.NODE_ENV === "development" || process.env.NODE_ENV === "test";
  if (!isDevelopmentOrTest || process.env.ENABLE_QUICK_ACCOUNT !== "true") {
    return res
      .status(404)
      .json({ message: "Sahifa yoki yo‘nalish topilmadi." });
  }

  const body = req.body;
  if (!isRequestObject(body)) {
    return res.status(400).json({ message: "JSON obyekti talab qilinadi." });
  }

  const { name, email, password, role = "student" } = body;
  if (
    typeof name !== "string" ||
    !name.trim() ||
    name.trim().length > 80 ||
    !isValidEmail(email) ||
    typeof password !== "string"
  ) {
    return res.status(400).json({
      message:
        "Iltimos, to‘g‘ri ism, elektron pochta manzili va parol kiriting.",
    });
  }

  if (!isValidPassword(password)) {
    return res.status(400).json({
      message:
        "Parol kamida 8 ta belgidan iborat bo‘lishi va UTF-8 formatida 72 baytdan oshmasligi kerak.",
    });
  }

  if (role !== "student" && role !== "teacher") {
    return res.status(400).json({
      message: "Rol faqat 'student' yoki 'teacher' bo‘lishi mumkin.",
    });
  }

  const normalizedEmail = normalizeEmail(email);
  const normalizedName = name.trim();

  try {
    const existingUser = await User.findOne({ email: normalizedEmail });
    if (existingUser) {
      return res.status(409).json({
        message:
          "Bu elektron pochta manzili bilan hisob allaqachon mavjud. Boshqa manzil kiriting yoki tizimga kiring.",
      });
    }

    const familyId = randomUUID();

    const user = await User.create({
      name: normalizedName,
      email: normalizedEmail,
      password: await bcrypt.hash(password, saltRounds),
      role,
      emailVerified: true,
    });

    const { refreshToken } = await createRefreshSession({
      userId: user._id,
      familyId,
      rememberMe: true,
    });

    setRefreshCookies(res, refreshToken, true);
    return res.status(201).json({
      accessToken: signAccessToken(user, familyId),
      user: getPublicUser(user),
    });
  } catch (error) {
    if (error?.code === 11000) {
      return res.status(409).json({
        message:
          "Bu elektron pochta manzili bilan hisob allaqachon mavjud. Boshqa manzil kiriting yoki tizimga kiring.",
      });
    }
    return next(error);
  }
}

// POST /api/auth/login
export async function login(req, res, next) {
  const body = req.body;
  if (
    !isRequestObject(body) ||
    !isValidEmail(body.email) ||
    typeof body.password !== "string" ||
    body.password.length === 0 ||
    Buffer.byteLength(body.password, "utf8") > maximumPasswordBytes
  ) {
    return res
      .status(400)
      .json({
        message: "Yaroqli elektron pochta manzili va parol talab qilinadi.",
      });
  }
  const rememberMe = body.rememberMe !== false;

  try {
    const user = await User.findOne({
      email: normalizeEmail(body.email),
    }).select("+password");
    const passwordMatches =
      user && (await bcrypt.compare(body.password, user.password));

    if (!passwordMatches) {
      return res.status(401).json({ message: invalidCredentialsMessage });
    }

    if (!user.emailVerified) {
      return res.status(403).json({
        message:
          "Tizimga kirishdan oldin elektron pochta manzilingizni tasdiqlang.",
        code: "EMAIL_NOT_VERIFIED",
      });
    }

    const { refreshToken, familyId } = await createRefreshSession({
      userId: user._id,
      rememberMe,
    });

    setRefreshCookies(res, refreshToken, rememberMe);
    return res.status(200).json({
      accessToken: signAccessToken(user, familyId),
      user: getPublicUser(user),
    });
  } catch (error) {
    return next(error);
  }
}

// POST /api/auth/refresh
export async function refresh(req, res, next) {
  const refreshToken = req.cookies?.[REFRESH_COOKIE_NAME];
  if (!tokenHasValidFormat(refreshToken)) {
    clearRefreshCookie(res);
    return res
      .status(401)
      .json({ message: "Yaroqli seansni yangilash tokeni talab qilinadi." });
  }

  const tokenHash = hashSessionToken(refreshToken);

  try {
    const session = await RefreshSession.findOne({ tokenHash });
    if (!session || new Date(session.expiresAt).getTime() <= Date.now()) {
      clearRefreshCookie(res);
      return res
        .status(401)
        .json({ message: "Yaroqli seansni yangilash tokeni talab qilinadi." });
    }

    const user = await User.findById(session.user);
    if (!user) {
      clearRefreshCookie(res);
      return res
        .status(401)
        .json({ message: "Yaroqli seansni yangilash tokeni talab qilinadi." });
    }

    const now = new Date();

    const hasRecentSuccessor = async (revokedAt) => {
      const revokedMs = new Date(revokedAt).getTime();
      const successor = await RefreshSession.findOne({
        user: user._id,
        familyId: session.familyId,
        revokedAt: null,
        expiresAt: { $gt: now },
        createdAt: {
          $gte: new Date(revokedMs - 1000),
          $lte: new Date(revokedMs + refreshConcurrencyGraceMs),
        },
      })
        .select("_id")
        .lean();
      return Boolean(successor);
    };

    if (session.revokedAt) {
      if (await hasRecentSuccessor(session.revokedAt)) {
        return res.status(200).json({
          accessToken: signAccessToken(user, session.familyId),
          user: getPublicUser(user),
        });
      }

      await revokeSessionFamily(user._id, session.familyId);
      clearRefreshCookie(res);
      return res
        .status(401)
        .json({ message: "Yaroqli seansni yangilash tokeni talab qilinadi." });
    }

    if (!user.emailVerified) {
      await revokeSessionFamily(user._id, session.familyId);
      clearRefreshCookie(res);
      return res.status(403).json({
        message:
          "Tizimga kirishdan oldin elektron pochta manzilingizni tasdiqlang.",
      });
    }

    const revoked = await RefreshSession.findOneAndUpdate(
      {
        _id: session._id,
        revokedAt: null,
        expiresAt: { $gt: now },
      },
      { $set: { revokedAt: now } },
    );

    if (!revoked) {
      const latestSession = await RefreshSession.findById(session._id);
      if (
        latestSession?.revokedAt &&
        (await hasRecentSuccessor(latestSession.revokedAt))
      ) {
        return res.status(200).json({
          accessToken: signAccessToken(user, session.familyId),
          user: getPublicUser(user),
        });
      }

      await revokeSessionFamily(user._id, session.familyId);
      clearRefreshCookie(res);
      return res
        .status(401)
        .json({ message: "Yaroqli seansni yangilash tokeni talab qilinadi." });
    }

    const { refreshToken: nextRefreshToken } = await createRefreshSession({
      userId: user._id,
      familyId: session.familyId,
      rememberMe: session.rememberMe === true,
    });

    setRefreshCookies(res, nextRefreshToken, session.rememberMe === true);
    return res.status(200).json({
      accessToken: signAccessToken(user, session.familyId),
      user: getPublicUser(user),
    });
  } catch (error) {
    return next(error);
  }
}

// POST /api/auth/logout
export async function logout(req, res, next) {
  const refreshToken = req.cookies?.[REFRESH_COOKIE_NAME];
  clearRefreshCookie(res);

  if (!tokenHasValidFormat(refreshToken)) {
    return res
      .status(200)
      .json({ message: "Tizimdan muvaffaqiyatli chiqildi." });
  }

  try {
    const session = await RefreshSession.findOne({
      tokenHash: hashSessionToken(refreshToken),
    });

    if (session) {
      await revokeSessionFamily(session.user, session.familyId);
    }

    return res
      .status(200)
      .json({ message: "Tizimdan muvaffaqiyatli chiqildi." });
  } catch (error) {
    return next(error);
  }
}

// GET /api/auth/me
export function me(req, res) {
  return res.status(200).json({ user: req.user });
}

// PATCH /api/auth/profile
export async function updateProfile(req, res, next) {
  const { name, profile, region, dailyGoalLessons } = req.body || {};
  const setFields = {};

  if (dailyGoalLessons !== undefined) {
    const parsedGoal = parseDailyGoalUpdate(dailyGoalLessons);
    if (parsedGoal.error) {
      return res.status(400).json({ message: parsedGoal.error });
    }
    setFields.dailyGoalLessons = parsedGoal.dailyGoalLessons;
  }

  if (region !== undefined) {
    const parsedRegion = parseRegionUpdate(region);
    if (parsedRegion.error) {
      return res.status(400).json({ message: parsedRegion.error });
    }
    setFields.region = parsedRegion.region;
  }

  if (name !== undefined) {
    if (typeof name !== "string" || !name.trim() || name.trim().length > 80) {
      return res.status(400).json({
        message:
          "Ism bo‘sh bo‘lmagan matn bo‘lishi va 80 belgidan oshmasligi kerak.",
      });
    }
    setFields.name = name.trim();
  }

  if (profile !== undefined) {
    const parsed = parseProfileUpdate(profile);
    if (parsed.error) {
      return res.status(400).json({ message: parsed.error });
    }
    for (const [key, value] of Object.entries(parsed.update)) {
      setFields[`profile.${key}`] = value;
    }
  }

  if (Object.keys(setFields).length === 0) {
    return res.status(400).json({
      message: "Ism yoki profil sozlamalari talab qilinadi.",
    });
  }

  try {
    const result = await User.updateOne(
      { _id: req.user.id },
      { $set: setFields },
    );
    if (result.matchedCount === 0) {
      return res.status(404).json({ message: "Foydalanuvchi topilmadi." });
    }

    const updatedUser = await User.findById(req.user.id)
      .select("name email role region sparksBalance sparksEarnedTotal streakCurrent streakBest dailyGoalLessons perks unlockedBadges profile");
    if (!updatedUser) {
      return res.status(404).json({ message: "Foydalanuvchi topilmadi." });
    }

    return res.status(200).json({ user: getPublicUser(updatedUser) });
  } catch (error) {
    return next(error);
  }
}

// PATCH /api/auth/password
export async function updatePassword(req, res, next) {
  const { currentPassword, newPassword } = req.body || {};
  if (
    typeof currentPassword !== "string" ||
    !currentPassword ||
    Buffer.byteLength(currentPassword, "utf8") > maximumPasswordBytes ||
    !isValidPassword(newPassword)
  ) {
    return res.status(400).json({
      message:
        "Joriy parol va kamida 8 belgidan iborat yangi parol talab qilinadi (har biri UTF-8 formatida 72 baytdan oshmasligi kerak).",
    });
  }

  try {
    const user = await User.findById(req.user.id).select("+password");
    if (!user || !(await bcrypt.compare(currentPassword, user.password))) {
      return res.status(401).json({ message: "Joriy parol noto‘g‘ri." });
    }

    const updated = await User.updateOne(
      { _id: user._id, password: user.password },
      {
        $set: {
          password: await bcrypt.hash(newPassword, saltRounds),
        },
      },
    );
    if (updated.modifiedCount !== 1) {
      return res.status(401).json({ message: "Joriy parol noto‘g‘ri." });
    }

    await revokeAllUserSessions(req.user.id, {
      exceptFamilyId: req.sessionFamilyId,
    });

    return res
      .status(200)
      .json({ message: "Parol muvaffaqiyatli yangilandi." });
  } catch (error) {
    return next(error);
  }
}

// POST /api/auth/forgot-password
export async function forgotPassword(req, res, next) {
  const { email } = req.body || {};
  if (!isValidEmail(email)) {
    return res
      .status(400)
      .json({ message: "Yaroqli elektron pochta manzili talab qilinadi." });
  }

  if (!emailIsConfigured()) {
    return res
      .status(503)
      .json({
        message:
          "Elektron pochta xizmati sozlanmagan. Yordam xizmatiga murojaat qiling.",
      });
  }

  try {
    const user = await User.findOne({
      email: normalizeEmail(email),
      emailVerified: true,
    }).select("+passwordResetSentAt");

    if (user) {
      const recentlySent =
        user.passwordResetSentAt &&
        Date.now() - new Date(user.passwordResetSentAt).getTime() <
          verificationResendCooldownMs;

      if (!recentlySent) {
        const code = randomInt(0, 1_000_000).toString().padStart(6, "0");
        const codeHash = hashPasswordResetCode(code);
        const expiresAt = new Date(
          Date.now() + getPasswordResetTokenLifetimeMs(),
        );
        await User.updateOne(
          { _id: user._id, emailVerified: true },
          {
            $set: {
              passwordResetCodeHash: codeHash,
              passwordResetExpiresAt: expiresAt,
              passwordResetSentAt: new Date(),
              passwordResetAttempts: 0,
            },
          },
        );

        const expiresInMinutes =
          getPasswordResetTokenLifetimeMs() / (60 * 1000);
        const sent = await sendAccountEmail({
          to: user.email,
          subject: "Academia parolni tiklash kodi",
          text: `Assalomu alaykum, ${user.name}!\n\nParolni tiklash kodi: ${code}\n\nKod ${expiresInMinutes} daqiqa ichida eskiradi. Agar tiklash so‘rovini siz yubormagan bo‘lsangiz, ushbu xatni e’tiborsiz qoldiring.`,
        });

        if (!sent) {
          await User.updateOne(
            { _id: user._id, passwordResetCodeHash: codeHash },
            {
              $unset: {
                passwordResetCodeHash: "",
                passwordResetExpiresAt: "",
                passwordResetSentAt: "",
                passwordResetAttempts: "",
              },
            },
          );
        }
      }
    }

    return res.status(200).json({ message: passwordResetResponseMessage });
  } catch (error) {
    return next(error);
  }
}

// POST /api/auth/reset-password
export async function resetPassword(req, res, next) {
  const { email, code, password } = req.body || {};
  if (
    !isValidEmail(email) ||
    typeof code !== "string" ||
    !/^\d{6}$/.test(code) ||
    !isValidPassword(password)
  ) {
    return res.status(400).json({
      message:
        "Elektron pochta manzili, 6 xonali tiklash kodi va kamida 8 ta belgidan iborat parol talab qilinadi.",
    });
  }

  try {
    const normalizedEmail = normalizeEmail(email);
    const now = new Date();
    const attempt = await User.updateOne(
      {
        email: normalizedEmail,
        emailVerified: true,
        passwordResetCodeHash: { $exists: true },
        passwordResetExpiresAt: { $gt: now },
        passwordResetAttempts: { $lt: maximumPasswordResetAttempts },
      },
      { $inc: { passwordResetAttempts: 1 } },
    );

    if (attempt.modifiedCount !== 1) {
      return res.status(400).json({ message: invalidPasswordResetCodeMessage });
    }

    const user = await User.findOne({
      email: normalizedEmail,
      emailVerified: true,
      passwordResetCodeHash: { $exists: true },
      passwordResetExpiresAt: { $gt: new Date() },
      passwordResetAttempts: { $lte: maximumPasswordResetAttempts },
    }).select(
      "+passwordResetCodeHash +passwordResetExpiresAt +passwordResetAttempts",
    );

    if (!user || !passwordResetCodeMatches(user.passwordResetCodeHash, code)) {
      return res.status(400).json({ message: invalidPasswordResetCodeMessage });
    }

    const updated = await User.updateOne(
      {
        _id: user._id,
        passwordResetCodeHash: user.passwordResetCodeHash,
        passwordResetExpiresAt: { $gt: new Date() },
        passwordResetAttempts: user.passwordResetAttempts,
      },
      {
        $set: {
          password: await bcrypt.hash(password, saltRounds),
        },
        $unset: {
          passwordResetCodeHash: "",
          passwordResetExpiresAt: "",
          passwordResetSentAt: "",
          passwordResetAttempts: "",
        },
      },
    );

    if (updated.modifiedCount !== 1) {
      return res.status(400).json({ message: invalidPasswordResetCodeMessage });
    }

    await revokeAllUserSessions(user._id);

    return res
      .status(200)
      .json({
        message: "Parolingiz tiklandi. Yangi parolingiz bilan tizimga kiring.",
      });
  } catch (error) {
    return next(error);
  }
}
