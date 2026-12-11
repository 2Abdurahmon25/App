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

const router = Router();

router.use(authenticate, authorizeRoles("teacher", "admin"));
router.get("/dashboard", getTeacherDashboard);
router.get("/courses", getTeacherCourses);
router.get("/students", getTeacherStudents);
router.get("/students/:studentId", getTeacherStudent);
router.get("/analytics", getTeacherAnalytics);

export default router;
