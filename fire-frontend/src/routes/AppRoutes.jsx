import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import Login from "../pages/Login";
import Register from "../pages/Register";
import Dashboard from "../pages/Dashboard";
import ReportPanel from "../pages/ReportPanel";
import Perfil from "../pages/Perfil";
import AlertaPanel from "../pages/AlertaPanel";
import SensoresPanel from "../pages/SensoresPanel";
import MapaPanel from "../pages/MapaPanel";

import Layout from "../components/layout/Layout";
import { getToken, getRole } from "../utils/auth";

const PrivateRoute = ({ children, roles }) => {
    const token = getToken();
    const role = getRole();

    if (!token) return <Navigate to="/login" />;

    if (roles && !roles.includes(role)) {
        return <Navigate to="/login" />;
    }

    return children;
};

export default function AppRoutes() {
    return (
        <BrowserRouter>
            <Routes>

                <Route path="/login" element={<Login />} />
                <Route path="/register" element={<Register />} />

                <Route
                    path="/dashboard"
                    element={
                        <PrivateRoute roles={["superadmin", "adminlocal", "user", "analista"]}>
                            <Layout>
                                <Dashboard />
                            </Layout>
                        </PrivateRoute>
                    }
                />

                <Route
                    path="/alertas"
                    element={
                        <PrivateRoute roles={["superadmin", "adminlocal", "user", "analista"]}>
                            <Layout>
                                <AlertaPanel />
                            </Layout>
                        </PrivateRoute>
                    }
                />

                <Route
                    path="/sensores"
                    element={
                        <PrivateRoute roles={["superadmin", "adminlocal", "user"]}>
                            <Layout>
                                <SensoresPanel />
                            </Layout>
                        </PrivateRoute>
                    }
                />

                <Route
                    path="/reportes"
                    element={
                        <PrivateRoute roles={["superadmin", "adminlocal"]}>
                            <Layout>
                                <ReportPanel />
                            </Layout>
                        </PrivateRoute>
                    }
                />

                <Route
                    path="/perfil"
                    element={
                        <PrivateRoute roles={["superadmin", "adminlocal", "user", "analista"]}>
                            <Layout>
                                <Perfil />
                            </Layout>
                        </PrivateRoute>
                    }
                />

                <Route
                    path="/mapa"
                    element={
                        <PrivateRoute roles={["superadmin", "adminlocal"]}>
                            <Layout>
                                <MapaPanel />
                            </Layout>
                        </PrivateRoute>
                    }
                />

                <Route path="/" element={<Navigate to="/login" />} />
                <Route path="*" element={<Navigate to="/login" />} />

            </Routes>
        </BrowserRouter>
    );
}