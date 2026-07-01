import { useState, useEffect } from "react";
import { FaBuilding, FaUserShield, FaSave, FaUserPlus, FaUsers, FaChartBar, FaHome, FaTrashAlt } from "react-icons/fa";
import API from "../services/api_fire";
import { getRole, getUser } from "../utils/auth";
import ModalAddUser from "../components/modal/ModalAddUser";
import { GoHome } from "react-icons/go";
import { TbReportSearch } from "react-icons/tb";
import { useToastGlobal } from "../components/ui/ToastContext";

const SECTION_COLORS = {
    blue: "#38bdf8",
    orange: "#f97316",
    purple: "#a78bfa",
    green: "#22c55e",
};

export default function ReportPanel() {
    const role = getRole();
    const currentUser = getUser();
    const [users, setUsers] = useState([]);
    const [loading, setLoading] = useState(true);
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [pendingChanges, setPendingChanges] = useState({});
    const { showToast } = useToastGlobal();

    useEffect(() => {
        fetchReportData();
    }, []);

    const fetchReportData = async () => {
        try {
            const { data } = await API.get("/auth/users/reportes");
            const filteredUsers = data.filter(u => u._id !== currentUser._id);
            setUsers(filteredUsers);
            setLoading(false);
            setPendingChanges({});
        } catch (error) {
            console.error("Error al obtener reportes:", error);
            setLoading(false);
        }
    };

    const analistas = role === "superadmin" ? users.filter(u => u.role === "analista") : [];
    const adminLocales = role === "superadmin" ? users.filter(u => u.role === "adminlocal") : [];

    const residentesComplejo = users.filter(u => {
        const esUsuarioComun = u.role === "user";
        const esTipoComplejo = u.vivienda?.tipo === "complejo";

        if (role === "superadmin") return esUsuarioComun && esTipoComplejo;

        const userLocId = String(u.vivienda?.location_id);
        const adminLocId = String(currentUser.vivienda?.location_id);

        return esUsuarioComun && esTipoComplejo && userLocId === adminLocId;
    });

    const viviendasIndependientes = role === "superadmin"
        ? users.filter(u => u.role === "user" && u.vivienda?.tipo === "casa")
        : [];

    const handleLocalRoleChange = (userId, newRole) => {
        setPendingChanges(prev => ({ ...prev, [userId]: newRole }));
    };

    const handleSaveRole = async (userId) => {
        const newRole = pendingChanges[userId];
        if (!newRole) return;
        try {
            await API.put(`/auth/profile/update/${userId}`, { role: newRole });
            setUsers(prev => prev.map(u => u._id === userId ? { ...u, role: newRole } : u));

            const updatedPending = { ...pendingChanges };
            delete updatedPending[userId];
            setPendingChanges(updatedPending);
            showToast("Rol actualizado", "El rol se actualizó correctamente", "success");
        } catch (error) {
            showToast("Error", "No se pudo actualizar el rol", "error");
        }
    };

    const handleDeleteUser = async (userId, userName) => {
        if (!window.confirm(`¿Estás seguro de eliminar permanentemente a ${userName}?`)) return;
        try {
            await API.delete(`/auth/profile/delete/${userId}`);
            showToast("Usuario eliminado", `${userName} fue eliminado con éxito`, "success");
            fetchReportData();
        } catch (error) {
            showToast("Error", "No tienes permisos o hubo un error al eliminar", "error");
        }
    };

    const renderUserTable = (userList) => (
        <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
                <thead>
                    <tr>
                        {["Residente ", "Email Corporativo", "Privilegios", "ID Ubicación", role === "superadmin" ? "Acciones" : null]
                            .filter(Boolean)
                            .map(h => (
                                <th key={h} style={{
                                    textAlign: "left", padding: "10px 14px",
                                    fontSize: 11, fontWeight: 700, letterSpacing: "0.05em",
                                    textTransform: "uppercase", color: "#6b7786",
                                    borderBottom: "1px solid rgba(255,255,255,0.06)",
                                }}>{h}</th>
                            ))}
                    </tr>
                </thead>
                <tbody>
                    {userList.map(u => {
                        const isChanged = pendingChanges[u._id] !== undefined;
                        const currentDisplayRole = isChanged ? pendingChanges[u._id] : u.role;
                        return (
                            <tr key={u._id} style={{
                                background: isChanged ? "rgba(129,140,248,0.06)" : "transparent",
                                transition: "background 0.15s",
                            }}>
                                <td style={{ padding: "12px 14px", borderBottom: "1px solid rgba(255,255,255,0.04)" }}>
                                    <p style={{ margin: 0, fontWeight: 600, color: "#e2e8f0" }}>{u.nombre} {u.apellido}</p>
                                    <p style={{ margin: "2px 0 0", fontSize: 11, color: "#475569" }}>{u.dni}</p>
                                </td>
                                <td style={{ padding: "12px 14px", borderBottom: "1px solid rgba(255,255,255,0.04)", color: "#94a3b8" }}>
                                    {u.email}
                                </td>
                                <td style={{ padding: "12px 14px", borderBottom: "1px solid rgba(255,255,255,0.04)" }}>
                                    {role === "superadmin" ? (
                                        <select
                                            value={currentDisplayRole}
                                            onChange={(e) => handleLocalRoleChange(u._id, e.target.value)}
                                            style={{
                                                background: "#24283d",
                                                border: `1.5px solid ${isChanged ? "#818cf8" : "rgba(255,255,255,0.08)"}`,
                                                borderRadius: 3, padding: "6px 10px",
                                                color: "#e2e8f0", fontSize: 12.5, cursor: "pointer",
                                            }}
                                        >
                                            <option value="user">User</option>
                                            <option value="adminlocal">Admin Local</option>
                                            <option value="analista">Analista</option>
                                            <option value="superadmin">SuperAdmin</option>
                                        </select>
                                    ) : (
                                        <span style={{
                                            fontSize: 11, fontWeight: 700, padding: "3px 9px", borderRadius: 99,
                                            background: "rgba(129,140,248,0.12)", color: "#a5b4fc",
                                            border: "1px solid rgba(129,140,248,0.25)", textTransform: "uppercase",
                                        }}>{u.role}</span>
                                    )}
                                </td>

                                <td style={{ padding: "12px 14px", borderBottom: "1px solid rgba(255,255,255,0.04)" }}>
                                    <code style={{ fontSize: 11.5, color: "#c084fc", background: "rgba(192,132,252,0.08)", padding: "3px 7px", borderRadius: 3 }}>
                                        {u.vivienda?.location_id || "GLOBAL"}
                                    </code>
                                </td>

                                {role === "superadmin" && (
                                    <td style={{ padding: "12px 14px", borderBottom: "1px solid rgba(255,255,255,0.04)" }}>
                                        <div style={{ display: "flex", gap: 8 }}>
                                            <button
                                                onClick={() => handleSaveRole(u._id)}
                                                disabled={!isChanged}
                                                title="Guardar cambio de rol"
                                                style={{
                                                    width: 30, height: 30, borderRadius: 3, border: "none",
                                                    display: "flex", alignItems: "center", justifyContent: "center",
                                                    cursor: isChanged ? "pointer" : "not-allowed",
                                                    background: isChanged ? "rgba(34,197,94,0.15)" : "rgba(255,255,255,0.04)",
                                                    color: isChanged ? "#4ade80" : "#475569",
                                                    transition: "all 0.15s",
                                                }}
                                            >
                                                <FaSave size={13} />
                                            </button>
                                            <button
                                                onClick={() => handleDeleteUser(u._id, u.nombre)}
                                                title="Eliminar usuario"
                                                style={{
                                                    width: 30, height: 30, borderRadius: 3, border: "none",
                                                    display: "flex", alignItems: "center", justifyContent: "center",
                                                    cursor: "pointer", background: "rgba(239,68,68,0.1)", color: "#ef4444",
                                                    transition: "all 0.15s",
                                                }}
                                                onMouseEnter={e => e.currentTarget.style.background = "rgba(239,68,68,0.2)"}
                                                onMouseLeave={e => e.currentTarget.style.background = "rgba(239,68,68,0.1)"}
                                            >
                                                <FaTrashAlt size={12} />
                                            </button>
                                        </div>
                                    </td>
                                )}
                            </tr>
                        );
                    })}
                </tbody>
            </table>
        </div>
    );

    if (loading) {
        return (
            <div style={{ minHeight: "60vh", display: "flex", alignItems: "center", justifyContent: "center", color: "#475569" }}>
                Cargando reporte de red...
            </div>
        );
    }

    const secciones = [
        { lista: analistas, titulo: "Equipo de Analistas", icono: <FaChartBar />, color: SECTION_COLORS.blue },
        { lista: adminLocales, titulo: "Administradores Locales", icono: <FaBuilding />, color: SECTION_COLORS.orange },
        { lista: residentesComplejo, titulo: "Residentes en Complejos", icono: <FaUsers />, color: SECTION_COLORS.purple },
        { lista: viviendasIndependientes, titulo: "Viviendas Independientes", icono: <GoHome />, color: SECTION_COLORS.green },
    ];

   return (
    <div style={{ padding: "0 0 24px", fontFamily: "'Inter', -apple-system, sans-serif" }}>

            {/* Header estilo hero banner */}
            <div style={{
                position: "relative", borderRadius: 3, overflow: "hidden",
                marginBottom: 20, padding: "22px 32px",
                display: "flex", alignItems: "center", justifyContent: "space-between",
                gap: 20, background: "#1b1d2b",
                border: "1px solid rgba(255, 255, 255, 0)",
            }}>
                <div style={{
                    position: "absolute", inset: 0, pointerEvents: "none",
                    background: "radial-gradient(ellipse at 15% 50%, rgba(8, 145, 155, 0.66)",
                }} />
                <div style={{ position: "relative", zIndex: 1, display: "flex", alignItems: "center", gap: 14 }}>
                    <div style={{
                        width: 52, height: 52, borderRadius: "50%",
                        background: "rgba(21, 21, 22, 0.64)", border: "1px solid rgba(129, 141, 248, 0)",
                        display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0,
                    }}>
                        <TbReportSearch size={29} color="#ffffff" />
                    </div>
                    <div>
                        <h2 style={{ margin: 0, fontSize: 18, fontWeight: 700, color: "#f1f5f9" }}>Monitoreo de Usuarios</h2>
                        <p style={{ margin: "3px 0 0", fontSize: 13, color: "#afb3b9" }}>
                            Acceso de Gestión para: <strong style={{ color: "#dfdfe4" }}>{currentUser.nombre}</strong>
                        </p>
                    </div>
                </div>

                {role === "superadmin" && (
                    <button
                        onClick={() => setIsModalOpen(true)}
                        style={{
                            position: "relative", zIndex: 1,
                            display: "flex", alignItems: "center", gap: 8,
                            padding: "11px 18px", borderRadius: 3, border: "none",
                            background: "#9e00fa",
                            color: "#ffffff", fontSize: 12, fontWeight: 800, cursor: "pointer",
                            transition: "all 0.2s",
                        }}
                        onMouseEnter={e => e.currentTarget.style.filter = "brightness(1.1)"}
                        onMouseLeave={e => e.currentTarget.style.filter = "none"}
                    >
                        <FaUserPlus size={13} /> Registrar Staff
                    </button>
                )}
            </div>

            {/* Secciones */}
            <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
                {secciones.filter(s => s.lista.length > 0).map(s => (
                    <div key={s.titulo} style={{
                        background: "#1b1d2b", borderRadius: 3,
                        border: "1px solid rgba(255, 255, 255, 0)", padding: "18px 20px",
                    }}>
                        <h4 style={{
                            margin: "0 0 14px", fontSize: 13, fontWeight: 700,
                            color: s.color, display: "flex", alignItems: "center", gap: 8,
                        }}>
                            {s.icono} {s.titulo} <span style={{ color: "#475569", fontWeight: 500 }}>({s.lista.length})</span>
                        </h4>
                        {renderUserTable(s.lista)}
                    </div>
                ))}

                {secciones.every(s => s.lista.length === 0) && (
                    <div style={{
                        background: "#1b1d2b", borderRadius: 3, border: "1px solid rgba(255,255,255,0.06)",
                        padding: "40px 20px", textAlign: "center", color: "#475569", fontSize: 13,
                    }}>
                        No hay usuarios registrados aún.
                    </div>
                )}
            </div>

            <ModalAddUser
                isOpen={isModalOpen}
                onClose={() => setIsModalOpen(false)}
                onSuccess={fetchReportData}
            />
        </div>
    );
}