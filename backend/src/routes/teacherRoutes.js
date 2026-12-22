import { Router } from "express";
import {
  getTeacherAnalytics,
  getTeacherCourses,
  getTeacherDashboard,
  getTeacherStudent,
  getTeacherStudents,
} from "../controllers/teacherController.js";
import authenticate from "../middleware/authenticate.js";
import authorizeRoles from "../middleware/authorizeRoles.js";
import { validateObjectIdParams } from "../middleware/validate.js";
import asyncHandler from "../utils/asyncHandler.js";

const router = Router();

router.use(authenticate, authorizeRoles("teacher", "admin"));
router.get("/dashboard", asyncHandler(getTeacherDashboard));
router.get("/courses", asyncHandler(getTeacherCourses));
router.get("/students", asyncHandler(getTeacherStudents));
router.get("/students/:studentId", validateObjectIdParams("studentId"), asyncHandler(getTeacherStudent));
router.get("/analytics", asyncHandler(getTeacherAnalytics));

export default router;
