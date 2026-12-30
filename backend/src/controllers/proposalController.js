
import Document from "../models/Document.js";

function getRequiredReviewItems(document) {
    const analysis = document.aiAnalysis || {};
    const aiDraft = document.aiDraft || {};

    const sources = [
        ["missing-information", analysis.missingInformation],
        ["contradiction", analysis.contradictions],
        ["risk", analysis.riskFlags],
        ["unconfirmed-company-information", aiDraft.unconfirmedCompanyInformation]
    ];

    const items = [];

    for (const [category, values] of sources) {
        if (!Array.isArray(values)) continue;

        values.forEach((value, index) => {
            const description =
                typeof value === "string"
                    ? value
                    : value?.description ||
                      value?.detail ||
                      value?.issue ||
                      JSON.stringify(value);

            items.push({
                id: `${category}-${index}`,
                category,
                description
            });
        });
    }

    return items;
}

// Save owner-edited proposal content and preserve the previous version.
export async function saveProposal(req, res) {
    try {
        const document = await Document.findOne({
            _id: req.params.id,
            createdBy: req.ownerId
        });

        if (!document) {
            return res.status(404).json({
                message: "Document not found."
            });
        }

        if (document.documentType !== "commercial-offer") {
            return res.status(400).json({
                message: "Proposal editing is only available for commercial offers."
            });
        }

        const content = req.body?.content;

        if (!content || typeof content !== "object" || Array.isArray(content)) {
            return res.status(400).json({
                message: "Valid proposal content is required."
            });
        }

        const currentContent = document.proposalContent;
        const history = document.proposalRevisionHistory || [];

        // Preserve the existing owner-edited version before replacing it.
        if (currentContent) {
            history.push({
                content: currentContent,
                revisionNumber: history.length + 1,
                savedAt: new Date(),
                changeNote: String(req.body.changeNote || "").trim()
            });
        }

        document.proposalRevisionHistory = history;
        document.proposalContent = content;
        document.proposalUpdatedAt = new Date();

        // Any content change requires a fresh review and approval.
        document.proposalApproval = {
            status: "pending-review",
            approvedAt: null,
            approvedBy: null,
            ownerNotes: ""
        };

        if (document.status === "approved") {
            document.status = "review";
        }

        document.markModified("proposalContent");
        document.markModified("proposalRevisionHistory");
        document.markModified("proposalApproval");

        await document.save();

        res.status(200).json({
            success: true,
            message: "Proposal saved successfully.",
            proposalContent: document.proposalContent,
            currentRevision: history.length + 1,
            revisionCount: history.length,
            proposalApproval: document.proposalApproval,
            proposalUpdatedAt: document.proposalUpdatedAt
        });

    } catch (error) {
        console.error("Save proposal error:", error);

        res.status(500).json({
            message: "Failed to save proposal."
        });
    }
}


// Retrieve previous proposal versions.
export async function getProposalRevisions(req, res) {
    try {
        const document = await Document.findOne({
            _id: req.params.id,
            createdBy: req.ownerId
        }).select("documentType proposalRevisionHistory proposalContent");

        if (!document) {
            return res.status(404).json({
                message: "Document not found."
            });
        }

        if (document.documentType !== "commercial-offer") {
            return res.status(400).json({
                message: "Revision history is only available for commercial offers."
            });
        }

        res.status(200).json({
            success: true,
            currentRevision: (document.proposalRevisionHistory || []).length + 1,
            currentContent: document.proposalContent,
            revisions: document.proposalRevisionHistory || []
        });

    } catch (error) {
        console.error("Get proposal revisions error:", error);

        res.status(500).json({
            message: "Failed to retrieve proposal revisions."
        });
    }
}


// Explicit owner approval with server-side validation.
export async function approveProposal(req, res) {
    try {
        const document = await Document.findOne({
            _id: req.params.id,
            createdBy: req.ownerId
        });

        if (!document) {
            return res.status(404).json({
                message: "Document not found."
            });
        }

        if (document.documentType !== "commercial-offer") {
            return res.status(400).json({
                message: "Only commercial offers can be approved here."
            });
        }

        const content = document.proposalContent;

        if (!content) {
            return res.status(400).json({
                message: "Save the proposal before approving it."
            });
        }

        const requiredTextFields = [
            "proposalTitle",
            "executiveSummary",
            "understandingOfRequirements"
        ];

        const missingFields = requiredTextFields.filter(
            (field) =>
                typeof content[field] !== "string" ||
                !content[field].trim()
        );

        if (missingFields.length > 0) {
            return res.status(400).json({
                message: "Complete the required proposal sections before approval.",
                missingFields
            });
        }

        const requiredItems = getRequiredReviewItems(document);
        const reviewItems = Array.isArray(content.reviewItems)
            ? content.reviewItems
            : [];

        const unresolvedItems = requiredItems.filter((required) => {
            const reviewed = reviewItems.find(
                (item) => item.id === required.id
            );

            if (!reviewed) return true;

            if (!["resolved", "accepted"].includes(reviewed.status)) {
                return true;
            }

            if (
                reviewed.status === "accepted" &&
                !String(reviewed.ownerNote || "").trim()
            ) {
                return true;
            }

            return false;
        });

        if (unresolvedItems.length > 0) {
            return res.status(400).json({
                message: "Review or explicitly accept all outstanding AI review items before approval.",
                unresolvedItems
            });
        }

        document.proposalApproval = {
            status: "approved",
            approvedAt: new Date(),
            approvedBy: req.ownerId,
            ownerNotes: String(req.body?.ownerNotes || "").trim()
        };

        document.status = "approved";

        document.markModified("proposalApproval");
        await document.save();

        res.status(200).json({
            success: true,
            message: "Proposal approved successfully.",
            proposalApproval: document.proposalApproval,
            status: document.status
        });

    } catch (error) {
        console.error("Approve proposal error:", error);

        res.status(500).json({
            message: "Failed to approve proposal."
        });
    }
}
