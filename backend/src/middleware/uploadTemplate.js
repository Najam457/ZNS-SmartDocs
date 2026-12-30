
import multer from "multer";
import path from "path";
import fs from "fs";
import { randomUUID } from "crypto";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Store templates in backend/uploads/templates
const uploadDirectory = path.join(
    __dirname,
    "../../uploads/templates"
);

fs.mkdirSync(uploadDirectory, { recursive: true });

const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, uploadDirectory);
    },

    filename: (req, file, cb) => {
        const uniqueName = `${randomUUID()}.docx`;
        cb(null, uniqueName);
    }
});

const fileFilter = (req, file, cb) => {
    const extension = path.extname(file.originalname).toLowerCase();

    const allowedMimeType =
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

    if (extension === ".docx" && file.mimetype === allowedMimeType) {
        cb(null, true);
    } else {
        cb(new Error("Only Microsoft Word .docx files are allowed."));
    }
};

const uploadTemplate = multer({
    storage,
    fileFilter,
    limits: {
        fileSize: 10 * 1024 * 1024
    }
});

export default uploadTemplate;
