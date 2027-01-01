import mongoose from "mongoose";
import Course from "../models/Course.js";
import { buildPaginatedResponse, parsePagination } from "../utils/pagination.js";
import Enrollment from "../models/Enrollment.js";
import User from "../models/User.js";
import {
  Announcement,
  CourseReview,
  Discussion,
  LessonBookmark,
  LessonNote,
  Quiz,
  QuizAttempt,
} from "../models/Learning.js";
import {
  CourseCoverValidationError,
  isStoredCourseCover,
  removeCourseCover,
  saveCourseCover,
} from "../services/courseCoverStorage.js";
import { sanitizePublicCourse } from "../services/courseSanitizers.js";

const courseFields = new Set([
  "title",
  "description",
  "category",
  "difficulty",
  "learningObjectives",
  "curriculum",
  "translations",
  "status",
]);
const supportedLanguages = ["uz", "ru", "en"];

function sanitizeTranslationsMap(value, allowedTextFields) {
  if (!isRequestObject(value)) {
    return { error: "Tarjimalar maydoni obyekt bo‘lishi kerak." };
  }
  const clean = {};
  for (const [lang, entry] of Object.entries(value)) {
    if (!supportedLanguages.includes(lang)) continue;
    if (!isRequestObject(entry)) continue;
    const langObj = {};
    for (const [field, maxLen] of Object.entries(allowedTextFields)) {
      const raw = entry[field];
      if (typeof raw === "string" && raw.trim()) {
        langObj[field] = raw.trim().slice(0, maxLen);
      } else if (Array.isArray(raw)) {
        const items = raw
          .filter((item) => typeof item === "string" && item.trim())
          .slice(0, 20)
          .map((item) => item.trim().slice(0, maxLen));
        if (items.length) langObj[field] = items;
      }
    }
    if (Object.keys(langObj).length > 0) {
      clean[lang] = langObj;
    }
  }
  return { value: clean };
}
const instructorRoles = ["teacher", "instructor"];
const allowedDifficulties = new Set(["beginner", "intermediate", "advanced"]);
const allowedStatuses = new Set(["draft", "published"]);
const courseFieldLabels = {
  title: "Sarlavha",
  description: "Tavsif",
  category: "Toifa",
};

function isRequestObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function parseStructuredField(value, field) {
  if (typeof value !== "string") return { value };

  try {
    return { value: JSON.parse(value) };
  } catch {
    return { error: `${field} maydoni yaroqli JSON ro‘yxati bo‘lishi kerak.` };
  }
}

function validateText(value, label, maximumLength, { optional = false } = {}) {
  if (optional && (value === undefined || value === "")) return { value: "" };
  if (
    typeof value !== "string"
    || !value.trim()
    || value.trim().length > maximumLength
  ) {
    return {
      error: `${label} bo‘sh bo‘lmagan matn bo‘lishi va ${maximumLength} belgidan oshmasligi kerak.`,
    };
  }
  return { value: value.trim() };
}

function validateObjectives(value) {
  if (!Array.isArray(value) || value.length > 12) {
    return { error: "O‘quv maqsadlari 12 tagacha bo‘lgan ro‘yxat bo‘lishi kerak." };
  }

  const objectives = [];
  for (const objective of value) {
    const result = validateText(objective, "O‘quv maqsadi", 240);
    if (result.error) return result;
    objectives.push(result.value);
  }
  return { value: objectives };
}

function validateCurriculum(value) {
  if (!Array.isArray(value) || value.length > 20) {
    return { error: "Kurs dasturi 20 tagacha moduldan iborat ro‘yxat bo‘lishi kerak." };
  }

  const modules = [];
  for (const module of value) {
    if (!isRequestObject(module)) {
      return { error: "Har bir modul obyekt bo‘lishi kerak." };
    }
    if (Object.keys(module).some((key) => !["_id", "title", "description", "lessons"].includes(key))) {
      return { error: "Modulda ruxsat etilmagan maydon bor." };
    }
    if (module._id !== undefined && !mongoose.isObjectIdOrHexString(module._id)) {
      return { error: "Modul ID raqami noto‘g‘ri." };
    }

    const title = validateText(module.title, "Modul nomi", 120);
    const description = module.description === undefined
      ? { value: "" }
      : validateText(module.description, "Modul tavsifi", 1200, { optional: true });
    if (title.error || description.error) return title.error ? title : description;
    if (!Array.isArray(module.lessons) || module.lessons.length > 30) {
      return { error: "Har bir modul 30 tagacha darsdan iborat ro‘yxat bo‘lishi kerak." };
    }

    const lessons = [];
    for (const lesson of module.lessons) {
      if (!isRequestObject(lesson)) {
        return { error: "Har bir dars obyekt bo‘lishi kerak." };
      }
      if (
        Object.keys(lesson).some(
          (key) => ![
            "_id", "title", "description", "durationMinutes", "learningObjectives",
            "content", "videoUrl", "resources", "practiceInstructions",
            "takeaways", "status", "order", "isFreePreview", "translations",
          ].includes(key),
        )
      ) {
        return { error: "Darsda ruxsat etilmagan maydon bor." };
      }
      if (lesson._id !== undefined && !mongoose.isObjectIdOrHexString(lesson._id)) {
        return { error: "Dars ID raqami noto‘g‘ri." };
      }

      const lessonTitle = validateText(lesson.title, "Dars nomi", 160);
      const lessonDescription = lesson.description === undefined
        ? { value: "" }
        : validateText(lesson.description, "Dars tavsifi", 1200, { optional: true });
      if (lessonTitle.error || lessonDescription.error) {
        return lessonTitle.error ? lessonTitle : lessonDescription;
      }

      const normalizedLesson = {
        ...(lesson._id !== undefined ? { _id: String(lesson._id) } : {}),
        title: lessonTitle.value,
        description: lessonDescription.value,
      };
      if (lesson.durationMinutes === null) {
        normalizedLesson.durationMinutes = null;
      } else if (lesson.durationMinutes !== undefined && lesson.durationMinutes !== "") {
        const duration = Number(lesson.durationMinutes);
        if (!Number.isInteger(duration) || duration < 1 || duration > 1440) {
          return { error: "Dars davomiyligi 1 dan 1440 minutgacha butun son bo‘lishi kerak." };
        }
        normalizedLesson.durationMinutes = duration;
      }
      const optionalTextFields = [
        ["content", 10000],
        ["videoUrl", 500],
        ["practiceInstructions", 5000],
      ];
      for (const [field, maximumLength] of optionalTextFields) {
        if (lesson[field] !== undefined) {
          const result = validateText(lesson[field], field, maximumLength, { optional: true });
          if (result.error) return result;
          normalizedLesson[field] = result.value;
        }
      }
      for (const field of ["learningObjectives", "takeaways"]) {
        if (lesson[field] !== undefined) {
          if (!Array.isArray(lesson[field]) || lesson[field].length > 20) {
            return { error: "O‘quv natijalari va muhim xulosalar 20 tagacha ro‘yxat bo‘lishi kerak." };
          }
          const values = [];
          for (const item of lesson[field]) {
            const result = validateText(item, field, 500);
            if (result.error) return result;
            values.push(result.value);
          }
          normalizedLesson[field] = values;
        }
      }
      if (lesson.resources !== undefined) {
        if (!Array.isArray(lesson.resources) || lesson.resources.length > 30) {
          return { error: "Har bir dars 30 tagacha tashqi resursga ega bo‘lishi mumkin." };
        }
        normalizedLesson.resources = [];
        for (const resource of lesson.resources) {
          if (!isRequestObject(resource)) return { error: "Har bir resurs obyekt bo‘lishi kerak." };
          if (Object.keys(resource).some((key) => !["name", "description", "type", "url"].includes(key))) {
            return { error: "Resursda ruxsat etilmagan maydon bor." };
          }
          const name = validateText(resource.name, "Resurs nomi", 160);
          const description = validateText(resource.description || "", "Resurs tavsifi", 600, { optional: true });
          const type = validateText(resource.type || "link", "Resurs turi", 60);
          const url = validateText(resource.url, "Resurs URL", 2000);
          if (name.error || description.error || type.error || url.error) {
            return name.error ? name : description.error ? description : type.error ? type : url;
          }
          try {
            const parsed = new URL(url.value);
            if (!["http:", "https:"].includes(parsed.protocol)) throw new Error();
          } catch {
            return { error: "Resurs URL manzili http yoki https bo‘lishi kerak." };
          }
          normalizedLesson.resources.push({
            name: name.value,
            description: description.value,
            type: type.value,
            url: url.value,
          });
        }
      }
      if (lesson.status !== undefined) {
        if (!["draft", "published"].includes(lesson.status)) {
          return { error: "Dars holati draft yoki published bo‘lishi kerak." };
        }
        normalizedLesson.status = lesson.status;
      }
      if (lesson.isFreePreview !== undefined) {
        if (typeof lesson.isFreePreview !== "boolean") {
          return { error: "Darsning bepul ko‘rish holati boolean bo‘lishi kerak." };
        }
        normalizedLesson.isFreePreview = lesson.isFreePreview;
      }
      if (lesson.videoUrl !== undefined && lesson.videoUrl) {
        try {
          const parsed = new URL(normalizedLesson.videoUrl);
          if (!["http:", "https:"].includes(parsed.protocol)) throw new Error();
        } catch {
          return { error: "Video URL manzili http yoki https bo‘lishi kerak." };
        }
      }
      if (lesson.translations !== undefined) {
        const translated = sanitizeTranslationsMap(lesson.translations, {
          title: 160,
          description: 1200,
          content: 10000,
          practiceInstructions: 5000,
          learningObjectives: 500,
          takeaways: 500,
        });
        if (translated.error) return translated;
        normalizedLesson.translations = translated.value;
      }
      normalizedLesson.order = lessons.length;
      lessons.push(normalizedLesson);
    }

    modules.push({
      ...(module._id !== undefined ? { _id: String(module._id) } : {}),
      title: title.value,
      description: description.value,
      lessons,
    });
  }
  return { value: modules };
}

function validateCourseInput(body, { partial = false, admin = false } = {}) {
  if (!isRequestObject(body)) {
    return { error: "Kurs ma’lumotlari obyekt bo‘lishi kerak." };
  }

  const allowedFields = admin
    ? new Set([...courseFields, "instructorId"])
    : courseFields;
  const keys = Object.keys(body);
  if (keys.some((key) => !allowedFields.has(key))) {
    return { error: "Kursda ruxsat etilmagan maydon bor." };
  }

  const missingRequiredField = ["title", "description"].some(
    (field) => !partial && !keys.includes(field),
  );
  const dataKeys = keys.filter((key) => key !== "instructorId");
  if (keys.length === 0 || (!partial && missingRequiredField)) {
    return {
      error: partial
        ? "Yangilash uchun kamida bitta kurs maydonini kiriting."
        : "Sarlavha va tavsif kiritilishi shart.",
    };
  }

  const courseData = {};
  const textFields = {
    title: 120,
    description: 5000,
    category: 60,
  };
  for (const field of dataKeys) {
    const value = body[field];
    if (Object.hasOwn(textFields, field)) {
      const result = validateText(
        value,
        courseFieldLabels[field],
        textFields[field],
      );
      if (result.error) return result;
      courseData[field] = result.value;
    } else if (field === "difficulty") {
      if (!allowedDifficulties.has(value)) {
        return { error: "Kurs darajasi noto‘g‘ri." };
      }
      courseData.difficulty = value;
    } else if (field === "status") {
      if (!allowedStatuses.has(value)) {
        return { error: "Kurs holati draft yoki published bo‘lishi kerak." };
      }
      courseData.status = value;
    } else if (field === "translations") {
      const parsed = parseStructuredField(value, field);
      if (parsed.error) return parsed;
      const result = sanitizeTranslationsMap(parsed.value, {
        title: 120,
        description: 5000,
        learningObjectives: 240,
      });
      if (result.error) return result;
      courseData.translations = result.value;
    } else if (field === "learningObjectives" || field === "curriculum") {
      const parsed = parseStructuredField(value, field);
      if (parsed.error) return parsed;
      const result = field === "learningObjectives"
        ? validateObjectives(parsed.value)
        : validateCurriculum(parsed.value);
      if (result.error) return result;
      courseData[field] = result.value;
    }
  }

  if (admin && Object.hasOwn(body, "instructorId")) {
    if (!mongoose.isObjectIdOrHexString(body.instructorId)) {
      return { error: "O‘qituvchi ID raqami noto‘g‘ri." };
    }
  }

  return {
    courseData,
    ...(Object.hasOwn(body, "instructorId")
      ? { instructorId: body.instructorId }
      : {}),
  };
}

function isValidCourseId(courseId) {
  return mongoose.isObjectIdOrHexString(courseId);
}

function ownerFilter(req, courseId) {
  const filter = { _id: courseId };
  if (req.user.role !== "admin") filter.teacher = req.user.id;
  return filter;
}

async function findInstructor(instructorId) {
  return User.findOne({
    _id: instructorId,
    role: { $in: instructorRoles },
  }).select("name role");
}

async function cleanupUnattachedCover(filename) {
  try {
    await removeCourseCover(filename);
  } catch (error) {
    console.error("Failed to remove unattached course cover:", error);
  }
}

// GET /api/courses
export async function listCourses(req, res, next) {
  try {
    const {
      search = "",
      category = "",
      difficulty = "",
      sort = "newest",
      page = "1",
      limit = "9",
    } = req.query;

    const filter = { status: { $ne: "draft" } };

    if (typeof search === "string" && search.trim()) {
      const searchTerm = search.trim();
      if (searchTerm.length > 120) {
        return res.status(400).json({ message:"Qidiruv matni 120 belgidan oshmasligi kerak." });
      }
      const regex = new RegExp(searchTerm.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
      const matchingTeachers = await User.distinct("_id", {
        name:regex,
        role:{ $in:instructorRoles },
      });
      filter.$or = [
        { title: regex },
        { description: regex },
        { category: regex },
        { "translations.uz.title": regex },
        { "translations.uz.description": regex },
        { "translations.ru.title": regex },
        { "translations.ru.description": regex },
        { "translations.en.title": regex },
        { "translations.en.description": regex },
        { teacher: { $in: matchingTeachers } },
      ];
    }

    if (typeof category === "string" && category.trim() && category !== "all") {
      filter.category = category.trim();
    }

    if (
      typeof difficulty === "string" &&
      ["beginner", "intermediate", "advanced"].includes(difficulty.trim().toLowerCase())
    ) {
      filter.difficulty = difficulty.trim().toLowerCase();
    }

    const sortMap = {
      newest: { createdAt: -1, _id: -1 },
      oldest: { createdAt: 1, _id: 1 },
      title: { title: 1, _id: 1 },
    };
    const parsedPageValue = Number(page);
    const parsedLimitValue = Number(limit);
    const parsedPage = Number.isInteger(parsedPageValue) && parsedPageValue > 0
      ? parsedPageValue
      : 1;
    const parsedLimit = Number.isInteger(parsedLimitValue) && parsedLimitValue > 0
      ? Math.min(50, parsedLimitValue)
      : 9;
    const skip = (parsedPage - 1) * parsedLimit;
    const publicFilter = { status:{ $ne:"draft" } };
    const [total, categoryValues, difficultyValues, categoryCountRows] = await Promise.all([
      Course.countDocuments(filter),
      Course.distinct("category", publicFilter),
      Course.distinct("difficulty", {
        ...publicFilter,
        difficulty:{ $exists:true, $ne:null },
      }),
      mongoose.connection.readyState === 1
        ? Course.aggregate([
            { $match: publicFilter },
            { $group: { _id: "$category", count: { $sum: 1 } } },
          ])
        : Promise.resolve([]),
    ]);
    const categoryCounts = Object.fromEntries(
      categoryCountRows
        .filter((row) => typeof row._id === "string" && row._id.trim())
        .map((row) => [row._id, row.count]),
    );

    let courseDocs;
    if (sort === "popular") {
      courseDocs = await Course.aggregate([
        { $match:filter },
        {
          $lookup:{
            from:Enrollment.collection.name,
            let:{ courseId:"$_id" },
            pipeline:[
              { $match:{ $expr:{ $eq:["$course","$$courseId"] } } },
              { $count:"count" },
            ],
            as:"catalogEnrollmentCounts",
          },
        },
        {
          $addFields:{
            enrollmentCount:{
              $ifNull:[{ $arrayElemAt:["$catalogEnrollmentCounts.count",0] },0],
            },
          },
        },
        { $project:{ catalogEnrollmentCounts:0 } },
        { $sort:{ enrollmentCount:-1, createdAt:-1, _id:-1 } },
        { $skip:skip },
        { $limit:parsedLimit },
      ]);
      courseDocs = await Course.populate(courseDocs, { path:"teacher", select:"name" });
    } else {
      courseDocs = await Course.find(filter)
        .populate("teacher", "name")
        .sort(sortMap[sort] || sortMap.newest)
        .skip(skip)
        .limit(parsedLimit);
    }

    const courseIds = courseDocs.map((course) => course._id);
    let enrollmentCounts = [];
    if (
      sort !== "popular" &&
      courseIds.length > 0 &&
      mongoose.connection.readyState === 1
    ) {
      enrollmentCounts = await Enrollment.aggregate([
        { $match: { course: { $in: courseIds } } },
        { $group: { _id: "$course", count: { $sum: 1 } } },
      ]);
    }

    const countMap = new Map(
      enrollmentCounts.map((item) => [String(item._id), item.count]),
    );

    const courses = courseDocs.map((doc) => {
      const obj = typeof doc.toObject === "function" ? doc.toObject() : { ...doc };
      obj.enrollmentCount = Number.isFinite(obj.enrollmentCount)
        ? obj.enrollmentCount
        : countMap.get(String(doc._id)) || 0;
      return obj;
    });
    const ratingRows = courseIds.length && mongoose.connection.readyState === 1
      ? await CourseReview.aggregate([
          { $match: { course: { $in: courseIds } } },
          {
            $group: {
              _id: "$course",
              averageRating: { $avg: "$rating" },
              ratingCount: { $sum: 1 },
            },
          },
        ])
      : [];
    const ratingMap = new Map(ratingRows.map((row) => [
      String(row._id),
      {
        averageRating: Math.round(row.averageRating * 10) / 10,
        ratingCount: row.ratingCount,
      },
    ]));
    for (const item of courses) {
      const rating = ratingMap.get(String(item._id));
      item.averageRating = rating?.averageRating ?? null;
      item.ratingCount = rating?.ratingCount ?? 0;
    }

    const totalPages = Math.max(1, Math.ceil(total / parsedLimit));

    return res.json({
      courses: courses.map(sanitizePublicCourse),
      categories: categoryValues.filter(Boolean).sort(),
      categoryCounts,
      difficulties: difficultyValues.filter(Boolean).sort(),
      pagination: {
        page: parsedPage,
        limit: parsedLimit,
        total,
        totalPages,
      },
    });
  } catch (error) {
    return next(error);
  }
}

// GET /api/courses/manage
export async function listManagedCourses(req, res, next) {
  try {
    const filter = req.user.role === "admin" ? {} : { teacher: req.user.id };
    const pagination = parsePagination(req.query, { defaultLimit: 20, maxLimit: 100 });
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

// GET /api/courses/manage/instructors
export async function listInstructors(req, res, next) {
  try {
    const pagination = parsePagination(req.query, { defaultLimit: 50, maxLimit: 100 });
    const filter = { role: { $in: instructorRoles } };
    const [instructors, total] = await Promise.all([
      User.find(filter)
        .select("name role")
        .sort({ name: 1 })
        .skip(pagination.skip)
        .limit(pagination.limit),
      User.countDocuments(filter),
    ]);
    return res.json({
      instructors,
      ...buildPaginatedResponse(instructors, total, pagination),
    });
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
    const course = await Course.findById(courseId).populate("teacher", "name");
    const isAdmin = req.user?.role === "admin";
    const isOwner = Boolean(
      req.user?.id
      && course
      && String(course.teacher?._id || course.teacher) === String(req.user.id),
    );
    if (!course || (course.status === "draft" && !isAdmin && !isOwner)) {
      return res.status(404).json({ message: "Kurs topilmadi." });
    }

    const isDbConnected = mongoose.connection.readyState === 1;
    const enrollmentCount = isDbConnected
      ? await Enrollment.countDocuments({ course: courseId })
      : 0;
    const isEnrolled = isDbConnected && req.user?.id
      ? Boolean(await Enrollment.exists({ student: req.user.id, course: courseId }))
      : false;
    const hasContentAccess = isAdmin || isOwner || isEnrolled;

    let courseObj = typeof course.toObject === "function" ? course.toObject() : { ...course };
    courseObj.enrollmentCount = enrollmentCount;
    courseObj.hasContentAccess = hasContentAccess;
    const [rating] = isDbConnected
      ? await CourseReview.aggregate([
          { $match: { course: course._id } },
          {
            $group: {
              _id: null,
              averageRating: { $avg: "$rating" },
              ratingCount: { $sum: 1 },
            },
          },
        ])
      : [];
    courseObj.averageRating = rating
      ? Math.round(rating.averageRating * 10) / 10
      : null;
    courseObj.ratingCount = rating?.ratingCount || 0;

    if (!hasContentAccess) {
      courseObj = sanitizePublicCourse(courseObj);
      courseObj.enrollmentCount = enrollmentCount;
      courseObj.hasContentAccess = false;
    }
    if (hasContentAccess && !isOwner && !isAdmin && Array.isArray(courseObj.curriculum)) {
      courseObj.curriculum = courseObj.curriculum.map((mod) => ({
        ...mod,
        lessons: Array.isArray(mod.lessons)
          ? mod.lessons.filter((lesson) => lesson.status !== "draft")
          : [],
      }));
    }

    return res.json({ course: courseObj });
  } catch (error) {
    return next(error);
  }
}

// POST /api/courses
export async function createCourse(req, res, next) {
  const isAdmin = req.user.role === "admin";
  const validated = validateCourseInput(req.body, { admin: isAdmin });
  if (validated.error) {
    return res.status(400).json({ message: validated.error });
  }
  if (isAdmin && !validated.instructorId) {
    return res.status(400).json({ message: "Kursga o‘qituvchi biriktirilishi shart." });
  }

  let coverFilename;
  try {
    const teacherId = isAdmin
      ? (await findInstructor(validated.instructorId))?.id
      : req.user.id;
    if (!teacherId) {
      return res.status(400).json({ message: "Tanlangan o‘qituvchi topilmadi." });
    }

    if (req.file) coverFilename = await saveCourseCover(req.file);
    const course = await Course.create({
      ...validated.courseData,
      ...(coverFilename ? { coverImage: coverFilename } : {}),
      teacher: teacherId,
    });
    return res.status(201).json({ course });
  } catch (error) {
    if (coverFilename) await cleanupUnattachedCover(coverFilename);
    if (error instanceof CourseCoverValidationError) {
      return res.status(400).json({ message: error.message });
    }
    return next(error);
  }
}

function mergeCurriculumPreservingLessonIds(existingModules, incomingModules) {
  if (!Array.isArray(incomingModules)) return incomingModules;

  return incomingModules.map((incomingModule, moduleIndex) => {
    const existingModule = existingModules?.find(
      (module) => incomingModule._id && String(module._id) === String(incomingModule._id),
    ) || existingModules?.find(
      (module) => module.title === incomingModule.title,
    ) || existingModules?.[moduleIndex];
    const incomingLessons = Array.isArray(incomingModule.lessons)
      ? incomingModule.lessons
      : [];
    const moduleData = { ...incomingModule };
    delete moduleData._id;

    return {
      ...moduleData,
      ...(existingModule ? { _id: existingModule._id } : {}),
      lessons: incomingLessons.map((incomingLesson, lessonIndex) => {
        const existingLesson = existingModule?.lessons?.find(
          (lesson) => incomingLesson._id && String(lesson._id) === String(incomingLesson._id),
        ) || existingModule?.lessons?.find(
          (lesson) => lesson.title === incomingLesson.title,
        ) || existingModule?.lessons?.[lessonIndex];
        const lessonData = { ...incomingLesson };
        delete lessonData._id;
        if (!existingLesson) return lessonData;

        return {
          ...lessonData,
          _id: existingLesson._id,
          videoUrl: incomingLesson.videoUrl || existingLesson.videoUrl || "",
          content: incomingLesson.content || existingLesson.content || "",
          learningObjectives: incomingLesson.learningObjectives || existingLesson.learningObjectives || [],
          practiceInstructions: incomingLesson.practiceInstructions || existingLesson.practiceInstructions || "",
          takeaways: incomingLesson.takeaways || existingLesson.takeaways || [],
          resources: incomingLesson.resources || existingLesson.resources || [],
          status: incomingLesson.status || existingLesson.status || "draft",
        };
      }),
    };
  });
}

async function updateCourseFields(req, res, next, partial) {
  const { courseId } = req.params;
  if (!isValidCourseId(courseId)) {
    return res.status(400).json({ message: "Kurs ID raqami noto‘g‘ri." });
  }

  const isAdmin = req.user.role === "admin";
  const validated = validateCourseInput(req.body, { partial, admin: isAdmin });
  if (validated.error) {
    return res.status(400).json({ message: validated.error });
  }

  const filter = ownerFilter(req, courseId);
  let coverFilename;
  let updateCommitted = false;
  let previousCover;
  try {
    const existingCourse = await Course.findOne(filter);
    if (!existingCourse) {
      return res.status(404).json({ message: "Kurs topilmadi." });
    }
    previousCover = existingCourse.coverImage;

    const courseData = { ...validated.courseData };
    if (Array.isArray(courseData.curriculum)) {
      courseData.curriculum = mergeCurriculumPreservingLessonIds(
        existingCourse.curriculum,
        courseData.curriculum,
      );
    }
    if (validated.instructorId) {
      const instructor = await findInstructor(validated.instructorId);
      if (!instructor) {
        return res.status(400).json({ message: "Tanlangan o‘qituvchi topilmadi." });
      }
      courseData.teacher = instructor.id;
    }
    if (req.file) {
      coverFilename = await saveCourseCover(req.file);
      courseData.coverImage = coverFilename;
    }

    let course;
    if (validated.instructorId) {
      const session = await mongoose.startSession();
      try {
        await session.withTransaction(async () => {
          await Announcement.updateMany(
            { course: existingCourse._id },
            { $set: { teacher: courseData.teacher } },
            { session },
          );
          await Quiz.updateMany(
            { course: existingCourse._id },
            { $set: { teacher: courseData.teacher } },
            { session },
          );
          course = await Course.findOneAndUpdate(
            filter,
            { $set: courseData },
            { new: true, runValidators: true, session },
          );
        });
      } finally {
        await session.endSession();
      }
    } else {
      course = await Course.findOneAndUpdate(
        filter,
        { $set: courseData },
        { new: true, runValidators: true },
      );
    }
    if (!course) {
      if (coverFilename) await cleanupUnattachedCover(coverFilename);
      return res.status(404).json({ message: "Kurs topilmadi." });
    }
    updateCommitted = true;

    if (coverFilename && isStoredCourseCover(previousCover)) {
      await removeCourseCover(previousCover);
    }
    return res.json({ course });
  } catch (error) {
    if (coverFilename && !updateCommitted) {
      await cleanupUnattachedCover(coverFilename);
    }
    if (error instanceof CourseCoverValidationError) {
      return res.status(400).json({ message: error.message });
    }
    return next(error);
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
    let deletedCourse = null;
    const session = await mongoose.startSession();
    try {
      await session.withTransaction(async () => {
        deletedCourse = await Course.findOneAndDelete(ownerFilter(req, courseId), {
          session,
        });
        if (!deletedCourse) {
          return;
        }
        await Enrollment.deleteMany({ course: courseId }, { session });
        await CourseReview.deleteMany({ course: courseId }, { session });
        await Quiz.deleteMany({ course: courseId }, { session });
        await QuizAttempt.deleteMany({ course: courseId }, { session });
        await Announcement.deleteMany({ course: courseId }, { session });
        await Discussion.deleteMany({ course: courseId }, { session });
        await LessonNote.deleteMany({ course: courseId }, { session });
        await LessonBookmark.deleteMany({ course: courseId }, { session });
      });
    } finally {
      await session.endSession();
    }

    if (!deletedCourse) {
      return res.status(404).json({ message: "Kurs topilmadi." });
    }
    if (isStoredCourseCover(deletedCourse.coverImage)) {
      await removeCourseCover(deletedCourse.coverImage);
    }

    return res.json({ message: "Kurs o‘chirildi." });
  } catch (error) {
    return next(error);
  }
}
