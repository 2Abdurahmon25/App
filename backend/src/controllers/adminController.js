import Course from "../models/Course.js";
import AuditLog from "../models/AuditLog.js";
import Notification from "../models/Notification.js";
import UserActivity from "../models/UserActivity.js";
import { recordAuditLog } from "../services/auditService.js";
import Enrollment from "../models/Enrollment.js";
import User from "../models/User.js";
import TeacherApplication from "../models/TeacherApplication.js";
import { publicTeacherApplication } from "./teacherApplicationController.js";
import {
  Announcement,
  CourseReview,
  Discussion,
  LessonBookmark,
  LessonNote,
  Quiz,
  QuizAttempt,
} from "../models/Learning.js";
import { isStoredCourseCover, removeCourseCover } from "../services/courseCoverStorage.js";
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
      unreadNotifications,
      recentAuditLogs,
      recentUsers,
      recentCourses,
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
      dbReady ? Notification.countDocuments({ recipient: req.user.id, read: false }).catch(() => 0) : Promise.resolve(0),
      dbReady
        ? AuditLog.find()
            .sort({ createdAt: -1 })
            .limit(6)
            .populate("actor", "name email role")
            .lean()
            .catch(() => [])
        : Promise.resolve([]),
      dbReady
        ? User.find()
            .select("name email role emailVerified createdAt")
            .sort({ createdAt: -1 })
            .limit(5)
            .lean()
            .catch(() => [])
        : Promise.resolve([]),
      dbReady
        ? Course.find()
            .select("title category status updatedAt teacher translations")
            .populate("teacher", "name")
            .sort({ updatedAt: -1 })
            .limit(5)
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
        unreadNotifications,
      },
      recentAuditLogs,
      recentUsers,
      recentCourses,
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

// PATCH /api/admin/users/:userId
export async function updateAdminUser(req, res, next) {
  const { userId } = req.params;
  if (!mongoose.isObjectIdOrHexString(userId)) {
    return res.status(400).json({ message: "Foydalanuvchi ID raqami noto‘g‘ri." });
  }
  const { name, email, role, emailVerified } = req.body || {};

  try {
    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({ message: "Foydalanuvchi topilmadi." });
    }
    const isSelf = String(req.user.id).toLowerCase() === userId.toLowerCase();
    if (user.role === "admin" && !isSelf) {
      return res.status(403).json({ message: "Boshqa administrator hisobini tahrirlab bo‘lmaydi." });
    }

    const updates = {};
    if (typeof name === "string") {
      const trimmed = name.trim();
      if (!trimmed || trimmed.length > 80) {
        return res.status(400).json({ message: "Ism 1–80 belgi bo‘lishi kerak." });
      }
      user.name = trimmed;
      updates.name = trimmed;
    }

    if (typeof email === "string") {
      const normalized = email.trim().toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized)) {
        return res.status(400).json({ message: "Elektron pochta manzili noto‘g‘ri." });
      }
      if (normalized !== user.email) {
        const existing = await User.findOne({ email: normalized, _id: { $ne: user._id } }).select("_id").lean();
        if (existing) {
          return res.status(409).json({ message: "Bu elektron pochta allaqachon ro‘yxatdan o‘tgan." });
        }
        user.email = normalized;
        updates.email = normalized;
      }
    }

    if (typeof emailVerified === "boolean") {
      user.emailVerified = emailVerified;
      updates.emailVerified = emailVerified;
    }

    let roleChanged = false;
    if (role !== undefined && role !== user.role) {
      if (isSelf) {
        return res.status(403).json({ message: "O‘z hisobingiz rolini o‘zgartira olmaysiz." });
      }
      if (user.role === "admin") {
        return res.status(403).json({ message: "Administrator rolini o‘zgartirib bo‘lmaydi." });
      }
      if (!["student", "teacher"].includes(role)) {
        return res.status(400).json({ message: "Foydalanuvchi roli noto‘g‘ri." });
      }
      user.role = role;
      updates.newRole = role;
      roleChanged = true;
    }

    await user.save();
    if (roleChanged) {
      await revokeAllUserSessions(user._id);
    }

    await recordAuditLog({
      actor: req.user.id,
      actorRole: req.user.role,
      action: "admin.user_updated",
      targetType: "user",
      targetId: user._id,
      metadata: updates,
      ipAddress: req.ip,
    });

    return res.status(200).json({
      user: {
        _id: user._id,
        id: user.id || String(user._id),
        name: user.name,
        email: user.email,
        role: user.role === "instructor" ? "teacher" : user.role,
        emailVerified: Boolean(user.emailVerified),
        createdAt: user.createdAt,
      },
    });
  } catch (error) {
    return next(error);
  }
}

// DELETE /api/admin/users/:userId
export async function deleteAdminUser(req, res, next) {
  const { userId } = req.params;
  if (!mongoose.isObjectIdOrHexString(userId)) {
    return res.status(400).json({ message: "Foydalanuvchi ID raqami noto‘g‘ri." });
  }
  if (String(req.user.id).toLowerCase() === userId.toLowerCase()) {
    return res.status(403).json({ message: "O‘z hisobingizni o‘chira olmaysiz." });
  }

  try {
    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({ message: "Foydalanuvchi topilmadi." });
    }
    if (user.role === "admin") {
      return res.status(403).json({ message: "Administrator hisobini o‘chirib bo‘lmaydi." });
    }

    await Promise.all([
      revokeAllUserSessions(user._id),
      Enrollment.deleteMany({ student: user._id }).catch(() => {}),
      LessonBookmark.deleteMany({ student: user._id }).catch(() => {}),
      LessonNote.deleteMany({ student: user._id }).catch(() => {}),
      TeacherApplication.deleteMany({ user: user._id }).catch(() => {}),
      User.deleteOne({ _id: user._id }),
    ]);

    await recordAuditLog({
      actor: req.user.id,
      actorRole: req.user.role,
      action: "admin.user_deleted",
      targetType: "user",
      targetId: user._id,
      metadata: { email: user.email, role: user.role },
      ipAddress: req.ip,
    });

    return res.status(200).json({ message: "Foydalanuvchi o‘chirildi." });
  } catch (error) {
    return next(error);
  }
}

// DELETE /api/admin/courses/:courseId
export async function deleteAdminCourse(req, res, next) {
  const { courseId } = req.params;
  if (!mongoose.isObjectIdOrHexString(courseId)) {
    return res.status(400).json({ message: "Kurs ID raqami noto‘g‘ri." });
  }

  try {
    const course = await Course.findById(courseId);
    if (!course) {
      return res.status(404).json({ message: "Kurs topilmadi." });
    }

    const coverImage = course.coverImage;
    await Promise.all([
      Enrollment.deleteMany({ course: courseId }).catch(() => {}),
      CourseReview.deleteMany({ course: courseId }).catch(() => {}),
      Quiz.deleteMany({ course: courseId }).catch(() => {}),
      QuizAttempt.deleteMany({ course: courseId }).catch(() => {}),
      Announcement.deleteMany({ course: courseId }).catch(() => {}),
      Discussion.deleteMany({ course: courseId }).catch(() => {}),
      LessonNote.deleteMany({ course: courseId }).catch(() => {}),
      LessonBookmark.deleteMany({ course: courseId }).catch(() => {}),
      Course.deleteOne({ _id: courseId }),
    ]);

    if (isStoredCourseCover(coverImage)) {
      await removeCourseCover(coverImage).catch(() => {});
    }

    await recordAuditLog({
      actor: req.user.id,
      actorRole: req.user.role,
      action: "admin.course_deleted",
      targetType: "course",
      targetId: courseId,
      metadata: { title: course.title },
      ipAddress: req.ip,
    });

    return res.status(200).json({ message: "Kurs o‘chirildi." });
  } catch (error) {
    return next(error);
  }
}

// GET /api/admin/analytics
export async function getAdminAnalytics(req, res, next) {
  try {
    const range = ["7d", "30d", "90d", "all"].includes(req.query.range) ? req.query.range : "30d";
    const daysMap = { "7d": 7, "30d": 30, "90d": 90 };
    const since = range === "all"
      ? null
      : new Date(Date.now() - daysMap[range] * 24 * 60 * 60 * 1000);

    const userMatch = since ? { createdAt: { $gte: since } } : {};
    const enrollMatch = since ? { enrolledAt: { $gte: since } } : {};

    const [
      userTrend,
      enrollmentTrend,
      statusBreakdown,
      progressAgg,
      topCourses,
      lowEngagementCourses,
    ] = await Promise.all([
      User.aggregate([
        { $match: userMatch },
        {
          $group: {
            _id: { $dateToString: { format: "%Y-%m-%d", date: "$createdAt" } },
            count: { $sum: 1 },
          },
        },
        { $sort: { _id: 1 } },
        { $limit: 90 },
      ]),
      Enrollment.aggregate([
        { $match: enrollMatch },
        {
          $group: {
            _id: { $dateToString: { format: "%Y-%m-%d", date: "$enrolledAt" } },
            count: { $sum: 1 },
          },
        },
        { $sort: { _id: 1 } },
        { $limit: 90 },
      ]),
      Enrollment.aggregate([
        { $group: { _id: "$status", count: { $sum: 1 } } },
      ]),
      Enrollment.aggregate([
        {
          $group: {
            _id: null,
            avgProgress: { $avg: "$progressPercent" },
            total: { $sum: 1 },
          },
        },
      ]),
      Enrollment.aggregate([
        {
          $group: {
            _id: "$course",
            enrollments: { $sum: 1 },
            avgProgress: { $avg: "$progressPercent" },
            completed: {
              $sum: { $cond: [{ $eq: ["$status", "completed"] }, 1, 0] },
            },
          },
        },
        { $sort: { enrollments: -1 } },
        { $limit: 6 },
        {
          $lookup: {
            from: Course.collection.name,
            localField: "_id",
            foreignField: "_id",
            as: "courseDoc",
          },
        },
        { $unwind: { path: "$courseDoc", preserveNullAndEmptyArrays: true } },
        {
          $project: {
            _id: 1,
            enrollments: 1,
            avgProgress: { $round: ["$avgProgress", 0] },
            completed: 1,
            title: "$courseDoc.title",
            category: "$courseDoc.category",
            translations: "$courseDoc.translations",
          },
        },
      ]),
      Course.aggregate([
        { $match: { status: "published" } },
        {
          $lookup: {
            from: Enrollment.collection.name,
            localField: "_id",
            foreignField: "course",
            as: "enrolls",
          },
        },
        {
          $project: {
            title: 1,
            category: 1,
            translations: 1,
            enrollments: { $size: "$enrolls" },
          },
        },
        { $sort: { enrollments: 1, updatedAt: -1 } },
        { $limit: 5 },
      ]),
    ]);

    const enrollmentStatusCounts = { active: 0, completed: 0, dropped: 0 };
    for (const row of statusBreakdown) {
      if (row._id && Object.hasOwn(enrollmentStatusCounts, row._id)) {
        enrollmentStatusCounts[row._id] = row.count;
      }
    }

    return res.status(200).json({
      range,
      userTrend: userTrend.map((r) => ({ date: r._id, count: r.count })),
      enrollmentTrend: enrollmentTrend.map((r) => ({ date: r._id, count: r.count })),
      enrollmentStatusCounts,
      averageProgress: Math.round(progressAgg[0]?.avgProgress || 0),
      topCourses,
      lowEngagementCourses,
    });
  } catch (error) {
    return next(error);
  }
}

// GET /api/admin/enrollments
export async function getAdminEnrollments(req, res, next) {
  try {
    const { page, limit } = getPagination(req.query);
    const skip = (page - 1) * limit;
    const status = typeof req.query.status === "string" ? req.query.status : "";
    if (status && status !== "all" && !["active", "completed", "dropped"].includes(status)) {
      return res.status(400).json({ message: "Yozilish holati noto‘g‘ri." });
    }

    const filter = {};
    if (status && status !== "all") filter.status = status;

    const search = getSearchRegex(req.query.search);
    if (search) {
      const [matchingStudents, matchingCourses] = await Promise.all([
        User.distinct("_id", { $or: [{ name: search }, { email: search }] }),
        Course.distinct("_id", {
          $or: [
            { title: search },
            { "translations.uz.title": search },
            { "translations.ru.title": search },
            { "translations.en.title": search },
          ],
        }),
      ]);
      filter.$or = [
        { student: { $in: matchingStudents } },
        { course: { $in: matchingCourses } },
      ];
    }

    const sortMap = {
      newest: { enrolledAt: -1 },
      progress_desc: { progressPercent: -1, enrolledAt: -1 },
      progress_asc: { progressPercent: 1, enrolledAt: -1 },
      last_accessed: { lastAccessedAt: -1 },
    };
    const sort = sortMap[req.query.sort] || sortMap.newest;

    const [enrollments, total] = await Promise.all([
      Enrollment.find(filter)
        .sort(sort)
        .skip(skip)
        .limit(limit)
        .populate("student", "name email")
        .populate("course", "title category translations")
        .lean(),
      Enrollment.countDocuments(filter),
    ]);

    return res.status(200).json({
      enrollments,
      pagination: getPageInfo(page, limit, total),
    });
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
