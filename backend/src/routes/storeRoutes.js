import { Router } from "express";
import authenticate, { optionalAuthenticate } from "../middleware/authenticate.js";
import asyncHandler from "../utils/asyncHandler.js";
import {
  equipItem,
  getPracticePackContent,
  listStoreItems,
  purchaseItem,
} from "../controllers/rewardsController.js";

const router = Router();

router.get("/items", optionalAuthenticate, asyncHandler(listStoreItems));
router.post("/purchase", authenticate, asyncHandler(purchaseItem));
router.patch("/equip", authenticate, asyncHandler(equipItem));
router.get("/practice-packs/:packId", authenticate, asyncHandler(getPracticePackContent));

export default router;
