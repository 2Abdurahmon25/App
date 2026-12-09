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
    if (!course) {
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
        "title description category thumbnail difficulty estimatedDuration curriculum teacher teacherName createdAt updatedAt",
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
    if (!course) {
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

function findLesson(course, lessonId) {
  for (const section of course.curriculum || []) {
    const lesson = (section.lessons || []).find(
      (entry) => String(entry._id) === String(lessonId),
    );
    if (lesson) {
      return { section, lesson };
    }
  }

  return null;
}

function buildProgress(course, enrollment) {
  const lessons = (course.curriculum || []).flatMap(
    (section) => section.lessons || [],
  );
  const completedLessons = enrollment.completedLessons || [];
  const total = lessons.length;
  const completed = lessons.filter((lesson) =>
    completedLessons.some((id) => String(id) === String(lesson._id)),
  ).length;

  return {
    totalLessons: total,
    completedLessons: completed,
    percent: total === 0 ? 0 : Math.round((completed / total) * 100),
    lastLessonId: enrollment.lastLessonId || null,
  };
}

// PATCH /api/enrollments/:courseId/progress
export async function updateCourseProgress(req, res, next) {
  const { courseId } = req.params;
  if (!isValidCourseId(courseId)) {
    return res.status(400).json({ message: "Kurs ID raqami noto‘g‘ri." });
  }

  const body = req.body || {};
  if (!mongoose.isObjectIdOrHexString(body.lessonId)) {
    return res.status(400).json({ message: "Dars ID raqami noto‘g‘ri." });
  }

  if (
    body.completed !== undefined &&
    typeof body.completed !== "boolean"
  ) {
    return res.status(400).json({ message: "Bajarilish holati mantiqiy qiymat bo‘lishi kerak." });
  }

  try {
    const course = await Course.findById(courseId);
    if (!course) {
      return res.status(404).json({ message: "Kurs topilmadi." });
    }

    if (!findLesson(course, body.lessonId)) {
      return res.status(404).json({ message: "Dars topilmadi." });
    }

    const enrollment = await Enrollment.findOne({
      student: req.user.id,
      course: courseId,
    });
    if (!enrollment) {
      return res.status(403).json({ message: "Avval kursga yozilishingiz kerak." });
    }

    const update = {
      $set: {
        lastLessonId: body.lessonId,
        lastAccessedAt: new Date(),
      },
    };

    if (body.completed === true) {
      update.$addToSet = { completedLessons: body.lessonId };
    } else if (body.completed === false) {
      update.$pull = { completedLessons: body.lessonId };
    }

    const updated = await Enrollment.findOneAndUpdate(
      { _id: enrollment._id, student: req.user.id },
      update,
      { new: true },
    );

    return res.json({
      enrollment: updated,
      progress: buildProgress(course, updated),
    });
  } catch (error) {
    return next(error);
  }
}
