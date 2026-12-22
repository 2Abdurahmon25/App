import { Router } from "express";
import rateLimit from "express-rate-limit";
import {
  forgotPassword,
  login,
  logout,
  me,
  quickAccount,
  refresh,
  register,
  resendVerificationEmail,
  resetPassword,
  updatePassword,
  updateProfile,
  verifyEmail,
} from "../controllers/authController.js";
import authenticate from "../middleware/authenticate.js";
import csrfProtection from "../middleware/csrf.js";
import asyncHandler from "../utils/asyncHandler.js";
import { getAllowedFrontendOrigins } from "../config/auth.js";
import { MongoRateLimitStore } from "../services/mongoRateLimitStore.js";

const router = Router();

function createLimiter(prefix, windowMs, limit, message) {
  return rateLimit({
    windowMs,
    limit: process.env.NODE_ENV === "test" ? 1000 : limit,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    store: new MongoRateLimitStore(prefix),
    message: { message },
  });
}

const registrationLimiter = createLimiter(
  "auth:register",
  15 * 60 * 1000,
  10,
  "Ro‘yxatdan o‘tishga urinishlar soni oshib ketdi. Keyinroq qayta urinib ko‘ring.",
);
const verificationLimiter = createLimiter(
  "auth:verify-email",
  15 * 60 * 1000,
  10,
  "Tasdiqlashga urinishlar soni oshib ketdi. Keyinroq qayta urinib ko‘ring.",
);
const resendLimiter = createLimiter(
  "auth:resend-verification",
  15 * 60 * 1000,
  3,
  "Tasdiqlash xati juda ko‘p so‘raldi. Keyinroq qayta urinib ko‘ring.",
);
const loginLimiter = createLimiter(
  "auth:login",
  15 * 60 * 1000,
  10,
  "Tizimga kirishga urinishlar soni oshib ketdi. Keyinroq qayta urinib ko‘ring.",
);
const refreshLimiter = createLimiter(
  "auth:refresh",
  15 * 60 * 1000,
  60,
  "Seansni yangilash so‘rovlari soni oshib ketdi. Keyinroq qayta urinib ko‘ring.",
);
const forgotPasswordLimiter = createLimiter(
  "auth:forgot-password",
  60 * 60 * 1000,
  5,
  "Parolni tiklash so‘rovlari soni oshib ketdi. Keyinroq qayta urinib ko‘ring.",
);
const resetPasswordLimiter = createLimiter(
  "auth:reset-password",
  15 * 60 * 1000,
  10,
  "Parolni tiklashga urinishlar soni oshib ketdi. Keyinroq qayta urinib ko‘ring.",
);
const profileUpdateLimiter = createLimiter(
  "auth:profile",
  15 * 60 * 1000,
  20,
  "Profilni yangilash so‘rovlari soni oshib ketdi. Keyinroq qayta urinib ko‘ring.",
);
const passwordUpdateLimiter = createLimiter(
  "auth:password",
  15 * 60 * 1000,
  10,
  "Parolni o‘zgartirish so‘rovlari soni oshib ketdi. Keyinroq qayta urinib ko‘ring.",
);

function getRequestOrigin(req) {
  const origin = req.get("origin");
  if (origin) {
    return origin;
  }

  const referer = req.get("referer");
  if (!referer) {
    return null;
  }

  try {
    return new URL(referer).origin;
  } catch {
    return null;
  }
}

function requireSameOrigin(req, res, next) {
  const requestOrigin = getRequestOrigin(req);
  const allowedOrigins = getAllowedFrontendOrigins();

  if (process.env.NODE_ENV === "production" && !requestOrigin) {
    return res
      .status(403)
      .json({ message: "Bu so‘rov manbasiga ruxsat berilmagan." });
  }

  if (requestOrigin && !allowedOrigins.includes(requestOrigin)) {
    return res
      .status(403)
      .json({ message: "Bu so‘rov manbasiga ruxsat berilmagan." });
  }

  return next();
}

router.post("/register", registrationLimiter, asyncHandler(register));
router.post("/quick-account", registrationLimiter, asyncHandler(quickAccount));
router.post("/verify-email", verificationLimiter, asyncHandler(verifyEmail));
router.post(
  "/resend-verification",
  resendLimiter,
  asyncHandler(resendVerificationEmail),
);
router.post("/login", loginLimiter, asyncHandler(login));
router.post(
  "/refresh",
  refreshLimiter,
  requireSameOrigin,
  csrfProtection,
  asyncHandler(refresh),
);
router.post("/logout", requireSameOrigin, csrfProtection, asyncHandler(logout));
router.get("/me", authenticate, me);
router.patch(
  "/profile",
  authenticate,
  profileUpdateLimiter,
  asyncHandler(updateProfile),
);
router.patch(
  "/password",
  authenticate,
  passwordUpdateLimiter,
  asyncHandler(updatePassword),
);
router.post(
  "/forgot-password",
  forgotPasswordLimiter,
  asyncHandler(forgotPassword),
);
router.post(
  "/reset-password",
  resetPasswordLimiter,
  asyncHandler(resetPassword),
);

export default router;
