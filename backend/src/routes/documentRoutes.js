import express from "express";


import {
    saveProposal,
    getProposalRevisions,
    approveProposal
} from "../controllers/proposalController.js";


import {
    createDocument,
    getDocuments,
    getDocumentById,
    updateDocument,
    deleteDocument
} from "../controllers/documentController.js";

import {
    generateDocument,
    downloadGeneratedDocument,
    generateDocumentFiles,
    downloadGeneratedFile,
    calculateDocumentPricing,
    approveDocumentPricing
} from "../controllers/generatedDocumentController.js";

import { requireActiveTemplate } from "../middleware/requireActiveTemplate.js";
import { protect } from "../middleware/authMiddleware.js";

const router = express.Router();

// All document routes require owner authentication
router.use(protect);

// Deterministic pricing calculator (owner-supplied rates only).
router.post("/pricing/calculate", calculateDocumentPricing);
router.post("/:id/pricing/approve", approveDocumentPricing);

router.post("/pricing/calculate", calculateDocumentPricing);

// Create a document — templates required
router.post("/", requireActiveTemplate, createDocument);

// Generate document files
router.post("/:id/generate", generateDocumentFiles);

// Download a generated file
router.get("/:id/files/:fileName", downloadGeneratedFile);

// Get all documents — preview allowed
router.get("/", getDocuments);

// Get one document — preview allowed
router.get("/:id", getDocumentById);

// Update a draft — templates required
router.put("/:id", requireActiveTemplate, updateDocument);

// Delete a draft
router.delete("/:id", deleteDocument);


router.put("/:id/proposal", saveProposal);
router.get("/:id/proposal/revisions", getProposalRevisions);
router.post("/:id/proposal/approve", approveProposal);


export default router;
