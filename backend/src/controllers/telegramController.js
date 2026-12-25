import bcrypt from "bcryptjs";
import Certificate from "../models/Certificate.js";
import Course from "../models/Course.js";
import Enrollment from "../models/Enrollment.js";
import Notification from "../models/Notification.js";
import TelegramLink from "../models/TelegramLink.js";
import TelegramLinkToken from "../models/TelegramLinkToken.js";
import User from "../models/User.js";
import { recordAuditLog } from "../services/auditService.js";
import {
  generateLinkToken,
  hashLinkToken,
  verifyBotSecret,
  verifyTelegramWebAppInitData,
} from "../services/telegramAuthService.js";

const LINK_TOKEN_TTL_MS = 10 * 60 * 1000;

function requireBotSecret(req, res) {
  const secret = req.headers["x-telegram-bot-secret"];
  if (!verifyBotSecret(secret)) {
    res.status(401).json({ message: "Unauthorized bot request." });
    return false;
  }
  return true;
}

// POST /api/telegram/link-token
export async function createLinkToken(req, res, next) {
  try {
    const rawToken = generateLinkToken();
    const tokenHash = hashLinkToken(rawToken);
    const expiresAt = new Date(Date.now() + LINK_TOKEN_TTL_MS);

    await TelegramLinkToken.deleteMany({ user: req.user.id, used: false });
    await TelegramLinkToken.create({
      user: req.user.id,
      tokenHash,
      expiresAt,
      used: false,
    });

    const botUsername = process.env.TELEGRAM_BOT_USERNAME || "";
    const deepLink = botUsername
      ? `https://t.me/${botUsername}?start=link_${rawToken}`
      : "";

    return res.status(201).json({
      token: rawToken,
      expiresAt,
      deepLink,
    });
  } catch (error) {
    return next(error);
  }
}

// POST /api/telegram/bot/login (bot-authenticated)
export async function botLoginAndLink(req, res, next) {
  if (!requireBotSecret(req, res)) return;

  const { email, password, telegramId, telegramUsername = "", language } = req.body || {};
  if (!email || !password || !telegramId) {
    return res.status(400).json({ message: "Email, password, and telegramId are required." });
  }

  try {
    const normalizedEmail = String(email).trim().toLowerCase();
    const user = await User.findOne({ email: normalizedEmail }).select("+password name email role").lean();

    if (!user || !user.password) {
      return res.status(401).json({ message: "Invalid email or password." });
    }

    const isMatch = await bcrypt.compare(String(password), user.password);
    if (!isMatch) {
      return res.status(401).json({ message: "Invalid email or password." });
    }

    const existingTg = await TelegramLink.findOne({ telegramId: String(telegramId) });
    if (existingTg && String(existingTg.user) !== String(user._id)) {
      return res.status(409).json({ message: "This Telegram account is already linked to another user." });
    }

    const update = {
      user: user._id,
      telegramId: String(telegramId),
      telegramUsername: String(telegramUsername || ""),
      isActive: true,
      lastActiveAt: new Date(),
    };
    if (["en", "uz", "ru"].includes(language)) {
      update.language = language;
    }

    const link = await TelegramLink.findOneAndUpdate(
      { user: user._id },
      { $set: update, $setOnInsert: { linkedAt: new Date() } },
      { upsert: true, new: true },
    );

    await recordAuditLog({
      actor: user._id,
      actorRole: user.role || "student",
      action: "telegram.linked_via_bot",
      targetType: "telegram",
      targetId: String(telegramId),
    });

    return res.status(200).json({
      linked: true,
      user: { id: user._id, name: user.name, role: user.role },
      language: link.language,
    });
  } catch (error) {
    return next(error);
  }
}

// POST /api/telegram/link (bot-authenticated)
export async function completeTelegramLink(req, res, next) {
  if (!requireBotSecret(req, res)) return;

  const { token, telegramId, telegramUsername = "", language } = req.body || {};
  if (!token || !telegramId) {
    return res.status(400).json({ message: "Token and telegramId are required." });
  }

  try {
    const tokenHash = hashLinkToken(token);
    const linkToken = await TelegramLinkToken.findOne({
      tokenHash,
      used: false,
      expiresAt: { $gt: new Date() },
    });

    if (!linkToken) {
      return res.status(400).json({ message: "Invalid or expired linking token." });
    }

    const existingTg = await TelegramLink.findOne({ telegramId: String(telegramId) });
    if (existingTg && String(existingTg.user) !== String(linkToken.user)) {
      return res.status(409).json({ message: "This Telegram account is already linked to another user." });
    }

    linkToken.used = true;
    await linkToken.save();

    const update = {
      user: linkToken.user,
      telegramId: String(telegramId),
      telegramUsername: String(telegramUsername || ""),
      isActive: true,
      lastActiveAt: new Date(),
    };
    if (["en", "uz", "ru"].includes(language)) {
      update.language = language;
    }

    const link = await TelegramLink.findOneAndUpdate(
      { user: linkToken.user },
      { $set: update, $setOnInsert: { linkedAt: new Date() } },
      { upsert: true, new: true },
    );

    const user = await User.findById(linkToken.user).select("name email role").lean();

    await recordAuditLog({
      actor: linkToken.user,
      actorRole: user?.role || "student",
      action: "telegram.linked",
      targetType: "telegram",
      targetId: String(telegramId),
    });

    return res.status(200).json({
      linked: true,
      user: user ? { id: user._id, name: user.name, role: user.role } : null,
      language: link.language,
    });
  } catch (error) {
    return next(error);
  }
}

// POST /api/telegram/unlink
export async function unlinkTelegram(req, res, next) {
  try {
    const deleted = await TelegramLink.findOneAndDelete({ user: req.user.id });
    if (!deleted) {
      return res.status(404).json({ message: "No linked Telegram account found." });
    }

    await recordAuditLog({
      actor: req.user.id,
      actorRole: req.user.role,
      action: "telegram.unlinked",
      targetType: "telegram",
      targetId: deleted.telegramId,
      ipAddress: req.ip,
    });

    return res.status(200).json({ unlinked: true });
  } catch (error) {
    return next(error);
  }
}

// GET /api/telegram/status
export async function getTelegramStatus(req, res, next) {
  try {
    const link = await TelegramLink.findOne({ user: req.user.id }).lean();
    if (!link) {
      return res.status(200).json({ linked: false });
    }
    return res.status(200).json({
      linked: true,
      telegramUsername: link.telegramUsername,
      language: link.language,
      reminderPreferences: link.reminderPreferences,
      linkedAt: link.linkedAt,
    });
  } catch (error) {
    return next(error);
  }
}

// POST /api/telegram/mini-app/auth
export async function authenticateMiniApp(req, res, next) {
  const { initData } = req.body || {};
  const verification = verifyTelegramWebAppInitData(initData);
  if (!verification.valid) {
    return res.status(401).json({ message: "Invalid Telegram Mini App initData." });
  }

  try {
    const link = await TelegramLink.findOne({
      telegramId: String(verification.user.id),
      isActive: true,
    }).lean();

    if (!link) {
      return res.status(403).json({
        message: "Telegram account is not linked to an Academia account.",
        linked: false,
      });
    }

    const user = await User.findById(link.user).select("name email role").lean();
    if (!user) {
      return res.status(404).json({ message: "Academia user not found." });
    }

    return res.status(200).json({
      linked: true,
      user: {
        id: user._id,
        name: user.name,
        role: user.role,
      },
      language: link.language,
    });
  } catch (error) {
    return next(error);
  }
}

// GET /api/telegram/bot/context/:telegramId (bot-authenticated)
export async function getBotUserContext(req, res, next) {
  if (!requireBotSecret(req, res)) return;
  const { telegramId } = req.params;

  try {
    const link = await TelegramLink.findOneAndUpdate(
      { telegramId: String(telegramId), isActive: true },
      { $set: { lastActiveAt: new Date() } },
      { new: true },
    ).lean();

    if (!link) {
      return res.status(200).json({ linked: false });
    }

    const user = await User.findById(link.user).select("name role sparksBalance").lean();
    if (!user) {
      return res.status(200).json({ linked: false });
    }

    return res.status(200).json({
      linked: true,
      user: {
        id: user._id,
        name: user.name,
        role: user.role,
        sparksBalance: user.sparksBalance || 0,
      },
      language: link.language,
      reminderPreferences: link.reminderPreferences,
    });
  } catch (error) {
    return next(error);
  }
}

// PATCH /api/telegram/bot/language (bot-authenticated)
export async function updateBotLanguage(req, res, next) {
  if (!requireBotSecret(req, res)) return;
  const { telegramId, language } = req.body || {};
  if (!telegramId || !["en", "uz", "ru"].includes(language)) {
    return res.status(400).json({ message: "Invalid telegramId or language." });
  }

  try {
    const link = await TelegramLink.findOneAndUpdate(
      { telegramId: String(telegramId) },
      { $set: { language, lastActiveAt: new Date() } },
      { new: true },
    ).lean();

    return res.status(200).json({ ok: true, language: link?.language || language });
  } catch (error) {
    return next(error);
  }
}

async function resolveLinkedUser(telegramId) {
  const link = await TelegramLink.findOne({ telegramId: String(telegramId), isActive: true }).lean();
  if (!link) return null;
  const user = await User.findById(link.user).select("name email role sparksBalance streak").lean();
  if (!user) return null;
  return { link, user };
}

// GET /api/telegram/bot/student/:telegramId/courses
export async function getBotStudentCourses(req, res, next) {
  if (!requireBotSecret(req, res)) return;
  try {
    const resolved = await resolveLinkedUser(req.params.telegramId);
    if (!resolved) return res.status(404).json({ message: "Linked account not found." });

    const enrollments = await Enrollment.find({ student: resolved.user._id, status: { $ne: "dropped" } })
      .populate("course", "title category difficulty status")
      .sort({ lastAccessedAt: -1 })
      .limit(20)
      .lean();

    return res.status(200).json({
      courses: enrollments.map((e) => ({
        courseId: e.course?._id,
        title: e.course?.title || "Course",
        category: e.course?.category || "",
        progressPercent: e.progressPercent || 0,
        status: e.status,
        completedCount: e.completedLessons?.length || 0,
      })),
    });
  } catch (error) {
    return next(error);
  }
}

// GET /api/telegram/bot/student/:telegramId/certificates
export async function getBotStudentCertificates(req, res, next) {
  if (!requireBotSecret(req, res)) return;
  try {
    const resolved = await resolveLinkedUser(req.params.telegramId);
    if (!resolved) return res.status(404).json({ message: "Linked account not found." });

    const certificates = await Certificate.find({ student: resolved.user._id })
      .populate("course", "title")
      .sort({ issuedAt: -1 })
      .limit(20)
      .lean();

    return res.status(200).json({
      certificates: certificates.map((c) => ({
        code: c.verificationCode || c.code || String(c._id),
        courseTitle: c.course?.title || "Course",
        issuedAt: c.issuedAt || c.createdAt,
      })),
    });
  } catch (error) {
    return next(error);
  }
}

// PATCH /api/telegram/bot/reminders
export async function updateBotReminders(req, res, next) {
  if (!requireBotSecret(req, res)) return;
  const { telegramId, reminderPreferences } = req.body || {};
  if (!telegramId || !reminderPreferences || typeof reminderPreferences !== "object") {
    return res.status(400).json({ message: "Invalid reminder preferences." });
  }

  try {
    const link = await TelegramLink.findOneAndUpdate(
      { telegramId: String(telegramId), isActive: true },
      {
        $set: {
          "reminderPreferences.dailyLearning": Boolean(reminderPreferences.dailyLearning),
          "reminderPreferences.incompleteCourses": Boolean(reminderPreferences.incompleteCourses),
          "reminderPreferences.upcomingQuizzes": Boolean(reminderPreferences.upcomingQuizzes),
          "reminderPreferences.announcements": Boolean(reminderPreferences.announcements),
        },
      },
      { new: true },
    ).lean();
    if (!link) return res.status(404).json({ message: "Linked account not found." });
    return res.status(200).json({ reminderPreferences: link.reminderPreferences });
  } catch (error) {
    return next(error);
  }
}

// GET /api/telegram/bot/teacher/:telegramId/analytics (read-only)
export async function getBotTeacherAnalytics(req, res, next) {
  if (!requireBotSecret(req, res)) return;
  try {
    const resolved = await resolveLinkedUser(req.params.telegramId);
    if (!resolved) return res.status(404).json({ message: "Linked account not found." });
    if (!["teacher", "instructor", "admin"].includes(resolved.user.role)) {
      return res.status(403).json({ message: "Teacher role required." });
    }

    const courses = await Course.find({ teacher: resolved.user._id }).select("_id title status").lean();
    const courseIds = courses.map((c) => c._id);
    const [totalEnrollments, completedEnrollments] = await Promise.all([
      Enrollment.countDocuments({ course: { $in: courseIds } }),
      Enrollment.countDocuments({ course: { $in: courseIds }, status: "completed" }),
    ]);

    return res.status(200).json({
      totalCourses: courses.length,
      totalEnrollments,
      completedEnrollments,
      completionRate: totalEnrollments > 0 ? Math.round((completedEnrollments / totalEnrollments) * 100) : 0,
    });
  } catch (error) {
    return next(error);
  }
}

// GET /api/telegram/bot/admin/:telegramId/dashboard
export async function getBotAdminDashboard(req, res, next) {
  if (!requireBotSecret(req, res)) return;
  try {
    const resolved = await resolveLinkedUser(req.params.telegramId);
    if (!resolved) return res.status(404).json({ message: "Linked account not found." });
    if (resolved.user.role !== "admin") {
      return res.status(403).json({ message: "Admin role required." });
    }

    const [linkedAccounts, activeBotUsers, totalStudents, totalTeachers, totalNotifications] = await Promise.all([
      TelegramLink.countDocuments(),
      TelegramLink.countDocuments({ isActive: true }),
      User.countDocuments({ role: "student" }),
      User.countDocuments({ role: { $in: ["teacher", "instructor"] } }),
      Notification.countDocuments(),
    ]);

    return res.status(200).json({
      linkedAccounts,
      activeBotUsers,
      totalStudents,
      totalTeachers,
      totalNotifications,
    });
  } catch (error) {
    return next(error);
  }
}
