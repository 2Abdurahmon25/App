import mongoose from "mongoose";
import Course from "../models/Course.js";

const courseFields = new Set([
  "title",
  "description",
  "category",
  "thumbnail",
  "difficulty",
  "estimatedDuration",
  "learningOutcomes",
  "requirements",
  "curriculum",
]);
const requiredCourseFields = new Set(["title", "description"]);
const stringLimits = {
  title: 120,
  description: 5000,
  category: 60,
  thumbnail: 500,
};
const courseFieldLabels = {
  title: "Sarlavha",
  description: "Tavsif",
  category: "Toifa",
  thumbnail: "Muqova havolasi",
};
const difficulties = new Set(["beginner", "intermediate", "advanced"]);
const listItemLimit = 300;
const listMaximumItems = 20;

function isRequestObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function isStringList(value) {
  return (
    Array.isArray(value) &&
    value.length <= listMaximumItems &&
    value.every(
      (item) =>
        typeof item === "string" &&
        item.trim().length > 0 &&
        item.trim().length <= listItemLimit,
    )
  );
}

function isNonNegativeInteger(value, maximum) {
  return Number.isInteger(value) && value >= 0 && value <= maximum;
}

function sanitizeCurriculum(curriculum) {
  if (!Array.isArray(curriculum) || curriculum.length > 30) {
    return { error: "O‘quv reja 30 tadan ko‘p bo‘limdan iborat bo‘lishi mumkin emas." };
  }

  const sections = [];
  for (const section of curriculum) {
    if (!isRequestObject(section)) {
      return { error: "Har bir bo‘lim obyekt bo‘lishi kerak." };
    }

    const title = typeof section.title === "string" ? section.title.trim() : "";
    if (!title || title.length > 120) {
      return { error: "Bo‘lim sarlavhasi bo‘sh bo‘lmasligi va 120 belgidan oshmasligi kerak." };
    }

    if (!Array.isArray(section.lessons) || section.lessons.length > 100) {
      return { error: "Har bir bo‘limda 100 tadan ko‘p dars bo‘lishi mumkin emas." };
    }

    const lessons = [];
    for (const lesson of section.lessons) {
      if (!isRequestObject(lesson)) {
        return { error: "Har bir dars obyekt bo‘lishi kerak." };
      }

      const lessonTitle =
        typeof lesson.title === "string" ? lesson.title.trim() : "";
      if (!lessonTitle || lessonTitle.length > 160) {
        return { error: "Dars sarlavhasi bo‘sh bo‘lmasligi va 160 belgidan oshmasligi kerak." };
      }

      const description =
        typeof lesson.description === "string" ? lesson.description.trim() : "";
      const content =
        typeof lesson.content === "string" ? lesson.content.trim() : "";
      const duration =
        lesson.duration === undefined ? 0 : Number(lesson.duration);

      if (description.length > 1000 || content.length > 20000) {
        return { error: "Dars tavsifi yoki matni ruxsat etilgan uzunlikdan oshib ketdi." };
      }

      if (!isNonNegativeInteger(duration, 100000)) {
        return { error: "Dars davomiyligi butun soniya qiymatida bo‘lishi kerak." };
      }

      const cleanLesson = {
        title: lessonTitle,
        description,
        content,
        duration,
      };

      if (lesson._id !== undefined) {
        if (!mongoose.isObjectIdOrHexString(lesson._id)) {
          return { error: "Dars identifikatori noto‘g‘ri." };
        }
        cleanLesson._id = lesson._id;
      }

      lessons.push(cleanLesson);
    }

    const cleanSection = { title, lessons };

    if (section._id !== undefined) {
      if (!mongoose.isObjectIdOrHexString(section._id)) {
        return { error: "Bo‘lim identifikatori noto‘g‘ri." };
      }
      cleanSection._id = section._id;
    }

    sections.push(cleanSection);
  }

  return { curriculum: sections };
}

function validateCourseInput(body, { partial = false } = {}) {
  if (!isRequestObject(body)) {
    return { error: "JSON obyekti talab qilinadi." };
  }

  const keys = Object.keys(body);
  if (keys.some((key) => !courseFields.has(key))) {
    return { error: "Kurs maydonlaridan biri noto‘g‘ri yuborilgan." };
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

    if (stringLimits[field] !== undefined) {
      const maximumLength = stringLimits[field];
      if (
        typeof value !== "string" ||
        (field !== "thumbnail" && !value.trim()) ||
        value.trim().length > maximumLength
      ) {
        return {
          error: `${courseFieldLabels[field]} bo‘sh bo‘lmagan matn bo‘lishi va ${maximumLength} belgidan oshmasligi kerak.`,
        };
      }
      courseData[field] = value.trim();
      continue;
    }

    if (field === "difficulty") {
      if (!difficulties.has(value)) {
        return { error: "Qiyinlik darajasi noto‘g‘ri." };
      }
      courseData.difficulty = value;
      continue;
    }

    if (field === "estimatedDuration") {
      if (!isNonNegativeInteger(value, 100000)) {
        return { error: "Kurs davomiyligi daqiqalarda butun son bo‘lishi kerak." };
      }
      courseData.estimatedDuration = value;
      continue;
    }

    if (field === "learningOutcomes" || field === "requirements") {
      if (!isStringList(value)) {
        return {
          error:
            "O‘rganish natijalari va talablar 20 tagacha bo‘sh bo‘lmagan matn elementlaridan iborat bo‘lishi kerak.",
        };
      }
      courseData[field] = value.map((item) => item.trim());
      continue;
    }

    if (field === "curriculum") {
      const { error, curriculum } = sanitizeCurriculum(value);
      if (error) {
        return { error };
      }
      courseData.curriculum = curriculum;
    }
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

// GET /api/courses/mine
export async function listMyCourses(req, res, next) {
  try {
    const courses = await Course.find({ teacher: req.user.id }).sort({
      createdAt: -1,
    });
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
      teacherName: req.user.name || "",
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
      { $set: { ...courseData, teacherName: req.user.name || "" } },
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
