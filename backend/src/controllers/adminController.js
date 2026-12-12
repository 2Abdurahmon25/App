import Course from "../models/Course.js";
import Enrollment from "../models/Enrollment.js";
import User from "../models/User.js";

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
    const [
      totalUsers,
      totalStudents,
      totalTeachers,
      totalCourses,
      publishedCourses,
      draftCourses,
      totalEnrollments,
    ] = await Promise.all([
      User.countDocuments(),
      User.countDocuments({ role: "student" }),
      User.countDocuments({ role: { $in: ["teacher", "instructor"] } }),
      Course.countDocuments(),
      Course.countDocuments({ status: "published" }),
      Course.countDocuments({ status: "draft" }),
      Enrollment.countDocuments(),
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
      },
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
    if (search) filter.$or = [{ title: search }, { category: search }];

    const [courses, total] = await Promise.all([
      Course.find(filter)
        .select("title category status teacher updatedAt")
        .populate("teacher", "name email")
        .sort({ updatedAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit),
      Course.countDocuments(filter),
    ]);

    return res.json({ courses, pagination: getPageInfo(page, limit, total) });
  } catch (error) {
    return next(error);
  }
}
