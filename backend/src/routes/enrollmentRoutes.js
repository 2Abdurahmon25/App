import { Router } from "express";
import {
  enrollInCourse,
  getEnrollmentStatus,
  getMyEnrollments,
  updateCourseProgress,
} from "../controllers/enrollmentController.js";
import authenticate from "../middleware/authenticate.js";
import authorizeRoles from "../middleware/authorizeRoles.js";

const router = Router();

router.use(authenticate, authorizeRoles("student"));

router.get("/my", getMyEnrollments);
router.get("/:courseId/status", getEnrollmentStatus);
router.post("/:courseId", enrollInCourse);
router.patch("/:courseId/progress", updateCourseProgress);

export default router;
