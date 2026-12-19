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
import { getAllowedFrontendOrigins } from "../config/auth.js";

const router = Router();

function createLimiter(windowMs, limit, message) {
  return rateLimit({
    windowMs,
    limit: process.env.NODE_ENV === "test" ? 1000 : limit,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: { message },
  });
}

const registrationLimiter = createLimiter(
  15 * 60 * 1000,
  10,
  "Ro‘yxatdan o‘tishga urinishlar soni oshib ketdi. Keyinroq qayta urinib ko‘ring.",
);
const verificationLimiter = createLimiter(
  15 * 60 * 1000,
  10,
  "Tasdiqlashga urinishlar soni oshib ketdi. Keyinroq qayta urinib ko‘ring.",
);
const resendLimiter = createLimiter(
  15 * 60 * 1000,
  3,
  "Tasdiqlash xati juda ko‘p so‘raldi. Keyinroq qayta urinib ko‘ring.",
);
const loginLimiter = createLimiter(
  15 * 60 * 1000,
  10,
  "Tizimga kirishga urinishlar soni oshib ketdi. Keyinroq qayta urinib ko‘ring.",
);
const refreshLimiter = createLimiter(
  15 * 60 * 1000,
  60,
  "Seansni yangilash so‘rovlari soni oshib ketdi. Keyinroq qayta urinib ko‘ring.",
);
const forgotPasswordLimiter = createLimiter(
  60 * 60 * 1000,
  5,
  "Parolni tiklash so‘rovlari soni oshib ketdi. Keyinroq qayta urinib ko‘ring.",
);
const resetPasswordLimiter = createLimiter(
  15 * 60 * 1000,
  10,
  "Parolni tiklashga urinishlar soni oshib ketdi. Keyinroq qayta urinib ko‘ring.",
);

function requireSameOrigin(req, res, next) {
  const origin = req.get("origin");
  const allowedOrigins = getAllowedFrontendOrigins();

  if (origin && !allowedOrigins.includes(origin)) {
    return res
      .status(403)
      .json({ message: "Bu so‘rov manbasiga ruxsat berilmagan." });
  }

  return next();
}

router.post("/register", registrationLimiter, register);
router.post("/quick-account", registrationLimiter, quickAccount);
router.post("/verify-email", verificationLimiter, verifyEmail);
router.post("/resend-verification", resendLimiter, resendVerificationEmail);
router.post("/login", loginLimiter, login);
router.post("/refresh", refreshLimiter, requireSameOrigin, refresh);
router.post("/logout", requireSameOrigin, logout);
router.get("/me", authenticate, me);
router.patch("/profile", authenticate, updateProfile);
router.patch("/password", authenticate, updatePassword);
router.post("/forgot-password", forgotPasswordLimiter, forgotPassword);
router.post("/reset-password", resetPasswordLimiter, resetPassword);

export default router;
