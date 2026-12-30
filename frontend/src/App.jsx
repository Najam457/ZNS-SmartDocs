import History from "./pages/History";
import { Routes, Route, Navigate } from "react-router-dom";
import Login from "./pages/Login";
import Dashboard from "./pages/Dashboard";
import DocumentModule from "./pages/DocumentModule";
import Templates from "./pages/Templates";
import ProtectedRoute from "./components/common/ProtectedRoute";

function App() {
    return (
        <Routes>
            <Route path="/login" element={<Login />} />

            <Route element={<ProtectedRoute />}>
                <Route path="/dashboard" element={<Dashboard />} />

                <Route
                    path="/documents/:type"
                    element={<DocumentModule />}
                />

                <Route path="/templates" element={<Templates />} />
                <Route path="/history" element={<History />} />
            </Route>

            <Route path="/" element={<Navigate to="/dashboard" replace />} />

            <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
    );
}

export default App;
