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
import { validateObjectIdParams } from "../middleware/validate.js";
import asyncHandler from "../utils/asyncHandler.js";

const router = Router();
const courseManagers = [authenticate, authorizeRoles("teacher", "admin")];
const courseIdParam = validateObjectIdParams("courseId");

router.get("/", asyncHandler(listCourses));
router.get("/manage/instructors", ...courseManagers, authorizeRoles("admin"), asyncHandler(listInstructors));
router.get("/manage", ...courseManagers, asyncHandler(listManagedCourses));
router.get("/:courseId", courseIdParam, optionalAuthenticate, asyncHandler(getCourse));
router.post("/", ...courseManagers, courseCoverUpload, asyncHandler(createCourse));
router.put("/:courseId", ...courseManagers, courseIdParam, courseCoverUpload, asyncHandler(replaceCourse));
router.patch("/:courseId", ...courseManagers, courseIdParam, courseCoverUpload, asyncHandler(editCourse));
router.delete("/:courseId", ...courseManagers, courseIdParam, asyncHandler(deleteCourse));

export default router;
