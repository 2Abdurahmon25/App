import mongoose from "mongoose";
import Course from "../models/Course.js";

const courseFields = new Set(["title", "description", "category"]);
const requiredCourseFields = new Set(["title", "description"]);

function isRequestObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function validateCourseInput(body, { partial = false } = {}) {
  if (!isRequestObject(body)) {
    return { error: "A JSON object is required." };
  }

  const keys = Object.keys(body);
  if (keys.some((key) => !courseFields.has(key))) {
    return { error: "Only title and description can be provided." };
  }

  const missingRequiredField = [...requiredCourseFields].some(
    (field) => !keys.includes(field),
  );
  if (keys.length === 0 || (!partial && missingRequiredField)) {
    return {
      error: partial
        ? "Provide at least one course field to update."
        : "Title and description are required.",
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
        error: `${field[0].toUpperCase()}${field.slice(1)} must be a non-empty string of at most ${maximumLength} characters.`,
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
    return res.status(400).json({ message: "Course ID is invalid." });
  }

  try {
    const course = await Course.findById(courseId);
    if (!course) {
      return res.status(404).json({ message: "Course not found." });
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
    return res.status(400).json({ message: "Course ID is invalid." });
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
      return res.status(404).json({ message: "Course not found." });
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
    return res.status(400).json({ message: "Course ID is invalid." });
  }

  try {
    const course = await Course.findOneAndDelete({
      _id: courseId,
      teacher: req.user.id,
    });
    if (!course) {
      return res.status(404).json({ message: "Course not found." });
    }

    return res.json({ message: "Course deleted." });
  } catch (error) {
    return next(error);
  }
}
