
import { useLocation, useNavigate } from "react-router-dom";

const UtilityPage = () => {
    const location = useLocation();
    const navigate = useNavigate();

    const isTemplates = location.pathname === "/templates";

    const title = isTemplates
        ? "Template Management"
        : "Document History";

    const description = isTemplates
        ? "Manage your ZNS letterhead and reusable business document templates."
        : "View and manage previously generated business documents.";

    return (
        <div className="placeholder-page">
            <button
                className="back-button"
                onClick={() => navigate("/dashboard")}
            >
                ← Back to Dashboard
            </button>

            <div className="placeholder-content">
                <span className="eyebrow">MANAGEMENT WORKSPACE</span>

                <h1>{title}</h1>

                <p>{description}</p>

                <div className="coming-soon">
                    <span>Under development</span>
                    <h2>{title} workspace</h2>
                    <p>
                        This section will be implemented in the
                        upcoming development stages.
                    </p>
                </div>
            </div>
        </div>
    );
};

export default UtilityPage;
