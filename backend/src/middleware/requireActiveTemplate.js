
import Template from "../models/Template.js";

export async function requireActiveTemplate(req, res, next) {
    try {
        const activeTemplate = await Template.exists({
            isActive: true
        });

        if (!activeTemplate) {
            return res.status(403).json({
                code: "TEMPLATES_REQUIRED",
                message: "Please upload the templates to proceed."
            });
        }

        next();

    } catch (error) {
        console.error("Active template check error:", error);

        res.status(500).json({
            message: "Unable to verify template setup."
        });
    }
}
