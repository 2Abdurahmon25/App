import { Router } from "express";
import {
  authenticateMiniApp,
  botLoginAndLink,
  completeTelegramLink,
  createLinkToken,
  getBotAdminDashboard,
  getBotStudentCertificates,
  getBotStudentCourses,
  getBotTeacherAnalytics,
  getBotUserContext,
  getTelegramStatus,
  unlinkTelegram,
  updateBotLanguage,
  updateBotReminders,
} from "../controllers/telegramController.js";
import authenticate from "../middleware/authenticate.js";
import asyncHandler from "../utils/asyncHandler.js";

const router = Router();

// Academia user endpoints
router.post("/link-token", authenticate, asyncHandler(createLinkToken));
router.post("/unlink", authenticate, asyncHandler(unlinkTelegram));
router.get("/status", authenticate, asyncHandler(getTelegramStatus));

// Mini App authentication
router.post("/mini-app/auth", asyncHandler(authenticateMiniApp));

// Bot-authenticated endpoints (protected by X-Telegram-Bot-Secret)
router.post("/link", asyncHandler(completeTelegramLink));
router.post("/bot/login", asyncHandler(botLoginAndLink));
router.get("/bot/context/:telegramId", asyncHandler(getBotUserContext));
router.patch("/bot/language", asyncHandler(updateBotLanguage));
router.patch("/bot/reminders", asyncHandler(updateBotReminders));
router.get("/bot/student/:telegramId/courses", asyncHandler(getBotStudentCourses));
router.get("/bot/student/:telegramId/certificates", asyncHandler(getBotStudentCertificates));
router.get("/bot/teacher/:telegramId/analytics", asyncHandler(getBotTeacherAnalytics));
router.get("/bot/admin/:telegramId/dashboard", asyncHandler(getBotAdminDashboard));

export default router;
