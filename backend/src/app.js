import "./config/env.js";
import cors from "cors";
import cookieParser from "cookie-parser";
import express from "express";
import mongoose from "mongoose";
import { getDatabaseHealth } from "./config/db.js";
import helmet from "helmet";
import swaggerUi from "swagger-ui-express";
import { getAllowedFrontendOrigins } from "./config/auth.js";
import openApiSpec from "./docs/openapi.js";
import {
  apiLimiter,
  rejectUnsafeMongoKeys,
  writeLimiter,
} from "./middleware/security.js";
import activityLogger from "./middleware/activityLogger.js";
import activityRoutes from "./routes/activityRoutes.js";
import { courseCoverDirectory } from "./services/courseCoverStorage.js";
import authRoutes from "./routes/authRoutes.js";
import courseRoutes from "./routes/courseRoutes.js";
import enrollmentRoutes from "./routes/enrollmentRoutes.js";
import teacherRoutes from "./routes/teacherRoutes.js";
import teacherApplicationRoutes from "./routes/teacherApplicationRoutes.js";
import adminRoutes from "./routes/adminRoutes.js";
import learningRoutes from "./routes/learningRoutes.js";
import rewardsRoutes from "./routes/rewardsRoutes.js";
import storeRoutes from "./routes/storeRoutes.js";
import leaderboardRoutes from "./routes/leaderboardRoutes.js";
import certificateRoutes from "./routes/certificateRoutes.js";
import notificationRoutes from "./routes/notificationRoutes.js";
import telegramRoutes from "./routes/telegramRoutes.js";
import Course from "./models/Course.js";
import Enrollment from "./models/Enrollment.js";
import User from "./models/User.js";

const app = express();

app.set("trust proxy", 1);
app.disable("x-powered-by");

app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        imgSrc: ["'self'", "data:", "https:"],
        styleSrc: ["'self'"],
        styleSrcElem: ["'self'", "https://fonts.googleapis.com"],
        styleSrcAttr: ["'unsafe-inline'"],
        scriptSrc: ["'self'"],
      },
    },
  }),
);

app.use(
  cors({
    origin(requestOrigin, callback) {
      if (!requestOrigin) {
        return callback(null, true);
      }
      const allowedOrigins = getAllowedFrontendOrigins();
      if (allowedOrigins.includes(requestOrigin)) {
        return callback(null, true);
      }
      return callback(null, false);
    },
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization", "X-CSRF-Token", "X-Requested-With"],
    exposedHeaders: ["X-CSRF-Token"],
  }),
);

app.use(express.json({ limit: "512kb" }));
app.use(cookieParser());
app.use("/api", apiLimiter, rejectUnsafeMongoKeys, activityLogger);

app.get("/api/docs.json", (req, res) => {
  res.json(openApiSpec);
});
app.get("/api/health", (req, res) => {
  const health = getDatabaseHealth();
  res.status(health.ok ? 200 : 503).json(health);
});
app.use("/api/docs", swaggerUi.serve, swaggerUi.setup(openApiSpec));

app.use("/api/auth", authRoutes);
app.use("/api/courses", writeLimiter, courseRoutes);
app.use("/api/enrollments", writeLimiter, enrollmentRoutes);
app.use("/api/teacher", writeLimiter, teacherRoutes);
app.use("/api/teacher-applications", writeLimiter, teacherApplicationRoutes);
app.use("/api/admin", writeLimiter, adminRoutes);
app.use("/api/learning", writeLimiter, learningRoutes);
app.use("/api/rewards", writeLimiter, rewardsRoutes);
app.use("/api/store", writeLimiter, storeRoutes);
app.use("/api/shop", writeLimiter, storeRoutes);
app.use("/api/leaderboard", writeLimiter, leaderboardRoutes);
app.use("/api/certificates", certificateRoutes);
app.use("/api/notifications", writeLimiter, notificationRoutes);
app.use("/api/telegram", writeLimiter, telegramRoutes);
app.use("/api/activity", writeLimiter, activityRoutes);
app.use(
  "/course-covers",
  express.static(courseCoverDirectory, {
    dotfiles: "deny",
    index: false,
    immutable: true,
    maxAge: "1y",
    setHeaders(res) {
      res.setHeader("X-Content-Type-Options", "nosniff");
      res.setHeader("Cross-Origin-Resource-Policy", "cross-origin");
    },
  }),
);

app.get("/", (req, res) => {
  res.json({ status: "ok", service: "academia-api" });
});

app.get("/api/stats", async (req, res, next) => {
  try {
    const [totalCourses, totalStudents, totalInstructors, totalEnrollments] =
      await Promise.all([
        Course.countDocuments({ status: mongoose.trusted({ $ne: "draft" }) }),
        User.countDocuments({ role: "student" }),
        User.countDocuments({ role: mongoose.trusted({ $in: ["teacher", "instructor"] }) }),
        Enrollment.countDocuments(),
      ]);
    res.json({
      totalCourses,
      totalStudents,
      totalInstructors,
      totalEnrollments,
    });
  } catch (error) {
    next(error);
  }
});

app.use((req, res) => {
  res.status(404).json({ message: "Sahifa yoki yo‘nalish topilmadi." });
});

app.use((error, req, res, next) => {
  if (res.headersSent) {
    return next(error);
  }

  if (error?.name === "ValidationError" || error?.name === "CastError") {
    console.error(`[validation-error] ${req.method} ${req.originalUrl}: ${error.name} (${error.path || ""}): ${error.message}`);
    return res.status(400).json({ message: "So‘rov ma’lumotlari noto‘g‘ri." });
  }

  if (error?.code === 11000) {
    return res.status(409).json({ message: "Bu ma’lumot allaqachon mavjud." });
  }

  if (error?.name === "MulterError") {
    return res.status(400).json({ message: error.message || "Fayl yuklashda xatolik." });
  }

  if (error?.type === "entity.parse.failed") {
    return res
      .status(400)
      .json({ message: "So‘rov tanasida yaroqli JSON bo‘lishi kerak." });
  }

  if (error?.type === "entity.too.large") {
    return res.status(413).json({ message: "So‘rov hajmi juda katta." });
  }

  if (error?.name === "CourseCoverValidationError") {
    return res.status(400).json({ message: error.message });
  }

  console.error("Unhandled request error:", error);
  return res.status(500).json({ message: "Serverda ichki xatolik yuz berdi." });
});

export default app;
