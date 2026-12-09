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
