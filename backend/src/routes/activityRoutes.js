import express from "express";
import authenticate from "../middleware/authenticate.js";
import authorizeRoles from "../middleware/authorizeRoles.js";
import {
  listAllActivity,
  listMyActivity,
  recordCustomActivity,
} from "../controllers/activityController.js";

const router = express.Router();

router.use(authenticate);

router.get("/me", listMyActivity);
router.post("/", recordCustomActivity);
router.get("/", authorizeRoles("admin"), listAllActivity);

export default router;
