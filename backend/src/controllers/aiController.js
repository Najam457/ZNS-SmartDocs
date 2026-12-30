
import mongoose from "mongoose";
import Document from "../models/Document.js";

import { generateWithOllama } from "../ai/ollamaProvider.js";
import { buildRFxAnalysisPrompt } from "../prompts/analyzeRFx.js";
import { buildProposalDraftPrompt } from "../prompts/draftProposal.js";

function validateDocumentId(id) {
    return mongoose.Types.ObjectId.isValid(id);
}

// Normalize AI-generated sections into arrays.
// This preserves content if the model returns a string or object.
function validateArrayFields(data, fields, label) {
    for (const field of fields) {
        if (data[field] === undefined) {
            data[field] = [];
        }

        if (!Array.isArray(data[field])) {
            throw new Error(
                `${label} validation failed: "${field}" must be an array.`
            );
        }
    }

    return data;
}

function addMissingInformation(analysis, field, reason) {
    const exists = analysis.missingInformation.some(
        (item) =>
            typeof item?.field === "string" &&
            item.field.toLowerCase() === field.toLowerCase()
    );

    if (!exists) {
        analysis.missingInformation.push({
            field,
            reason,
            importance: "high",
            sourceChecked: "original RFx"
        });
    }
}

function addContradiction(analysis, description, sourceText) {
    const exists = analysis.contradictions.some(
        (item) =>
            typeof item === "object" &&
            item !== null &&
            JSON.stringify(item).toLowerCase().includes(
                description.toLowerCase()
            )
    );

    if (!exists) {
        analysis.contradictions.push({
            description,
            sourceText,
            importance: "high"
        });
    }
}

function enforceRFxSafeguards(analysis, rawInput) {
    const source = rawInput || "";

    // ---------------------------------
    // A. Ambiguous Begin / End dates
    // ---------------------------------

    const hasAmbiguousBegin = /\bbegin\s*[:\-]/i.test(source);
    const hasAmbiguousEnd = /\bend\s*[:\-]/i.test(source);

    const hasExplicitStartMeaning =
        /\b(service|project|work)\s+(commencement|start|starting)\s+date\b|\bcommencement date\b/i.test(source);

    const hasExplicitEndMeaning =
        /\b(service|project|work)\s+(completion|end|ending)\s+date\b|\bcompletion date\b/i.test(source);

    if (hasAmbiguousBegin && !hasExplicitStartMeaning) {
        analysis.projectDetails.projectStartDate = "";
    }

    if (hasAmbiguousEnd && !hasExplicitEndMeaning) {
        analysis.projectDetails.projectEndDate = "";
    }

    if (
        (hasAmbiguousBegin && !hasExplicitStartMeaning) ||
        (hasAmbiguousEnd && !hasExplicitEndMeaning)
    ) {
        addMissingInformation(
            analysis,
            "Meaning of RFx Begin and End dates",
            "The RFx contains Begin/End dates but does not explicitly establish whether they represent service execution dates, a tender period, or another date range."
        );
    }

    // ---------------------------------
    // B. Stated service count
    // ---------------------------------

    const serviceCountMatch = source.match(
        /\b(\d+)\s+services?\b/i
    );

    if (serviceCountMatch) {
        const statedCount = Number(serviceCountMatch[1]);
        const extractedCount = analysis.scopeOfWork.length;

        if (
            Number.isFinite(statedCount) &&
            statedCount > extractedCount
        ) {
            const description =
                `RFx states ${statedCount} services, but only ${extractedCount} distinct service(s) are detailed`;

            addContradiction(
                analysis,
                description,
                serviceCountMatch[0]
            );

            addMissingInformation(
                analysis,
                "Complete service breakdown",
                `The RFx mentions ${statedCount} services, but only ${extractedCount} distinct service(s) could be identified from the supplied detailed requirements.`
            );
        }
    }

    return analysis;
}

function normalizeSourceText(value) {
    return String(value || "")
        .toLowerCase()
        .replace(/\s+/g, " ")
        .trim();
}

function validateProposalAgainstSources(draft, document) {
    const errors = [];

    const originalRFx = normalizeSourceText(document.rawInput);
    const analysis = document.aiAnalysis || {};

    // ---------------------------------
    // A. Verify every scope item
    // ---------------------------------

    for (const [index, item] of draft.scopeOfServices.entries()) {
        if (!item || typeof item !== "object" || Array.isArray(item)) {
            errors.push(`Scope item ${index + 1} must be an object.`);
            continue;
        }

        for (const field of [
            "service",
            "description",
            "quantity",
            "frequency",
            "sourceText",
            "source"
        ]) {
            if (typeof item[field] !== "string") {
                errors.push(
                    `Scope item ${index + 1}: "${field}" must be a string.`
                );
            }
        }

        if (
            typeof item.service === "string" &&
            !item.service.trim()
        ) {
            errors.push(`Scope item ${index + 1} has no service name.`);
        }

        if (
            typeof item.sourceText !== "string" ||
            !item.sourceText.trim()
        ) {
            errors.push(
                `Scope item ${index + 1} has no original RFx source text.`
            );
        } else if (
            !originalRFx.includes(normalizeSourceText(item.sourceText))
        ) {
            errors.push(
                `Scope item ${index + 1} contains source text that cannot be found in the original RFx.`
            );
        }

        if (
            item.source &&
            item.source !== "original RFx"
        ) {
            errors.push(
                `Scope item ${index + 1} has an unsupported source label.`
            );
        }
    }

    // ---------------------------------
    // B. Prevent unsupported date claims
    // ---------------------------------

    const source = document.rawInput || "";

    const hasAmbiguousBegin =
        /\bbegin\s*[:\-]/i.test(source);

    const hasAmbiguousEnd =
        /\bend\s*[:\-]/i.test(source);

    const hasExplicitStartMeaning =
        /\b(service|project|work)\s+(commencement|start|starting)\s+date\b|\bcommencement date\b/i.test(source);

    const hasExplicitEndMeaning =
        /\b(service|project|work)\s+(completion|end|ending)\s+date\b|\bcompletion date\b/i.test(source);

    const combinedProposalText = [
        draft.executiveSummary,
        draft.understandingOfRequirements
    ].join(" ");

    if (
        hasAmbiguousBegin &&
        !hasExplicitStartMeaning &&
        /\b(project|work|service)\s+(is\s+)?scheduled\b|\bstarting\s+on\b|\bcommencing\s+on\b/i.test(combinedProposalText)
    ) {
        errors.push(
            "Proposal describes an ambiguous RFx Begin date as a confirmed execution schedule."
        );
    }

    if (
        hasAmbiguousEnd &&
        !hasExplicitEndMeaning &&
        /\b(to|until|by)\s+\d{1,2}[\/.-]\d{1,2}[\/.-]\d{2,4}\b/i.test(combinedProposalText)
    ) {
        errors.push(
            "Proposal describes an ambiguous RFx End date as a confirmed completion or delivery date."
        );
    }

    // ---------------------------------
    // C. Prevent unsupported customer responsibility
    // ---------------------------------

    const customerName =
        document.customerName?.trim();

    if (customerName) {
        const escapedCustomer = customerName.replace(
            /[.*+?^${}()|[\]\\]/g,
            "\\$&"
        );

        const responsibilityPattern = new RegExp(
            `(?:carried out|performed|executed|undertaken) by (?:the customer|${escapedCustomer})`,
            "i"
        );

        if (responsibilityPattern.test(combinedProposalText)) {
            errors.push(
                "Proposal assigns project execution responsibility to the customer without source evidence."
            );
        }
    }

    // ---------------------------------
    // D. Preserve analysis clarifications
    // ---------------------------------

    const generatedClarifications =
        draft.clarificationsRequired.map((item) => {
            if (typeof item === "string") return item;

            if (item && typeof item === "object") {
                return [
                    item.field,
                    item.reason
                ].filter(Boolean).join(" ");
            }

            return "";
        });

    const clarificationText = normalizeSourceText(
        generatedClarifications.join(" ")
    );

    for (const finding of analysis.missingInformation || []) {
        const field = finding?.field;

        if (
            typeof field === "string" &&
            field.trim() &&
            !clarificationText.includes(normalizeSourceText(field))
        ) {
            errors.push(
                `Proposal does not preserve the analysis finding: "${field}".`
            );
        }
    }

    return errors;
}

function getDocumentMetadata(document) {
    return {
        title: document.title || "",
        customerName: document.customerName || "",
        projectName: document.projectName || "",
        referenceNumber: document.referenceNumber || "",
        siteLocation: document.siteLocation || ""
    };
}

const requiredAnalysisArrays = [
    "scopeOfWork",
    "technicalRequirements",
    "commercialRequirements",
    "submissionRequirements",
    "missingInformation",
    "contradictions",
    "assumptions",
    "clarificationQuestions",
    "riskFlags",
    "confidenceNotes"
];

const requiredDraftArrays = [
    "scopeOfServices",
    "proposedMethodology",
    "executionPlan",
    "qualityAndSafetyApproach",
    "assumptionsRequiringApproval",
    "exclusionsRequiringApproval",
    "clarificationsRequired",
    "unconfirmedCompanyInformation",
    "ownerReviewNotes"
];

// ------------------------------------------
// ANALYZE RFx
// ------------------------------------------

export async function analyzeRFx(req, res) {
    let document;
    let previousStatus = "draft";

    try {
        if (!validateDocumentId(req.params.id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid document ID."
            });
        }

        document = await Document.findOne({
            _id: req.params.id,
            createdBy: req.ownerId
        });

        if (!document) {
            return res.status(404).json({
                success: false,
                message: "Document not found."
            });
        }

        if (document.documentType !== "commercial-offer") {
            return res.status(400).json({
                success: false,
                message:
                    "RFx analysis is currently available for Commercial Offers only."
            });
        }

        if (
            document.aiDraft ||
            document.proposalContent ||
            (Array.isArray(document.proposalRevisionHistory) &&
                document.proposalRevisionHistory.length > 0)
        ) {
            return res.status(409).json({
                success: false,
                message:
                    "This document already contains AI-generated or owner-edited proposal content. Re-analysis is blocked to preserve its history. Create a new document for a fresh analysis."
            });
        }

        if (!document.rawInput?.trim()) {
            return res.status(400).json({
                success: false,
                message: "The original RFx request is empty."
            });
        }

        previousStatus = document.status || "draft";

        document.status = "processing";
        await document.save();

        const prompt = buildRFxAnalysisPrompt({
            rawInput: document.rawInput,
            additionalInstructions: document.additionalInstructions,
            documentMetadata: getDocumentMetadata(document)
        });

        const analysis = await generateWithOllama(prompt);

        if (
            !analysis ||
            typeof analysis !== "object" ||
            Array.isArray(analysis) ||
            typeof analysis.summary !== "string" ||
            !analysis.projectDetails ||
            typeof analysis.projectDetails !== "object" ||
            Array.isArray(analysis.projectDetails)
        ) {
            throw new Error(
                "AI returned an invalid RFx analysis structure. Please retry."
            );
        }

        validateArrayFields(
    analysis,
    requiredAnalysisArrays,
    "RFx analysis"
);

// Validate project detail fields.
const requiredProjectFields = [
    "projectName",
    "customerName",
    "referenceNumber",
    "siteLocation",
    "submissionDeadline",
    "projectStartDate",
    "projectEndDate",
    "siteContactName",
    "siteContactPhone"
];

for (const field of requiredProjectFields) {
    if (typeof analysis.projectDetails[field] !== "string") {
        throw new Error(
            `RFx analysis validation failed: projectDetails.${field} must be a string.`
        );
    }
}

// Apply deterministic checks independently of the AI.
enforceRFxSafeguards(analysis, document.rawInput);

document.aiAnalysis = analysis;

// IMPORTANT:
// Never clear an existing AI proposal when re-analyzing.
        document.aiProvider = "ollama";
        document.aiModel =
            process.env.OLLAMA_MODEL || "qwen2.5:3b";
        document.aiAnalyzedAt = new Date();
        document.status = "review";

        await document.save();

        return res.status(200).json({
            success: true,
            message:
                "RFx analysis completed. Please review the extracted information.",
            documentId: document._id,
            analysis: document.aiAnalysis,
            status: document.status
        });

    } catch (error) {
        console.error("RFx analysis error:", error);

        if (document) {
            document.status = previousStatus;

            await document.save().catch((saveError) => {
                console.error(
                    "Unable to restore document status:",
                    saveError
                );
            });
        }

        return res.status(500).json({
            success: false,
            message:
                error.message || "Unable to analyze the RFx request."
        });
    }
}

// ------------------------------------------
// GENERATE TECHNICAL PROPOSAL
// ------------------------------------------

export async function draftRFxProposal(req, res) {
    let document;
    let previousStatus = "review";

    try {
        if (!validateDocumentId(req.params.id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid document ID."
            });
        }

        document = await Document.findOne({
            _id: req.params.id,
            createdBy: req.ownerId
        });

        if (!document) {
            return res.status(404).json({
                success: false,
                message: "Document not found."
            });
        }

        if (document.documentType !== "commercial-offer") {
            return res.status(400).json({
                success: false,
                message:
                    "Proposal drafting is currently available for Commercial Offers only."
            });
        }

        if (
            document.proposalContent ||
            (Array.isArray(document.proposalRevisionHistory) &&
                document.proposalRevisionHistory.length > 0)
        ) {
            return res.status(409).json({
                success: false,
                message:
                    "An owner-edited proposal or saved revision already exists. AI regeneration is blocked to protect your work."
            });
        }

        if (!document.aiAnalysis) {
            return res.status(400).json({
                success: false,
                message:
                    "Analyze the RFx before generating a proposal draft."
            });
        }

        previousStatus = document.status || "review";

        document.status = "processing";
        await document.save();

        const prompt = buildProposalDraftPrompt({
            rawInput: document.rawInput,
            analysis: document.aiAnalysis,
            additionalInstructions: document.additionalInstructions,
            documentMetadata: getDocumentMetadata(document)
        });

        const draft = await generateWithOllama(prompt);

        console.log("\n========== RAW PROPOSAL VALIDATION DEBUG ==========");
console.log("Draft type:", typeof draft);
console.log("Is array:", Array.isArray(draft));
console.log("Draft keys:", draft && typeof draft === "object"
    ? Object.keys(draft)
    : "Not an object");

console.log("proposalTitle:", {
    value: draft?.proposalTitle,
    type: typeof draft?.proposalTitle
});

console.log("executiveSummary:", {
    value: draft?.executiveSummary,
    type: typeof draft?.executiveSummary
});

console.log("understandingOfRequirements:", {
    value: draft?.understandingOfRequirements,
    type: typeof draft?.understandingOfRequirements
});

console.log("Proposal draft validated; sensitive draft body omitted from logs.");
console.log("==================================================\n");

        const invalidProposalFields = [];

if (!draft || typeof draft !== "object" || Array.isArray(draft)) {
    throw new Error(
        "AI did not return a proposal object. Check the Ollama terminal output."
    );
}

for (const field of [
    "proposalTitle",
    "executiveSummary",
    "understandingOfRequirements"
]) {
    if (
        typeof draft[field] !== "string" ||
        !draft[field].trim()
    ) {
        invalidProposalFields.push({
            field,
            receivedType: typeof draft[field],
            receivedValue: draft[field] ?? null
        });
    }
}

if (invalidProposalFields.length > 0) {
    console.error("Invalid proposal fields:", invalidProposalFields);

    throw new Error(
        `AI proposal validation failed: ${invalidProposalFields
            .map(item => item.field)
            .join(", ")}. Check the backend terminal for details.`
    );
}

        // Repair common formatting inconsistencies from smaller AI models.
        validateArrayFields(
    draft,
    requiredDraftArrays,
    "Proposal draft"
);
const sourceValidationErrors =
    validateProposalAgainstSources(draft, document);

if (sourceValidationErrors.length > 0) {
    console.error(
        "Proposal source validation failed:",
        sourceValidationErrors
    );

    document.status = previousStatus;
    await document.save();

    return res.status(422).json({
        success: false,
        message:
            "The AI proposal failed source verification. No new proposal draft was saved.",
        validationErrors: sourceValidationErrors
    });
}

        // Log the normalized structure for debugging.
        console.log("AI proposal structure:");

        for (const field of requiredDraftArrays) {
            console.log(`${field}:`, {
                type: typeof draft[field],
                isArray: Array.isArray(draft[field]),
                itemCount: draft[field].length
            });
        }

        document.aiDraft = draft;
        document.status = "review";

        await document.save();

        return res.status(200).json({
            success: true,
            message:
                "Technical proposal draft generated. Owner review is required.",
            documentId: document._id,
            draft: document.aiDraft,
            status: document.status
        });

    } catch (error) {
        console.error("Proposal drafting error:", error);

        if (document) {
            document.status = previousStatus;

            await document.save().catch((saveError) => {
                console.error(
                    "Unable to restore document status:",
                    saveError
                );
            });
        }

        return res.status(500).json({
            success: false,
            message:
                error.message ||
                "Unable to generate the proposal draft."
        });
    }
}
