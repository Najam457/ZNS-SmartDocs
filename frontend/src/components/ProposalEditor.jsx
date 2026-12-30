
import { useEffect, useMemo, useState } from "react";

import {
    saveProposal,
    getProposalRevisions,
    approveProposal
} from "../services/documentService";


const textValue = (value) => {
    if (typeof value === "string") return value;

    if (value === null || value === undefined) return "";

    if (typeof value === "number" || typeof value === "boolean") {
        return String(value);
    }

    if (Array.isArray(value)) {
        return value.map(textValue).filter(Boolean).join("\n");
    }

    if (typeof value === "object") {
        return Object.entries(value)
            .filter(([, item]) => item !== null && item !== undefined && item !== "")
            .map(([key, item]) => {
                const label = key
                    .replace(/([A-Z])/g, " $1")
                    .replace(/^./, (character) => character.toUpperCase());

                return `${label}: ${textValue(item)}`;
            })
            .join("\n");
    }

    return "";
};

function describeItem(value) {
    if (typeof value === "string") return value;

    if (!value || typeof value !== "object") {
        return textValue(value);
    }

    const preferredFields = [
        "description",
        "detail",
        "issue",
        "reason",
        "assumption",
        "information",
        "field"
    ];

    const mainDescription = preferredFields
        .map((field) => value[field])
        .find((item) => typeof item === "string" && item.trim());

    const importance = value.importance
        ? `Importance: ${value.importance}`
        : "";

    const source = value.sourceChecked
        ? `Source checked: ${value.sourceChecked}`
        : "";

    return [
        mainDescription || textValue(value),
        importance,
        source
    ].filter(Boolean).join("\n");
}


function getSourceReviewItems(document) {
    const analysis = document.aiAnalysis || {};
    const draft = document.aiDraft || {};

    const sources = [
        ["missing-information", analysis.missingInformation],
        ["contradiction", analysis.contradictions],
        ["risk", analysis.riskFlags],
        [
            "unconfirmed-company-information",
            draft.unconfirmedCompanyInformation
        ]
    ];

    return sources.flatMap(([category, values]) => {
        if (!Array.isArray(values)) return [];

        return values.map((value, index) => ({
            id: `${category}-${index}`,
            category,
            description: describeItem(value)
        }));
    });
}

function normalizeScopeItems(draft) {
    const source =
        draft.scopeOfServices ||
        draft.scopeOfWork ||
        draft.scope ||
        [];

    if (!Array.isArray(source)) return [];

    return source.map((item) => {
        if (typeof item === "string") {
            return {
                service: item,
                description: "",
                quantity: "",
                frequency: "",
                sourceText: "",
                source: "AI draft"
            };
        }

        return {
            service: textValue(item.service || item.title || item.name),
            description: textValue(item.description || item.details),
            quantity: textValue(item.quantity),
            frequency: textValue(item.frequency),
            sourceText: textValue(item.sourceText),
            source: textValue(item.source || "AI draft")
        };
    });
}

function createInitialContent(document) {
    const draft = document.proposalContent || document.aiDraft || {};

    const sourceReviewItems = getSourceReviewItems(document);
    const savedReviewItems = Array.isArray(draft.reviewItems)
        ? draft.reviewItems
        : [];

    const reviewItems = sourceReviewItems.map((sourceItem) => {
        const saved = savedReviewItems.find(
            (item) => item.id === sourceItem.id
        );

        return {
            ...sourceItem,
            status: saved?.status || "open",
            ownerNote: saved?.ownerNote || ""
        };
    });

    return {
        ...draft,

        proposalTitle: textValue(
            draft.proposalTitle ||
            draft.title ||
            document.title
        ),

        executiveSummary: textValue(draft.executiveSummary),

        understandingOfRequirements: textValue(
            draft.understandingOfRequirements
        ),

        scopeOfServices: normalizeScopeItems(draft),

        proposedMethodology: textValue(draft.proposedMethodology),

executionPlan: textValue(draft.executionPlan),

qualityAndSafetyApproach: textValue(
    draft.qualityAndSafetyApproach
),

        assumptionsRequiringApproval: Array.isArray(
            draft.assumptionsRequiringApproval
        )
            ? draft.assumptionsRequiringApproval.map(textValue)
            : [],

        exclusionsRequiringApproval: Array.isArray(
            draft.exclusionsRequiringApproval
        )
            ? draft.exclusionsRequiringApproval.map(textValue)
            : [],

        clarificationsRequired: Array.isArray(
            draft.clarificationsRequired
        )
            ? draft.clarificationsRequired.map(textValue)
            : [],

        unconfirmedCompanyInformation: Array.isArray(
            draft.unconfirmedCompanyInformation
        )
            ? draft.unconfirmedCompanyInformation.map(textValue)
            : [],

        reviewItems
    };
}

function ProposalEditor({ document, onUpdated }) {
    const [content, setContent] = useState(() =>
        createInitialContent(document)
    );

    const [changeNote, setChangeNote] = useState("");
    const [ownerNotes, setOwnerNotes] = useState("");
    const [saving, setSaving] = useState(false);
    const [approving, setApproving] = useState(false);
    const [loadingRevisions, setLoadingRevisions] = useState(false);

    const [revisions, setRevisions] = useState([]);
    const [message, setMessage] = useState("");
    const [error, setError] = useState("");
    const [showRevisions, setShowRevisions] = useState(false);

    useEffect(() => {
        setContent(createInitialContent(document));
        setChangeNote("");
        setOwnerNotes("");
        setMessage("");
        setError("");
        setRevisions([]);
        setShowRevisions(false);
    }, [document._id]);

    const updateField = (field, value) => {
        setContent((previous) => ({
            ...previous,
            [field]: value
        }));
    };

    const updateScopeItem = (index, field, value) => {
        setContent((previous) => ({
            ...previous,
            scopeOfServices: previous.scopeOfServices.map((item, itemIndex) =>
                itemIndex === index
                    ? { ...item, [field]: value }
                    : item
            )
        }));
    };

    const addScopeItem = () => {
        setContent((previous) => ({
            ...previous,
            scopeOfServices: [
                ...previous.scopeOfServices,
                {
                    service: "",
                    description: "",
                    quantity: "",
                    frequency: "",
                    sourceText: "",
                    source: "Owner added"
                }
            ]
        }));
    };

    const removeScopeItem = (index) => {
        setContent((previous) => ({
            ...previous,
            scopeOfServices: previous.scopeOfServices.filter(
                (_, itemIndex) => itemIndex !== index
            )
        }));
    };

    const updateListItem = (field, index, value) => {
        setContent((previous) => ({
            ...previous,
            [field]: previous[field].map((item, itemIndex) =>
                itemIndex === index ? value : item
            )
        }));
    };

    const addListItem = (field) => {
        setContent((previous) => ({
            ...previous,
            [field]: [...previous[field], ""]
        }));
    };

    const removeListItem = (field, index) => {
        setContent((previous) => ({
            ...previous,
            [field]: previous[field].filter(
                (_, itemIndex) => itemIndex !== index
            )
        }));
    };

    const updateReviewItem = (id, field, value) => {
        setContent((previous) => ({
            ...previous,
            reviewItems: previous.reviewItems.map((item) =>
                item.id === id
                    ? { ...item, [field]: value }
                    : item
            )
        }));
    };

    const openReviewCount = useMemo(
        () =>
            content.reviewItems.filter(
                (item) => item.status === "open"
            ).length,
        [content.reviewItems]
    );

    const handleSave = async () => {
        try {
            setSaving(true);
            setError("");
            setMessage("");

            if (!content.proposalTitle.trim()) {
                setError("Please enter a proposal title.");
                return;
            }

            if (!content.executiveSummary.trim()) {
                setError("Please enter an executive summary.");
                return;
            }

            if (!content.understandingOfRequirements.trim()) {
                setError(
                    "Please enter the understanding of requirements."
                );
                return;
            }

            const result = await saveProposal(
                document._id,
                content,
                changeNote
            );

            setContent(result.proposalContent);
            setChangeNote("");

            setMessage(
                `Proposal saved successfully. Current revision: ${result.currentRevision}.`
            );

            onUpdated?.({
                proposalContent: result.proposalContent,
                proposalApproval: result.proposalApproval,
                proposalUpdatedAt: result.proposalUpdatedAt,
                status: "review"
            });

        } catch (err) {
            setError(
                err.response?.data?.message ||
                "Unable to save proposal."
            );
        } finally {
            setSaving(false);
        }
    };

    const handleLoadRevisions = async () => {
        try {
            setLoadingRevisions(true);
            setError("");
            setMessage("");

            const result = await getProposalRevisions(document._id);

            setRevisions(result.revisions || []);
            setShowRevisions(true);

        } catch (err) {
            setError(
                err.response?.data?.message ||
                "Unable to load proposal revisions."
            );
        } finally {
            setLoadingRevisions(false);
        }
    };

    const handleApprove = async () => {
        const confirmed = window.confirm(
            "Are you sure you have reviewed this proposal and want to approve it?"
        );

        if (!confirmed) return;

        try {
            setApproving(true);
            setError("");
            setMessage("");

            const result = await approveProposal(
                document._id,
                ownerNotes
            );

            setMessage(result.message || "Proposal approved.");

            onUpdated?.({
                proposalApproval: result.proposalApproval,
                status: result.status
            });

        } catch (err) {
            const data = err.response?.data;

            if (data?.unresolvedItems?.length) {
                setError(
                    "Approval blocked. Review the outstanding items listed in the Review Checklist."
                );
            } else if (data?.missingFields?.length) {
                setError(
                    `Approval blocked. Complete: ${data.missingFields.join(", ")}.`
                );
            } else {
                setError(
                    data?.message || "Unable to approve proposal."
                );
            }
        } finally {
            setApproving(false);
        }
    };

    const listSections = [
        {
            field: "assumptionsRequiringApproval",
            title: "Assumptions Requiring Approval"
        },
        {
            field: "exclusionsRequiringApproval",
            title: "Exclusions Requiring Approval"
        },
        {
            field: "clarificationsRequired",
            title: "Clarifications Required"
        },
        {
            field: "unconfirmedCompanyInformation",
            title: "Unconfirmed Company Information"
        }
    ];

    return (
        <section className="proposal-editor">

            <div className="proposal-editor-header">
                <div>
                    <p className="eyebrow">OWNER REVIEW WORKSPACE</p>
                    <h2>Technical Proposal Editor</h2>
                    <p>
                        Review and edit the AI-generated proposal before
                        approving it for official use.
                    </p>
                </div>

                <span className="proposal-review-status">
                    {document.proposalApproval?.status || "Not submitted"}
                </span>
            </div>

            {message && (
                <div className="success-message">{message}</div>
            )}

            {error && (
                <div className="error-message">{error}</div>
            )}

            <div className="proposal-editor-section">
                <h3>01. Proposal Overview</h3>

                <label>
                    Proposal Title *
                    <input
                        value={content.proposalTitle}
                        onChange={(e) =>
                            updateField("proposalTitle", e.target.value)
                        }
                        maxLength={250}
                    />
                </label>

                <label>
                    Executive Summary *
                    <textarea
                        rows="5"
                        value={content.executiveSummary}
                        onChange={(e) =>
                            updateField("executiveSummary", e.target.value)
                        }
                    />
                </label>

                <label>
                    Understanding of Requirements *
                    <textarea
                        rows="6"
                        value={content.understandingOfRequirements}
                        onChange={(e) =>
                            updateField(
                                "understandingOfRequirements",
                                e.target.value
                            )
                        }
                    />
                </label>
            </div>

            <div className="proposal-editor-section">
                <div className="proposal-section-heading">
                    <h3>02. Scope of Services</h3>

                    <button
                        type="button"
                        className="secondary-button"
                        onClick={addScopeItem}
                    >
                        + Add Service
                    </button>
                </div>

                {content.scopeOfServices.length === 0 && (
                    <p className="proposal-empty-note">
                        No scope items have been added. Add only services
                        confirmed by the RFx or owner.
                    </p>
                )}

                {content.scopeOfServices.map((item, index) => (
                    <div className="proposal-scope-card" key={index}>
                        <div className="proposal-scope-heading">
                            <strong>Service {index + 1}</strong>

                            <button
                                type="button"
                                className="danger-text-button"
                                onClick={() => removeScopeItem(index)}
                            >
                                Remove
                            </button>
                        </div>

                        <label>
                            Service Name
                            <input
                                value={item.service}
                                onChange={(e) =>
                                    updateScopeItem(
                                        index,
                                        "service",
                                        e.target.value
                                    )
                                }
                            />
                        </label>

                        <label>
                            Description
                            <textarea
                                rows="3"
                                value={item.description}
                                onChange={(e) =>
                                    updateScopeItem(
                                        index,
                                        "description",
                                        e.target.value
                                    )
                                }
                            />
                        </label>

                        <div className="proposal-two-column">
                            <label>
                                Quantity
                                <input
                                    value={item.quantity}
                                    onChange={(e) =>
                                        updateScopeItem(
                                            index,
                                            "quantity",
                                            e.target.value
                                        )
                                    }
                                    placeholder="Not specified"
                                />
                            </label>

                            <label>
                                Frequency
                                <input
                                    value={item.frequency}
                                    onChange={(e) =>
                                        updateScopeItem(
                                            index,
                                            "frequency",
                                            e.target.value
                                        )
                                    }
                                    placeholder="Not specified"
                                />
                            </label>
                        </div>

                        {item.sourceText && (
                            <p className="proposal-source-note">
                                RFx source: {item.sourceText}
                            </p>
                        )}
                    </div>
                ))}
            </div>

            <div className="proposal-editor-section">
                <h3>03. Methodology & Execution</h3>

                <label>
                    Proposed Methodology
                    <textarea
                        rows="6"
                        value={content.proposedMethodology}
                        onChange={(e) =>
                            updateField("proposedMethodology", e.target.value)
                        }
                    />
                </label>

                <label>
                    Execution Plan
                    <textarea
                        rows="6"
                        value={content.executionPlan}
                        onChange={(e) =>
                            updateField("executionPlan", e.target.value)
                        }
                    />
                </label>

                <label>
                    Quality & Safety Approach
                    <textarea
                        rows="6"
                        value={content.qualityAndSafetyApproach}
                        onChange={(e) =>
                            updateField(
                                "qualityAndSafetyApproach",
                                e.target.value
                            )
                        }
                    />
                </label>
            </div>

            {listSections.map((section, sectionIndex) => (
                <div
                    className="proposal-editor-section"
                    key={section.field}
                >
                    <h3>
                        {String(sectionIndex + 4).padStart(2, "0")}.{" "}
                        {section.title}
                    </h3>

                    {content[section.field].map((item, index) => (
                        <div
                            className="proposal-list-edit-row"
                            key={index}
                        >
                            <textarea
                                rows="2"
                                value={item}
                                onChange={(e) =>
                                    updateListItem(
                                        section.field,
                                        index,
                                        e.target.value
                                    )
                                }
                            />

                            <button
                                type="button"
                                className="danger-text-button"
                                onClick={() =>
                                    removeListItem(section.field, index)
                                }
                            >
                                Remove
                            </button>
                        </div>
                    ))}

                    <button
                        type="button"
                        className="text-action-button"
                        onClick={() => addListItem(section.field)}
                    >
                        + Add item
                    </button>
                </div>
            ))}

            <div className="proposal-editor-section">
                <div className="proposal-section-heading">
                    <div>
                        <h3>08. Review Checklist</h3>
                        <p>
                            Every finding must be resolved or explicitly
                            accepted with an owner note.
                        </p>
                    </div>

                    <span className="proposal-open-count">
                        {openReviewCount} open
                    </span>
                </div>

                {content.reviewItems.length === 0 ? (
                    <p className="proposal-empty-note">
                        No review findings were returned by the AI analysis.
                        Continue checking the proposal manually.
                    </p>
                ) : (
                    content.reviewItems.map((item) => (
                        <div
                            className="proposal-review-card"
                            key={item.id}
                        >
                            <div className="proposal-review-card-top">
                                <span className="proposal-review-category">
                                    {item.category.replaceAll("-", " ")}
                                </span>

                                <span
                                    className={`proposal-review-badge review-${item.status}`}
                                >
                                    {item.status}
                                </span>
                            </div>

                            <p>{item.description}</p>

                            <label>
                                Review decision
                                <select
                                    value={item.status}
                                    onChange={(e) =>
                                        updateReviewItem(
                                            item.id,
                                            "status",
                                            e.target.value
                                        )
                                    }
                                >
                                    <option value="open">Open - Not reviewed</option>
                                    <option value="resolved">Resolved</option>
                                    <option value="accepted">
                                        Accepted by owner
                                    </option>
                                </select>
                            </label>

                            {item.status === "accepted" && (
                                <label>
                                    Owner's reason for accepting *
                                    <textarea
                                        rows="2"
                                        value={item.ownerNote}
                                        onChange={(e) =>
                                            updateReviewItem(
                                                item.id,
                                                "ownerNote",
                                                e.target.value
                                            )
                                        }
                                        placeholder="Explain why this issue is accepted despite remaining unconfirmed."
                                    />
                                </label>
                            )}
                        </div>
                    ))
                )}
            </div>

            <div className="proposal-editor-section">
                <h3>09. Revision Notes & Approval</h3>

                <label>
                    Change Note
                    <input
                        value={changeNote}
                        onChange={(e) => setChangeNote(e.target.value)}
                        placeholder="e.g. Corrected project understanding and scope."
                    />
                </label>

                <label>
                    Owner Approval Notes
                    <textarea
                        rows="3"
                        value={ownerNotes}
                        onChange={(e) => setOwnerNotes(e.target.value)}
                        placeholder="Optional notes recorded with approval."
                    />
                </label>

                <div className="proposal-editor-actions">
                    <button
                        type="button"
                        className="primary-button"
                        onClick={handleSave}
                        disabled={saving || approving}
                    >
                        {saving ? "Saving Proposal..." : "Save Proposal Revision"}
                    </button>

                    <button
                        type="button"
                        className="secondary-button"
                        onClick={handleLoadRevisions}
                        disabled={loadingRevisions}
                    >
                        {loadingRevisions
                            ? "Loading..."
                            : "View Revision History"}
                    </button>

                    <button
                        type="button"
                        className="approve-proposal-button"
                        onClick={handleApprove}
                        disabled={
                            saving ||
                            approving ||
                            !document.proposalContent
                        }
                    >
                        {approving ? "Approving..." : "Approve Proposal"}
                    </button>
                </div>

                {!document.proposalContent && (
                    <p className="proposal-empty-note">
                        Save the proposal at least once before requesting
                        approval.
                    </p>
                )}
            </div>

            {showRevisions && (
                <div className="proposal-editor-section">
                    <div className="proposal-section-heading">
                        <h3>Revision History</h3>

                        <button
                            type="button"
                            className="text-action-button"
                            onClick={() => setShowRevisions(false)}
                        >
                            Close
                        </button>
                    </div>

                    {revisions.length === 0 ? (
                        <p className="proposal-empty-note">
                            No previous saved revisions.
                        </p>
                    ) : (
                        revisions.map((revision) => (
                            <div
                                className="proposal-revision-card"
                                key={revision._id || revision.revisionNumber}
                            >
                                <strong>
                                    Revision {revision.revisionNumber}
                                </strong>

                                <span>
                                    {new Date(
                                        revision.savedAt
                                    ).toLocaleString()}
                                </span>

                                <p>
                                    {revision.changeNote ||
                                        "No change note provided."}
                                </p>
                            </div>
                        ))
                    )}
                </div>
            )}

        </section>
    );
}

export default ProposalEditor;
