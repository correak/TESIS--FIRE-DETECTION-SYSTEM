import { useState, useEffect } from "react";
import { getRole, getUser } from "../utils/auth";
import API from "../services/api_fire";
import ModalAddUser from "../components/modal/ModalAddUser";
import ModalCamaras from "../components/modal/ModalCamaras";
import ModalSensores from "../components/modal/ModalSensores";
import { FaCheckCircle } from "react-icons/fa";
import "../styles/report.css";

function ModalConfirmarEliminar({ usuario, onConfirmar, onCancelar }) {
    if (!usuario) return null;
    return (
        <div className="confirm-overlay">
            <div className="confirm-modal">
                <div className="confirm-icono">⚠️</div>
                <h3 className="confirm-titulo">¿Eliminar usuario?</h3>
                <p className="confirm-texto">
                    Estás a punto de eliminar permanentemente a<br />
                    <strong className="confirm-nombre">{usuario.nombre} {usuario.apellido}</strong>
                </p>
                <p className="confirm-aviso">Esta acción no se puede deshacer.</p>
                <div className="confirm-botones">
                    <button className="confirm-btn-cancelar" onClick={onCancelar}>Cancelar</button>
                    <button className="confirm-btn-eliminar" onClick={onConfirmar}>Sí, eliminar</button>
                </div>
            </div>
        </div>
    );
}

function ModalEditarUsuario({ usuario, onGuardar, onCancelar }) {
    const [form, setForm] = useState({
        nombre: usuario?.nombre || "",
        apellido: usuario?.apellido || "",
        email: usuario?.email || "",
        dni: usuario?.dni || "",
        telefono: usuario?.telefono || "",
        role: usuario?.role || "user",
    });
    const [exitoso, setExitoso] = useState(false);

    const soloNumeros = (e, field) => {
        const valor = e.target.value.replace(/\D/g, '');
        setForm({...form, [field]: valor});
    };

    const handleGuardar = () => {
        if (form.dni.length !== 7) return alert("El DNI debe tener exactamente 7 dígitos.");
        if (form.telefono.length < 7) return alert("El teléfono debe tener al menos 7 dígitos.");
        onGuardar(form, () => {
            setExitoso(true);
            setTimeout(() => {
                setExitoso(false);
                onCancelar();
            }, 2500);
        });
    };

    if (!usuario) return null;

    if (exitoso) {
        return (
            <div className="confirm-overlay">
                <div className="edit-success">
                    <div className="edit-success-icono"><FaCheckCircle /></div>
                    <h2 className="edit-success-titulo">¡Cambios guardados!</h2>
                    <p className="edit-success-sub">
                        El perfil de <strong>{form.nombre} {form.apellido}</strong><br />
                        fue actualizado correctamente.
                    </p>
                    <div className="edit-success-barra">
                        <div className="edit-success-barra-fill"></div>
                    </div>
                </div>
            </div>
        );
    }

    return (
        <div className="confirm-overlay">
            <div className="edit-modal">
                <div className="edit-header">
                    <div className="edit-avatar">
                        {usuario.nombre?.charAt(0).toUpperCase()}
                    </div>
                    <div>
                        <h3 className="edit-titulo">Editar Usuario</h3>
                        <p className="edit-subtitulo">{usuario.nombre} {usuario.apellido}</p>
                    </div>
                    <button className="edit-close" onClick={onCancelar}>✕</button>
                </div>
                <div className="edit-divider"></div>
                <div className="edit-grid">
                    <div className="edit-field">
                        <label>Nombre</label>
                        <input
                            value={form.nombre}
                            onChange={e => {
                                const valor = e.target.value.replace(/[0-9]/g, '');
                                setForm({...form, nombre: valor.slice(0, 80)});
                            }}
                            placeholder="Nombre"
                        />
                    </div>
                    <div className="edit-field">
                        <label>Apellido</label>
                        <input
                            value={form.apellido}
                            onChange={e => {
                                const valor = e.target.value.replace(/[0-9]/g, '');
                                setForm({...form, apellido: valor.slice(0, 80)});
                            }}
                            placeholder="Apellido"
                        />
                    </div>
                    <div className="edit-field edit-field-full">
                        <label>Email</label>
                        <input
                            type="email"
                            value={form.email}
                            onChange={e => setForm({...form, email: e.target.value})}
                            placeholder="correo@ejemplo.com"
                        />
                    </div>
                    <div className="edit-field">
                        <label>DNI</label>
                        <input
                            value={form.dni}
                            onChange={e => soloNumeros(e, 'dni')}
                            maxLength={7}
                            placeholder="7 dígitos"
                        />
                    </div>
                    <div className="edit-field">
                        <label>Teléfono</label>
                        <input
                            value={form.telefono}
                            onChange={e => soloNumeros(e, 'telefono')}
                            maxLength={9}
                            placeholder="Ej: 912999028"
                        />
                    </div>
                    <div className="edit-field edit-field-full">
                        <label>Rol</label>
                        <select
                            value={form.role}
                            onChange={e => setForm({...form, role: e.target.value})}
                            className="edit-select"
                        >
                            <option value="user">User</option>
                            <option value="adminlocal">Admin Local</option>
                            <option value="superadmin">SuperAdmin</option>
                        </select>
                    </div>
                </div>
                <div className="edit-botones">
                    <button className="confirm-btn-cancelar" onClick={onCancelar}>Cancelar</button>
                    <button className="edit-btn-guardar" onClick={handleGuardar}>
                        Guardar cambios
                    </button>
                </div>
            </div>
        </div>
    );
}

export default function ReportPanel() {
    const role = getRole();
    const currentUser = getUser();
    const [users, setUsers] = useState([]);
    const [loading, setLoading] = useState(true);
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [modalCamaras, setModalCamaras] = useState(false);
    const [modalSensores, setModalSensores] = useState(false);
    const [usuarioAEliminar, setUsuarioAEliminar] = useState(null);
    const [usuarioAEditar, setUsuarioAEditar] = useState(null);
    const [pendingChanges, setPendingChanges] = useState({});
    const [paginaActual, setPaginaActual] = useState(1);
    const ITEMS_POR_PAGINA = 5;

    useEffect(() => { fetchReportData(); }, []);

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

    const todasLasSecciones = [
        { key: 'viviendas', lista: viviendasIndependientes, label: 'Viviendas Independientes', color: 'green', icon: '🏠' },
        { key: 'admins', lista: adminLocales, label: 'Administradores Locales', color: 'orange', icon: '🔒' },
        { key: 'complejos', lista: residentesComplejo, label: 'Residentes en Complejos', color: 'purple', icon: '👥' },
        { key: 'analistas', lista: analistas, label: 'Analistas', color: 'blue', icon: '📊' },
    ].filter(s => s.lista.length > 0);

    const todosLosUsers = todasLasSecciones.flatMap(s => s.lista);
    const totalPaginas = Math.max(1, Math.ceil(todosLosUsers.length / ITEMS_POR_PAGINA));
    const inicio = (paginaActual - 1) * ITEMS_POR_PAGINA;
    const usersPagina = todosLosUsers.slice(inicio, inicio + ITEMS_POR_PAGINA);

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
        } catch (error) {
            alert("Error al actualizar el rol.");
        }
    };

    const handleDeleteUser = async () => {
        try {
            await API.delete(`/auth/profile/delete/${usuarioAEliminar._id}`);
            setUsuarioAEliminar(null);
            fetchReportData();
        } catch (error) {
            alert("No tienes permisos o hubo un error al eliminar.");
        }
    };

    const handleEditarUsuario = async (datosNuevos, onExito) => {
        try {
            await API.put(`/auth/profile/update/${usuarioAEditar._id}`, datosNuevos);
            fetchReportData();
            if (onExito) onExito();
        } catch (error) {
            alert("Error al actualizar el usuario.");
        }
    };

    if (loading) return <div className="reporte-loading">Cargando reporte...</div>;

    const renderTabla = (lista) => lista.map(u => {
        if (!usersPagina.find(p => p._id === u._id)) return null;
        const isChanged = pendingChanges[u._id] !== undefined;
        const currentDisplayRole = isChanged ? pendingChanges[u._id] : u.role;
        return (
            <tr key={u._id} className={isChanged ? 'row-pending' : ''}>
                <td>
                    <strong className="user-nombre">{u.nombre} {u.apellido}</strong>
                    <br />
                    <small className="user-dni">{u.dni}</small>
                </td>
                <td className="user-email">{u.email}</td>
                <td>
                    {role === "superadmin" ? (
                        <div className="role-select-wrapper">
                            <select
                                value={currentDisplayRole}
                                onChange={(e) => handleLocalRoleChange(u._id, e.target.value)}
                                className={`role-select ${isChanged ? 'changed' : ''} role-${currentDisplayRole}`}
                                onBlur={() => isChanged && handleSaveRole(u._id)}
                            >
                                <option value="user">User</option>
                                <option value="adminlocal">Admin Local</option>
                                <option value="superadmin">SuperAdmin</option>
                            </select>
                        </div>
                    ) : (
                        <span className={`badge-role role-${u.role}`}>{u.role}</span>
                    )}
                </td>
                <td className="user-location">{u.vivienda?.location_id || 'GLOBAL'}</td>
                {role === "superadmin" && (
                    <td className="acciones-cell">
                        <button className="btn-edit-icon" title="Editar" onClick={() => setUsuarioAEditar(u)}>
                            <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24"
                                fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/>
                                <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>
                            </svg>
                        </button>
                        <button className="btn-delete-icon" title="Eliminar" onClick={() => setUsuarioAEliminar(u)}>
                            <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24"
                                fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                <polyline points="3 6 5 6 21 6"/>
                                <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/>
                                <path d="M10 11v6M14 11v6"/>
                                <path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/>
                            </svg>
                        </button>
                    </td>
                )}
            </tr>
        );
    });

    return (
        <div className="reporte-container">
            <div className="reporte-header">
                <h1 className="reporte-titulo">Reportes</h1>
                <div className="reporte-divider"></div>
                <div className="reporte-toolbar">
                    <div className="reporte-toolbar-left">
                        <button className="btn-tab morado" onClick={() => setModalCamaras(true)}>Cámaras</button>
                        <button className="btn-tab morado" onClick={() => setModalSensores(true)}>Sensores</button>
                    </div>
                    <div className="reporte-toolbar-right">
                        {role === "superadmin" && (
                            <button className="btn-agregar-admin" onClick={() => setIsModalOpen(true)}>
                                Agregar Admin Local
                            </button>
                        )}
                    </div>
                </div>
            </div>

            <div className="reporte-secciones">
                {todasLasSecciones.map(seccion => {
                    const usuariosVisibles = seccion.lista.filter(u => usersPagina.find(p => p._id === u._id));
                    if (usuariosVisibles.length === 0) return null;
                    return (
                        <div key={seccion.key} className={`seccion-card borde-${seccion.color}`}>
                            <div className={`seccion-titulo bg-${seccion.color}`}>
                                <span>{seccion.icon} {seccion.label}</span>
                                <span className={`seccion-badge badge-${seccion.color}`}>{seccion.lista.length}</span>
                            </div>
                            <table className="reporte-table">
                                <thead>
                                    <tr>
                                        <th>RESIDENTE / STAFF</th>
                                        <th>EMAIL CORPORATIVO</th>
                                        <th>PRIVILEGIOS</th>
                                        <th>ID UBICACIÓN</th>
                                        {role === "superadmin" && <th>ACCIONES</th>}
                                    </tr>
                                </thead>
                                <tbody>
                                    {renderTabla(seccion.lista)}
                                </tbody>
                            </table>
                        </div>
                    );
                })}
            </div>

            {todosLosUsers.length > ITEMS_POR_PAGINA && (
                <div className="reporte-paginacion">
                    <button className="pag-btn" onClick={() => setPaginaActual(p => Math.max(1, p - 1))} disabled={paginaActual === 1}>
                        <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24"
                            fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <polyline points="15 18 9 12 15 6"/>
                        </svg>
                    </button>
                    <span className="pag-info">{paginaActual} / {totalPaginas}</span>
                    <button className="pag-btn" onClick={() => setPaginaActual(p => Math.min(totalPaginas, p + 1))} disabled={paginaActual === totalPaginas}>
                        <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24"
                            fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <polyline points="9 18 15 12 9 6"/>
                        </svg>
                    </button>
                </div>
            )}

            <ModalEditarUsuario
                usuario={usuarioAEditar}
                onGuardar={handleEditarUsuario}
                onCancelar={() => setUsuarioAEditar(null)}
            />
            <ModalConfirmarEliminar
                usuario={usuarioAEliminar}
                onConfirmar={handleDeleteUser}
                onCancelar={() => setUsuarioAEliminar(null)}
            />
            <ModalSensores isOpen={modalSensores} onClose={() => setModalSensores(false)} />
            <ModalCamaras isOpen={modalCamaras} onClose={() => setModalCamaras(false)} />
            <ModalAddUser
                isOpen={isModalOpen}
                onClose={() => setIsModalOpen(false)}
                onSuccess={fetchReportData}
            />
        </div>
    );
}