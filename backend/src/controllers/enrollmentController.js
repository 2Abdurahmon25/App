import mongoose from "mongoose";
import { recordAuditLog } from "../services/auditService.js";
import Course from "../models/Course.js";
import Certificate from "../models/Certificate.js";
import Enrollment from "../models/Enrollment.js";
import { Announcement, LessonBookmark, Quiz, QuizAttempt } from "../models/Learning.js";
import { publicQuiz } from "../services/learningSanitizers.js";
import {
  filterPublishedBookmarks,
  publishedLessons,
  sanitizeStudentEnrollment,
} from "../services/courseSanitizers.js";
import User from "../models/User.js";
import SparkTransaction from "../models/SparkTransaction.js";
import {
  unlockEarnedBadges,
  updateStreakForActivity,
} from "../services/streakAndBadges.js";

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
    if (!course || course.status === "draft" || course.status === "archived") {
      return res.status(404).json({ message: "Kurs topilmadi." });
    }

    if (Array.isArray(course.prerequisiteCourses) && course.prerequisiteCourses.length > 0) {
      const completedPrereqs = await Enrollment.countDocuments({
        student: req.user.id,
        course: { $in: course.prerequisiteCourses },
        status: "completed",
      });
      if (completedPrereqs < course.prerequisiteCourses.length) {
        return res.status(403).json({
          message: "Ushbu kursga yozilish uchun avval talab qilingan kurslarni yakunlashingiz kerak.",
        });
      }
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

    await recordAuditLog({
      actor: req.user.id,
      actorRole: req.user.role,
      action: "enrollment.created",
      targetType: "course",
      targetId: courseId,
      ipAddress: req.ip,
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

// DELETE /api/enrollments/:courseId
export async function unenrollCourse(req, res, next) {
  const { courseId } = req.params;
  if (!isValidCourseId(courseId)) {
    return res.status(400).json({ message: "Kurs ID raqami noto‘g‘ri." });
  }

  try {
    const session = await mongoose.startSession();
    let deletedEnrollment = null;
    try {
      await session.withTransaction(async () => {
        deletedEnrollment = await Enrollment.findOneAndDelete(
          {
            student: req.user.id,
            course: courseId,
          },
          { session },
        );
        if (!deletedEnrollment) {
          return;
        }
        // Retention policy: LessonNote and QuizAttempt records are preserved on unenroll
        // so students retain their study notes and graded quiz history if they re-enroll.
        await LessonBookmark.deleteMany(
          { student: req.user.id, course: courseId },
          { session },
        );
      });
    } finally {
      await session.endSession();
    }

    if (!deletedEnrollment) {
      return res.status(404).json({ message: "Kursga yozilish topilmadi." });
    }
    await recordAuditLog({
      actor: req.user.id,
      actorRole: req.user.role,
      action: "enrollment.removed",
      targetType: "course",
      targetId: courseId,
      ipAddress: req.ip,
    });
    return res.json({ message: "Kursdan chiqdingiz." });
  } catch (error) {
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

    const activeEnrollments = enrollments
      .filter((entry) => Boolean(entry.course))
      .map(sanitizeStudentEnrollment);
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
    if (!course || course.status === "draft" || course.status === "archived") {
      return res.status(404).json({ message: "Kurs topilmadi." });
    }

    if (Array.isArray(course.prerequisiteCourses) && course.prerequisiteCourses.length > 0) {
      const completedPrereqs = await Enrollment.countDocuments({
        student: req.user.id,
        course: { $in: course.prerequisiteCourses },
        status: "completed",
      });
      if (completedPrereqs < course.prerequisiteCourses.length) {
        return res.status(403).json({
          message: "Ushbu kursga yozilish uchun avval talab qilingan kurslarni yakunlashingiz kerak.",
        });
      }
    }

    const enrollment = await Enrollment.findOne({
      student: req.user.id,
      course: courseId,
    });

    return res.json({
      enrolled: Boolean(enrollment),
      enrollment: enrollment
        ? sanitizeStudentEnrollment({ ...enrollment.toObject?.() || enrollment, course })
        : null,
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
  if (
    req.body !== undefined &&
    (
      req.body === null ||
      typeof req.body !== "object" ||
      Array.isArray(req.body) ||
      Object.keys(req.body).some((key) => key !== "completed") ||
      (Object.hasOwn(req.body, "completed") && typeof req.body.completed !== "boolean")
    )
  ) {
    return res.status(400).json({ message: "Dars holati boolean qiymat bo‘lishi kerak." });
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

    const allLessons = publishedLessons(course).map((lesson) => ({
      id: String(lesson._id),
      durationMinutes: lesson.durationMinutes || 0,
    }));

    const targetLesson = allLessons.find((l) => l.id === String(lessonId));
    if (!targetLesson) {
      return res.status(404).json({ message: "Dars topilmadi." });
    }

    const normalizedLessonId = String(lessonId);
    const validLessonIds = new Set(allLessons.map((lesson) => lesson.id));
    const completedSet = new Set(
      (enrollment.completedLessons || [])
        .map(String)
        .filter((id) => validLessonIds.has(id)),
    );
    const wasCompleted = completedSet.has(normalizedLessonId);
    const shouldBeCompleted = Object.hasOwn(req.body || {}, "completed")
      ? req.body.completed
      : !wasCompleted;

    if (shouldBeCompleted === wasCompleted) {
      return res.json({ enrollment, unchanged: true });
    }

    const changedAt = new Date();
    if (shouldBeCompleted) {
      completedSet.add(normalizedLessonId);
    } else {
      completedSet.delete(normalizedLessonId);
    }

    enrollment.activityLog.push({
      lessonId: normalizedLessonId,
      action: shouldBeCompleted ? "completed" : "reopened",
      completedAt: changedAt,
      minutes: shouldBeCompleted ? targetLesson.durationMinutes : 0,
    });
    if (enrollment.activityLog.length > 200) {
      enrollment.activityLog = enrollment.activityLog.slice(-200);
    }
    enrollment.completedLessons = Array.from(completedSet);
    const totalLessons = allLessons.length;
    const progressPercent = totalLessons > 0
      ? Math.round((enrollment.completedLessons.length / totalLessons) * 100)
      : 0;

    enrollment.progressPercent = progressPercent;
    enrollment.lastAccessedAt = changedAt;
    if (progressPercent === 100 && totalLessons > 0) {
      enrollment.status = "completed";
      enrollment.completedAt = enrollment.completedAt || new Date();
    } else {
      enrollment.status = "active";
      enrollment.completedAt = null;
    }

    await enrollment.save();

    if (progressPercent === 100 && totalLessons > 0) {
      try {
        await Certificate.findOneAndUpdate(
          { student: req.user.id, course: courseId },
          { $setOnInsert: { student: req.user.id, course: courseId } },
          { upsert: true, new: true },
        );
      } catch (certError) {
        console.error("Certificate issuance failed:", certError);
      }
    }

    // Streak + badges on lesson completion: best-effort side effects that
    // must never break progress saving. Skipped when disconnected (tests).
    let streakResult = { streakCurrent: 0, streakBest: 0, streakFreezeConsumed: false };
    let newlyUnlockedBadges = [];
    if (shouldBeCompleted && mongoose.connection.readyState === 1) {
      try {
        streakResult = await updateStreakForActivity({
          UserModel: User,
          TransactionModel: SparkTransaction,
          userId: req.user.id,
          now: changedAt,
        });
      } catch (streakError) {
        console.error("Lesson streak update failed:", streakError);
      }
      try {
        const walletUser = await User.findById(req.user.id);
        newlyUnlockedBadges = await unlockEarnedBadges({
          UserModel: User,
          userId: req.user.id,
          now: changedAt,
          stats: {
            completedLessons: completedSet.size,
            streakCurrent: streakResult.streakCurrent,
            completedCourses: enrollment.status === "completed" ? 1 : 0,
            chessSolved: normalizedLessonId.startsWith("64c2c100"),
            sparksEarnedTotal: Number(walletUser?.sparksEarnedTotal) || 0,
          },
        });
      } catch (badgeError) {
        console.error("Lesson badge unlock failed:", badgeError);
      }
    }

    return res.json({
      enrollment,
      streakCurrent: streakResult.streakCurrent,
      streakBest: streakResult.streakBest,
      streakFreezeConsumed: streakResult.streakFreezeConsumed === true,
      newlyUnlockedBadges,
    });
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

    const validEnrollments = enrollments
      .filter((entry) => Boolean(entry.course))
      .map(sanitizeStudentEnrollment);
    let certByCourse = new Map();
    try {
      const certs = await Certificate.find({ student: req.user.id }).select("course code issuedAt").lean();
      certByCourse = new Map(certs.map((c) => [String(c.course), { code: c.code, issuedAt: c.issuedAt }]));
    } catch {
      certByCourse = new Map();
    }

    const normalizedEnrollments = validEnrollments.map((entry) => {
      const cert = certByCourse.get(String(entry.course?._id || entry.course));
      return {
        ...entry,
        completedLessonsCount: entry.completedLessons.length,
        totalLessons: publishedLessons(entry.course).length,
        ...(cert ? { certificate: cert } : {}),
      };
    });
    const totalEnrolled = normalizedEnrollments.length;
    const completedCount = normalizedEnrollments.filter(
      (entry) => entry.status === "completed",
    ).length;
    const inProgressCount = totalEnrolled - completedCount;
    const totalLessons = normalizedEnrollments.reduce(
      (sum, entry) => sum + entry.totalLessons,
      0,
    );
    const totalCompletedLessons = normalizedEnrollments.reduce(
      (sum, entry) => sum + entry.completedLessonsCount,
      0,
    );

    const overallProgress = totalLessons > 0
      ? Math.round((totalCompletedLessons / totalLessons) * 100)
      : null;

    const dayNames = ["Yak", "Dush", "Sesh", "Chor", "Pay", "Jum", "Shan"];
    const dateKey = (date) => [
      date.getFullYear(),
      String(date.getMonth() + 1).padStart(2, "0"),
      String(date.getDate()).padStart(2, "0"),
    ].join("-");
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const days = [];
    for (let i = 6; i >= 0; i -= 1) {
      const d = new Date(today);
      d.setDate(today.getDate() - i);
      days.push({
        dateKey: dateKey(d),
        label: dayNames[d.getDay()],
        lessonsCompleted: 0,
        progressChanges: 0,
        minutesLearned: 0,
      });
    }
    const dayMap = new Map(days.map((d) => [d.dateKey, d]));

    const recentActivity = [];
    for (const enrollment of normalizedEnrollments) {
      for (const entry of enrollment.activityLog || []) {
        const dt = new Date(entry.completedAt);
        const key = dateKey(dt);
        if (dayMap.has(key)) {
          const bucket = dayMap.get(key);
          bucket.progressChanges += 1;
          if ((entry.action || "completed") === "completed") {
            bucket.lessonsCompleted += 1;
            bucket.minutesLearned += entry.minutes || 0;
          }
        }
        recentActivity.push({
          courseId: enrollment.course._id,
          courseTitle: enrollment.course.title,
          lessonId: entry.lessonId,
          action: entry.action || "completed",
          completedAt: entry.completedAt,
          minutes: entry.minutes || 0,
        });
      }
    }

    recentActivity.sort((a, b) => new Date(b.completedAt) - new Date(a.completedAt));

    const courseIds = normalizedEnrollments.map((entry) => entry.course._id);
    let learningData = [[], [], [], []];
    if (mongoose.connection.readyState === 1) {
      learningData = await Promise.all([
        Quiz.find({ course:{ $in:courseIds }, status:"published" }).populate("course","title").sort({ updatedAt:-1 }).limit(12),
        QuizAttempt.find({ student:req.user.id, course:{ $in:courseIds }, status:"submitted" }).populate("quiz","title passingScore lesson").populate("course","title").sort({ submittedAt:-1 }),
        Announcement.find({ course:{ $in:courseIds } }).populate("course","title").populate("teacher","name").sort({ pinned:-1, createdAt:-1 }).limit(8),
        LessonBookmark.find({ student:req.user.id }).populate("course","title coverImage").sort({ updatedAt:-1 }).limit(12),
      ]);
    }
    const [availableQuizzes, recentAttempts, announcements, bookmarks] = learningData;
    const visibleBookmarks = await filterPublishedBookmarks(bookmarks);
    const courseResources = [];
    for (const enrollment of enrollments) {
      if (!enrollment.course) continue;
      for (const module of enrollment.course.curriculum || []) {
        for (const lesson of module.lessons || []) {
          if (lesson.status !== "published") continue;
          for (const resource of lesson.resources || []) {
            const resourceData = typeof resource.toObject === "function"
              ? resource.toObject()
              : resource;
            courseResources.push({
              ...resourceData,
              courseId: enrollment.course._id,
              courseTitle: enrollment.course.title,
              lessonId: lesson._id,
              lessonTitle: lesson.title,
            });
          }
        }
      }
    }

    return res.json({
      stats: {
        totalEnrolled,
        inProgressCount,
        completedCount,
        overallProgress,
        totalLessons,
        totalCompletedLessons,
      },
      weeklyActivity: days,
      recentActivity: recentActivity.slice(0, 8),
      enrollments: normalizedEnrollments,
      availableQuizzes: availableQuizzes.map(publicQuiz),
      recentQuizResults:recentAttempts,
      quizResults:recentAttempts,
      recentAnnouncements:announcements,
      bookmarkedLessons:visibleBookmarks,
      courseResources,
    });
  } catch (error) {
    return next(error);
  }
}
