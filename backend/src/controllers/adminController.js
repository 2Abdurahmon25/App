import Course from "../models/Course.js";
import AuditLog from "../models/AuditLog.js";
import UserActivity from "../models/UserActivity.js";
import { recordAuditLog } from "../services/auditService.js";
import Enrollment from "../models/Enrollment.js";
import User from "../models/User.js";
import TeacherApplication from "../models/TeacherApplication.js";
import { publicTeacherApplication } from "./teacherApplicationController.js";
import { revokeAllUserSessions } from "../services/tokenService.js";
import mongoose from "mongoose";

const userRoles = ["student", "teacher", "instructor", "admin"];

function getPagination(query) {
  return {
    page: Math.max(1, Number.parseInt(query.page, 10) || 1),
    limit: Math.min(50, Math.max(1, Number.parseInt(query.limit, 10) || 20)),
  };
}

function getSearchRegex(value) {
  const search = typeof value === "string" ? value.trim() : "";
  if (!search) return null;
  return new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
}

function getPageInfo(page, limit, total) {
  return { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) };
}

export async function getAdminDashboard(req, res, next) {
  try {
    const dbReady = mongoose.connection.readyState === 1;
    const [
      totalUsers,
      totalStudents,
      totalTeachers,
      totalCourses,
      publishedCourses,
      draftCourses,
      totalEnrollments,
      pendingApplications,
      verifiedUsers,
      recentAuditLogs,
    ] = await Promise.all([
      User.countDocuments(),
      User.countDocuments({ role: "student" }),
      User.countDocuments({ role: { $in: ["teacher", "instructor"] } }),
      Course.countDocuments(),
      Course.countDocuments({ status: "published" }),
      Course.countDocuments({ status: "draft" }),
      Enrollment.countDocuments(),
      dbReady ? TeacherApplication.countDocuments({ status: "pending" }).catch(() => 0) : Promise.resolve(0),
      dbReady ? User.countDocuments({ emailVerified: true }).catch(() => 0) : Promise.resolve(0),
      dbReady
        ? AuditLog.find()
            .sort({ createdAt: -1 })
            .limit(6)
            .populate("actor", "name email role")
            .lean()
            .catch(() => [])
        : Promise.resolve([]),
    ]);

    return res.json({
      stats: {
        totalUsers,
        totalStudents,
        totalTeachers,
        totalCourses,
        publishedCourses,
        draftCourses,
        totalEnrollments,
        pendingApplications,
        verifiedUsers,
      },
      recentAuditLogs,
    });
  } catch (error) {
    return next(error);
  }
}

export async function getAdminUsers(req, res, next) {
  try {
    const { page, limit } = getPagination(req.query);
    const role = typeof req.query.role === "string" ? req.query.role : "";
    if (role && role !== "all" && !userRoles.includes(role)) {
      return res.status(400).json({ message: "Foydalanuvchi roli noto‘g‘ri." });
    }

    const filter = {};
    if (role === "teacher") filter.role = { $in: ["teacher", "instructor"] };
    else if (role && role !== "all") filter.role = role;

    const search = getSearchRegex(req.query.search);
    if (search) filter.$or = [{ name: search }, { email: search }];

    const [users, total] = await Promise.all([
      User.find(filter)
        .select("name email role emailVerified createdAt")
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit),
      User.countDocuments(filter),
    ]);

    return res.json({ users, pagination: getPageInfo(page, limit, total) });
  } catch (error) {
    return next(error);
  }
}

export async function getAdminTeachers(req, res, next) {
  try {
    const { page, limit } = getPagination(req.query);
    const filter = { role: { $in: ["teacher", "instructor"] } };
    const search = getSearchRegex(req.query.search);
    if (search) filter.$or = [{ name: search }, { email: search }];

    const [teachers, total] = await Promise.all([
      User.find(filter)
        .select("name email role emailVerified createdAt")
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit),
      User.countDocuments(filter),
    ]);

    const teacherIds = teachers.map((teacher) => teacher._id);
    const courseCounts = teacherIds.length
      ? await Course.aggregate([
          { $match: { teacher: { $in: teacherIds } } },
          { $group: { _id: "$teacher", courseCount: { $sum: 1 } } },
        ])
      : [];
    const countsByTeacher = new Map(
      courseCounts.map((entry) => [String(entry._id), entry.courseCount]),
    );

    return res.json({
      teachers: teachers.map((teacher) => ({
        ...teacher.toObject(),
        courseCount: countsByTeacher.get(String(teacher._id)) || 0,
      })),
      pagination: getPageInfo(page, limit, total),
    });
  } catch (error) {
    return next(error);
  }
}

export async function getAdminCourses(req, res, next) {
  try {
    const { page, limit } = getPagination(req.query);
    const status = typeof req.query.status === "string" ? req.query.status : "";
    if (status && status !== "all" && !["draft", "published"].includes(status)) {
      return res.status(400).json({ message: "Kurs holati noto‘g‘ri." });
    }

    const filter = {};
    if (status && status !== "all") filter.status = status;
    const search = getSearchRegex(req.query.search);
    if (search) {
      filter.$or = [
        { title: search },
        { category: search },
        { "translations.uz.title": search },
        { "translations.ru.title": search },
        { "translations.en.title": search },
      ];
    }

    const [courses, total] = await Promise.all([
      Course.find(filter)
        .select("title category status teacher updatedAt translations")
        .populate("teacher", "name email")
        .sort({ updatedAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit),
      Course.countDocuments(filter),
    ]);

    let enrollmentMap = new Map();
    if (courses.length > 0 && mongoose.connection.readyState === 1) {
      try {
        const courseIds = courses.map((course) => course._id);
        const rows = await Enrollment.aggregate([
          { $match: { course: { $in: courseIds } } },
          { $group: { _id: "$course", count: { $sum: 1 } } },
        ]);
        enrollmentMap = new Map(rows.map((row) => [String(row._id), row.count]));
      } catch {
        enrollmentMap = new Map();
      }
    }

    const enrichedCourses = courses.map((course) => {
      const plain = typeof course.toObject === "function" ? course.toObject() : { ...course };
      plain.enrollmentCount = enrollmentMap.get(String(plain._id)) ?? 0;
      return plain;
    });

    return res.json({ courses: enrichedCourses, pagination: getPageInfo(page, limit, total) });
  } catch (error) {
    return next(error);
  }
}

function publicAdminUser(user) {
  return {
    id: user.id || String(user._id),
    name: user.name,
    email: user.email,
    role: user.role === "instructor" ? "teacher" : user.role,
  };
}

// PATCH /api/admin/users/:userId/role
export async function updateAdminUserRole(req, res, next) {
  const { userId } = req.params;
  const { role } = req.body || {};
  if (!mongoose.isObjectIdOrHexString(userId) || !["student", "teacher"].includes(role)) {
    return res.status(400).json({ message: "Foydalanuvchi ID raqami yoki roli noto‘g‘ri." });
  }
  if (String(req.user.id).toLowerCase() === userId.toLowerCase()) {
    return res.status(403).json({ message: "O‘z hisobingiz rolini o‘zgartira olmaysiz." });
  }

  try {
    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({ message: "Foydalanuvchi topilmadi." });
    }
    if (user.role === "admin") {
      return res.status(403).json({ message: "Administrator hisoblarining rolini o‘zgartirib bo‘lmaydi." });
    }

    user.role = role;
    await user.save();
    await revokeAllUserSessions(user._id);
    await recordAuditLog({
      actor: req.user.id,
      actorRole: req.user.role,
      action: "admin.user_role_updated",
      targetType: "user",
      targetId: user._id,
      metadata: { newRole: role },
      ipAddress: req.ip,
    });
    return res.status(200).json({ user: publicAdminUser(user) });
  } catch (error) {
    return next(error);
  }
}

// PATCH /api/admin/courses/:courseId/status
export async function updateAdminCourseStatus(req, res, next) {
  const { courseId } = req.params;
  const { status } = req.body || {};
  if (!mongoose.isObjectIdOrHexString(courseId) || !["draft", "published"].includes(status)) {
    return res.status(400).json({ message: "Kurs ID raqami yoki holati noto‘g‘ri." });
  }

  try {
    const course = await Course.findById(courseId);
    if (!course) {
      return res.status(404).json({ message: "Kurs topilmadi." });
    }

    course.status = status;
    await course.save();
    await recordAuditLog({
      actor: req.user.id,
      actorRole: req.user.role,
      action: "admin.course_status_updated",
      targetType: "course",
      targetId: course._id,
      metadata: { status },
      ipAddress: req.ip,
    });
    return res.status(200).json({ course });
  } catch (error) {
    return next(error);
  }
}

// GET /api/admin/audit-logs
export async function getAdminAuditLogs(req, res, next) {
  try {
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 25));
    const skip = (page - 1) * limit;
    const action = typeof req.query.action === "string" ? req.query.action.trim() : "";
    const filter = action && action !== "all" ? { action } : {};

    const [logs, total] = await Promise.all([
      AuditLog.find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .populate("actor", "name email role")
        .lean(),
      AuditLog.countDocuments(filter),
    ]);

    return res.status(200).json({
      logs,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    });
  } catch (error) {
    return next(error);
  }
}

// GET /api/admin/activity
export async function getAdminActivityLogs(req, res, next) {
  try {
    const { page, limit } = getPagination(req.query);
    const skip = (page - 1) * limit;
    const eventType = typeof req.query.eventType === "string" ? req.query.eventType.trim() : "";
    const filter = eventType && eventType !== "all" ? { eventType } : {};

    const [activities, total] = await Promise.all([
      UserActivity.find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .populate("user", "name email role")
        .lean(),
      UserActivity.countDocuments(filter),
    ]);

    return res.status(200).json({
      activities,
      pagination: getPageInfo(page, limit, total),
    });
  } catch (error) {
    return next(error);
  }
}

// GET /api/admin/teacher-applications
export async function getAdminTeacherApplications(req, res, next) {
  try {
    const { page, limit } = getPagination(req.query);
    const statusFilter = ["pending", "approved", "rejected"].includes(req.query.status)
      ? { status: req.query.status }
      : {};
    const skip = (page - 1) * limit;

    const [applications, total] = await Promise.all([
      TeacherApplication.find(statusFilter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .populate("user", "name email role"),
      TeacherApplication.countDocuments(statusFilter),
    ]);

    return res.status(200).json({
      applications: applications.map(publicTeacherApplication),
      pagination: getPageInfo(page, limit, total),
    });
  } catch (error) {
    return next(error);
  }
}

// PATCH /api/admin/teacher-applications/:applicationId/review
export async function reviewAdminTeacherApplication(req, res, next) {
  const { applicationId } = req.params;
  const decision = req.body?.decision;
  const reviewNote = String(req.body?.reviewNote || "").trim().slice(0, 600);

  if (!mongoose.isObjectIdOrHexString(applicationId) || !["approved", "rejected"].includes(decision)) {
    return res.status(400).json({ message: "Invalid application ID or decision." });
  }

  try {
    const application = await TeacherApplication.findById(applicationId).populate("user", "name email role");
    if (!application) {
      return res.status(404).json({ message: "Teacher application not found." });
    }
    if (application.status !== "pending") {
      return res.status(409).json({ message: "This application has already been reviewed." });
    }

    application.status = decision;
    application.reviewNote = reviewNote;
    application.reviewedBy = req.user.id;
    application.reviewedAt = new Date();
    await application.save();

    if (decision === "approved" && application.user) {
      const user = await User.findById(application.user._id || application.user);
      if (user && user.role === "student") {
        user.role = "teacher";
        await user.save();
        await revokeAllUserSessions(user._id);
      }
    }

    await recordAuditLog({
      actor: req.user.id,
      actorRole: req.user.role,
      action: decision === "approved"
        ? "admin.teacher_application_approved"
        : "admin.teacher_application_rejected",
      targetType: "teacher_application",
      targetId: application._id,
      metadata: {
        applicantId: application.user?._id || application.user,
        decision,
      },
      ipAddress: req.ip,
    });

    return res.status(200).json({
      application: publicTeacherApplication(application),
    });
  } catch (error) {
    return next(error);
  }
}
