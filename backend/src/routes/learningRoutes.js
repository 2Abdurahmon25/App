  import { Router } from "express";
import rateLimit from "express-rate-limit";
import authenticate from "../middleware/authenticate.js";
import authorizeRoles from "../middleware/authorizeRoles.js";
import { validateObjectIdParams } from "../middleware/validate.js";
import { MongoRateLimitStore } from "../services/mongoRateLimitStore.js";
import asyncHandler from "../utils/asyncHandler.js";
import {
  createDiscussion, deleteNote, deleteAnnouncement, getStudentQuiz,
  listAnnouncements, listBookmarks, listDiscussion, listNotes,
  listCourseReviews,
  listStudentQuizzes, listTeacherQuizzes, quizAnalytics, removeDiscussion,
  saveAnnouncement, saveNote, saveQuiz, submitQuiz, toggleBookmark, deleteQuiz,
  listManagedAnnouncements, startQuiz, saveCourseReview, deleteMyCourseReview,
  updateLesson, requestQuizHint,
} from "../controllers/learningController.js";

const router = Router();
const quizSubmitLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: process.env.NODE_ENV === "test" ? 1000 : 30,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  store: new MongoRateLimitStore("learning:quiz-submit"),
  message: { message: "Test topshirish so‘rovlari soni oshib ketdi. Keyinroq qayta urinib ko‘ring." },
});

const discussionLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: process.env.NODE_ENV === "test" ? 1000 : 30,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  store: new MongoRateLimitStore("learning:discussion"),
  message: { message: "Muhokama xabarlari soni oshib ketdi. Keyinroq qayta urinib ko‘ring." },
});
const courseIdParam = validateObjectIdParams("courseId");
const lessonIdParam = validateObjectIdParams("courseId", "lessonId");
const quizIdParam = validateObjectIdParams("courseId", "quizId");

router.get("/courses/:courseId/reviews", courseIdParam, asyncHandler(listCourseReviews));
router.use(authenticate);

router.patch("/courses/:courseId/lessons/:lessonId", lessonIdParam, authorizeRoles("teacher","admin"), asyncHandler(updateLesson));
router.post("/courses/:courseId/reviews", courseIdParam, authorizeRoles("student"), asyncHandler(saveCourseReview));
router.delete("/courses/:courseId/reviews/mine", courseIdParam, authorizeRoles("student"), asyncHandler(deleteMyCourseReview));

router.get("/courses/:courseId/quizzes/manage", courseIdParam, authorizeRoles("teacher","admin"), asyncHandler(listTeacherQuizzes));
router.post("/courses/:courseId/quizzes", courseIdParam, authorizeRoles("teacher","admin"), asyncHandler(saveQuiz));
router.patch("/courses/:courseId/quizzes/:quizId", quizIdParam, authorizeRoles("teacher","admin"), asyncHandler(saveQuiz));
router.delete("/courses/:courseId/quizzes/:quizId", quizIdParam, authorizeRoles("teacher","admin"), asyncHandler(deleteQuiz));

router.get("/courses/:courseId/quizzes", courseIdParam, authorizeRoles("student"), asyncHandler(listStudentQuizzes));
router.get("/courses/:courseId/quizzes/:quizId", quizIdParam, authorizeRoles("student"), asyncHandler(getStudentQuiz));
router.post("/courses/:courseId/quizzes/:quizId/start", quizIdParam, authorizeRoles("student"), asyncHandler(startQuiz));
router.post("/courses/:courseId/quizzes/:quizId/attempts", quizIdParam, authorizeRoles("student"), quizSubmitLimiter, asyncHandler(submitQuiz));
router.post("/courses/:courseId/quizzes/:quizId/hint", quizIdParam, authorizeRoles("student"), quizSubmitLimiter, asyncHandler(requestQuizHint));
router.get("/courses/:courseId/quiz-analytics", courseIdParam, authorizeRoles("teacher","admin"), asyncHandler(quizAnalytics));

router.get("/courses/:courseId/announcements", courseIdParam, authorizeRoles("student"), asyncHandler(listAnnouncements));
router.get("/courses/:courseId/announcements/manage", courseIdParam, authorizeRoles("teacher","admin"), asyncHandler(listManagedAnnouncements));
router.post("/courses/:courseId/announcements", courseIdParam, authorizeRoles("teacher","admin"), asyncHandler(saveAnnouncement));
router.patch("/courses/:courseId/announcements/:announcementId", validateObjectIdParams("courseId", "announcementId"), authorizeRoles("teacher","admin"), asyncHandler(saveAnnouncement));
router.delete("/courses/:courseId/announcements/:announcementId", validateObjectIdParams("courseId", "announcementId"), authorizeRoles("teacher","admin"), asyncHandler(deleteAnnouncement));

router.get("/courses/:courseId/lessons/:lessonId/discussions", lessonIdParam, authorizeRoles("student","teacher","admin"), asyncHandler(listDiscussion));
router.post("/courses/:courseId/lessons/:lessonId/discussions", lessonIdParam, authorizeRoles("student","teacher","admin"), discussionLimiter, asyncHandler(createDiscussion));
router.delete("/courses/:courseId/discussions/:discussionId", validateObjectIdParams("courseId", "discussionId"), authorizeRoles("teacher","admin"), asyncHandler(removeDiscussion));

router.get("/courses/:courseId/notes", courseIdParam, authorizeRoles("student"), asyncHandler(listNotes));
router.post("/courses/:courseId/lessons/:lessonId/notes", lessonIdParam, authorizeRoles("student"), asyncHandler(saveNote));
router.patch("/courses/:courseId/lessons/:lessonId/notes/:noteId", validateObjectIdParams("courseId", "lessonId", "noteId"), authorizeRoles("student"), asyncHandler(saveNote));
router.delete("/courses/:courseId/notes/:noteId", validateObjectIdParams("courseId", "noteId"), authorizeRoles("student"), asyncHandler(deleteNote));
router.post("/courses/:courseId/lessons/:lessonId/bookmark", lessonIdParam, authorizeRoles("student"), asyncHandler(toggleBookmark));
router.get("/bookmarks", authorizeRoles("student"), asyncHandler(listBookmarks));

export default router;
