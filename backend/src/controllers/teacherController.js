import mongoose from "mongoose";
import Course from "../models/Course.js";
import Enrollment from "../models/Enrollment.js";
import User from "../models/User.js";
import { buildPaginatedResponse, parsePagination } from "../utils/pagination.js";

function isAdmin(req) {
  return req.user.role === "admin";
}

function teacherCourseFilter(req, extra = {}) {
  return isAdmin(req)
    ? extra
    : { ...extra, teacher: req.user.id };
}

function validObjectId(value) {
  return mongoose.isObjectIdOrHexString(value);
}

function countLessons(course) {
  return (course.curriculum || []).reduce(
    (total, module) => total + (module.lessons?.length || 0),
    0,
  );
}

export async function getTeacherDashboard(req, res, next) {
  try {
    const courseFilter = teacherCourseFilter(req);
    const courses = await Course.find(courseFilter)
      .populate("teacher", "name")
      .sort({ updatedAt: -1 });
    const courseIds = courses.map((course) => course._id);
    const enrollments = courseIds.length
      ? await Enrollment.find({ course: { $in: courseIds } })
          .populate("student", "name email")
          .populate("course", "title")
      : [];

    const byCourse = new Map();
    for (const enrollment of enrollments) {
      const courseId = String(enrollment.course?._id || enrollment.course);
      if (!byCourse.has(courseId)) byCourse.set(courseId, []);
      byCourse.get(courseId).push(enrollment);
    }

    const coursePerformance = courses.map((course) => {
      const entries = byCourse.get(String(course._id)) || [];
      const averageProgress = entries.length
        ? Math.round(entries.reduce((sum, entry) => sum + (entry.progressPercent || 0), 0) / entries.length)
        : 0;
      return {
        id: course._id,
        title: course.title,
        category: course.category,
        status: course.status,
        coverImage: course.coverImage || null,
        enrolledStudents: entries.length,
        averageProgress,
        lessonCount: countLessons(course),
        updatedAt: course.updatedAt,
      };
    });

    const totalCourses = courses.length;
    const publishedCourses = courses.filter((course) => course.status === "published").length;
    const draftCourses = courses.filter((course) => course.status === "draft").length;
    const uniqueStudentIds = new Set(
      enrollments.map((entry) => String(entry.student?._id || entry.student)).filter(Boolean),
    );
    const averageProgress = enrollments.length
      ? Math.round(enrollments.reduce((sum, entry) => sum + (entry.progressPercent || 0), 0) / enrollments.length)
      : 0;
    const completedEnrollments = enrollments.filter(
      (entry) => entry.status === "completed" || entry.progressPercent === 100,
    ).length;

    const recentActivity = [];
    for (const enrollment of enrollments) {
      recentActivity.push({
        type: "enrollment",
        date: enrollment.enrolledAt,
        studentName: enrollment.student?.name || "Talaba",
        courseTitle: enrollment.course?.title || "Kurs",
      });
      for (const activity of enrollment.activityLog || []) {
        recentActivity.push({
          type: "lesson",
          action: activity.action,
          date: activity.completedAt,
          studentName: enrollment.student?.name || "Talaba",
          courseTitle: enrollment.course?.title || "Kurs",
        });
      }
      if (enrollment.completedAt) {
        recentActivity.push({
          type: "completion",
          date: enrollment.completedAt,
          studentName: enrollment.student?.name || "Talaba",
          courseTitle: enrollment.course?.title || "Kurs",
        });
      }
    }
    recentActivity.sort((left, right) => new Date(right.date) - new Date(left.date));

    return res.json({
      stats: {
        totalCourses,
        publishedCourses,
        draftCourses,
        totalEnrolledStudents: uniqueStudentIds.size,
        averageProgress,
        completedEnrollments,
      },
      coursePerformance: coursePerformance.slice(0, 6),
      recentActivity: recentActivity.slice(0, 12),
    });
  } catch (error) {
    return next(error);
  }
}

export async function getTeacherCourses(req, res, next) {
  try {
    const filter = teacherCourseFilter(req);
    const pagination = parsePagination(req.query, { defaultLimit: 20, maxLimit: 50 });
    const [courses, total] = await Promise.all([
      Course.find(filter)
        .populate("teacher", "name")
        .sort({ updatedAt: -1 })
        .skip(pagination.skip)
        .limit(pagination.limit),
      Course.countDocuments(filter),
    ]);
    return res.json({
      courses,
      ...buildPaginatedResponse(courses, total, pagination),
    });
  } catch (error) {
    return next(error);
  }
}

export async function getTeacherStudents(req, res, next) {
  try {
    const courseFilter = teacherCourseFilter(req);
    const ownedCourses = await Course.find(courseFilter).select("_id title");
    const courseIds = ownedCourses.map((course) => course._id);
    if (!courseIds.length) {
      return res.json({ students: [], pagination: { page: 1, limit: 20, total: 0, totalPages: 1 } });
    }

    const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
    const limit = Math.min(50, Math.max(1, Number.parseInt(req.query.limit, 10) || 20));
    const search = typeof req.query.search === "string" ? req.query.search.trim() : "";
    const courseId = typeof req.query.course === "string" ? req.query.course.trim() : "";
    const status = typeof req.query.status === "string" ? req.query.status.trim() : "";

    const enrollmentFilter = { course: { $in: courseIds } };
    if (courseId) {
      if (!validObjectId(courseId) || !courseIds.some((id) => String(id) === courseId)) {
        return res.status(404).json({ message: "Kurs topilmadi." });
      }
      enrollmentFilter.course = courseId;
    }
    if (["active", "completed"].includes(status)) enrollmentFilter.status = status;

    if (search) {
      const escaped = search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const regex = new RegExp(escaped, "i");
      const matchingStudents = await User.find({
        role: "student",
        $or: [{ name: regex }, { email: regex }],
      }).select("_id");
      enrollmentFilter.student = {
        $in: matchingStudents.map((student) => student._id),
      };
    }

    const total = await Enrollment.countDocuments(enrollmentFilter);
    const start = (page - 1) * limit;
    const pageItems = await Enrollment.find(enrollmentFilter)
      .populate("student", "name email")
      .populate("course", "title")
      .sort({ enrolledAt: -1 })
      .skip(start)
      .limit(limit);
    const students = pageItems.map((entry) => ({
      enrollmentId: entry._id,
      studentId: entry.student?._id,
      name: entry.student?.name,
      email: entry.student?.email,
      courseId: entry.course?._id,
      courseTitle: entry.course?.title,
      enrolledAt: entry.enrolledAt,
      status: entry.status,
      progressPercent: entry.progressPercent,
      lastAccessedAt: entry.lastAccessedAt,
    }));

    return res.json({
      students,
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

export async function getTeacherStudent(req, res, next) {
  try {
    const { studentId } = req.params;
    if (!validObjectId(studentId)) {
      return res.status(400).json({ message: "Talaba ID raqami noto‘g‘ri." });
    }

    const ownedCourses = await Course.find(teacherCourseFilter(req)).select("_id title");
    const courseIds = ownedCourses.map((course) => course._id);
    const student = await User.findOne({ _id: studentId, role: "student" })
      .select("name email");
    if (!student) {
      return res.status(404).json({ message: "Talaba topilmadi." });
    }

    const enrollments = await Enrollment.find({
      student: studentId,
      course: { $in: courseIds },
    })
      .populate("course", "title category curriculum")
      .sort({ enrolledAt: -1 });

    if (!enrollments.length) {
      return res.status(404).json({ message: "Bu talaba sizning kurslaringizga yozilmagan." });
    }

    return res.json({
      student: { id: student._id, name: student.name, email: student.email },
      enrollments: enrollments.map((entry) => ({
        id: entry._id,
        courseId: entry.course?._id,
        courseTitle: entry.course?.title,
        enrolledAt: entry.enrolledAt,
        status: entry.status,
        progressPercent: entry.progressPercent,
        lastAccessedAt: entry.lastAccessedAt,
        completedLessons: entry.completedLessons,
      })),
    });
  } catch (error) {
    return next(error);
  }
}

export async function getTeacherAnalytics(req, res, next) {
  try {
    const ownedCourses = await Course.find(teacherCourseFilter(req));
    const courseIds = ownedCourses.map((course) => course._id);
    const enrollments = courseIds.length
      ? await Enrollment.find({ course: { $in: courseIds } })
      : [];

    const trends = new Map();
    for (const enrollment of enrollments) {
      const key = new Date(enrollment.enrolledAt).toISOString().slice(0, 10);
      trends.set(key, (trends.get(key) || 0) + 1);
    }

    const coursePerformance = ownedCourses.map((course) => {
      const entries = enrollments.filter((entry) => String(entry.course) === String(course._id));
      const averageProgress = entries.length
        ? Math.round(entries.reduce((sum, entry) => sum + (entry.progressPercent || 0), 0) / entries.length)
        : 0;
      const completions = entries.filter(
        (entry) => entry.status === "completed" || entry.progressPercent === 100,
      ).length;
      return {
        courseId: course._id,
        title: course.title,
        enrollments: entries.length,
        averageProgress,
        completionRate: entries.length ? Math.round((completions / entries.length) * 100) : 0,
      };
    }).sort((left, right) => right.enrollments - left.enrollments);

    return res.json({
      totalEnrollments: enrollments.length,
      averageProgress: enrollments.length
        ? Math.round(enrollments.reduce((sum, entry) => sum + (entry.progressPercent || 0), 0) / enrollments.length)
        : 0,
      enrollmentTrends: Array.from(trends.entries())
        .sort(([left], [right]) => left.localeCompare(right))
        .map(([date, count]) => ({ date, count })),
      coursePerformance,
    });
  } catch (error) {
    return next(error);
  }
}
