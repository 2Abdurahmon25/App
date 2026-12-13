import { Router } from "express";
import {
  enrollInCourse,
  getEnrollmentStatus,
  getMyEnrollments,
  getStudentDashboard,
  toggleLessonProgress,
  unenrollCourse,
} from "../controllers/enrollmentController.js";
import authenticate from "../middleware/authenticate.js";
import authorizeRoles from "../middleware/authorizeRoles.js";

const router = Router();

router.use(authenticate, authorizeRoles("student"));

router.get("/my", getMyEnrollments);
router.get("/dashboard", getStudentDashboard);
router.get("/:courseId/status", getEnrollmentStatus);
router.post("/:courseId", enrollInCourse);
router.delete("/:courseId", unenrollCourse);
router.patch("/:courseId/lessons/:lessonId", toggleLessonProgress);

export default router;
