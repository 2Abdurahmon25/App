import TeacherApplication from "../models/TeacherApplication.js";
import { recordAuditLog } from "../services/auditService.js";

function normalizeExpertise(value) {
  if (Array.isArray(value)) {
    return value
      .map((item) => String(item || "").trim())
      .filter(Boolean)
      .slice(0, 10);
  }
  if (typeof value === "string") {
    return value
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean)
      .slice(0, 10);
  }
  return [];
}

function isValidOptionalUrl(value) {
  if (!value) return true;
  try {
    const parsed = new URL(value);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

export function publicTeacherApplication(app) {
  return {
    id: app._id,
    user: app.user && typeof app.user === "object" && app.user._id
      ? {
          id: app.user._id,
          name: app.user.name,
          email: app.user.email,
          role: app.user.role,
        }
      : app.user,
    bio: app.bio,
    expertise: app.expertise || [],
    portfolioUrl: app.portfolioUrl || "",
    status: app.status,
    reviewNote: app.reviewNote || "",
    reviewedAt: app.reviewedAt || null,
    createdAt: app.createdAt,
    updatedAt: app.updatedAt,
  };
}

// GET /api/teacher-applications/me
export async function getMyTeacherApplication(req, res, next) {
  try {
    const application = await TeacherApplication.findOne({ user: req.user.id })
      .sort({ createdAt: -1 });
    return res.status(200).json({
      application: application ? publicTeacherApplication(application) : null,
    });
  } catch (error) {
    return next(error);
  }
}

// POST /api/teacher-applications
export async function submitTeacherApplication(req, res, next) {
  try {
    if (req.user.role !== "student") {
      return res.status(400).json({
        message: "Only student accounts can apply to become a teacher.",
      });
    }

    const bio = String(req.body?.bio || "").trim();
    const portfolioUrl = String(req.body?.portfolioUrl || "").trim();
    const expertise = normalizeExpertise(req.body?.expertise);

    if (bio.length < 20 || bio.length > 1200) {
      return res.status(400).json({
        message: "Please write between 20 and 1200 characters about your teaching background.",
      });
    }
    if (!isValidOptionalUrl(portfolioUrl)) {
      return res.status(400).json({
        message: "Portfolio URL must start with http:// or https://.",
      });
    }

    const existingPending = await TeacherApplication.findOne({
      user: req.user.id,
      status: "pending",
    });
    if (existingPending) {
      return res.status(409).json({
        message: "You already have a pending teacher application.",
      });
    }

    const application = await TeacherApplication.create({
      user: req.user.id,
      bio,
      expertise,
      portfolioUrl,
      status: "pending",
    });

    await recordAuditLog({
      actor: req.user.id,
      actorRole: req.user.role,
      action: "teacher_application.submitted",
      targetType: "teacher_application",
      targetId: application._id,
      metadata: { expertiseCount: expertise.length },
      ipAddress: req.ip,
    });

    return res.status(201).json({
      application: publicTeacherApplication(application),
    });
  } catch (error) {
    if (error?.code === 11000) {
      return res.status(409).json({
        message: "You already have a pending teacher application.",
      });
    }
    return next(error);
  }
}
