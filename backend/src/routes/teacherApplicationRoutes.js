import { Router } from "express";
import {
  getMyTeacherApplication,
  submitTeacherApplication,
} from "../controllers/teacherApplicationController.js";
import authenticate from "../middleware/authenticate.js";
import asyncHandler from "../utils/asyncHandler.js";

const router = Router();

router.use(authenticate);
router.get("/me", asyncHandler(getMyTeacherApplication));
router.post("/", asyncHandler(submitTeacherApplication));

export default router;
