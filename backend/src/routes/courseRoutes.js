import { Router } from "express";
import {
  createCourse,
  deleteCourse,
  editCourse,
  getCourse,
  listCourses,
  listMyCourses,
  replaceCourse,
} from "../controllers/courseController.js";
import authenticate from "../middleware/authenticate.js";
import authorizeRoles from "../middleware/authorizeRoles.js";

const router = Router();
const teachersOnly = [authenticate, authorizeRoles("teacher")];

router.get("/", listCourses);
router.get("/mine", ...teachersOnly, listMyCourses);
router.get("/:courseId", getCourse);
router.post("/", ...teachersOnly, createCourse);
router.put("/:courseId", ...teachersOnly, replaceCourse);
router.patch("/:courseId", ...teachersOnly, editCourse);
router.delete("/:courseId", ...teachersOnly, deleteCourse);

export default router;
