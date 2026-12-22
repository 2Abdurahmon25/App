import mongoose from "mongoose";
import { randomUUID } from "node:crypto";
import Course from "../models/Course.js";
import Enrollment from "../models/Enrollment.js";
import User from "../models/User.js";
import SparkTransaction from "../models/SparkTransaction.js";
import {
  awardQuizReward,
  calculateLivesRemaining,
  calculateQuizReward,
  calculateRewardDelta,
  previousBestAwarded,
} from "../services/sparkService.js";
import {
  unlockEarnedBadges,
  updateStreakForActivity,
} from "../services/streakAndBadges.js";
import { publicQuiz } from "../services/learningSanitizers.js";
import { buildPaginatedResponse, parsePagination } from "../utils/pagination.js";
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
  filterPublishedBookmarks,
  publishedLessons,
} from "../services/courseSanitizers.js";
import { createSubmissionLeaseHeartbeat } from "../services/submissionLease.js";

const submissionLeaseMs = 2 * 60 * 1000;

function object(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function validId(value) {
  return mongoose.isObjectIdOrHexString(value);
}

function text(value, label, max, required = false) {
  if (typeof value !== "string" || (required && !value.trim()) || value.trim().length > max) {
    return { error: `${label} noto‘g‘ri.` };
  }
  return { value: value.trim() };
}

async function ownedCourse(req, courseId) {
  if (!validId(courseId)) return null;
  const filter = { _id: courseId };
  if (req.user.role !== "admin") filter.teacher = req.user.id;
  return Course.findOne(filter);
}

async function enrolledCourse(req, courseId) {
  if (!validId(courseId)) return null;
  const [course, enrollment] = await Promise.all([
    Course.findById(courseId),
    Enrollment.findOne({ student: req.user.id, course: courseId }),
  ]);
  return course && course.status !== "draft" && enrollment ? { course, enrollment } : null;
}

function findLesson(course, lessonId) {
  for (const module of course.curriculum || []) {
    const lesson = (module.lessons || []).find((item) => String(item._id) === String(lessonId));
    if (lesson) return lesson;
  }
  return null;
}

function findPublishedLesson(course, lessonId) {
  const lesson = findLesson(course, lessonId);
  return lesson?.status === "published" ? lesson : null;
}

function quizHasPublishedLesson(course, quiz) {
  return !quiz.lesson || Boolean(findPublishedLesson(course, quiz.lesson));
}

function validateQuizSubmission(quiz, answers) {
  const invalidConfiguration = {
    status:409,
    message:"Quiz savollari to‘g‘ri sozlanmagan.",
  };
  if (!Array.isArray(quiz.questions) || !quiz.questions.length) {
    return invalidConfiguration;
  }
  if (!Array.isArray(answers) || answers.length !== quiz.questions.length) {
    return { status:400, message:"Barcha savollarga javob berilishi kerak." };
  }

  for (const [index, question] of quiz.questions.entries()) {
    if (
      typeof question.text !== "string"
      || !question.text.trim()
      || !Array.isArray(question.options)
      || question.options.length < 2
      || question.options.some((option) =>
        !object(option)
        || typeof option.text !== "string"
        || !option.text.trim()
        || typeof option.isCorrect !== "boolean",
      )
    ) {
      return invalidConfiguration;
    }

    const answer = answers[index];
    if (question.type === "single") {
      const correctIndexes = question.options.flatMap((option, optionIndex) =>
        option.isCorrect === true ? [optionIndex] : [],
      );
      if (
        !Number.isInteger(question.correctAnswerIndex)
        || question.correctAnswerIndex < 0
        || question.correctAnswerIndex >= question.options.length
        || correctIndexes.length !== 1
        || correctIndexes[0] !== question.correctAnswerIndex
      ) {
        return invalidConfiguration;
      }
      if (!Number.isInteger(answer) || answer < 0 || answer >= question.options.length) {
        return { status:400, message:"Bitta javob variantlari noto‘g‘ri." };
      }
    } else if (question.type === "multiple") {
      const correctIndexes = question.options.flatMap((option, optionIndex) =>
        option.isCorrect === true ? [optionIndex] : [],
      );
      if (!correctIndexes.length) return invalidConfiguration;
      if (
        !Array.isArray(answer)
        || !answer.length
        || answer.some((value) => !Number.isInteger(value) || value < 0 || value >= question.options.length)
        || new Set(answer).size !== answer.length
      ) {
        return { status:400, message:"Ko‘p javob variantlari noto‘g‘ri." };
      }
    } else if (question.type === "boolean") {
      if (typeof question.correctBooleanAnswer !== "boolean") return invalidConfiguration;
      if (typeof answer !== "boolean") {
        return { status:400, message:"Rost/yolg‘on javobi noto‘g‘ri." };
      }
    } else {
      return invalidConfiguration;
    }
  }

  return null;
}

async function expireAttempt(attempt, expectedSubmissionStartedAt) {
  return QuizAttempt.findOneAndUpdate(
    {
      _id:attempt._id,
      status:"active",
      ...(expectedSubmissionStartedAt
        ? { submissionStartedAt:expectedSubmissionStartedAt }
        : {}),
    },
    { $set:{
      status:"expired",
      submittedAt:new Date(),
      submissionStartedAt:null,
      submissionLeaseId:null,
    } },
    { new:true },
  );
}

export { publicQuiz };

export async function listCourseReviews(req, res, next) {
  if (!validId(req.params.courseId)) {
    return res.status(400).json({ message: "Kurs ID raqami noto‘g‘ri." });
  }
  try {
    const course = await Course.findOne({ _id: req.params.courseId, status: "published" });
    if (!course) return res.status(404).json({ message: "Kurs topilmadi." });
    const pagination = parsePagination(req.query, { defaultLimit: 20, maxLimit: 50 });
    const [reviews, total] = await Promise.all([
      CourseReview.find({ course: course._id })
        .populate("student", "name")
        .sort({ createdAt: -1 })
        .skip(pagination.skip)
        .limit(pagination.limit),
      CourseReview.countDocuments({ course: course._id }),
    ]);
    return res.json({
      reviews,
      ...buildPaginatedResponse(reviews, total, pagination),
    });
  } catch (error) {
    return next(error);
  }
}

export async function saveCourseReview(req, res, next) {
  if (!validId(req.params.courseId)) {
    return res.status(400).json({ message: "Kurs ID raqami noto‘g‘ri." });
  }
  try {
    const access = await enrolledCourse(req, req.params.courseId);
    if (!access) return res.status(403).json({ message: "Kursga yozilgan talabalar sharh qoldirishi mumkin." });
    const { rating, comment = "" } = req.body || {};
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      return res.status(400).json({ message: "Reyting 1 dan 5 gacha butun son bo‘lishi kerak." });
    }
    if (typeof comment !== "string" || comment.trim().length > 1000) {
      return res.status(400).json({ message: "Sharh 1000 belgidan oshmasligi kerak." });
    }
    const review = await CourseReview.findOneAndUpdate(
      { course: access.course._id, student: req.user.id },
      { $set: { rating, comment: comment.trim() } },
      { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true },
    ).populate("student", "name");
    return res.json({ review });
  } catch (error) {
    return next(error);
  }
}

export async function deleteMyCourseReview(req, res, next) {
  if (!validId(req.params.courseId)) {
    return res.status(400).json({ message: "Kurs ID raqami noto‘g‘ri." });
  }
  try {
    const review = await CourseReview.findOneAndDelete({
      course: req.params.courseId,
      student: req.user.id,
    });
    if (!review) return res.status(404).json({ message: "Sharh topilmadi." });
    return res.json({ message: "Sharh o‘chirildi." });
  } catch (error) {
    return next(error);
  }
}

// PATCH /api/learning/courses/:courseId/lessons/:lessonId
export async function updateLesson(req, res, next) {
  try {
    const course = await ownedCourse(req, req.params.courseId);
    if (!course) return res.status(404).json({ message: "Kurs topilmadi." });
    const lesson = findLesson(course, req.params.lessonId);
    if (!lesson) return res.status(404).json({ message: "Dars topilmadi." });
    if (!object(req.body) || Object.keys(req.body).some((key) =>
      !["title","description","durationMinutes","learningObjectives","content","videoUrl","resources","practiceInstructions","takeaways","status","isFreePreview"].includes(key))) {
      return res.status(400).json({ message: "So‘rovda ruxsat etilmagan dars maydoni bor." });
    }
    if (Object.hasOwn(req.body, "title")) {
      const result = text(req.body.title, "Dars sarlavhasi", 160, true);
      if (result.error) return res.status(400).json({ message: result.error });
      lesson.title = result.value;
    }
    for (const [field, max] of [["description",1200],["content",10000],["practiceInstructions",5000],["videoUrl",500]]) {
      if (Object.hasOwn(req.body, field)) {
        const result = text(req.body[field] ?? "", field, max);
        if (result.error) return res.status(400).json({ message: result.error });
        if (field === "videoUrl" && result.value) {
          try {
            const parsed = new URL(result.value);
            if (!["http:", "https:"].includes(parsed.protocol)) throw new Error();
          } catch {
            return res.status(400).json({ message: "Video URL http yoki https bo‘lishi kerak." });
          }
        }
        lesson[field] = result.value;
      }
    }
    if (Object.hasOwn(req.body, "status")) {
      if (!["draft","published"].includes(req.body.status)) return res.status(400).json({ message: "Dars holati noto‘g‘ri." });
      lesson.status = req.body.status;
    }
    if (Object.hasOwn(req.body, "isFreePreview")) {
      if (typeof req.body.isFreePreview !== "boolean") {
        return res.status(400).json({ message: "Bepul ko‘rish holati boolean bo‘lishi kerak." });
      }
      lesson.isFreePreview = req.body.isFreePreview;
    }
    if (Object.hasOwn(req.body, "durationMinutes")) {
      if (req.body.durationMinutes === null || req.body.durationMinutes === "") {
        lesson.durationMinutes = undefined;
      } else {
        const duration = Number(req.body.durationMinutes);
        if (!Number.isInteger(duration) || duration < 1 || duration > 1440) return res.status(400).json({ message: "Dars davomiyligi noto‘g‘ri." });
        lesson.durationMinutes = duration;
      }
    }
    for (const field of ["learningObjectives","takeaways"]) {
      if (Object.hasOwn(req.body, field)) {
        if (!Array.isArray(req.body[field]) || req.body[field].length > 20) return res.status(400).json({ message: "Ro‘yxat 20 ta elementdan oshmasligi kerak." });
        lesson[field] = req.body[field].map((item) => String(item).trim()).filter(Boolean);
      }
    }
    if (Object.hasOwn(req.body, "resources")) {
      if (!Array.isArray(req.body.resources) || req.body.resources.length > 30) return res.status(400).json({ message: "Resurslar 30 tadan oshmasligi kerak." });
      const resources = [];
      for (const item of req.body.resources) {
        if (!object(item)) return res.status(400).json({ message: "Har bir resurs obyekt bo‘lishi kerak." });
        const name = text(item.name, "Resurs nomi", 160, true);
        const url = text(item.url, "Resurs URL", 2000, true);
        if (name.error || url.error) return res.status(400).json({ message: name.error || url.error });
        try {
          const parsed = new URL(url.value);
          if (!["http:","https:"].includes(parsed.protocol)) throw new Error();
        } catch {
          return res.status(400).json({ message: "Resurs URL http yoki https bo‘lishi kerak." });
        }
        resources.push({ name:name.value, description:String(item.description || "").trim().slice(0,600), type:String(item.type || "link").trim().slice(0,60), url:url.value });
      }
      lesson.resources = resources;
    }
    await course.save();
    return res.json({ lesson });
  } catch (error) { return next(error); }
}

// POST/PATCH /api/learning/courses/:courseId/quizzes
export async function saveQuiz(req, res, next) {
  try {
    const course = await ownedCourse(req, req.params.courseId);
    if (!course) return res.status(404).json({ message: "Kurs topilmadi." });
    const title = text(req.body?.title, "Quiz sarlavhasi", 160, true);
    if (title.error) return res.status(400).json({ message: title.error });
    const passingScore = Number(req.body.passingScore ?? 70);
    const maxAttempts = Number(req.body.maxAttempts ?? 3);
    if (!Number.isInteger(passingScore) || passingScore < 0 || passingScore > 100) return res.status(400).json({ message: "O‘tish balli noto‘g‘ri." });
    if (!Number.isInteger(maxAttempts) || maxAttempts < 1 || maxAttempts > 100) return res.status(400).json({ message: "Urinishlar soni noto‘g‘ri." });
    if (req.body.timeLimitMinutes != null && req.body.timeLimitMinutes !== "") {
      const timeLimitMinutes = Number(req.body.timeLimitMinutes);
      if (!Number.isInteger(timeLimitMinutes) || timeLimitMinutes < 1 || timeLimitMinutes > 1440) {
        return res.status(400).json({ message: "Vaqt limiti 1 dan 1440 daqiqagacha bo‘lishi kerak." });
      }
    }
    const status = req.body.status === "published" ? "published" : "draft";
    const lessonId = req.body.lesson ? String(req.body.lesson) : null;
    if (lessonId && !findLesson(course, lessonId)) return res.status(400).json({ message: "Dars topilmadi." });
    const questions = [];
    if (Array.isArray(req.body.questions)) {
      if (req.body.questions.length > 100) {
        return res.status(400).json({ message:"Quiz 100 tadan ortiq savolni o‘z ichiga ololmaydi." });
      }
      for (const [index, item] of req.body.questions.entries()) {
        if (!object(item) || typeof item.text !== "string" || !item.text.trim() || item.text.trim().length > 2000) return res.status(400).json({ message: "Savol matni bo‘lishi shart va 2000 belgidan oshmasligi kerak." });
        if (!["single","multiple","boolean"].includes(item.type)) return res.status(400).json({ message: "Savol turi noto‘g‘ri." });
        const points = Number(item.points ?? 1);
        if (!Number.isFinite(points) || points < 0 || points > 1000) return res.status(400).json({ message: "Savol balli noto‘g‘ri." });
        const question = { text:item.text.trim(), type:item.type, explanation:String(item.explanation || "").trim().slice(0,2000), points, order:index };
        if (item.type === "boolean") {
          if (Object.hasOwn(item, "correctAnswerIndex") || Object.hasOwn(item, "correctAnswerIndexes")) {
            return res.status(400).json({ message:"Rost/yolg‘on savolida faqat boolean javob maydonidan foydalaning." });
          }
          if (typeof item.correctBooleanAnswer !== "boolean") return res.status(400).json({ message: "To‘g‘ri rost/yolg‘on javob tanlanishi shart." });
          question.correctBooleanAnswer = item.correctBooleanAnswer;
          question.options = [{ text:"To‘g‘ri", isCorrect:item.correctBooleanAnswer }, { text:"Yolg‘on", isCorrect:!item.correctBooleanAnswer }];
        } else {
          if (
            !Array.isArray(item.options)
            || item.options.length < 2
            || item.options.some((option) =>
              typeof option !== "string"
              && (!object(option) || typeof option.text !== "string"),
            )
          ) {
            return res.status(400).json({ message: "Har bir savolda kamida ikkita to‘g‘ri variant bo‘lishi kerak." });
          }
          let correctIndexes;
          if (item.type === "single") {
            if (
              Object.hasOwn(item, "correctAnswerIndexes")
              || !Number.isInteger(item.correctAnswerIndex)
              || item.correctAnswerIndex < 0
              || item.correctAnswerIndex >= item.options.length
            ) {
              return res.status(400).json({ message:"Bitta to‘g‘ri javob indeksi noto‘g‘ri." });
            }
            correctIndexes = [item.correctAnswerIndex];
          } else {
            if (
              Object.hasOwn(item, "correctAnswerIndex")
              || !Array.isArray(item.correctAnswerIndexes)
              || !item.correctAnswerIndexes.length
              || item.correctAnswerIndexes.some((answerIndex) =>
                !Number.isInteger(answerIndex)
                || answerIndex < 0
                || answerIndex >= item.options.length,
              )
              || new Set(item.correctAnswerIndexes).size !== item.correctAnswerIndexes.length
            ) {
              return res.status(400).json({ message:"Ko‘p javobli savol indekslari noto‘g‘ri." });
            }
            correctIndexes = item.correctAnswerIndexes;
          }
          question.options = item.options.map((option, optionIndex) => ({
            text:String(typeof option === "string" ? option : option.text || "").trim(),
            isCorrect:correctIndexes.includes(optionIndex),
          }));
          if (question.options.some((option) => !option.text)) return res.status(400).json({ message: "Variant matni bo‘lishi shart." });
          if (item.type === "single") question.correctAnswerIndex = correctIndexes[0];
        }
        questions.push(question);
      }
    }
    if (!questions.length) return res.status(400).json({ message: "Quizda kamida bitta savol bo‘lishi kerak." });
    const data = {
      course:course._id, lesson:lessonId || null, teacher:req.user.id, title:title.value,
      description:String(req.body.description || "").trim().slice(0,3000),
      passingScore, maxAttempts, allowRetry:req.body.allowRetry !== false,
      timeLimitMinutes:req.body.timeLimitMinutes ? Number(req.body.timeLimitMinutes) : null,
      status, questions,
    };
    const quiz = req.params.quizId
      ? await Quiz.findOneAndUpdate({ _id:req.params.quizId, course:course._id, teacher:req.user.role === "admin" ? { $exists:true } : req.user.id }, data, { new:true, runValidators:true })
      : await Quiz.create(data);
    if (!quiz) return res.status(404).json({ message:"Quiz topilmadi." });
    return res.status(req.params.quizId ? 200 : 201).json({ quiz });
  } catch (error) { return next(error); }
}

export async function listTeacherQuizzes(req, res, next) {
  try {
    const course = await ownedCourse(req, req.params.courseId);
    if (!course) return res.status(404).json({ message:"Kurs topilmadi." });
    const quizzes = await Quiz.find({ course:course._id }).sort({ updatedAt:-1 });
    return res.json({ quizzes });
  } catch (error) { return next(error); }
}

export async function listStudentQuizzes(req, res, next) {
  try {
    const access = await enrolledCourse(req, req.params.courseId);
    if (!access) return res.status(403).json({ message:"Kurs mazmuniga kirish huquqi yo‘q." });
    const quizzes = (await Quiz.find({ course:access.course._id, status:"published" }).sort({ createdAt:-1 }))
      .filter((quiz) => quizHasPublishedLesson(access.course, quiz));
    const quizIds = quizzes.map((quiz) => quiz._id);
    const attempts = await QuizAttempt.find({ student:req.user.id, quiz:{ $in:quizIds }, status:"submitted" }).sort({ submittedAt:-1 });
    return res.json({ quizzes:quizzes.map(publicQuiz), attempts });
  } catch (error) { return next(error); }
}

export async function getStudentQuiz(req, res, next) {
  try {
    const access = await enrolledCourse(req, req.params.courseId);
    if (!access) return res.status(403).json({ message:"Kurs mazmuniga kirish huquqi yo‘q." });
    const quiz = await Quiz.findOne({ _id:req.params.quizId, course:req.params.courseId, status:"published" });
    if (!quiz || !quizHasPublishedLesson(access.course, quiz)) {
      return res.status(404).json({ message:"Quiz topilmadi." });
    }
    const [attempts, activeAttempt] = await Promise.all([
      QuizAttempt.find({ quiz:quiz._id, student:req.user.id, status:"submitted" }).sort({ submittedAt:-1 }),
      QuizAttempt.findOne({
        quiz:quiz._id,
        student:req.user.id,
        status:"active",
      }),
    ]);
    const attemptsUsed = await QuizAttempt.countDocuments({
      quiz:quiz._id,
      student:req.user.id,
      status:{ $in:["submitted","expired"] },
    });
    const limitReason = attemptsUsed >= quiz.maxAttempts
      ? "maxAttempts"
      : !quiz.allowRetry && attemptsUsed > 0
        ? "retryDisabled"
        : null;
    const canStart = !limitReason;
    return res.json({
      quiz:publicQuiz(quiz),
      attempts,
      activeAttempt:canStart && activeAttempt ? {
        id:activeAttempt._id,
        startedAt:activeAttempt.startedAt,
        status:activeAttempt.status,
      } : null,
      canStart,
      limitReason,
      attemptsUsed,
    });
  } catch (error) { return next(error); }
}

export async function startQuiz(req, res, next) {
  try {
    const access = await enrolledCourse(req, req.params.courseId);
    if (!access) return res.status(403).json({ message:"Kurs mazmuniga kirish huquqi yo‘q." });
    const quiz = await Quiz.findOne({ _id:req.params.quizId, course:req.params.courseId, status:"published" });
    if (!quiz || !quizHasPublishedLesson(access.course, quiz)) {
      return res.status(404).json({ message:"Quiz topilmadi." });
    }

    let existing = await QuizAttempt.findOne({
      quiz:quiz._id,
      student:req.user.id,
      status:"active",
    });
    if (existing) {
      const startedAt = existing.startedAt ? new Date(existing.startedAt) : null;
      const invalidStart = !startedAt || Number.isNaN(startedAt.getTime());
      const timeExpired = Boolean(
        quiz.timeLimitMinutes
        && startedAt
        && !Number.isNaN(startedAt.getTime())
        && Date.now() - startedAt.getTime() >= quiz.timeLimitMinutes * 60_000,
      );
      if (invalidStart || timeExpired) {
        const expiredAttempt = await expireAttempt(
          existing,
          existing.submissionStartedAt || undefined,
        );
        if (!expiredAttempt) {
          return res.status(409).json({ message:"Quiz urinish parallel ravishda yangilandi; qayta urinib ko‘ring." });
        }
        existing = null;
      }
    }

    const submittedCount = await QuizAttempt.countDocuments({
      quiz:quiz._id,
      student:req.user.id,
      status:{ $in:["submitted","expired"] },
    });
    if (submittedCount >= quiz.maxAttempts) {
      return res.status(409).json({ message:"Maksimal urinishlar soni oshib ketdi." });
    }
    if (!quiz.allowRetry && submittedCount > 0) {
      return res.status(409).json({ message:"Bu quiz qayta topshirishga ruxsat bermaydi." });
    }

    if (existing) {
      if (existing.submissionStartedAt) {
        const leaseStartedAt = new Date(existing.submissionStartedAt);
        const staleBefore = new Date(Date.now() - submissionLeaseMs);
        if (leaseStartedAt > staleBefore) {
          return res.status(409).json({ message:"Boshqa yuborish so‘rovi bajarilmoqda." });
        }

        const attemptsUsed = await QuizAttempt.countDocuments({
          quiz:quiz._id,
          student:req.user.id,
          status:{ $in:["submitted","expired"] },
        });
        if (attemptsUsed >= quiz.maxAttempts || (!quiz.allowRetry && attemptsUsed > 0)) {
          await expireAttempt(existing, leaseStartedAt);
          return res.status(409).json({ message:"Quiz urinishlariga ruxsat berilmaydi." });
        }

        const recovered = await QuizAttempt.findOneAndUpdate(
          {
            _id:existing._id,
            status:"active",
            submissionStartedAt:{$lte:staleBefore},
          },
          { $set:{ submissionStartedAt:null, submissionLeaseId:null } },
          { new:true },
        );
        if (!recovered) {
          return res.status(409).json({ message:"Urinish parallel ravishda yangilandi; qayta urinib ko‘ring." });
        }
        return res.status(200).json({
          activeAttempt:{ id:recovered._id, startedAt:recovered.startedAt, status:"active" },
          recovered:true,
        });
      }

      return res.status(200).json({
        activeAttempt:{
          id:existing._id,
          startedAt:existing.startedAt,
          status:"active",
        },
      });
    }

    try {
      const attempt = await QuizAttempt.create({
        quiz:quiz._id,
        course:quiz.course,
        student:req.user.id,
        startedAt:new Date(),
        submittedAt:null,
        status:"active",
        answers:[],
        results:[],
      });
      return res.status(201).json({
        activeAttempt:{
          id:attempt._id,
          startedAt:attempt.startedAt,
          status:"active",
        },
      });
    } catch (error) {
      if (error?.code === 11000) {
        const concurrentAttempt = await QuizAttempt.findOne({
          quiz:quiz._id,
          student:req.user.id,
          status:"active",
        });
        if (concurrentAttempt) {
          return res.status(409).json({
            message:"Bu quiz uchun faol urinish allaqachon mavjud.",
            activeAttempt:{
              id:concurrentAttempt._id,
              startedAt:concurrentAttempt.startedAt,
              status:concurrentAttempt.status,
            },
          });
        }
      }
      throw error;
    }
  } catch (error) { return next(error); }
}

export async function submitQuiz(req, res, next) {
  try {
    const access = await enrolledCourse(req, req.params.courseId);
    if (!access) return res.status(403).json({ message:"Kurs mazmuniga kirish huquqi yo‘q." });
    const quiz = await Quiz.findOne({ _id:req.params.quizId, course:req.params.courseId, status:"published" });
    if (!quiz || !quizHasPublishedLesson(access.course, quiz)) {
      return res.status(404).json({ message:"Quiz topilmadi." });
    }
    const submissionValidation = validateQuizSubmission(quiz, req.body?.answers);
    if (submissionValidation) {
      return res.status(submissionValidation.status).json({ message:submissionValidation.message });
    }

    const now = new Date();
    const leaseStartedAt = now;
    const submissionLeaseId = randomUUID();
    const staleLeaseBefore = new Date(now.getTime() - submissionLeaseMs);
    const activeAttempt = await QuizAttempt.findOneAndUpdate(
      {
        quiz:quiz._id,
        student:req.user.id,
        status:"active",
        $or:[
          { submissionStartedAt:null },
          { submissionStartedAt:{ $exists:false } },
          { submissionStartedAt:{ $lte:staleLeaseBefore } },
        ],
      },
      { $set:{ submissionStartedAt:leaseStartedAt, submissionLeaseId } },
      { new:true, runValidators:true },
    );
    if (!activeAttempt) {
      return res.status(409).json({ message:"Avval quizni boshlang yoki boshqa yuborish so‘rovi bajarilmoqda." });
    }

    const claimFilter = {
      _id:activeAttempt._id,
      student:req.user.id,
      status:"active",
      submissionLeaseId,
    };
    const renewLease = async () => {
      const renewedAt = new Date();
      const renewed = await QuizAttempt.findOneAndUpdate(
        claimFilter,
        { $set:{ submissionStartedAt:renewedAt } },
        { new:true },
      );
      if (!renewed) {
        leaseLost = true;
        return;
      }
      claimFilter.submissionStartedAt = renewedAt;
    };
    let leaseLost = false;
    const stopHeartbeat = createSubmissionLeaseHeartbeat(
      async () => {
        if (leaseLost) return;
        try {
          await renewLease();
        } catch (error) {
          console.error("Quiz submission lease renewal failed:", error);
        }
      },
    );
    const releaseLease = () => QuizAttempt.findOneAndUpdate(
      claimFilter,
      { $set:{ submissionStartedAt:null, submissionLeaseId:null } },
      { new:true },
    );

    try {
      const attemptsUsed = await QuizAttempt.countDocuments({
        quiz:quiz._id,
        student:req.user.id,
        status:{ $in:["submitted","expired"] },
      });
      if (attemptsUsed >= quiz.maxAttempts || (!quiz.allowRetry && attemptsUsed > 0)) {
        await QuizAttempt.findOneAndUpdate(
          claimFilter,
          { $set:{ status:"expired", submittedAt:new Date(), submissionStartedAt:null, submissionLeaseId:null } },
        );
        return res.status(409).json({
          message:attemptsUsed >= quiz.maxAttempts
            ? "Maksimal urinishlar soni oshib ketdi."
            : "Bu quiz qayta topshirishga ruxsat bermaydi.",
        });
      }

      const startedAt = activeAttempt.startedAt ? new Date(activeAttempt.startedAt) : null;
      if (!startedAt || Number.isNaN(startedAt.getTime())) {
        await QuizAttempt.findOneAndUpdate(
          claimFilter,
          { $set:{ status:"expired", submittedAt:new Date(), submissionStartedAt:null, submissionLeaseId:null } },
        );
        return res.status(409).json({ message:"Urinishning boshlanish vaqti yaroqsiz." });
      }
      if (quiz.timeLimitMinutes && (Date.now() - startedAt.getTime()) > quiz.timeLimitMinutes * 60_000) {
        await QuizAttempt.findOneAndUpdate(
          claimFilter,
          { $set:{ status:"expired", submittedAt:new Date(), submissionStartedAt:null, submissionLeaseId:null } },
        );
        return res.status(410).json({ message:"Quizning vaqt limiti tugadi." });
      }

      let earned = 0, total = 0;
      const results = quiz.questions.map((question, index) => {
        total += question.points;
        const answer = req.body.answers[index];
        const correct = question.type === "single"
          ? answer === question.correctAnswerIndex
          : question.type === "boolean"
            ? answer === question.correctBooleanAnswer
            : [...answer].sort((a,b)=>a-b).join(",")
              === question.options.map((option, optionIndex)=>option.isCorrect?optionIndex:null)
                .filter((value)=>value!==null).sort((a,b)=>a-b).join(",");
        if (correct) earned += question.points;
        return {
          questionId:question._id,
          correct,
          answer,
          explanation:question.explanation,
          correctAnswer:question.type==="multiple"
            ? question.options.map((option,index)=>option.isCorrect?index:null).filter((value)=>value!==null)
            : question.type==="boolean" ? question.correctBooleanAnswer : question.correctAnswerIndex,
        };
      });
      const score = total ? Math.round((earned / total) * 100) : 0;
      const passed = score >= quiz.passingScore;
      const mistakesCount = results.filter((result) => !result.correct).length;
      const livesRemaining = calculateLivesRemaining(mistakesCount);
      const grossReward = calculateQuizReward(passed, mistakesCount);
      let priorBestAwarded = 0;
      let priorAttempts = [];
      try {
        priorAttempts = await QuizAttempt.find({
          quiz: quiz._id,
          student: req.user.id,
          status: "submitted",
        }).sort({ submittedAt: -1 }).limit(50);
        priorBestAwarded = previousBestAwarded(priorAttempts);
      } catch (lookupError) {
        console.error("Quiz reward prior-best lookup failed:", lookupError);
      }
      const rewardDeltaPreview = calculateRewardDelta(grossReward, priorBestAwarded);
      if (leaseLost) {
        return res.status(409).json({ message:"Quiz urinishining boshqaruvi yo‘qoldi." });
      }
      const attempt = await QuizAttempt.findOneAndUpdate(
        claimFilter,
        {
          $set:{
            quiz:quiz._id,
            course:quiz.course,
            student:req.user.id,
            answers:req.body.answers,
            results,
            earnedPoints:earned,
            totalPoints:total,
            score,
            passed,
            livesRemaining,
            mistakesCount,
            sparksAwarded:grossReward,
            rewardClaimed:rewardDeltaPreview > 0,
            startedAt,
            submittedAt:new Date(),
            submissionStartedAt:null,
            submissionLeaseId:null,
            status:"submitted",
          },
        },
        { new:true, runValidators:true },
      );
      if (!attempt) return res.status(409).json({ message:"Aktiv urinish topshirilishi bilan bog‘liq konflikt yuz berdi." });

      // Credit only the improvement over the student's previous best on this
      // quiz (anti-farming). A crediting failure must not un-submit the
      // attempt: the lease release path in catch handles retries safely.
      let rewardDelta = 0;
      let sparksBalance = 0;
      let sparksEarnedTotal = 0;
      try {
        await stopHeartbeat();
        const award = await awardQuizReward({
          UserModel: User,
          TransactionModel: SparkTransaction,
          userId: req.user.id,
          quizId: quiz._id,
          courseId: quiz.course,
          grossReward,
          previousBest: priorBestAwarded,
          attemptId: attempt._id,
        });
        rewardDelta = award.rewardDelta;
        sparksBalance = award.sparksBalance;
        sparksEarnedTotal = award.sparksEarnedTotal;
      } catch (awardError) {
        console.error("Quiz Sparks reward credit failed:", awardError);
        try {
          const walletUser = await User.findById(req.user.id);
          sparksBalance = Number(walletUser?.sparksBalance) || 0;
          sparksEarnedTotal = Number(walletUser?.sparksEarnedTotal) || 0;
        } catch {
          sparksBalance = 0;
          sparksEarnedTotal = 0;
        }
      }

      // Streak + badges: best-effort side effects that must never un-submit
      // the attempt. Skipped entirely when no DB connection is available
      // (unit-test mocks run disconnected).
      let streakResult = { streakCurrent: 0, streakBest: 0, streakFreezeConsumed: false };
      let newlyUnlockedBadges = [];
      if (mongoose.connection.readyState === 1) {
        try {
          streakResult = await updateStreakForActivity({
            UserModel: User,
            TransactionModel: SparkTransaction,
            userId: req.user.id,
          });
        } catch (streakError) {
          console.error("Quiz streak update failed:", streakError);
        }
        try {
          const completedLessonIds = new Set(
            (access.enrollment?.completedLessons || []).map(String),
          );
          const totalPublishedLessons = publishedLessons(access.course).length;
          newlyUnlockedBadges = await unlockEarnedBadges({
            UserModel: User,
            userId: req.user.id,
            stats: {
              completedLessons: completedLessonIds.size,
              passedQuizzes: priorAttempts.filter((entry) => entry.passed).length + (passed ? 1 : 0),
              hasPerfectScore: score === 100 || priorAttempts.some((entry) => entry.score === 100),
              streakCurrent: streakResult.streakCurrent,
              completedCourses: totalPublishedLessons > 0 && completedLessonIds.size >= totalPublishedLessons ? 1 : 0,
              chessSolved: passed && String(quiz.lesson || "").startsWith("64c2c100"),
              languagesLearned: 0,
              sparksEarnedTotal,
            },
          });
        } catch (badgeError) {
          console.error("Quiz badge unlock failed:", badgeError);
        }
      }
      return res.status(201).json({
        attempt,
        livesRemaining,
        mistakesCount,
        sparksAwarded: grossReward,
        rewardDelta,
        sparksBalance,
        sparksEarnedTotal,
        streakCurrent: streakResult.streakCurrent,
        streakBest: streakResult.streakBest,
        streakFreezeConsumed: streakResult.streakFreezeConsumed === true,
        newlyUnlockedBadges,
      });
    } catch (error) {
      await stopHeartbeat();
      try {
        await releaseLease();
      } catch (recoveryError) {
        console.error("Quiz submission lease will be recovered after expiry:", recoveryError);
      }
      return next(error);
    } finally { await stopHeartbeat(); }
  } catch (error) { return next(error); }
}

function safeHintText(question) {
  // Deliberately generic: hints must never leak the correct answer or key.
  if (question.type === "boolean") {
    return "Rost/yolg‘on savol: gapdagi holatga diqqat bilan qarang va har bir so‘zni tekshiring.";
  }
  if (question.type === "multiple") {
    return "Bir nechta to‘g‘ri javob bor: har bir variantni alohida baholang.";
  }
  return "Bitta to‘g‘ri javobni tanlang: savol kalit so‘zlarini qayta o‘qing.";
}

// POST /api/learning/courses/:courseId/quizzes/:quizId/hint
export async function requestQuizHint(req, res, next) {
  try {
    const access = await enrolledCourse(req, req.params.courseId);
    if (!access) return res.status(403).json({ message: "Kurs mazmuniga kirish huquqi yo‘q." });
    const quiz = await Quiz.findOne({ _id: req.params.quizId, course: req.params.courseId, status: "published" });
    if (!quiz || !quizHasPublishedLesson(access.course, quiz)) {
      return res.status(404).json({ message: "Quiz topilmadi." });
    }
    const questionId = req.body?.questionId;
    if (typeof questionId !== "string" || !questionId) {
      return res.status(400).json({ message: "questionId majburiy." });
    }
    const question = (quiz.questions || []).find(
      (entry) => String(entry._id) === questionId,
    );
    if (!question) {
      return res.status(404).json({ message: "Savol topilmadi.", code: "QUESTION_NOT_FOUND" });
    }
    const hint = safeHintText(question);

    const attempt = await QuizAttempt.findOne({
      quiz: quiz._id,
      student: req.user.id,
      status: "active",
    });
    if (!attempt) {
      return res.status(409).json({ message: "Avval quizni boshlang.", code: "NO_ACTIVE_ATTEMPT" });
    }

    const alreadyUsed = (attempt.hintsUsedQuestionIds || []).map(String).includes(questionId);
    if (alreadyUsed) {
      const currentUser = await User.findById(req.user.id);
      return res.json({
        hint,
        alreadyUsed: true,
        hintTokens: Number(currentUser?.perks?.hintTokens) || 0,
      });
    }

    // Claim this question's hint slot first so concurrent duplicate
    // requests for the same question can never double-charge.
    const claimed = await QuizAttempt.findOneAndUpdate(
      {
        _id: attempt._id,
        status: "active",
        hintsUsedQuestionIds: { $ne: questionId },
      },
      { $push: { hintsUsedQuestionIds: questionId } },
      { new: true },
    );
    if (!claimed) {
      const currentUser = await User.findById(req.user.id);
      return res.json({
        hint,
        alreadyUsed: true,
        hintTokens: Number(currentUser?.perks?.hintTokens) || 0,
      });
    }

    const updatedUser = await User.findOneAndUpdate(
      { _id: req.user.id, "perks.hintTokens": { $gte: 1 } },
      { $inc: { "perks.hintTokens": -1 } },
      { new: true },
    );
    if (!updatedUser) {
      // No tokens: release the claim so the student can retry after earning.
      await QuizAttempt.findOneAndUpdate(
        { _id: attempt._id, status: "active" },
        { $pull: { hintsUsedQuestionIds: questionId } },
        { new: true },
      );
      return res.status(400).json({ message: "Yordam tokeni yetarli emas.", code: "INSUFFICIENT_HINT_TOKENS" });
    }

    try {
      await SparkTransaction.create({
        user: req.user.id,
        type: "hint_used",
        amount: 0,
        balanceAfter: Number(updatedUser.sparksBalance) || 0,
        sourceType: "quiz_hint",
        sourceId: String(quiz._id),
        metadata: { questionId, attemptId: String(attempt._id) },
      });
    } catch (ledgerError) {
      console.error("Quiz hint ledger write failed:", ledgerError);
    }

    return res.json({
      hint,
      alreadyUsed: false,
      hintTokens: Number(updatedUser.perks?.hintTokens) || 0,
    });
  } catch (error) {
    return next(error);
  }
}

export async function quizAnalytics(req, res, next) {
  try {
    const course = await ownedCourse(req, req.params.courseId);
    if (!course) return res.status(404).json({ message:"Kurs topilmadi." });
    const quizzes = await Quiz.find({ course:course._id }).sort({ createdAt:-1 });
    const report = [];
    for (const quiz of quizzes) {
      const attempts = await QuizAttempt.find({ quiz:quiz._id, status:"submitted" }).populate("student","name email").sort({ submittedAt:-1 });
      const studentIds = new Set(attempts.map((attempt)=>String(attempt.student?._id || attempt.student)));
      report.push({
        quiz:{ id:quiz._id,title:quiz.title,status:quiz.status },
        attemptedStudents:studentIds.size,
        averageScore:attempts.length ? Math.round(attempts.reduce((sum,attempt)=>sum+attempt.score,0)/attempts.length) : 0,
        passRate:attempts.length ? Math.round(attempts.filter((attempt)=>attempt.passed).length/attempts.length*100) : 0,
        attempts,
      });
    }
    return res.json({ report });
  } catch (error) { return next(error); }
}

export async function deleteQuiz(req, res, next) {
  try {
    const course = await ownedCourse(req, req.params.courseId);
    if (!course) return res.status(404).json({ message:"Kurs topilmadi." });
    const filter = { _id:req.params.quizId, course:course._id };
    if (req.user.role !== "admin") filter.teacher = req.user.id;
    const quiz = await Quiz.findOneAndDelete(filter);
    if (!quiz) return res.status(404).json({ message:"Quiz topilmadi." });
    await QuizAttempt.deleteMany({ quiz:quiz._id });
    return res.json({ message:"Quiz o‘chirildi." });
  } catch (error) { return next(error); }
}

export async function listAnnouncements(req, res, next) {
  try {
    const access = await enrolledCourse(req, req.params.courseId);
    if (!access) return res.status(403).json({ message:"Kurs mazmuniga kirish huquqi yo‘q." });
    const announcements = await Announcement.find({ course:access.course._id }).populate("teacher","name").sort({ pinned:-1, createdAt:-1 });
    return res.json({ announcements });
  } catch (error) { return next(error); }
}

export async function listManagedAnnouncements(req, res, next) {
  try {
    const course = await ownedCourse(req, req.params.courseId);
    if (!course) return res.status(404).json({ message:"Kurs topilmadi." });
    const announcements = await Announcement.find({ course:course._id }).populate("teacher","name").sort({ pinned:-1, createdAt:-1 });
    return res.json({ announcements });
  } catch (error) { return next(error); }
}

export async function saveAnnouncement(req, res, next) {
  try {
    const course = await ownedCourse(req, req.params.courseId);
    if (!course) return res.status(404).json({ message:"Kurs topilmadi." });
    const title = text(req.body?.title, "E’lon sarlavhasi", 160, true);
    const message = text(req.body?.message, "E’lon matni", 5000, true);
    if (title.error || message.error) return res.status(400).json({ message:title.error || message.error });
    const updateData = { title: title.value, message: message.value, pinned: req.body.pinned === true };
    const announcement = req.params.announcementId
      ? await Announcement.findOneAndUpdate(
          { _id: req.params.announcementId, course: course._id, ...(req.user.role === "admin" ? {} : { teacher: req.user.id }) },
          { $set: updateData },
          { new: true, runValidators: true },
        )
      : await Announcement.create({ ...updateData, course: course._id, teacher: req.user.id });
    if (!announcement) return res.status(404).json({ message:"E’lon topilmadi." });
    return res.status(req.params.announcementId ? 200 : 201).json({ announcement });
  } catch (error) { return next(error); }
}

export async function deleteAnnouncement(req, res, next) {
  try {
    const course = await ownedCourse(req, req.params.courseId);
    if (!course) return res.status(404).json({ message:"Kurs topilmadi." });
    const filter = { _id:req.params.announcementId, course:course._id };
    if (req.user.role !== "admin") filter.teacher = req.user.id;
    const removed = await Announcement.findOneAndDelete(filter);
    if (!removed) return res.status(404).json({ message:"E’lon topilmadi." });
    return res.json({ message:"E’lon o‘chirildi." });
  } catch (error) { return next(error); }
}

export async function listDiscussion(req, res, next) {
  try {
    const course = req.user.role === "student"
      ? (await enrolledCourse(req, req.params.courseId))?.course
      : await ownedCourse(req, req.params.courseId);
    const lesson = req.user.role === "student"
      ? findPublishedLesson(course, req.params.lessonId)
      : findLesson(course, req.params.lessonId);
    if (!course || !lesson) return res.status(403).json({ message:"Dars mazmuniga kirish huquqi yo‘q." });
    const pagination = parsePagination(req.query, { defaultLimit: 30, maxLimit: 100 });
    const filter = { course:req.params.courseId, lesson:req.params.lessonId, removed:false };
    const [discussions, total] = await Promise.all([
      Discussion.find(filter)
        .populate("author","name role")
        .sort({ createdAt:1 })
        .skip(pagination.skip)
        .limit(pagination.limit),
      Discussion.countDocuments(filter),
    ]);
    return res.json({
      discussions,
      ...buildPaginatedResponse(discussions, total, pagination),
    });
  } catch (error) { return next(error); }
}

export async function createDiscussion(req, res, next) {
  try {
    const course = req.user.role === "student"
      ? (await enrolledCourse(req, req.params.courseId))?.course
      : await ownedCourse(req, req.params.courseId);
    const lesson = req.user.role === "student"
      ? findPublishedLesson(course, req.params.lessonId)
      : findLesson(course, req.params.lessonId);
    if (!course || !lesson) return res.status(403).json({ message:"Dars mazmuniga kirish huquqi yo‘q." });
    const body = text(req.body?.body, "Xabar", 3000, true);
    if (body.error) return res.status(400).json({ message:body.error });
    if (req.body.parent) {
      if (!validId(req.body.parent)) return res.status(400).json({ message:"Javob ID raqami noto‘g‘ri." });
      const parent = await Discussion.findOne({ _id:req.body.parent, course:req.params.courseId, lesson:req.params.lessonId, removed:false });
      if (!parent) return res.status(404).json({ message:"Javob beriladigan xabar topilmadi." });
    }
    const discussion = await Discussion.create({
      course:req.params.courseId, lesson:req.params.lessonId, author:req.user.id,
      body:body.value, parent:req.body.parent || null,
    });
    await discussion.populate("author","name role");
    return res.status(201).json({ discussion });
  } catch (error) { return next(error); }
}

export async function removeDiscussion(req, res, next) {
  try {
    const course = await ownedCourse(req, req.params.courseId);
    if (!course) return res.status(404).json({ message:"Kurs topilmadi." });
    const discussion = await Discussion.findOneAndUpdate(
      { _id:req.params.discussionId, course:course._id },
      { removed:true },
      { new:true },
    );
    if (!discussion) return res.status(404).json({ message:"Muloqot topilmadi." });
    return res.json({ message:"Muloqot o‘chirildi." });
  } catch (error) { return next(error); }
}

export async function listNotes(req, res, next) {
  try {
    const access = await enrolledCourse(req, req.params.courseId);
    if (!access) return res.status(403).json({ message:"Kurs mazmuniga kirish huquqi yo‘q." });
    const lessonIds = publishedLessons(access.course).map((lesson) => lesson._id);
    const pagination = parsePagination(req.query, { defaultLimit: 20, maxLimit: 100 });
    const filter = {
      student:req.user.id,
      course:req.params.courseId,
      lesson:{ $in:lessonIds },
    };
    const [notes, total] = await Promise.all([
      LessonNote.find(filter)
        .sort({ updatedAt:-1 })
        .skip(pagination.skip)
        .limit(pagination.limit),
      LessonNote.countDocuments(filter),
    ]);
    return res.json({
      notes,
      ...buildPaginatedResponse(notes, total, pagination),
    });
  } catch (error) { return next(error); }
}

export async function saveNote(req, res, next) {
  try {
    const access = await enrolledCourse(req, req.params.courseId);
    if (!access || !findPublishedLesson(access.course, req.params.lessonId)) {
      return res.status(403).json({ message:"Dars mazmuniga kirish huquqi yo‘q." });
    }
    const body = text(req.body?.body, "Qayd", 10000, true);
    if (body.error) return res.status(400).json({ message:body.error });
    const note = req.params.noteId
      ? await LessonNote.findOneAndUpdate({ _id:req.params.noteId, student:req.user.id, course:req.params.courseId, lesson:req.params.lessonId }, { body:body.value }, { new:true, runValidators:true })
      : await LessonNote.create({ student:req.user.id, course:req.params.courseId, lesson:req.params.lessonId, body:body.value });
    if (!note) return res.status(404).json({ message:"Qayd topilmadi." });
    return res.status(req.params.noteId ? 200 : 201).json({ note });
  } catch (error) { return next(error); }
}

export async function deleteNote(req, res, next) {
  try {
    const note = await LessonNote.findOneAndDelete({ _id:req.params.noteId, student:req.user.id });
    if (!note) return res.status(404).json({ message:"Qayd topilmadi." });
    return res.json({ message:"Qayd o‘chirildi." });
  } catch (error) { return next(error); }
}

export async function toggleBookmark(req, res, next) {
  try {
    const access = await enrolledCourse(req, req.params.courseId);
    if (!access || !findPublishedLesson(access.course, req.params.lessonId)) {
      return res.status(403).json({ message:"Dars mazmuniga kirish huquqi yo‘q." });
    }
    const filter = { student:req.user.id, course:req.params.courseId, lesson:req.params.lessonId };
    const deleted = await LessonBookmark.findOneAndDelete(filter);
    if (deleted) {
      return res.json({ bookmarked:false });
    }
    try {
      await LessonBookmark.create(filter);
      return res.status(201).json({ bookmarked:true });
    } catch (createError) {
      if (createError?.code === 11000) {
        return res.status(200).json({ bookmarked:true });
      }
      throw createError;
    }
  } catch (error) { return next(error); }
}

export async function listBookmarks(req, res, next) {
  try {
    const pagination = parsePagination(req.query, { defaultLimit: 20, maxLimit: 100 });
    const filter = { student:req.user.id };
    const [rawBookmarks, total] = await Promise.all([
      LessonBookmark.find(filter)
        .populate("course","title coverImage")
        .sort({ updatedAt:-1 })
        .skip(pagination.skip)
        .limit(pagination.limit),
      LessonBookmark.countDocuments(filter),
    ]);
    const bookmarks = await filterPublishedBookmarks(rawBookmarks);
    return res.json({
      bookmarks,
      ...buildPaginatedResponse(bookmarks, total, pagination),
    });
  } catch (error) { return next(error); }
}
