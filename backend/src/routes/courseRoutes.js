import { Router } from "express";
import {
  createCourse,
  deleteCourse,
  editCourse,
  getCourse,
  listInstructors,
  listManagedCourses,
  listCourses,
  replaceCourse,
} from "../controllers/courseController.js";
import authenticate, { optionalAuthenticate } from "../middleware/authenticate.js";
import authorizeRoles from "../middleware/authorizeRoles.js";
import courseCoverUpload from "../middleware/courseCoverUpload.js";

const router = Router();
const courseManagers = [authenticate, authorizeRoles("teacher", "admin")];

router.get("/", listCourses);
router.get("/manage/instructors", ...courseManagers, authorizeRoles("admin"), listInstructors);
router.get("/manage", ...courseManagers, listManagedCourses);
router.get("/:courseId", optionalAuthenticate, getCourse);
router.post("/", ...courseManagers, courseCoverUpload, createCourse);
router.put("/:courseId", ...courseManagers, courseCoverUpload, replaceCourse);
router.patch("/:courseId", ...courseManagers, courseCoverUpload, editCourse);
router.delete("/:courseId", ...courseManagers, deleteCourse);

export default router;
