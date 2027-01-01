import { Router } from "express";
import {
  deleteAdminCourse,
  deleteAdminUser,
  getAdminActivityLogs,
  getAdminAnalytics,
  getAdminAuditLogs,
  getAdminCourses,
  getAdminDashboard,
  getAdminEnrollments,
  getAdminTeacherApplications,
  getAdminTeachers,
  getAdminUsers,
  reviewAdminTeacherApplication,
  updateAdminCourseStatus,
  updateAdminUser,
  updateAdminUserRole,
} from "../controllers/adminController.js";
import authenticate from "../middleware/authenticate.js";
import authorizeRoles from "../middleware/authorizeRoles.js";
import { validateObjectIdParams } from "../middleware/validate.js";
import asyncHandler from "../utils/asyncHandler.js";

const router = Router();

router.use(authenticate, authorizeRoles("admin"));
router.get("/dashboard", asyncHandler(getAdminDashboard));
router.get("/analytics", asyncHandler(getAdminAnalytics));
router.get("/enrollments", asyncHandler(getAdminEnrollments));
router.get("/users", asyncHandler(getAdminUsers));
router.get("/teachers", asyncHandler(getAdminTeachers));
router.get("/teacher-applications", asyncHandler(getAdminTeacherApplications));
router.patch(
  "/teacher-applications/:applicationId/review",
  validateObjectIdParams("applicationId"),
  asyncHandler(reviewAdminTeacherApplication),
);
router.get("/courses", asyncHandler(getAdminCourses));
router.get("/audit-logs", asyncHandler(getAdminAuditLogs));
router.get("/activity", asyncHandler(getAdminActivityLogs));
router.patch("/users/:userId", validateObjectIdParams("userId"), asyncHandler(updateAdminUser));
router.delete("/users/:userId", validateObjectIdParams("userId"), asyncHandler(deleteAdminUser));
router.patch("/users/:userId/role", validateObjectIdParams("userId"), asyncHandler(updateAdminUserRole));
router.patch("/courses/:courseId/status", validateObjectIdParams("courseId"), asyncHandler(updateAdminCourseStatus));
router.delete("/courses/:courseId", validateObjectIdParams("courseId"), asyncHandler(deleteAdminCourse));

export default router;
