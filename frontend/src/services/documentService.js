import api from "./api";

// Save a new document
export const saveDocument = async (documentData) => {
    const response = await api.post("/documents", documentData);
    return response.data;
};

// Retrieve all documents
export const getDocuments = async () => {
    const response = await api.get("/documents");
    return response.data;
};

// Retrieve one document
export const getDocumentById = async (id) => {
    const response = await api.get(`/documents/${id}`);
    return response.data;
};

// Update an existing draft
export const updateDocument = async (id, documentData) => {
    const response = await api.put(`/documents/${id}`, documentData);
    return response.data;
};

// Delete an existing draft
export const deleteDocument = async (id) => {
    const response = await api.delete(`/documents/${id}`);
    return response.data;
};

// Analyze a saved Commercial Offer RFx
export const analyzeRFx = async (id) => {
    const response = await api.post(`/ai/${id}/analyze`);
    return response.data;
};

// Generate a technical proposal draft
export const draftRFxProposal = async (id) => {
    const response = await api.post(`/ai/${id}/draft`);
    return response.data;
};

export const saveProposal = async (id, content, changeNote = "") => {
    const response = await api.put(`/documents/${id}/proposal`, {
        content,
        changeNote
    });

    return response.data;
};

export const getProposalRevisions = async (id) => {
    const response = await api.get(
        `/documents/${id}/proposal/revisions`
    );

    return response.data;
};

export const approveProposal = async (id, ownerNotes = "") => {
    const response = await api.post(
        `/documents/${id}/proposal/approve`,
        { ownerNotes }
    );

    return response.data;
};


// Generate DOCX (and PDF when LibreOffice is installed) from the active Word template.
export const generateDocumentFiles = async (id, ownerConfirmed = false) => {
    const response = await api.post(`/documents/${id}/generate`, { ownerConfirmed });
    return response.data;
};

export const downloadGeneratedFile = async (id, fileName) => {
    const response = await api.get(`/documents/${id}/files/${encodeURIComponent(fileName)}`, { responseType: "blob" });
    const url = window.URL.createObjectURL(response.data);
    const link = document.createElement("a");
    link.href = url;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.URL.revokeObjectURL(url);
};


export const calculateDocumentPricing = async (pricingData) => {
    const response = await api.post("/documents/pricing/calculate", pricingData);
    return response.data;
};

// Generate a DOCX file
export const generateDocumentFile = async (id) => {
    const response = await api.post(`/documents/${id}/generate`);
    return response.data;
};

// Download a generated DOCX file
export const downloadGeneratedDocument = async (id, fileName) => {
    const response = await api.get(
        `/documents/${id}/files/${encodeURIComponent(fileName)}`,
        { responseType: "blob" }
    );

    const url = window.URL.createObjectURL(
        new Blob([response.data])
    );

    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", fileName);

    document.body.appendChild(link);
    link.click();
    link.remove();

    window.URL.revokeObjectURL(url);
};

export const approveDocumentPricing = async (id, pricingData) => {
    const response = await api.post(
        `/documents/${id}/pricing/approve`,
        pricingData
    );

    return response.data;
};