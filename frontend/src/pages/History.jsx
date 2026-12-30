import { useEffect, useState } from "react";

import ProposalEditor from "../components/ProposalEditor";
import PricingCalculator from "../components/PricingCalculator";

import {
    getDocuments,
    getDocumentById,
    updateDocument,
    deleteDocument,
    analyzeRFx,
    draftRFxProposal,
    generateDocumentFiles,
    downloadGeneratedFile
} from "../services/documentService";
import { useTemplateSetup } from "../context/TemplateSetupContext";

function History() {
    const [documents, setDocuments] = useState([]);
    const [selectedDocument, setSelectedDocument] = useState(null);
    const { requireTemplates } = useTemplateSetup();
    const [loading, setLoading] = useState(true);
    const [detailLoading, setDetailLoading] = useState(false);
    const [editing, setEditing] = useState(false);
    const [saving, setSaving] = useState(false);

    const [message, setMessage] = useState("");
    const [error, setError] = useState("");

    const [generatingFile, setGeneratingFile] = useState(false);
    const handleProposalUpdated = (updates) => {
    setSelectedDocument((previous) => ({
        ...previous,
        ...updates
    }));

    loadDocuments();
};

    const [formData, setFormData] = useState({
        title: "",
        customerName: "",
        projectName: "",
        referenceNumber: "",
        siteLocation: "",
        rawInput: "",
        additionalInstructions: ""
    });
    const [aiLoading, setAiLoading] = useState("");
    const [generationLoading, setGenerationLoading] = useState(false);

    const loadDocuments = async () => {
        try {
            setLoading(true);
            setError("");

            const data = await getDocuments();
            setDocuments(data.documents || []);

        } catch (err) {
            setError(
                err.response?.data?.message ||
                "Unable to load document history."
            );
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        loadDocuments();
    }, []);

    const openDocument = async (id) => {
        try {
            setDetailLoading(true);
            setError("");
            setMessage("");
            setEditing(false);

            const data = await getDocumentById(id);
            const document = data.document;

            setSelectedDocument(document);

            setFormData({
                title: document.title || "",
                customerName: document.customerName || "",
                projectName: document.projectName || "",
                referenceNumber: document.referenceNumber || "",
                siteLocation: document.siteLocation || "",
                rawInput: document.rawInput || "",
                additionalInstructions:
                    document.additionalInstructions || ""
            });

        } catch (err) {
            setError(
                err.response?.data?.message ||
                "Unable to open this document."
            );
        } finally {
            setDetailLoading(false);
        }
    };

    const handleChange = (e) => {
        setFormData({
            ...formData,
            [e.target.name]: e.target.value
        });
    };

    const handleUpdate = async (e) => {
        e.preventDefault();
         if (!requireTemplates()) {
        return;
    }

        try {
            setSaving(true);
            setError("");
            setMessage("");

            const data = await updateDocument(
                selectedDocument._id,
                formData
            );

            setSelectedDocument(data.document);
            setEditing(false);
            setMessage("Draft updated successfully.");

            await loadDocuments();

        } catch (err) {
            setError(
                err.response?.data?.message ||
                "Unable to update draft."
            );
        } finally {
            setSaving(false);
        }
    };

    const handleDelete = async () => {
        const confirmed = window.confirm(
            "Are you sure you want to delete this draft? This action cannot be undone."
        );

        if (!confirmed) return;

        try {
            setError("");
            setMessage("");

            await deleteDocument(selectedDocument._id);

            setSelectedDocument(null);
            setEditing(false);
            setMessage("Draft deleted successfully.");

            await loadDocuments();

        } catch (err) {
            setError(
                err.response?.data?.message ||
                "Unable to delete draft."
            );
        }
    };

    const handleAnalyzeRFx = async () => {
    if (!selectedDocument) return;

    try {
        setAiLoading("analyze");
        setError("");
        setMessage("");

        const data = await analyzeRFx(selectedDocument._id);

        setSelectedDocument(previous => ({
            ...previous,
            aiAnalysis: data.analysis,
            aiDraft: previous.aiDraft,
            status: data.status,
            aiProvider: "ollama"
        }));

        setMessage("RFx analysis completed. Please review all findings.");

        await loadDocuments();

    } catch (err) {
        setError(
            err.response?.data?.message ||
            "Unable to analyze the RFx request."
        );
    } finally {
        setAiLoading("");
    }
};

const handleDraftProposal = async () => {
    if (!selectedDocument) return;

    try {
        setAiLoading("draft");
        setError("");
        setMessage("");

        const data = await draftRFxProposal(selectedDocument._id);

        setSelectedDocument(previous => ({
            ...previous,
            aiDraft: data.draft,
            status: data.status
        }));

        setMessage(
            "Technical proposal draft generated. Owner review is required."
        );

        await loadDocuments();

    } catch (err) {
        setError(
            err.response?.data?.message ||
            err.message ||
            "Unable to generate the technical proposal."
        );
    } finally {
        setAiLoading("");
    }
};
   
const handleGenerateFiles = async () => {
    if (!selectedDocument) return;

    const isCommercial =
        selectedDocument.documentType === "commercial-offer";

    if (
        isCommercial &&
        selectedDocument.proposalApproval?.status !== "approved"
    ) {
        setError("Approve the technical proposal before generating the commercial offer.");
        return;
    }

    if (
        !isCommercial &&
        !window.confirm(
            "Confirm that the document information and commercial terms have been checked."
        )
    ) {
        return;
    }

    try {
        setGenerationLoading(true);
        setError("");
        setMessage("");

        const result = await generateDocumentFiles(
            selectedDocument._id,
            !isCommercial
        );

        const refreshed = await getDocumentById(selectedDocument._id);

        setSelectedDocument(refreshed.document);

        setMessage(
            result.message || "Document files generated successfully."
        );

        await loadDocuments();
    } catch (err) {
        setError(
            err.response?.data?.message ||
            "Unable to generate document files."
        );
    } finally {
        setGenerationLoading(false);
    }
};


   


const handleDownloadGeneratedFile = async (file) => {
    try {
        setError("");

        await downloadGeneratedFile(
            selectedDocument._id,
            file.fileName
        );
    } catch (err) {
        setError(
            err.response?.data?.message ||
            "Unable to download the generated file."
        );
    }
};

    const formatDate = (date) => {
        return new Date(date).toLocaleDateString("en-GB", {
            day: "2-digit",
            month: "short",
            year: "numeric"
        });
    };

    const formatType = (type) => {
        return type
            .split("-")
            .map(word => word.charAt(0).toUpperCase() + word.slice(1))
            .join(" ");
    };

    return (
        <div className="history-page">

            <div className="history-header">
                <div>
                    <p className="eyebrow">DOCUMENT MANAGEMENT</p>
                    <h1>Document History</h1>
                    <p>View and manage your saved business documents.</p>
                </div>

                <button
                    className="secondary-button"
                    onClick={loadDocuments}
                >
                    Refresh
                </button>
            </div>

            {message && (
                <div className="success-message">{message}</div>
            )}

            {error && (
                <div className="error-message">{error}</div>
            )}

            {selectedDocument && (
                <section className="history-detail">

                    <div className="history-detail-header">
                        <div>
                            <p className="eyebrow">DOCUMENT DETAILS</p>
                            <h2>{selectedDocument.title}</h2>
                            <p>
                                {formatType(selectedDocument.documentType)}
                                {" · "}
                                {formatDate(selectedDocument.createdAt)}
                            </p>
                        </div>

                        <button
                            className="secondary-button"
                            onClick={() => {
                                setSelectedDocument(null);
                                setEditing(false);
                                setMessage("");
                                setError("");
                            }}
                        >
                            Back to History
                        </button>
                    </div>

                    {!editing ? (
                        <>
                            <div className="history-info-grid">
                                <div>
                                    <strong>Customer</strong>
                                    <p>{selectedDocument.customerName || "Not provided"}</p>
                                </div>

                                <div>
                                    <strong>Project</strong>
                                    <p>{selectedDocument.projectName || "Not provided"}</p>
                                </div>

                                <div>
                                    <strong>Reference</strong>
                                    <p>{selectedDocument.referenceNumber || "Not provided"}</p>
                                </div>

                                <div>
                                    <strong>Location</strong>
                                    <p>{selectedDocument.siteLocation || "Not provided"}</p>
                                </div>
                            </div>

                            <div className="history-content-section">
                                <h3>Original Request Details</h3>
                                <pre>{selectedDocument.rawInput}</pre>
                            </div>

                            <div className="history-content-section">
                                <h3>Additional Instructions</h3>
                               
                                <pre>
                                    {selectedDocument.additionalInstructions || "No additional instructions."}
                                </pre>
                            </div>
                            {selectedDocument.documentType === "commercial-offer" && (
    <section className="ai-workspace">

        <div className="ai-workspace-heading">
            <div>
                <p className="eyebrow">AI-POWERED WORKSPACE</p>
                <h3>RFx Analysis & Proposal Drafting</h3>
                <p>
                    Analyze the tender requirements and prepare
                    a preliminary technical proposal.
                </p>
            </div>

            <span className="ai-model-label">
                Qwen 2.5 3B · Local AI
            </span>
        </div>

        <div className="ai-action-buttons">

            <button
                type="button"
                className="primary-button"
                onClick={handleAnalyzeRFx}
                disabled={Boolean(aiLoading)}
            >
                {aiLoading === "analyze"
                    ? "Analyzing RFx..."
                    : "Analyze RFx"}
            </button>

            <button
                type="button"
                className="secondary-button"
                onClick={handleDraftProposal}
                disabled={
                    Boolean(aiLoading) ||
                    !selectedDocument.aiAnalysis
                }
            >
                {aiLoading === "draft"
                    ? "Generating Proposal..."
                    : "Generate Technical Proposal"}
            </button>

        </div>

        {!selectedDocument.aiAnalysis && (
            <p className="ai-helper-text">
                Analyze the RFx first. Proposal drafting will
                become available after successful analysis.
            </p>
        )}

        {selectedDocument.aiAnalysis && (
            <div className="ai-result-section">

                <h3>RFx Analysis Results</h3>

                <pre>
                    {JSON.stringify(
                        selectedDocument.aiAnalysis,
                        null,
                        2
                    )}
                </pre>

            </div>
        )}

        {selectedDocument.aiDraft && (
            <div className="ai-result-section">

                <h3>Technical Proposal Draft</h3>

                <pre>
                    {JSON.stringify(
                        selectedDocument.aiDraft,
                        null,
                        2
                    )}
                </pre>

                <p className="ai-helper-text">
                    Preliminary AI-generated content.
                    Review and approve every section before
                    using it in an official ZNS proposal.
                </p>

            </div>
        )}

        {(selectedDocument.aiDraft || selectedDocument.proposalContent) && (
    <ProposalEditor
        key={selectedDocument._id}
        document={selectedDocument}
        onUpdated={handleProposalUpdated}
    />
)}


    </section>
)}

{selectedDocument.documentType === "commercial-offer" &&
    selectedDocument.aiAnalysis &&
    selectedDocument.aiDraft && (
        <>
            <PricingCalculator
                documentId={selectedDocument._id}
                initialPricing={selectedDocument.pricingData}
                onCalculated={(pricing) =>
                    setSelectedDocument(previous => ({
                        ...previous,
                        pricingData: pricing
                    }))
                }
            />

            <section className="history-content-section generated-files-panel">
                <p className="eyebrow">FINAL DOCUMENT</p>
                <h3>Document Generation</h3>

                <p>
                    Generate the final Word document using the active
                    ZNS template after reviewing and approving the
                    technical proposal and commercial pricing.
                </p>

                <button
                    type="button"
                    className="primary-button"
                    onClick={handleGenerateFiles}
                    disabled={
                        generationLoading ||
                        selectedDocument.proposalApproval?.status !== "approved" ||
                        selectedDocument.pricingData?.approvalStatus !== "approved"
                    }
                >
                    {generationLoading
                        ? "Generating documents..."
                        : "Generate DOCX / PDF"}
                </button>

                {selectedDocument.proposalApproval?.status !== "approved" && (
                    <p className="ai-helper-text">
                        Approve the technical proposal before generating
                        the final commercial offer.
                    </p>
                )}

                {selectedDocument.pricingData?.approvalStatus !== "approved" && (
                    <p className="ai-helper-text">
                        Review and approve the commercial pricing before
                        generating the final commercial offer.
                    </p>
                )}

                <div className="generated-file-list">
                    <h4>Generated Files</h4>

                    {!selectedDocument.generatedFiles?.length ? (
                        <p>No generated files yet.</p>
                    ) : (
                        selectedDocument.generatedFiles.map((file, index) => (
                            <div
                                className="generated-file-row"
                                key={`${file.fileName}-${index}`}
                            >
                                <div>
                                    <strong>
                                        {file.originalName || file.fileName}
                                    </strong>

                                    <p>
                                        Template version: {file.templateVersion || 1}
                                        {" · "}
                                        {file.generatedAt
                                            ? new Date(file.generatedAt).toLocaleString()
                                            : ""}
                                    </p>
                                </div>

                                <button
                                    type="button"
                                    className="secondary-button"
                                    onClick={() =>
                                        handleDownloadGeneratedFile(file)
                                    }
                                >
                                    Download
                                </button>
                            </div>
                        ))
                    )}
                </div>
            </section>
        </>
    )}


                            {selectedDocument.status === "draft" && (
                                <div className="history-actions">
                                    <button
                                        className="primary-button"
                                        onClick={() => setEditing(true)}
                                    >
                                        Edit Draft
                                    </button>

                                    <button
                                        className="danger-button"
                                        onClick={handleDelete}
                                    >
                                        Delete Draft
                                    </button>
                                </div>
                            )}
                        </>
                    ) : (
                        <form
                            className="history-edit-form"
                            onSubmit={handleUpdate}
                        >
                            <div className="form-grid">

                                <label>
                                    Document Title
                                    <input
                                        name="title"
                                        value={formData.title}
                                        onChange={handleChange}
                                        required
                                    />
                                </label>

                                <label>
                                    Customer Name
                                    <input
                                        name="customerName"
                                        value={formData.customerName}
                                        onChange={handleChange}
                                    />
                                </label>

                                <label>
                                    Project Name
                                    <input
                                        name="projectName"
                                        value={formData.projectName}
                                        onChange={handleChange}
                                    />
                                </label>

                                <label>
                                    Reference Number
                                    <input
                                        name="referenceNumber"
                                        value={formData.referenceNumber}
                                        onChange={handleChange}
                                    />
                                </label>

                                <label>
                                    Site Location
                                    <input
                                        name="siteLocation"
                                        value={formData.siteLocation}
                                        onChange={handleChange}
                                    />
                                </label>

                            </div>

                            <label>
                                Original Request Details
                                <textarea
                                    name="rawInput"
                                    value={formData.rawInput}
                                    onChange={handleChange}
                                    rows="10"
                                    maxLength="20000"
                                    required
                                />
                            </label>

                            <label>
                                Additional Instructions
                                <textarea
                                    name="additionalInstructions"
                                    value={formData.additionalInstructions}
                                    onChange={handleChange}
                                    rows="5"
                                    maxLength="5000"
                                />
                            </label>

                            <div className="history-actions">
                                <button
                                    className="primary-button"
                                    type="submit"
                                    disabled={saving}
                                >
                                    {saving ? "Saving..." : "Save Changes"}
                                </button>

                                <button
                                    className="secondary-button"
                                    type="button"
                                    onClick={() => setEditing(false)}
                                >
                                    Cancel
                                </button>
                            </div>
                        </form>
                    )}
                </section>
            )}

            {!selectedDocument && (
                <section className="history-list-section">

                    {loading ? (
                        <p>Loading document history...</p>
                    ) : documents.length === 0 ? (
                        <div className="empty-history">
                            <h3>No documents found</h3>
                            <p>Your saved documents will appear here.</p>
                        </div>
                    ) : (
                        <div className="history-table-wrapper">
                            <table className="history-table">
                                <thead>
                                    <tr>
                                        <th>Document</th>
                                        <th>Type</th>
                                        <th>Customer</th>
                                        <th>Created</th>
                                        <th>Status</th>
                                        <th>Action</th>
                                    </tr>
                                </thead>

                                <tbody>
                                    {documents.map(document => (
                                        <tr key={document._id}>
                                            <td>{document.title}</td>
                                            <td>{formatType(document.documentType)}</td>
                                            <td>{document.customerName || "—"}</td>
                                            <td>{formatDate(document.createdAt)}</td>
                                            <td>
                                                <span className={`status-badge status-${document.status}`}>
                                                    {formatType(document.status)}
                                                </span>
                                            </td>
                                            <td>
                                                <button
                                                    className="view-button"
                                                    onClick={() => openDocument(document._id)}
                                                >
                                                    View
                                                </button>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}

                </section>
            )}

            {detailLoading && <p>Loading document details...</p>}

        </div>
    );
}

export default History;
