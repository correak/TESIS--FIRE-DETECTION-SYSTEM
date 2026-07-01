import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import Login from "../pages/Login";
import Register from "../pages/Register";
import Dashboard from "../pages/Dashboard";
import ReportPanel from "../pages/ReportPanel";
import ConfiguracionPerfil from "../pages/ConfiguracionPerfil";
import AlertaPanel from "../pages/AlertaPanel";
import Layout from "../components/layout/Layout";
import { getToken, getRole, getUser } from "../utils/auth";
import MonitoreoAI from "../pages/MonitoreoAI";
import Mapa from "../pages/Mapa";
import Soport from "../pages/Soport";
import Sensor from "../pages/Sensor";
import RiskAnalysis from "../pages/RiskAnalysis";
import { useToastGlobal } from "../components/ui/ToastContext";
import { useState, useEffect, useRef } from "react";

const PrivateRoute = ({ children, roles }) => {
    const token = getToken();
    const role = getRole();
    const user = getUser();
    const { showToast } = useToastGlobal();
    const toastShown = useRef(false);

    const perfilIncompleto = user && (() => {
        console.log("USER ROLE:", user.role, "PERFIL:", user.perfil_completo); // ← agrega esto
        if (user.perfil_completo === true) return false;
        if (["superadmin", "analista"].includes(user.role)) return false;
        if (!user.dni || !user.telefono) return true;
        if (["user", "adminlocal"].includes(user.role)) {
            if (!user.vivienda?.location_id) return true;
        }
        return false;
    })();

    const bloqueado = perfilIncompleto && window.location.pathname !== "/configuracion-perfil";

    useEffect(() => {
        if (bloqueado && !toastShown.current) {
            toastShown.current = true;
            showToast(
                "Perfil incompleto",
                "Debes completar tus datos antes de continuar",
                "warning"
            );
        }
    }, [bloqueado]);

    if (!token) return <Navigate to="/login" />;
    if (roles && !roles.includes(role)) return <Navigate to="/login" />;
    if (bloqueado) return <Navigate to="/configuracion-perfil" />;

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
                    path="/analisis-riesgo"
                    element={
                        <PrivateRoute roles={["superadmin", "adminlocal"]}>
                            <Layout>
                                <RiskAnalysis />
                            </Layout>
                        </PrivateRoute>
                    }
                />

                <Route
                    path="/monitoreo_ai"
                    element={
                        <PrivateRoute roles={["superadmin", "adminlocal", "user"]}>
                            <Layout>
                                <MonitoreoAI />
                            </Layout>
                        </PrivateRoute>
                    }
                />

                <Route
                    path="/sensors_iot"
                    element={
                        <PrivateRoute roles={["superadmin", "adminlocal", "user"]}>
                            <Layout>
                                <Sensor />
                            </Layout>
                        </PrivateRoute>
                    }
                />

                <Route
                    path="/mapa"
                    element={
                        <PrivateRoute roles={["superadmin"]}>
                            <Layout>
                                <Mapa />
                            </Layout>
                        </PrivateRoute>
                    }
                />

                <Route
                    path="/soporte"
                    element={
                        <PrivateRoute roles={["superadmin", "adminlocal", "user", "analista"]}>
                            <Layout>
                                <Soport/>
                            </Layout>
                        </PrivateRoute>
                    }
                />



                <Route
                    path="/configuracion-perfil"
                    element={
                        <PrivateRoute roles={["superadmin", "adminlocal", "user", "analista"]}>
                            <Layout>
                                <ConfiguracionPerfil />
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