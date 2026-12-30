
import Document from "../models/Document.js";

const allowedTypes = [
    "commercial-offer",
    "quotation",
    "receipt",
    "deal",
    "contract"
];

export const createDocument = async (req, res) => {
    try {
        const {
            documentType,
            title,
            customerName,
            projectName,
            referenceNumber,
            siteLocation,
            rawInput,
            additionalInstructions
        } = req.body;

        if (!allowedTypes.includes(documentType)) {
            return res.status(400).json({
                success: false,
                message: "Invalid document type."
            });
        }

        if (!title?.trim() || !rawInput?.trim()) {
            return res.status(400).json({
                success: false,
                message: "Document title and request details are required."
            });
        }

        const document = await Document.create({
            documentType,
            title: title.trim(),
            customerName,
            projectName,
            referenceNumber,
            siteLocation,
            rawInput: rawInput.trim(),
            additionalInstructions,
            createdBy: req.ownerId
        });

        return res.status(201).json({
            success: true,
            message: "Document request saved as draft.",
            document
        });

    } catch (error) {
        console.error("Document creation error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to save document request."
        });
    }
};

export const getDocuments = async (req, res) => {
    try {
        const documents = await Document.find({
            createdBy: req.ownerId
        })
            .select("-rawInput -additionalInstructions -generatedFiles.filePath")
            .sort({ createdAt: -1 });

        return res.status(200).json({
            success: true,
            count: documents.length,
            documents
        });

    } catch (error) {
        console.error("Document retrieval error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to retrieve documents."
        });
    }
};

export const getDocumentById = async (req, res) => {
    try {
        const document = await Document.findOne({
            _id: req.params.id,
            createdBy: req.ownerId
        }).select("-generatedFiles.filePath");

        if (!document) {
            return res.status(404).json({
                success: false,
                message: "Document not found."
            });
        }

        return res.status(200).json({
            success: true,
            document
        });

    } catch (error) {
        return res.status(500).json({
            success: false,
            message: "Unable to retrieve document."
        });
    }
};

// Update an existing draft
export async function updateDocument(req, res) {
    try {
        const {
            title,
            customerName,
            projectName,
            referenceNumber,
            siteLocation,
            rawInput,
            additionalInstructions
        } = req.body;

        if (!title || !rawInput) {
            return res.status(400).json({
                message: "Title and raw request details are required."
            });
        }

        const document = await Document.findOne({
            _id: req.params.id,
            createdBy: req.ownerId
        });

        if (!document) {
            return res.status(404).json({
                message: "Document not found."
            });
        }

        if (document.status !== "draft") {
            return res.status(400).json({
                message: "Only draft documents can be edited."
            });
        }

        document.title = title;
        document.customerName = customerName || "";
        document.projectName = projectName || "";
        document.referenceNumber = referenceNumber || "";
        document.siteLocation = siteLocation || "";
        document.rawInput = rawInput;
        document.additionalInstructions = additionalInstructions || "";

        await document.save();

        res.status(200).json({
            success: true,
            message: "Draft updated successfully.",
            document
        });

    } catch (error) {
        console.error("Error updating document:", error);

        res.status(500).json({
            message: "Failed to update document."
        });
    }
}


// Delete an existing draft
export async function deleteDocument(req, res) {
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

        if (document.status !== "draft") {
            return res.status(400).json({
                message: "Only draft documents can be deleted."
            });
        }

        await document.deleteOne();

        res.status(200).json({
            success: true,
            message: "Draft deleted successfully."
        });

    } catch (error) {
        console.error("Error deleting document:", error);

        res.status(500).json({
            message: "Failed to delete document."
        });
    }
}
