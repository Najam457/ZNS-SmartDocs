
import {
    createContext,
    useContext,
    useEffect,
    useState
} from "react";

import api from "../services/api";

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
    const [owner, setOwner] = useState(null);
    const [loading, setLoading] = useState(true);

    // Check whether the owner already has a valid session
    useEffect(() => {
        const checkAuth = async () => {
            try {
                const response = await api.get("/auth/me");
                setOwner(response.data.owner);
            } catch (error) {
                setOwner(null);
            } finally {
                setLoading(false);
            }
        };

        checkAuth();
    }, []);

    // Login
    const login = async (email, password) => {
        const response = await api.post("/auth/login", {
            email,
            password
        });

        setOwner(response.data.owner);

        return response.data;
    };

    // Logout
    const logout = async () => {
        try {
            await api.post("/auth/logout");
        } finally {
            setOwner(null);
        }
    };

    return (
        <AuthContext.Provider
            value={{
                owner,
                loading,
                login,
                logout,
                isAuthenticated: Boolean(owner)
            }}
        >
            {children}
        </AuthContext.Provider>
    );
};

export const useAuth = () => {
    return useContext(AuthContext);
};
