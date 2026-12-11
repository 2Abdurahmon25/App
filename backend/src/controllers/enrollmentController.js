import mongoose from "mongoose";
import Course from "../models/Course.js";
import Enrollment from "../models/Enrollment.js";

function isValidCourseId(courseId) {
  return mongoose.isObjectIdOrHexString(courseId);
}

// POST /api/enrollments/:courseId
export async function enrollInCourse(req, res, next) {
  const { courseId } = req.params;
  if (!isValidCourseId(courseId)) {
    return res.status(400).json({ message: "Kurs ID raqami noto‘g‘ri." });
  }

  try {
    const course = await Course.findById(courseId);
    if (!course || course.status === "draft") {
      return res.status(404).json({ message: "Kurs topilmadi." });
    }

    const existingEnrollment = await Enrollment.findOne({
      student: req.user.id,
      course: courseId,
    });
    if (existingEnrollment) {
      return res.status(409).json({ message: "Siz ushbu kursga allaqachon yozilgansiz." });
    }

    const enrollment = await Enrollment.create({
      student: req.user.id,
      course: courseId,
      status: "active",
    });

    return res.status(201).json({
      message: "Kursga muvaffaqiyatli yozildingiz.",
      enrollment,
    });
  } catch (error) {
    if (error?.code === 11000) {
      return res.status(409).json({ message: "Siz ushbu kursga allaqachon yozilgansiz." });
    }

    return next(error);
  }
}

// GET /api/enrollments/my
export async function getMyEnrollments(req, res, next) {
  try {
    const enrollments = await Enrollment.find({ student: req.user.id })
      .populate(
        "course",
        "title description category difficulty coverImage learningObjectives curriculum status teacher createdAt updatedAt",
      )
      .sort({ enrolledAt: -1 });

    const activeEnrollments = enrollments.filter((entry) => Boolean(entry.course));
    return res.json({ enrollments: activeEnrollments });
  } catch (error) {
    return next(error);
  }
}

// GET /api/enrollments/:courseId/status
export async function getEnrollmentStatus(req, res, next) {
  const { courseId } = req.params;
  if (!isValidCourseId(courseId)) {
    return res.status(400).json({ message: "Kurs ID raqami noto‘g‘ri." });
  }

  try {
    const course = await Course.findById(courseId);
    if (!course || course.status === "draft") {
      return res.status(404).json({ message: "Kurs topilmadi." });
    }

    const enrollment = await Enrollment.findOne({
      student: req.user.id,
      course: courseId,
    });

    return res.json({
      enrolled: Boolean(enrollment),
      enrollment: enrollment || null,
    });
  } catch (error) {
    return next(error);
  }
}

// PATCH /api/enrollments/:courseId/lessons/:lessonId
export async function toggleLessonProgress(req, res, next) {
  const { courseId, lessonId } = req.params;
  if (!isValidCourseId(courseId) || !lessonId) {
    return res.status(400).json({ message: "Kurs yoki dars ID raqami noto‘g‘ri." });
  }

  try {
    const [course, enrollment] = await Promise.all([
      Course.findById(courseId),
      Enrollment.findOne({ student: req.user.id, course: courseId }),
    ]);

    if (!course || course.status === "draft") {
      return res.status(404).json({ message: "Kurs topilmadi." });
    }
    if (!enrollment) {
      return res.status(403).json({ message: "Siz ushbu kursga yozilmagansiz." });
    }

    const allLessons = [];
    for (const mod of course.curriculum || []) {
      for (const lesson of mod.lessons || []) {
        allLessons.push({
          id: String(lesson._id),
          durationMinutes: lesson.durationMinutes || 0,
        });
      }
    }

    const targetLesson = allLessons.find((l) => l.id === String(lessonId));
    if (!targetLesson) {
      return res.status(404).json({ message: "Dars topilmadi." });
    }

    const completedSet = new Set(enrollment.completedLessons || []);
    if (completedSet.has(String(lessonId))) {
      completedSet.delete(String(lessonId));
    } else {
      completedSet.add(String(lessonId));
      enrollment.activityLog.push({
        lessonId: String(lessonId),
        completedAt: new Date(),
        minutes: targetLesson.durationMinutes,
      });
    }

    enrollment.completedLessons = Array.from(completedSet);
    const totalLessons = allLessons.length;
    const progressPercent = totalLessons > 0
      ? Math.round((enrollment.completedLessons.length / totalLessons) * 100)
      : 0;

    enrollment.progressPercent = progressPercent;
    enrollment.lastAccessedAt = new Date();
    if (progressPercent === 100 && totalLessons > 0) {
      enrollment.status = "completed";
      enrollment.completedAt = enrollment.completedAt || new Date();
    } else {
      enrollment.status = "active";
      enrollment.completedAt = null;
    }

    await enrollment.save();
    return res.json({ enrollment });
  } catch (error) {
    return next(error);
  }
}

// GET /api/enrollments/dashboard
export async function getStudentDashboard(req, res, next) {
  try {
    const enrollments = await Enrollment.find({ student: req.user.id })
      .populate({
        path: "course",
        select: "title description category difficulty coverImage curriculum status teacher createdAt",
        populate: { path: "teacher", select: "name" },
      })
      .sort({ lastAccessedAt: -1, enrolledAt: -1 });

    const validEnrollments = enrollments.filter((e) => Boolean(e.course));
    const totalEnrolled = validEnrollments.length;
    const completedCount = validEnrollments.filter(
      (e) => e.status === "completed" || e.progressPercent === 100,
    ).length;
    const inProgressCount = totalEnrolled - completedCount;

    const overallProgress = totalEnrolled > 0
      ? Math.round(
          validEnrollments.reduce((sum, e) => sum + (e.progressPercent || 0), 0) / totalEnrolled,
        )
      : 0;

    // Build last 7 days weekly activity from real activityLog entries
    const dayNames = ["Yak", "Dush", "Sesh", "Chor", "Pay", "Jum", "Shan"];
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const days = [];
    for (let i = 6; i >= 0; i -= 1) {
      const d = new Date(today);
      d.setDate(today.getDate() - i);
      days.push({
        dateKey: d.toISOString().slice(0, 10),
        label: dayNames[d.getDay()],
        lessonsCompleted: 0,
        minutesLearned: 0,
      });
    }
    const dayMap = new Map(days.map((d) => [d.dateKey, d]));

    const recentActivity = [];
    for (const enrollment of validEnrollments) {
      for (const entry of enrollment.activityLog || []) {
        const dt = new Date(entry.completedAt);
        const key = dt.toISOString().slice(0, 10);
        if (dayMap.has(key)) {
          const bucket = dayMap.get(key);
          bucket.lessonsCompleted += 1;
          bucket.minutesLearned += entry.minutes || 0;
        }
        recentActivity.push({
          courseId: enrollment.course._id,
          courseTitle: enrollment.course.title,
          lessonId: entry.lessonId,
          completedAt: entry.completedAt,
          minutes: entry.minutes || 0,
        });
      }
    }

    recentActivity.sort((a, b) => new Date(b.completedAt) - new Date(a.completedAt));

    return res.json({
      stats: {
        totalEnrolled,
        inProgressCount,
        completedCount,
        overallProgress,
      },
      weeklyActivity: days,
      recentActivity: recentActivity.slice(0, 8),
      enrollments: validEnrollments,
    });
  } catch (error) {
    return next(error);
  }
}
