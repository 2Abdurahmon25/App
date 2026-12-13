import { Router } from "express";
import authenticate from "../middleware/authenticate.js";
import authorizeRoles from "../middleware/authorizeRoles.js";
import {
  createDiscussion, deleteNote, deleteAnnouncement, getStudentQuiz,
  listAnnouncements, listBookmarks, listDiscussion, listNotes,
  listCourseReviews,
  listStudentQuizzes, listTeacherQuizzes, quizAnalytics, removeDiscussion,
  saveAnnouncement, saveNote, saveQuiz, submitQuiz, toggleBookmark, deleteQuiz,
  listManagedAnnouncements, startQuiz, saveCourseReview, deleteMyCourseReview,
  updateLesson,
} from "../controllers/learningController.js";

const router = Router();
router.get("/courses/:courseId/reviews", listCourseReviews);
router.use(authenticate);

router.patch("/courses/:courseId/lessons/:lessonId", authorizeRoles("teacher","admin"), updateLesson);
router.post("/courses/:courseId/reviews", authorizeRoles("student"), saveCourseReview);
router.delete("/courses/:courseId/reviews/mine", authorizeRoles("student"), deleteMyCourseReview);

router.get("/courses/:courseId/quizzes/manage", authorizeRoles("teacher","admin"), listTeacherQuizzes);
router.post("/courses/:courseId/quizzes", authorizeRoles("teacher","admin"), saveQuiz);
router.patch("/courses/:courseId/quizzes/:quizId", authorizeRoles("teacher","admin"), saveQuiz);
router.delete("/courses/:courseId/quizzes/:quizId", authorizeRoles("teacher","admin"), deleteQuiz);

router.get("/courses/:courseId/quizzes", authorizeRoles("student"), listStudentQuizzes);
router.get("/courses/:courseId/quizzes/:quizId", authorizeRoles("student"), getStudentQuiz);
router.post("/courses/:courseId/quizzes/:quizId/start", authorizeRoles("student"), startQuiz);
router.post("/courses/:courseId/quizzes/:quizId/attempts", authorizeRoles("student"), submitQuiz);
router.get("/courses/:courseId/quiz-analytics", authorizeRoles("teacher","admin"), quizAnalytics);

router.get("/courses/:courseId/announcements", authorizeRoles("student"), listAnnouncements);
router.get("/courses/:courseId/announcements/manage", authorizeRoles("teacher","admin"), listManagedAnnouncements);
router.post("/courses/:courseId/announcements", authorizeRoles("teacher","admin"), saveAnnouncement);
router.patch("/courses/:courseId/announcements/:announcementId", authorizeRoles("teacher","admin"), saveAnnouncement);
router.delete("/courses/:courseId/announcements/:announcementId", authorizeRoles("teacher","admin"), deleteAnnouncement);

router.get("/courses/:courseId/lessons/:lessonId/discussions", authorizeRoles("student","teacher","admin"), listDiscussion);
router.post("/courses/:courseId/lessons/:lessonId/discussions", authorizeRoles("student","teacher","admin"), createDiscussion);
router.delete("/courses/:courseId/discussions/:discussionId", authorizeRoles("teacher","admin"), removeDiscussion);

router.get("/courses/:courseId/notes", authorizeRoles("student"), listNotes);
router.post("/courses/:courseId/lessons/:lessonId/notes", authorizeRoles("student"), saveNote);
router.patch("/courses/:courseId/lessons/:lessonId/notes/:noteId", authorizeRoles("student"), saveNote);
router.delete("/courses/:courseId/notes/:noteId", authorizeRoles("student"), deleteNote);
router.post("/courses/:courseId/lessons/:lessonId/bookmark", authorizeRoles("student"), toggleBookmark);
router.get("/bookmarks", authorizeRoles("student"), listBookmarks);

export default router;
