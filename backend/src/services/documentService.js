
import api from "./api";

// Save a new document
export const saveDocument = async (documentData) => {
    const response = await api.post("/documents", documentData);
    return response.data;
};

// Get all saved documents
export const getDocuments = async () => {
    const response = await api.get("/documents");
    return response.data;
};

// Get one document by ID
export const getDocumentById = async (id) => {
    const response = await api.get(`/documents/${id}`);
    return response.data;
};

// Update an existing draft
export const updateDocument = async (id, documentData) => {
    const response = await api.put(`/documents/${id}`, documentData);
    return response.data;
};

// Delete a draft
export const deleteDocument = async (id) => {
    const response = await api.delete(`/documents/${id}`);
    return response.data;
};
