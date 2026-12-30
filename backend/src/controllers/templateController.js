
import fs from "fs";
import path from "path";
import Template from "../models/Template.js";

const allowedTypes = [
    "letterhead",
    "quotation",
    "commercial-offer",
    "receipt",
    "deal",
    "contract"
];

// Upload a new template version
export async function uploadTemplate(req, res) {
    let uploadedFilePath;

    try {
        if (!req.file) {
            return res.status(400).json({
                message: "Please select a Word template."
            });
        }

        uploadedFilePath = req.file.path;

        const { templateType, displayName } = req.body;

        if (!allowedTypes.includes(templateType)) {
            fs.unlinkSync(uploadedFilePath);

            return res.status(400).json({
                message: "Invalid template category."
            });
        }

        if (!displayName?.trim()) {
            fs.unlinkSync(uploadedFilePath);

            return res.status(400).json({
                message: "Template name is required."
            });
        }

        const latestVersion = await Template.findOne({
            templateType
        }).sort({ version: -1 });

        const nextVersion = latestVersion
            ? latestVersion.version + 1
            : 1;

        // Create the new version as inactive first.
        const template = await Template.create({
            templateType,
            displayName: displayName.trim(),
            originalFileName: req.file.originalname,
            storedFileName: req.file.filename,
            filePath: req.file.path,
            mimeType: req.file.mimetype,
            fileSize: req.file.size,
            version: nextVersion,
            isActive: false,
            uploadedBy: req.ownerId
        });

        // Deactivate previous versions.
        await Template.updateMany(
            { templateType, isActive: true },
            { $set: { isActive: false } }
        );

        // Activate the newly uploaded version.
        template.isActive = true;
        await template.save();

        res.status(201).json({
            success: true,
            message: "Template uploaded successfully.",
            template
        });

    } catch (error) {
        console.error("Template upload error:", error);

        if (uploadedFilePath && fs.existsSync(uploadedFilePath)) {
            fs.unlinkSync(uploadedFilePath);
        }

        res.status(500).json({
            message: "Failed to upload template."
        });
    }
}


// Get all template versions
export async function getTemplates(req, res) {
    try {
        const templates = await Template.find()
            .sort({ templateType: 1, version: -1 })
            .select("-filePath");

        res.status(200).json({
            success: true,
            count: templates.length,
            templates
        });

    } catch (error) {
        console.error("Get templates error:", error);

        res.status(500).json({
            message: "Failed to retrieve templates."
        });
    }
}


// Activate an existing version
export async function activateTemplate(req, res) {
    try {
        const template = await Template.findById(req.params.id);

        if (!template) {
            return res.status(404).json({
                message: "Template not found."
            });
        }

        await Template.updateMany(
            { templateType: template.templateType },
            { $set: { isActive: false } }
        );

        template.isActive = true;
        await template.save();

        res.status(200).json({
            success: true,
            message: "Template version activated successfully.",
            template
        });

    } catch (error) {
        console.error("Activate template error:", error);

        res.status(500).json({
            message: "Failed to activate template."
        });
    }
}


// Download a template version
export async function downloadTemplate(req, res) {
    try {
        const template = await Template.findById(req.params.id);

        if (!template) {
            return res.status(404).json({
                message: "Template not found."
            });
        }

        if (!fs.existsSync(template.filePath)) {
            return res.status(404).json({
                message: "The template file is missing from storage."
            });
        }

        res.download(
            template.filePath,
            template.originalFileName
        );

    } catch (error) {
        console.error("Download template error:", error);

        res.status(500).json({
            message: "Failed to download template."
        });
    }
}

export async function getTemplateStatus(req, res) {
    try {
        const activeTemplate = await Template.exists({
            isActive: true
        });

        res.status(200).json({
            success: true,
            hasActiveTemplates: Boolean(activeTemplate)
        });

    } catch (error) {
        console.error("Template status error:", error);

        res.status(500).json({
            message: "Unable to check template setup."
        });
    }
}
