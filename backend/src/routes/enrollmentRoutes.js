import { Router } from "express";
import { z } from "zod";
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
import { objectIdSchema, validateObjectIdParams, validateRequest } from "../middleware/validate.js";
import asyncHandler from "../utils/asyncHandler.js";

const router = Router();
const courseIdParam = validateObjectIdParams("courseId");

router.use(authenticate, authorizeRoles("student"));

router.get("/my", asyncHandler(getMyEnrollments));
router.get("/dashboard", asyncHandler(getStudentDashboard));
router.get("/:courseId/status", courseIdParam, asyncHandler(getEnrollmentStatus));
router.post("/:courseId", courseIdParam, asyncHandler(enrollInCourse));
router.delete("/:courseId", courseIdParam, asyncHandler(unenrollCourse));
router.patch(
  "/:courseId/lessons/:lessonId",
  validateRequest({ params: z.object({ courseId: objectIdSchema, lessonId: z.string().trim().min(1) }) }),
  asyncHandler(toggleLessonProgress),
);

export default router;
