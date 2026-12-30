
import { useEffect, useState } from "react";
import { useTemplateSetup } from "../context/TemplateSetupContext";
import {
    getTemplates,
    uploadTemplate,
    activateTemplate,
    downloadTemplate
} from "../services/templateService";

const templateTypes = [
    { value: "letterhead", label: "Master Letterhead" },
    { value: "quotation", label: "Quotation" },
    { value: "commercial-offer", label: "Commercial Offer" },
    { value: "receipt", label: "Receipt" },
    { value: "deal", label: "Deal" },
    { value: "contract", label: "Contract" }
];

function Templates() {
    const [templates, setTemplates] = useState([]);
    const { refreshTemplateStatus } = useTemplateSetup();
    const [templateType, setTemplateType] = useState("");
    const [displayName, setDisplayName] = useState("");
    const [selectedFile, setSelectedFile] = useState(null);

    const [loading, setLoading] = useState(true);
    const [uploading, setUploading] = useState(false);

    const [message, setMessage] = useState("");
    const [error, setError] = useState("");

    const loadTemplates = async () => {
        try {
            setLoading(true);
            setError("");

            const data = await getTemplates();
            setTemplates(data.templates || []);

        } catch (err) {
            setError(
                err.response?.data?.message ||
                "Unable to load templates."
            );
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        loadTemplates();
    }, []);

    const handleTypeChange = (e) => {
        const value = e.target.value;

        setTemplateType(value);

        const selectedType = templateTypes.find(
            item => item.value === value
        );

        setDisplayName(selectedType ? `ZNS ${selectedType.label}` : "");
    };

    const handleUpload = async (e) => {
        e.preventDefault();

        if (!selectedFile) {
            setError("Please select a .docx file.");
            return;
        }

        if (!selectedFile.name.toLowerCase().endsWith(".docx")) {
            setError("Only .docx Word files are accepted.");
            return;
        }

        if (selectedFile.size > 10 * 1024 * 1024) {
            setError("The file must be smaller than 10 MB.");
            return;
        }

        try {
            setUploading(true);
            setError("");
            setMessage("");

            const formData = new FormData();

            formData.append("template", selectedFile);
            formData.append("templateType", templateType);
            formData.append("displayName", displayName);

            const data = await uploadTemplate(formData);

            setMessage(data.message);
            setSelectedFile(null);
            setTemplateType("");
            setDisplayName("");

            e.target.reset();

            await loadTemplates();
            await refreshTemplateStatus();

        } catch (err) {
            setError(
                err.response?.data?.message ||
                "Template upload failed."
            );
        } finally {
            setUploading(false);
        }
    };

    const handleActivate = async (id) => {
        const confirmed = window.confirm(
            "Activate this template version? It will become the version used for future documents."
        );

        if (!confirmed) return;

        try {
            setError("");
            setMessage("");

            const data = await activateTemplate(id);

            setMessage(data.message);
            await loadTemplates();

        } catch (err) {
            setError(
                err.response?.data?.message ||
                "Unable to activate template."
            );
        }
    };

    const handleDownload = async (template) => {
        try {
            setError("");

            const blob = await downloadTemplate(template._id);

            const url = window.URL.createObjectURL(blob);
            const link = document.createElement("a");

            link.href = url;
            link.download = template.originalFileName;

            document.body.appendChild(link);
            link.click();
            link.remove();

            window.URL.revokeObjectURL(url);

        } catch (err) {
            setError(
                err.response?.data?.message ||
                "Unable to download template."
            );
        }
    };

    const formatSize = (bytes) => {
        return `${(bytes / 1024).toFixed(1)} KB`;
    };

    const formatDate = (date) => {
        return new Date(date).toLocaleDateString("en-GB", {
            day: "2-digit",
            month: "short",
            year: "numeric"
        });
    };

    const getTypeLabel = (value) => {
        return templateTypes.find(
            item => item.value === value
        )?.label || value;
    };

    return (
        <div className="templates-page">

            <div className="templates-header">
                <div>
                    <p className="eyebrow">ZNS SMARTDOCS</p>
                    <h1>Template Management</h1>
                    <p>
                        Manage company letterheads and reusable
                        business document templates.
                    </p>
                </div>

                <button
                    className="secondary-button"
                    onClick={loadTemplates}
                >
                    Refresh
                </button>
            </div>

            {message && (
                <div className="success-message">
                    {message}
                </div>
            )}

            {error && (
                <div className="error-message">
                    {error}
                </div>
            )}

            <section className="template-upload-card">

                <div className="template-section-heading">
                    <div>
                        <h2>Upload a Template</h2>
                        <p>
                            Upload a new template or replace an existing
                            version.
                        </p>
                    </div>
                </div>

                <form
                    className="template-upload-form"
                    onSubmit={handleUpload}
                >

                    <div className="template-form-grid">

                        <div className="template-field">
                            <span className="template-field-label">
                                Template Category
                            </span>

                            <select
                                aria-label="Template Category"
                                value={templateType}
                                onChange={handleTypeChange}
                                required
                            >
                                <option value="" disabled>
                                    Choose a category
                                </option>
                                {templateTypes.map(type => (
                                    <option
                                        key={type.value}
                                        value={type.value}
                                    >
                                        {type.label}
                                    </option>
                                ))}
                            </select>
                        </div>

                        <div className="template-field">
                            <span className="template-field-label">
                                Template Display Name
                            </span>

                            <input
                                aria-label="Template Display Name"
                                type="text"
                                value={displayName}
                                onChange={e => setDisplayName(e.target.value)}
                                placeholder="Choose a category first"
                                required
                                maxLength={150}
                            />
                        </div>

                    </div>

                    <div className="template-file-field">
                        <span className="template-field-label">
                            Select Word Template (.docx)
                        </span>

                        <input
                            aria-label="Select Word Template (.docx)"
                            type="file"
                            accept=".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                            onChange={e => setSelectedFile(e.target.files?.[0] || null)}
                            required
                        />

                        <span>
                            Maximum file size: 10 MB.
                        </span>
                    </div>

                    {selectedFile && (
                        <p className="selected-file">
                            Selected: {selectedFile.name}
                        </p>
                    )}

                    <button
                        type="submit"
                        className="primary-button"
                        disabled={uploading}
                    >
                        {uploading ? "Uploading..." : "Upload Template"}
                    </button>

                </form>
            </section>

            <section className="template-list-section">

                <div className="template-section-heading">
                    <div>
                        <h2>Saved Templates</h2>
                        <p>
                            View current and previous template versions.
                        </p>
                    </div>
                </div>

                {loading ? (
                    <p>Loading templates...</p>
                ) : templates.length === 0 ? (
                    <div className="empty-history">
                        <h3>No templates uploaded yet</h3>
                        <p>
                            Upload your ZNS letterhead or first document
                            template above.
                        </p>
                    </div>
                ) : (
                    <div className="template-groups">

                        {templateTypes.map(type => {
                            const group = templates.filter(
                                template => template.templateType === type.value
                            );

                            if (group.length === 0) return null;

                            return (
                                <div
                                    className="template-group"
                                    key={type.value}
                                >
                                    <h3>{type.label}</h3>

                                    <div className="template-version-list">

                                        {group.map(template => (
                                            <div
                                                className="template-version"
                                                key={template._id}
                                            >

                                                <div className="template-version-info">
                                                    <strong>
                                                        {template.displayName}
                                                    </strong>

                                                    <p>
                                                        Version {template.version}
                                                        {" · "}
                                                        {formatDate(template.createdAt)}
                                                        {" · "}
                                                        {formatSize(template.fileSize)}
                                                    </p>

                                                    <small>
                                                        {template.originalFileName}
                                                    </small>
                                                </div>

                                                <div className="template-version-actions">

                                                    {template.isActive ? (
                                                        <span className="active-template-label">
                                                            Active
                                                        </span>
                                                    ) : (
                                                        <button
                                                            className="secondary-button"
                                                            onClick={() => handleActivate(template._id)}
                                                        >
                                                            Restore Version
                                                        </button>
                                                    )}

                                                    <button
                                                        className="view-button"
                                                        onClick={() => handleDownload(template)}
                                                    >
                                                        Download
                                                    </button>

                                                </div>

                                            </div>
                                        ))}

                                    </div>
                                </div>
                            );
                        })}

                    </div>
                )}

            </section>

        </div>
    );
}

export default Templates;
