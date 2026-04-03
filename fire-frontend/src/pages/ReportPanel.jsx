import { useState, useEffect } from "react";
import { FaBuilding, FaUserShield, FaSave, FaUserPlus, FaUsers, FaChartBar, FaHome, FaTrashAlt } from "react-icons/fa";
import API from "../services/api_fire";
import { getRole, getUser } from "../utils/auth";
import ModalAddUser from "../components/modal/ModalAddUser";
import "../styles/report.css";
import { GoHome } from "react-icons/go";
import { TbReportSearch } from "react-icons/tb";

export default function ReportPanel() {
    const role = getRole();
    const currentUser = getUser();
    const [users, setUsers] = useState([]);
    const [loading, setLoading] = useState(true);
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [pendingChanges, setPendingChanges] = useState({});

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
            alert("Rol actualizado correctamente.");
        } catch (error) {
            alert("Error al actualizar el rol.");
        }
    };

    const handleDeleteUser = async (userId, userName) => {
        if (!window.confirm(`¿Estás seguro de eliminar permanentemente a ${userName}?`)) return;
        try {
            await API.delete(`/auth/profile/delete/${userId}`);
            alert("Usuario eliminado con éxito");
            fetchReportData();
        } catch (error) {
            alert("No tienes permisos o hubo un error al eliminar.");
        }
    };


    const renderUserTable = (userList) => (
        <table className="report-table">
            <thead>
                <tr>
                    <th>Residente / Staff</th>
                    <th>Email Corporativo</th>
                    <th>Privilegios</th>
                    <th>ID Ubicación</th>
                    {role === "superadmin" && <th>Acciones</th>}
                </tr>
            </thead>
            <tbody>
                {userList.map(u => {
                    const isChanged = pendingChanges[u._id] !== undefined;
                    const currentDisplayRole = isChanged ? pendingChanges[u._id] : u.role;
                    return (
                        <tr key={u._id} className={isChanged ? "row-pending" : ""}>
                            <td>
                                <strong>{u.nombre} {u.apellido}</strong>
                                <br />
                                <small className="text-muted">{u.dni}</small>
                            </td>
                            <td>{u.email}</td>
                            <td>
                                {role === "superadmin" ? (
                                    <select
                                        value={currentDisplayRole}
                                        onChange={(e) => handleLocalRoleChange(u._id, e.target.value)}
                                        className={`role-select ${isChanged ? "changed" : ""}`}
                                    >
                                        <option value="user">User</option>
                                        <option value="adminlocal">Admin Local</option>
                                        <option value="analista">Analista</option>
                                        <option value="superadmin">SuperAdmin</option>
                                    </select>
                                ) : (
                                    <span className="badge-static">{u.role}</span>
                                )}
                            </td>
                           
                            <td><code>{u.vivienda?.location_id || "GLOBAL"}</code></td>

                            {role === "superadmin" && (
                                <td className="actions-cell">
                                    <button
                                        className={`btn-save-mini ${isChanged ? "btn-active" : "btn-disabled"}`}
                                        onClick={() => handleSaveRole(u._id)}
                                        disabled={!isChanged}
                                        title="Guardar cambio de rol"
                                    >
                                        <FaSave />
                                    </button>
                                    <button
                                        className="btn-delete-mini"
                                        onClick={() => handleDeleteUser(u._id, u.nombre)}
                                        title="Eliminar usuario"
                                    >
                                        <FaTrashAlt />
                                    </button>
                                </td>
                            )}
                        </tr>
                    );
                })}
            </tbody>
        </table>
    );

    if (loading) return <div className="loading-screen">Cargando reporte de red...</div>;

    return (
        <div className="reportes-container">
            <header className="reportes-header">
                <div>
                    <h2> <TbReportSearch /> Monitoreo de Usuarios</h2>
                    <p>Acceso de Gestión para: <strong>{currentUser.nombre}</strong></p>
                </div>
                {role === "superadmin" && (
                    <button className="btn-add-staff" onClick={() => setIsModalOpen(true)}>
                        <FaUserPlus /> Registrar Staff
                    </button>
                )}
            </header>

            <div className="table-card">
                {analistas.length > 0 && (
                    <div className="report-section">
                        <h4 className="section-title title-blue"> <FaChartBar /> Equipo de Analistas ({analistas.length})</h4>
                        {renderUserTable(analistas)}
                    </div>
                )}

                {adminLocales.length > 0 && (
                    <div className="report-section">
                        <h4 className="section-title title-orange"> <FaBuilding /> Administradores Locales ({adminLocales.length})</h4>
                        {renderUserTable(adminLocales)}
                    </div>
                )}

                {residentesComplejo.length > 0 && (
                    <div className="report-section">
                        <h4 className="section-title title-purple"> <FaUsers /> Residentes en Complejos ({residentesComplejo.length})</h4>
                        {renderUserTable(residentesComplejo)}
                    </div>
                )}

                {viviendasIndependientes.length > 0 && (
                    <div className="report-section">
                        <h4 className="section-title title-green"> <GoHome /> Viviendas Independientes ({viviendasIndependientes.length})</h4>
                        {renderUserTable(viviendasIndependientes)}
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