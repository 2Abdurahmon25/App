import { Router } from "express";
import {
  listMyNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from "../controllers/notificationController.js";
import authenticate from "../middleware/authenticate.js";
import { validateObjectIdParams } from "../middleware/validate.js";
import asyncHandler from "../utils/asyncHandler.js";

const router = Router();

router.use(authenticate);

router.get("/", asyncHandler(listMyNotifications));
router.patch("/read-all", asyncHandler(markAllNotificationsRead));
router.patch("/:notificationId/read", validateObjectIdParams("notificationId"), asyncHandler(markNotificationRead));

export default router;
