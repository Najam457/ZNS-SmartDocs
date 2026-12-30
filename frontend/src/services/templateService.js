
import api from "./api";

// Get all templates and versions
export const getTemplates = async () => {
    const response = await api.get("/templates");
    return response.data;
};

// Upload a new template
export const uploadTemplate = async (formData) => {
    const response = await api.post("/templates", formData);
    return response.data;
};

// Activate a previous version
export const activateTemplate = async (id) => {
    const response = await api.patch(
        `/templates/${id}/activate`
    );

    return response.data;
};

// Download a template
export const downloadTemplate = async (id) => {
    const response = await api.get(
        `/templates/${id}/download`,
        {
            responseType: "blob"
        }
    );

    return response.data;
};
