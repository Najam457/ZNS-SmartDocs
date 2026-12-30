
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

const documentModules = [
    {
        title: "Commercial Offer",
        description: "Prepare technical and commercial tender proposals.",
        icon: "📄",
        path: "/documents/commercial-offer"
    },
    {
        title: "Quotation",
        description: "Create professional service and product quotations.",
        icon: "🧾",
        path: "/documents/quotation"
    },
    {
        title: "Receipt",
        description: "Generate payment receipts and transaction records.",
        icon: "💳",
        path: "/documents/receipt"
    },
    {
        title: "Deal",
        description: "Prepare deal summaries and agreed business terms.",
        icon: "🤝",
        path: "/documents/deal"
    },
    {
        title: "Contract",
        description: "Prepare structured business contract drafts.",
        icon: "📝",
        path: "/documents/contract"
    }
];

const Dashboard = () => {
    const { owner, logout } = useAuth();
    const navigate = useNavigate();

    const handleLogout = async () => {
    try {
        await logout();
    } finally {
        navigate("/login", { replace: true });
    }
};

    return (
        <div className="dashboard">

            <header className="topbar">
                <div className="topbar-brand">
                    <div className="brand-mark small">
                        <span>Z</span>
                        <span>N</span>
                        <span>S</span>
                    </div>

                    <div>
                        <h2>ZNS SmartDocs</h2>
                        <p>Document Automation Platform</p>
                    </div>
                </div>

                <div className="topbar-actions">
                    <span className="owner-email">
                        {owner?.email}
                    </span>

                    <button
                        className="logout-button"
                        onClick={handleLogout}
                    >
                        Sign out
                    </button>
                </div>
            </header>

            <main className="dashboard-content">

                <section className="welcome-section">
                    <div>
                        <span className="eyebrow">
                            OWNER WORKSPACE
                        </span>

                        <h1>Welcome to ZNS SmartDocs</h1>

                        <p>
                            Manage your business documents and
                            automate tender response preparation.
                        </p>
                    </div>

                    <div className="system-status">
                        <span className="status-dot"></span>
                        System online
                    </div>
                </section>

                <section className="section-heading">
                    <div>
                        <h2>Document Generation</h2>
                        <p>Select a document type to get started.</p>
                    </div>
                </section>

                <section className="module-grid">
                    {documentModules.map((module) => (
                        <button
                            key={module.path}
                            className="module-card"
                            onClick={() => navigate(module.path)}
                        >
                            <span className="module-icon">
                                {module.icon}
                            </span>

                            <h3>{module.title}</h3>

                            <p>{module.description}</p>

                            <span className="module-link">
                                Open module →
                            </span>
                        </button>
                    ))}
                </section>

                <section className="management-grid">

                    <button
                        className="management-card"
                        onClick={() => navigate("/templates")}
                    >
                        <span className="management-icon">📁</span>

                        <div>
                            <h3>Template Management</h3>
                            <p>
                                Manage letterhead and document templates.
                            </p>
                        </div>

                        <span>→</span>
                    </button>

                    <button
                        className="management-card"
                        onClick={() => navigate("/history")}
                    >
                        <span className="management-icon">🕘</span>

                        <div>
                            <h3>Document History</h3>
                            <p>
                                Access previously generated documents.
                            </p>
                        </div>

                        <span>→</span>
                    </button>

                </section>

                <footer className="dashboard-footer">
                    ZNS Facilities Management Services
                    <span>Private Business Workspace</span>
                </footer>

            </main>
        </div>
    );
};

export default Dashboard;
