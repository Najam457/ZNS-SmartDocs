import { useTemplateSetup } from "../context/TemplateSetupContext";
import { useState } from "react";
import { useNavigate, useParams } from "react-router-dom";

import { saveDocument } from "../services/documentService";

const moduleDetails = {
    "commercial-offer": {
        title: "Commercial Offer",
        description: "Prepare technical and commercial tender proposals.",
        inputLabel: "Raw RFx / Tender Requirements",
        inputPlaceholder:
            "Paste the original RFx details from the supplier portal here...",
        helpText:
            "Paste the complete original request, including its scope, service requirements, site details and submission instructions."
    },

    quotation: {
        title: "Quotation",
        description: "Prepare professional service and product quotations.",
        inputLabel: "Quotation Requirements",
        inputPlaceholder:
            "Enter the customer's quotation request, services, quantities and other details...",
        helpText:
            "Include requested products or services, quantities, delivery details and any customer requirements."
    },

    receipt: {
        title: "Receipt",
        description: "Prepare payment receipts and transaction records.",
        inputLabel: "Payment Details",
        inputPlaceholder:
            "Enter payer, payment amount, payment date, payment method and reference details...",
        helpText:
            "Provide the payment information accurately. The application will not invent missing transaction details."
    },

    deal: {
        title: "Deal",
        description: "Prepare deal summaries and agreed business terms.",
        inputLabel: "Deal Information",
        inputPlaceholder:
            "Enter the parties, agreed services, price and business terms...",
        helpText:
            "Include only agreed details. Unconfirmed commercial terms should be identified for review."
    },

    contract: {
        title: "Contract",
        description: "Prepare structured business contract drafts.",
        inputLabel: "Contract Requirements",
        inputPlaceholder:
            "Enter the parties, scope, duration, obligations and agreed contract terms...",
        helpText:
            "Provide the agreed commercial and operational terms. Final contracts will require owner and legal review."
    }
};

const DocumentModule = () => {
    const { type } = useParams();
    const navigate = useNavigate();
    const { requireTemplates } = useTemplateSetup();
    const module = moduleDetails[type];

    const [formData, setFormData] = useState({
        title: "",
        customerName: "",
        projectName: "",
        referenceNumber: "",
        siteLocation: "",
        rawInput: "",
        additionalInstructions: ""
    });

    const [saving, setSaving] = useState(false);
    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");

    const [savedDocument, setSavedDocument] = useState(null);

    if (!module) {
        return (
            <div className="workspace-page">
                <h2>Document module not found.</h2>
                <button onClick={() => navigate("/dashboard")}>
                    Back to Dashboard
                </button>
            </div>
        );
    }

    const handleChange = (e) => {
        const { name, value } = e.target;

        setFormData((previous) => ({
            ...previous,
            [name]: value
        }));
    };

    const handleSubmit = async (e) => {
        e.preventDefault();

        if (!requireTemplates()) {
            return;
        }

        setError("");
        setSuccess("");

        if (!formData.title.trim() || !formData.rawInput.trim()) {
            setError("Document title and request details are required.");
            return;
        }

        setSaving(true);

        try {
           const response = await saveDocument({
    documentType: type,
    ...formData
});

setSavedDocument(response.document);

        } catch (error) {
            setError(
                error.response?.data?.message ||
                "Unable to save your document. Please try again."
            );
        } finally {
            setSaving(false);
        }
    };
    const handleSaveMore = () => {
    setSavedDocument(null);

    setFormData({
        title: "",
        customerName: "",
        projectName: "",
        referenceNumber: "",
        siteLocation: "",
        rawInput: "",
        additionalInstructions: ""
    });

    setError("");
    setSuccess("");
};

    return (
        <div className="workspace-page">

            <header className="workspace-header">
                <button
                    type="button"
                    className="back-button"
                    onClick={() => navigate(-1)}
                >
                    ← Back
                </button>

                <div className="workspace-heading">
                    <span className="eyebrow">DOCUMENT WORKSPACE</span>
                    <h1>{module.title}</h1>
                    <p>{module.description}</p>
                </div>
            </header>

            <main className="workspace-main">
                {savedDocument ? (
    <section className="draft-success-screen">
        <div className="success-checkmark">
            ✓
        </div>

        <h2>Draft Saved Successfully!</h2>

        <p>
            Your {module.title.toLowerCase()} draft has been
            securely saved. You can access it later from your
            document history.
        </p>

        <div className="success-actions">
            <button
                type="button"
                className="success-save-more"
                onClick={handleSaveMore}
            >
                Save More
            </button>

            <button
                type="button"
                className="success-go-back"
                onClick={() => navigate(-1)}
            >
                Go Back
            </button>
        </div>
    </section>
) : (
    <>

                <div className="workspace-intro">
                    <div>
                        <h2>Start a new document</h2>
                        <p>
                            Enter the request details below.
                            You can review the information before
                            generating the final document.
                        </p>
                    </div>

                    <span className="draft-label">NEW DRAFT</span>
                </div>

                <form
                    className="document-form"
                    onSubmit={handleSubmit}
                >

                    <div className="form-section">
                        <h3>Document information</h3>

                        <div className="form-grid">

                            <div className="form-field full-width">
                                <label htmlFor="title">
                                    Document title *
                                </label>

                                <input
                                    id="title"
                                    name="title"
                                    type="text"
                                    placeholder="e.g. Al Mankhool Building - Facade Cleaning"
                                    value={formData.title}
                                    onChange={handleChange}
                                    maxLength={200}
                                    required
                                />
                            </div>

                            <div className="form-field">
                                <label htmlFor="customerName">
                                    Customer / Client
                                </label>

                                <input
                                    id="customerName"
                                    name="customerName"
                                    type="text"
                                    placeholder="Customer name"
                                    value={formData.customerName}
                                    onChange={handleChange}
                                    maxLength={150}
                                />
                            </div>

                            <div className="form-field">
                                <label htmlFor="projectName">
                                    Project / Site Name
                                </label>

                                <input
                                    id="projectName"
                                    name="projectName"
                                    type="text"
                                    placeholder="Project or building name"
                                    value={formData.projectName}
                                    onChange={handleChange}
                                    maxLength={200}
                                />
                            </div>

                            <div className="form-field">
                                <label htmlFor="referenceNumber">
                                    RFx / Reference Number
                                </label>

                                <input
                                    id="referenceNumber"
                                    name="referenceNumber"
                                    type="text"
                                    placeholder="e.g. BPM000730"
                                    value={formData.referenceNumber}
                                    onChange={handleChange}
                                    maxLength={100}
                                />
                            </div>

                            <div className="form-field">
                                <label htmlFor="siteLocation">
                                    Site Location
                                </label>

                                <input
                                    id="siteLocation"
                                    name="siteLocation"
                                    type="text"
                                    placeholder="e.g. Dubai, UAE"
                                    value={formData.siteLocation}
                                    onChange={handleChange}
                                    maxLength={200}
                                />
                            </div>

                        </div>
                    </div>

                    <div className="form-section">
                        <h3>{module.inputLabel} *</h3>

                        <p className="field-description">
                            {module.helpText}
                        </p>

                        <textarea
                            id="rawInput"
                            name="rawInput"
                            placeholder={module.inputPlaceholder}
                            value={formData.rawInput}
                            onChange={handleChange}
                            rows={12}
                            maxLength={20000}
                            required
                        />

                        <div className="character-count">
                            {formData.rawInput.length.toLocaleString()} / 20,000 characters
                        </div>
                    </div>

                    <div className="form-section">
                        <h3>Additional instructions</h3>

                        <p className="field-description">
                            Add any special instructions or context
                            that may help prepare this document.
                        </p>

                        <textarea
                            id="additionalInstructions"
                            name="additionalInstructions"
                            placeholder="Optional instructions..."
                            value={formData.additionalInstructions}
                            onChange={handleChange}
                            rows={4}
                            maxLength={5000}
                        />
                    </div>

                    {error && (
                        <div className="error-message">
                            {error}
                        </div>
                    )}

                    {success && (
                        <div className="success-message">
                            {success}
                        </div>
                    )}

                    <div className="form-actions">
                        <button
                            type="button"
                            className="cancel-button"
                            onClick={() => navigate("/dashboard")}
                        >
                            Cancel
                        </button>

                        <button
                            type="submit"
                            className="save-button"
                            disabled={saving}
                        >
                            {saving ? "Saving..." : "Save as Draft"}
                        </button>
                    </div>

                </form>

                <p className="workspace-note">
                    Saving a draft does not generate an AI response
                    or create an official document.
                </p>
                    </>
)}
            </main>
        </div>
    );
};

export default DocumentModule;
