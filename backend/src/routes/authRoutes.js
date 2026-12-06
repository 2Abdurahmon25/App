import { Router } from "express";
import rateLimit from "express-rate-limit";
import {
  register,
  resendVerificationEmail,
  verifyEmail,
} from "../controllers/authController.js";

const router = Router();

const registrationLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { message: "Too many registration attempts. Please try again later." },
});

const verificationLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { message: "Too many verification attempts. Please try again later." },
});

const resendLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 3,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { message: "Too many verification emails requested. Please try again later." },
});

router.post("/register", registrationLimiter, register);
router.post("/verify-email", verificationLimiter, verifyEmail);
router.post("/resend-verification", resendLimiter, resendVerificationEmail);

export default router;
