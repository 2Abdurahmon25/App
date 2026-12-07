import { Router } from "express";
import rateLimit from "express-rate-limit";
import {
  forgotPassword,
  login,
  logout,
  me,
  refresh,
  register,
  resendVerificationEmail,
  resetPassword,
  verifyEmail,
} from "../controllers/authController.js";
import authenticate from "../middleware/authenticate.js";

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
  5,
  "Too many registration attempts. Please try again later.",
);
const verificationLimiter = createLimiter(
  15 * 60 * 1000,
  10,
  "Too many verification attempts. Please try again later.",
);
const resendLimiter = createLimiter(
  15 * 60 * 1000,
  3,
  "Too many verification emails requested. Please try again later.",
);
const loginLimiter = createLimiter(
  15 * 60 * 1000,
  10,
  "Too many login attempts. Please try again later.",
);
const refreshLimiter = createLimiter(
  15 * 60 * 1000,
  60,
  "Too many session refresh requests. Please try again later.",
);
const forgotPasswordLimiter = createLimiter(
  60 * 60 * 1000,
  5,
  "Too many password reset requests. Please try again later.",
);
const resetPasswordLimiter = createLimiter(
  15 * 60 * 1000,
  10,
  "Too many password reset attempts. Please try again later.",
);

function requireSameOrigin(req, res, next) {
  const origin = req.get("origin");
  const allowedOrigin = process.env.FRONTEND_ORIGIN || "http://localhost:5173";

  if (origin && origin !== new URL(allowedOrigin).origin) {
    return res.status(403).json({ message: "This request origin is not allowed." });
  }

  return next();
}

router.post("/register", registrationLimiter, register);
router.post("/verify-email", verificationLimiter, verifyEmail);
router.post("/resend-verification", resendLimiter, resendVerificationEmail);
router.post("/login", loginLimiter, login);
router.post("/refresh", refreshLimiter, requireSameOrigin, refresh);
router.post("/logout", requireSameOrigin, logout);
router.get("/me", authenticate, me);
router.post("/forgot-password", forgotPasswordLimiter, forgotPassword);
router.post("/reset-password", resetPasswordLimiter, resetPassword);

export default router;
