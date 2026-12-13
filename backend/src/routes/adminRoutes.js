import { Router } from "express";
import {
  getAdminCourses,
  getAdminDashboard,
  getAdminTeachers,
  getAdminUsers,
  updateAdminCourseStatus,
  updateAdminUserRole,
} from "../controllers/adminController.js";
import authenticate from "../middleware/authenticate.js";
import authorizeRoles from "../middleware/authorizeRoles.js";

const router = Router();

router.use(authenticate, authorizeRoles("admin"));
router.get("/dashboard", getAdminDashboard);
router.get("/users", getAdminUsers);
router.get("/teachers", getAdminTeachers);
router.get("/courses", getAdminCourses);
router.patch("/users/:userId/role", updateAdminUserRole);
router.patch("/courses/:courseId/status", updateAdminCourseStatus);

export default router;
