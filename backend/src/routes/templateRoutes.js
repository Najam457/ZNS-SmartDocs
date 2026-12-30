
import express from "express";

import {
    uploadTemplate as uploadTemplateController,
    getTemplates,
    activateTemplate,
    downloadTemplate,
    getTemplateStatus
} from "../controllers/templateController.js";

import { protect } from "../middleware/authMiddleware.js";
import uploadTemplate from "../middleware/uploadTemplate.js";

const router = express.Router();

// All template operations require owner authentication.
router.use(protect);

router.get("/status", getTemplateStatus);

// Upload a new template version.
router.post(
    "/",
    uploadTemplate.single("template"),
    uploadTemplateController
);

// List all template versions.
router.get("/", getTemplates);

// Activate a previous version.
router.patch("/:id/activate", activateTemplate);

// Download a template version.
router.get("/:id/download", downloadTemplate);

export default router;
