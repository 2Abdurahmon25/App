import { Router } from "express";
import authenticate from "../middleware/authenticate.js";
import asyncHandler from "../utils/asyncHandler.js";
import { getRewardsSummary } from "../controllers/rewardsController.js";

const router = Router();

router.get("/summary", authenticate, asyncHandler(getRewardsSummary));

export default router;
