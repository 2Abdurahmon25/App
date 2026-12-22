import { Router } from "express";
import { optionalAuthenticate } from "../middleware/authenticate.js";
import asyncHandler from "../utils/asyncHandler.js";
import { listLeaderboard } from "../controllers/rewardsController.js";

const router = Router();

router.get("/", optionalAuthenticate, asyncHandler(listLeaderboard));

export default router;
