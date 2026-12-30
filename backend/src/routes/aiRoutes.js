
import express from "express";

import { protect } from "../middleware/authMiddleware.js";

import {
    analyzeRFx,
    draftRFxProposal
} from "../controllers/aiController.js";

const router = express.Router();

router.use(protect);

router.post("/:id/analyze", analyzeRFx);

router.post("/:id/draft", draftRFxProposal);

export default router;
