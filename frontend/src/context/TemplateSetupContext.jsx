
import {
    createContext,
    useCallback,
    useContext,
    useEffect,
    useState
} from "react";

import { useNavigate } from "react-router-dom";
import { useAuth } from "./AuthContext";
import api from "../services/api";

const TemplateSetupContext = createContext(null);

export function TemplateSetupProvider({ children }) {
    const { isAuthenticated, loading: authLoading } = useAuth();
    const navigate = useNavigate();

    const [hasActiveTemplates, setHasActiveTemplates] = useState(null);
    const [showWelcome, setShowWelcome] = useState(false);
    const [checkingTemplates, setCheckingTemplates] = useState(false);

    const refreshTemplateStatus = useCallback(async () => {
        if (!isAuthenticated) {
            setHasActiveTemplates(null);
            setShowWelcome(false);
            return false;
        }

        try {
            setCheckingTemplates(true);

            const response = await api.get("/templates/status");
            const available = response.data.hasActiveTemplates;

            setHasActiveTemplates(available);

            if (available) {
                setShowWelcome(false);
            }

            return available;

        } catch (error) {
            console.error("Template status check failed:", error);
            throw error;
        } finally {
            setCheckingTemplates(false);
        }
    }, [isAuthenticated]);

    useEffect(() => {
        if (authLoading) return;

        if (!isAuthenticated) {
            setHasActiveTemplates(null);
            setShowWelcome(false);
            return;
        }

        let cancelled = false;

        const checkTemplates = async () => {
            try {
                setCheckingTemplates(true);

                const response = await api.get("/templates/status");

                if (cancelled) return;

                const available = response.data.hasActiveTemplates;

                setHasActiveTemplates(available);

                if (!available) {
                    setShowWelcome(true);
                } else {
                    setShowWelcome(false);
                }

            } catch (error) {
                if (!cancelled) {
                    console.error("Template status check failed:", error);
                }
            } finally {
                if (!cancelled) {
                    setCheckingTemplates(false);
                }
            }
        };

        checkTemplates();

        return () => {
            cancelled = true;
        };
    }, [isAuthenticated, authLoading]);

    const requireTemplates = useCallback(() => {
        if (hasActiveTemplates === true) {
            return true;
        }

        setShowWelcome(true);
        return false;
    }, [hasActiveTemplates]);

    const enterGuestMode = () => {
        setShowWelcome(false);
    };

    const openTemplateManagement = () => {
        setShowWelcome(false);
        navigate("/templates");
    };

    return (
        <TemplateSetupContext.Provider
            value={{
                hasActiveTemplates,
                checkingTemplates,
                showWelcome,
                setShowWelcome,
                requireTemplates,
                refreshTemplateStatus
            }}
        >
            {children}

            {showWelcome && isAuthenticated && (
                <div className="template-welcome-overlay">
                    <div
                        className="template-welcome-modal"
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="template-welcome-title"
                    >
                        <div className="welcome-topbar">
                            <div className="welcome-brand">
                                <div className="welcome-brand-icon">
                                    <span>Z</span>
                                    <span>N</span>
                                    <span>S</span>
                                </div>

                                <div>
                                    <strong>ZNS SMARTDOCS</strong>
                                    <small>BUSINESS AUTOMATION PORTAL</small>
                                </div>
                            </div>

                            <button
                                className="guest-mode-button"
                                onClick={enterGuestMode}
                            >
                                Go to Guest Mode
                            </button>
                        </div>

                        <div className="welcome-main">
                            <div className="welcome-icon">
                                <span>✦</span>
                            </div>

                            <p className="welcome-overline">
                                YOUR WORKSPACE IS READY
                            </p>

                            <h1 id="template-welcome-title">
                                Welcome to
                                <span> ZNS SmartDocs</span>
                            </h1>

                            <p className="welcome-description">
                                Set up your company document templates to
                                unlock the complete document automation
                                experience.
                            </p>

                            <div className="welcome-instruction">
                                Please upload the templates to proceed
                            </div>

                            <div className="welcome-template-list">
                                <div>
                                    <span>01</span>
                                    Master Company Letterhead
                                </div>

                                <div>
                                    <span>02</span>
                                    Quotation & Commercial Offer
                                </div>

                                <div>
                                    <span>03</span>
                                    Receipt, Deal & Contract
                                </div>
                            </div>

                            <button
                                className="welcome-upload-button"
                                onClick={openTemplateManagement}
                            >
                                <span>Upload Templates</span>
                                <span className="welcome-button-arrow">→</span>
                            </button>

                            <p className="welcome-footnote">
                                You can explore in Guest Mode. Saving and
                                document downloads require an active template.
                            </p>
                        </div>

                        <div className="welcome-bottom-line" />
                    </div>
                </div>
            )}
        </TemplateSetupContext.Provider>
    );
}

export function useTemplateSetup() {
    const context = useContext(TemplateSetupContext);

    if (!context) {
        throw new Error(
            "useTemplateSetup must be used inside TemplateSetupProvider."
        );
    }

    return context;
}
