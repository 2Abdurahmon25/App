import mongoose from "mongoose";
import Course from "../models/Course.js";

const courseFields = new Set(["title", "description", "category"]);
const requiredCourseFields = new Set(["title", "description"]);
const courseFieldLabels = {
  title: "Sarlavha",
  description: "Tavsif",
  category: "Toifa",
};

function isRequestObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function validateCourseInput(body, { partial = false } = {}) {
  if (!isRequestObject(body)) {
    return { error: "JSON obyekti talab qilinadi." };
  }

  const keys = Object.keys(body);
  if (keys.some((key) => !courseFields.has(key))) {
    return { error: "Faqat sarlavha, tavsif va toifani kiritish mumkin." };
  }

  const missingRequiredField = [...requiredCourseFields].some(
    (field) => !keys.includes(field),
  );
  if (keys.length === 0 || (!partial && missingRequiredField)) {
    return {
      error: partial
        ? "Yangilash uchun kamida bitta kurs maydonini kiriting."
        : "Sarlavha va tavsif kiritilishi shart.",
    };
  }

  const courseData = {};
  for (const field of keys) {
    const value = body[field];
    const maximumLength = {
      title: 120,
      description: 5000,
      category: 60,
    }[field];
    if (
      typeof value !== "string" ||
      !value.trim() ||
      value.trim().length > maximumLength
    ) {
      return {
        error: `${courseFieldLabels[field]} bo‘sh bo‘lmagan matn bo‘lishi va ${maximumLength} belgidan oshmasligi kerak.`,
      };
    }

    courseData[field] = value.trim();
  }

  return { courseData };
}

function isValidCourseId(courseId) {
  return mongoose.isObjectIdOrHexString(courseId);
}

// GET /api/courses
export async function listCourses(req, res, next) {
  try {
    const courses = await Course.find().sort({ createdAt: -1 });
    return res.json({ courses });
  } catch (error) {
    return next(error);
  }
}

// GET /api/courses/:courseId
export async function getCourse(req, res, next) {
  const { courseId } = req.params;
  if (!isValidCourseId(courseId)) {
    return res.status(400).json({ message: "Kurs ID raqami noto‘g‘ri." });
  }

  try {
    const course = await Course.findById(courseId);
    if (!course) {
      return res.status(404).json({ message: "Kurs topilmadi." });
    }

    return res.json({ course });
  } catch (error) {
    return next(error);
  }
}

// POST /api/courses
export async function createCourse(req, res, next) {
  const { error, courseData } = validateCourseInput(req.body);
  if (error) {
    return res.status(400).json({ message: error });
  }

  try {
    const course = await Course.create({
      ...courseData,
      teacher: req.user.id,
    });
    return res.status(201).json({ course });
  } catch (createError) {
    return next(createError);
  }
}

async function updateCourseFields(req, res, next, partial) {
  const { courseId } = req.params;
  if (!isValidCourseId(courseId)) {
    return res.status(400).json({ message: "Kurs ID raqami noto‘g‘ri." });
  }

  const { error, courseData } = validateCourseInput(req.body, { partial });
  if (error) {
    return res.status(400).json({ message: error });
  }

  try {
    const course = await Course.findOneAndUpdate(
      { _id: courseId, teacher: req.user.id },
      { $set: courseData },
      { new: true, runValidators: true },
    );
    if (!course) {
      return res.status(404).json({ message: "Kurs topilmadi." });
    }

    return res.json({ course });
  } catch (updateError) {
    return next(updateError);
  }
}

// PUT /api/courses/:courseId
export async function replaceCourse(req, res, next) {
  return updateCourseFields(req, res, next, false);
}

// PATCH /api/courses/:courseId
export async function editCourse(req, res, next) {
  return updateCourseFields(req, res, next, true);
}

// DELETE /api/courses/:courseId
export async function deleteCourse(req, res, next) {
  const { courseId } = req.params;
  if (!isValidCourseId(courseId)) {
    return res.status(400).json({ message: "Kurs ID raqami noto‘g‘ri." });
  }

  try {
    const course = await Course.findOneAndDelete({
      _id: courseId,
      teacher: req.user.id,
    });
    if (!course) {
      return res.status(404).json({ message: "Kurs topilmadi." });
    }

    return res.json({ message: "Kurs o‘chirildi." });
  } catch (error) {
    return next(error);
  }
}
