import { Router } from "express";
import {
  getAdminAuditLogs,
  getAdminCourses,
  getAdminDashboard,
  getAdminTeachers,
  getAdminUsers,
  updateAdminCourseStatus,
  updateAdminUserRole,
} from "../controllers/adminController.js";
import authenticate from "../middleware/authenticate.js";
import authorizeRoles from "../middleware/authorizeRoles.js";
import { validateObjectIdParams } from "../middleware/validate.js";
import asyncHandler from "../utils/asyncHandler.js";

const router = Router();

router.use(authenticate, authorizeRoles("admin"));
router.get("/dashboard", asyncHandler(getAdminDashboard));
router.get("/users", asyncHandler(getAdminUsers));
router.get("/teachers", asyncHandler(getAdminTeachers));
router.get("/courses", asyncHandler(getAdminCourses));
router.get("/audit-logs", asyncHandler(getAdminAuditLogs));
router.patch("/users/:userId/role", validateObjectIdParams("userId"), asyncHandler(updateAdminUserRole));
router.patch("/courses/:courseId/status", validateObjectIdParams("courseId"), asyncHandler(updateAdminCourseStatus));

export default router;
