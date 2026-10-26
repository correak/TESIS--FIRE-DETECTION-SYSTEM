import { useState, useEffect } from "react";
import { FaSave, FaUserPlus, FaUsers, FaTrashAlt } from "react-icons/fa";
import { BiSolidWebcam } from "react-icons/bi";
import { MdSensors } from "react-icons/md";
import { FiEdit2 } from "react-icons/fi";
import API from "../services/api_fire";
import { getRole, getUser } from "../utils/auth";
import ModalAddUser from "../components/modal/ModalAddUser";
import ModalDeleteUser from "../components/modal/ModalDeleteUser";
import ModalMessage from "../components/modal/ModalMessage";
import ModalEditUser from "../components/modal/ModalEditUser";
import reportIcon from "../assets/images/report.png";
import { useToastGlobal } from "../components/ui/ToastContext";
import "../styles/report.css";

const SECTION_COLORS = {
    blue: "#38bdf8",
    orange: "#f7108f",
    purple: "#a78bfa",
    green: "#22c55e",
};

const ROL_LABELS = {
    user: "User",
    adminlocal: "Admin Local",
    analista: "Analista",
    superadmin: "SuperAdmin",
};

// Extrae el número/identificador de departamento de un location_id compuesto
// ("LIMA-01-402" -> "402"). Si no es compuesto (vivienda independiente), devuelve null.
function extraerDepto(locId) {
    if (!locId) return null;
    const dashIndex = locId.lastIndexOf("-");
    if (dashIndex <= 0) return null;
    return locId.slice(dashIndex + 1);
}

// Extrae el "edificio" base de un location_id compuesto ("LIMA-01-402" -> "LIMA-01").
// Si no es compuesto, se considera vivienda independiente.
function extraerEdificio(locId) {
    if (!locId) return "Independiente";
    const dashIndex = locId.lastIndexOf("-");
    return dashIndex > 0 ? locId.slice(0, dashIndex) : "Independiente";
}

// Valor de departamento usado tanto en la tabla como en el filtro:
// el número si el location_id es compuesto; si no, el location_id completo.
function valorDepto(locId) {
    return extraerDepto(locId) || locId || "";
}

// Filtra una lista de usuarios para que un adminlocal solo vea los de su propio
// edificio (match exacto o compuesto "BASE-NUMERO"). Superadmin ve todo sin filtrar.
function filtrarPorUbicacionAdmin(lista, role, currentUser) {
    if (role === "superadmin") return lista;
    const adminLocId = String(currentUser.vivienda?.location_id || "");
    if (!adminLocId) return [];
    return lista.filter((u) => {
        const userLocId = String(u.vivienda?.location_id || "");
        return userLocId === adminLocId || userLocId.startsWith(`${adminLocId}-`);
    });
}

/* ── KPI del banner: número + icono, etiqueta debajo ── */
function BannerKPI({ icon: Icon, valor, label, color }) {
    return (
        <div className="rp-banner-stat">
            <div className="rp-banner-kpi-row">
                <span className="rp-banner-num" style={{ color }}>{valor}</span>
                <Icon size={20} color={color} />
            </div>
            <p className="rp-banner-lbl">{label}</p>
        </div>
    );
}

/* ── Footer de la tabla con selector de filas y paginación ── */
function Paginador({ page, pages, total, rowsPerPage, onPageChange, onRowsPerPageChange, opciones = [10, 20, 30, 40] }) {
    return (
        <div className="rp-table-footer">
            <div className="rp-footer-left">
                <span>Mostrar:</span>
                <select value={rowsPerPage} onChange={e => onRowsPerPageChange(Number(e.target.value))}>
                    {opciones.map(n => <option key={n} value={n}>{n}</option>)}
                </select>
                <span>registros por página</span>
                <span className="rp-footer-total">· {total} registro{total !== 1 ? "s" : ""}</span>
            </div>
            <div className="rp-pagination-buttons">
                <button disabled={page <= 1} onClick={() => onPageChange(Math.max(1, page - 1))}>
                    Anterior
                </button>
                <span>Página {page} de {pages}</span>
                <button disabled={page >= pages} onClick={() => onPageChange(Math.min(pages, page + 1))}>
                    Siguiente
                </button>
            </div>
        </div>
    );
}

function EmptyRow({ colSpan }) {
    return (
        <tr className="rp-tabla-empty">
            <td colSpan={colSpan}>Sin resultados para estos filtros</td>
        </tr>
    );
}

export default function ReportPanel() {
    const role = getRole();
    const currentUser = getUser();
    const [users, setUsers] = useState([]);
    const [camaras, setCamaras] = useState([]);
    const [dispositivos, setDispositivos] = useState([]);
    const [loading, setLoading] = useState(true);
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [pendingChanges, setPendingChanges] = useState({});
    const [tab, setTab] = useState("usuarios"); // usuarios | camaras | sensores
    const { showToast } = useToastGlobal();

    // Eliminación de usuario (modal de confirmación + modal de éxito)
    const [userToDelete, setUserToDelete] = useState(null); // { id, nombre }
    const [deleting, setDeleting] = useState(false);
    const [deleteSuccess, setDeleteSuccess] = useState({ open: false, description: "" });

    // Cambio de rol: pide confirmación antes de habilitar el botón Guardar
    const [roleChange, setRoleChange] = useState(null); // { userId, nombre, oldRole, newRole }

    // Edición de usuario (el formulario y el mensaje de éxito viven en ModalEditUser)
    const [editingUser, setEditingUser] = useState(null);

    // Filtros y paginación — Usuarios
    const [filtroRol, setFiltroRol] = useState("");
    const [filtroDepto, setFiltroDepto] = useState("");
    const [filtroBusquedaUsuario, setFiltroBusquedaUsuario] = useState("");
    const [pageUsuarios, setPageUsuarios] = useState(1);
    const [rowsPerPageUsuarios, setRowsPerPageUsuarios] = useState(10);

    // Filtros y paginación — Cámaras
    const [filtroTipoCamara, setFiltroTipoCamara] = useState("");
    const [filtroEstadoCamara, setFiltroEstadoCamara] = useState("");
    const [filtroEdificioCamara, setFiltroEdificioCamara] = useState("");
    const [pageCamaras, setPageCamaras] = useState(1);
    const [rowsPerPageCamaras, setRowsPerPageCamaras] = useState(10);

    // Filtros y paginación — Dispositivos
    const [filtroTipoDispositivo, setFiltroTipoDispositivo] = useState("");
    const [filtroEdificioDispositivo, setFiltroEdificioDispositivo] = useState("");
    const [pageDispositivos, setPageDispositivos] = useState(1);
    const [rowsPerPageDispositivos, setRowsPerPageDispositivos] = useState(10);

    useEffect(() => {
        fetchReportData();
    }, []);
    useEffect(() => { setPageUsuarios(1); }, [filtroRol, filtroDepto, filtroBusquedaUsuario]);
    useEffect(() => { setPageCamaras(1); }, [filtroTipoCamara, filtroEstadoCamara, filtroEdificioCamara]);
    useEffect(() => { setPageDispositivos(1); }, [filtroTipoDispositivo, filtroEdificioDispositivo]);

    const fetchReportData = async () => {
        try {
            const [usersRes, camarasRes, dispositivosRes] = await Promise.all([
                API.get("/auth/users/reportes"),
                API.get("/auth/camaras/reportes").catch(() => ({ data: [] })),
                API.get("/auth/dispositivos/reportes").catch(() => ({ data: [] })),
            ]);
            const filteredUsers = usersRes.data.filter(u => u._id !== currentUser._id);
            setUsers(filteredUsers);
            setCamaras(camarasRes.data);
            setDispositivos(dispositivosRes.data);
            setLoading(false);
            setPendingChanges({});
        } catch (error) {
            console.error("Error al obtener reportes:", error);
            setLoading(false);
        }
    };

    const analistas = role === "superadmin" ? users.filter(u => u.role === "analista") : [];
    const adminLocales = role === "superadmin" ? users.filter(u => u.role === "adminlocal") : [];

    const residentesComplejo = filtrarPorUbicacionAdmin(
        users.filter(u => u.role === "user" && u.vivienda?.tipo === "complejo"),
        role,
        currentUser
    );

    // Antes esto solo se mostraba para superadmin; el adminlocal nunca veía sus propias
    // viviendas independientes, lo que hacía que residentes tipo "casa" desaparecieran
    // de la vista (aunque sí estaban en el total del badge).
    const viviendasIndependientes = filtrarPorUbicacionAdmin(
        users.filter(u => u.role === "user" && u.vivienda?.tipo === "casa"),
        role,
        currentUser
    );

    // ── USUARIOS: lista plana con su grupo, filtrada y paginada ──
    const usuariosConGrupo = [
        ...analistas.map(u => ({ ...u, __grupo: "Analista", __grupoColor: SECTION_COLORS.blue })),
        ...adminLocales.map(u => ({ ...u, __grupo: "Admin Local", __grupoColor: SECTION_COLORS.orange })),
        ...residentesComplejo.map(u => ({ ...u, __grupo: "Residente Complejo", __grupoColor: SECTION_COLORS.purple })),
        ...viviendasIndependientes.map(u => ({ ...u, __grupo: "Vivienda Independiente", __grupoColor: SECTION_COLORS.green })),
    ];

    // Departamentos únicos que ve este admin (para llenar el select del filtro)
    const departamentosUsuarios = [
        ...new Set(
            usuariosConGrupo
                .map(u => valorDepto(u.vivienda?.location_id))
                .filter(Boolean)
        ),
    ].sort((a, b) => String(a).localeCompare(String(b), undefined, { numeric: true }));

    const usuariosFiltrados = usuariosConGrupo.filter(u => {
        if (filtroRol && u.role !== filtroRol) return false;
        if (filtroDepto && valorDepto(u.vivienda?.location_id) !== filtroDepto) return false;
        if (filtroBusquedaUsuario) {
            const q = filtroBusquedaUsuario.toLowerCase();
            const nombre = `${u.nombre || ""} ${u.apellido || ""}`.toLowerCase();
            const email = (u.email || "").toLowerCase();
            if (!nombre.includes(q) && !email.includes(q)) return false;
        }
        return true;
    });

    const totalUsuarios = usuariosFiltrados.length;
    const pagesUsuarios = Math.ceil(totalUsuarios / rowsPerPageUsuarios) || 1;
    const usuariosPaginados = usuariosFiltrados.slice(
        (pageUsuarios - 1) * rowsPerPageUsuarios,
        (pageUsuarios - 1) * rowsPerPageUsuarios + rowsPerPageUsuarios
    );

    // ── CÁMARAS: lista plana con edificio, filtrada y paginada ──
    const camarasConEdificio = camaras.map(c => ({ ...c, __edificio: extraerEdificio(c.location_id) }));
    const edificiosCamaras = [...new Set(camarasConEdificio.map(c => c.__edificio))].sort();

    const camarasFiltradas = camarasConEdificio.filter(c => {
        if (filtroTipoCamara && c.tipo !== filtroTipoCamara) return false;
        if (filtroEstadoCamara && String(c.activa) !== filtroEstadoCamara) return false;
        if (filtroEdificioCamara && c.__edificio !== filtroEdificioCamara) return false;
        return true;
    });

    const totalCamaras = camarasFiltradas.length;
    const pagesCamaras = Math.ceil(totalCamaras / rowsPerPageCamaras) || 1;
    const camarasPaginadas = camarasFiltradas.slice(
        (pageCamaras - 1) * rowsPerPageCamaras,
        (pageCamaras - 1) * rowsPerPageCamaras + rowsPerPageCamaras
    );

    // ── DISPOSITIVOS: lista plana con edificio, filtrada y paginada ──
    const dispositivosConEdificio = dispositivos.map(d => ({ ...d, __edificio: extraerEdificio(d.location_id) }));
    const edificiosDispositivos = [...new Set(dispositivosConEdificio.map(d => d.__edificio))].sort();

    const dispositivosFiltrados = dispositivosConEdificio.filter(d => {
        if (filtroTipoDispositivo && d.tipo !== filtroTipoDispositivo) return false;
        if (filtroEdificioDispositivo && d.__edificio !== filtroEdificioDispositivo) return false;
        return true;
    });

    const totalDispositivos = dispositivosFiltrados.length;
    const pagesDispositivos = Math.ceil(totalDispositivos / rowsPerPageDispositivos) || 1;
    const dispositivosPaginados = dispositivosFiltrados.slice(
        (pageDispositivos - 1) * rowsPerPageDispositivos,
        (pageDispositivos - 1) * rowsPerPageDispositivos + rowsPerPageDispositivos
    );

    // Al elegir otro rol NO se aplica todavía: primero se pide confirmación.
    const handleLocalRoleChange = (userId, newRole) => {
        const u = users.find(x => x._id === userId);
        if (!u) return;

        // Si vuelve a su rol original, simplemente se descarta el cambio pendiente
        if (newRole === u.role) {
            setPendingChanges(prev => {
                const next = { ...prev };
                delete next[userId];
                return next;
            });
            return;
        }

        const actual = pendingChanges[userId] ?? u.role;
        if (newRole === actual) return;

        setRoleChange({
            userId,
            nombre: `${u.nombre || ""} ${u.apellido || ""}`.trim(),
            oldRole: u.role,
            newRole,
        });
    };

    // "Sí": recién aquí queda pendiente y se habilita el botón Guardar
    const confirmRoleChange = () => {
        if (!roleChange) return;
        setPendingChanges(prev => ({ ...prev, [roleChange.userId]: roleChange.newRole }));
        setRoleChange(null);
    };

    // "No": el select queda como estaba
    const cancelRoleChange = () => setRoleChange(null);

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

    // Abre el modal de confirmación (ModalDeleteUser)
    const handleDeleteUser = (userId, userName) => {
        if (!userId) {
            showToast("Error", "No se encontró el ID del usuario", "error");
            return;
        }
        setUserToDelete({ id: userId, nombre: userName });
    };

    // Ejecuta el borrado real al confirmar en el modal
    const confirmDeleteUser = async () => {
        if (!userToDelete) return;
        setDeleting(true);
        try {
            await API.delete(`/auth/profile/delete/${userToDelete.id}`);
            // Quitamos al usuario de la lista al instante y luego recargamos desde el servidor
            setUsers(prev => prev.filter(u => u._id !== userToDelete.id));
            setDeleteSuccess({
                open: true,
                description: `${userToDelete.nombre} fue eliminado con éxito`,
            });
            setUserToDelete(null);
            fetchReportData();
        } catch (error) {
            // Mostramos el motivo real que devuelve el backend para poder diagnosticar
            const status = error?.response?.status;
            const detalle = error?.response?.data?.detail
                || error?.response?.data?.message
                || error?.message
                || "Error desconocido";
            console.error("Error al eliminar usuario:", status, error?.response?.data || error);
            setUserToDelete(null);
            showToast("No se pudo eliminar", status ? `(${status}) ${detalle}` : detalle, "error");
        } finally {
            setDeleting(false);
        }
    };

    const handleOpenEdit = (u) => setEditingUser(u);

    const handleCloseEdit = () => setEditingUser(null);

    // Hace el PUT; si falla, lanza el error para que ModalEditUser lo muestre
    const handleSaveEdit = async (payload) => {
        await API.put(`/auth/profile/update/${editingUser._id}`, payload);
        // La contraseña nunca se guarda en el estado del front
        const { password, ...visibles } = payload;
        setUsers(prev => prev.map(u => u._id === editingUser._id ? { ...u, ...visibles } : u));
    };

    const renderUserTable = (userList) => {
        const cols = ["Residente", "Grupo", "Email corporativo", "Privilegios", "N° Departamento"];
        if (role === "superadmin") cols.push("Acciones");

        return (
            <div className="rp-tabla-wrap">
                <table className="rp-tabla">
                    <thead>
                        <tr>{cols.map(h => <th key={h}>{h}</th>)}</tr>
                    </thead>
                    <tbody>
                        {userList.length === 0 ? (
                            <EmptyRow colSpan={cols.length} />
                        ) : userList.map(u => {
                            const isChanged = pendingChanges[u._id] !== undefined;
                            const currentDisplayRole = isChanged ? pendingChanges[u._id] : u.role;
                            return (
                                <tr key={u._id} className={isChanged ? "rp-row-changed" : ""}>
                                    <td>
                                        <p className="rp-cell-main">{u.nombre} {u.apellido}</p>
                                        <p className="rp-cell-sub">{u.dni}</p>
                                    </td>
                                    <td>
                                        <span
                                            className="rp-badge"
                                            style={{ background: `${u.__grupoColor}22`, color: u.__grupoColor }}
                                        >
                                            {u.__grupo}
                                        </span>
                                    </td>
                                    <td className="rp-cell-muted">{u.email}</td>
                                    <td>
                                        {role === "superadmin" ? (
                                            <select
                                                className={`rp-select-inline ${isChanged ? "changed" : ""}`}
                                                value={currentDisplayRole}
                                                onChange={(e) => handleLocalRoleChange(u._id, e.target.value)}
                                            >
                                                <option value="user">User</option>
                                                <option value="adminlocal">Admin Local</option>
                                                <option value="analista">Analista</option>
                                                <option value="superadmin">SuperAdmin</option>
                                            </select>
                                        ) : (
                                            <span className="rp-badge role">{u.role}</span>
                                        )}
                                    </td>
                                    <td>
                                        <code className="rp-code">
                                            {extraerDepto(u.vivienda?.location_id) || u.vivienda?.location_id || "GLOBAL"}
                                        </code>
                                    </td>
                                    {role === "superadmin" && (
                                        <td>
                                            <div className="rp-actions">
                                                <button
                                                    className="rp-icon-btn edit"
                                                    onClick={() => handleOpenEdit(u)}
                                                    title="Editar usuario"
                                                >
                                                    <FiEdit2 size={13} />
                                                </button>
                                                <button
                                                    className="rp-icon-btn save"
                                                    onClick={() => handleSaveRole(u._id)}
                                                    disabled={!isChanged}
                                                    title="Guardar cambio de rol"
                                                >
                                                    <FaSave size={13} />
                                                </button>
                                                <button
                                                    className="rp-icon-btn delete"
                                                    onClick={() => handleDeleteUser(u._id, u.nombre)}
                                                    title="Eliminar usuario"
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
    };

    const renderCamarasTable = (lista) => (
        <div className="rp-tabla-wrap">
            <table className="rp-tabla">
                <thead>
                    <tr>
                        {["Nombre", "Edificio", "Tipo", "Ubicación", "N° Departamento", "Filtro térmico", "Estado"].map(h => (
                            <th key={h}>{h}</th>
                        ))}
                    </tr>
                </thead>
                <tbody>
                    {lista.length === 0 ? (
                        <EmptyRow colSpan={7} />
                    ) : lista.map(c => (
                        <tr key={c._id}>
                            <td className="rp-cell-name">{c.nombre}</td>
                            <td className="rp-cell-muted">{c.__edificio}</td>
                            <td>
                                <span className={`rp-badge ${c.tipo === "rgb" ? "rgb" : "thermal"}`}>
                                    {String(c.tipo || "").toUpperCase()}
                                </span>
                            </td>
                            <td className="rp-cell-muted">{c.ubicacion || "—"}</td>
                            <td>
                                <code className="rp-code">
                                    {extraerDepto(c.location_id) || c.location_id || "—"}
                                </code>
                            </td>
                            <td className="rp-cell-muted">{c.filtro_termico ? "Sí" : "No"}</td>
                            <td>
                                <span className={`rp-badge ${c.activa ? "ok" : "off"}`}>
                                    {c.activa ? "Activa" : "Inactiva"}
                                </span>
                            </td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );

    const renderDispositivosTable = (lista) => (
        <div className="rp-tabla-wrap">
            <table className="rp-tabla">
                <thead>
                    <tr>
                        {["Nombre", "Edificio", "Tipo dispositivo", "Ubicación física", "N° Departamento", "Sensores instalados", "MAC"].map(h => (
                            <th key={h}>{h}</th>
                        ))}
                    </tr>
                </thead>
                <tbody>
                    {lista.length === 0 ? (
                        <EmptyRow colSpan={7} />
                    ) : lista.map(d => (
                        <tr key={d._id}>
                            <td className="rp-cell-name">{d.nombre}</td>
                            <td className="rp-cell-muted">{d.__edificio}</td>
                            <td>
                                <span className="rp-badge device">{String(d.tipo || "").toUpperCase()}</span>
                            </td>
                            <td className="rp-cell-muted">{d.ubicacion_fisica || "—"}</td>
                            <td>
                                <code className="rp-code">
                                    {extraerDepto(d.location_id) || d.location_id || "—"}
                                </code>
                            </td>
                            <td className="rp-cell-muted">
                                {Array.isArray(d.sensores) && d.sensores.length > 0 ? d.sensores.join(", ") : "—"}
                            </td>
                            <td className="rp-mono">{d.mac_address || "—"}</td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );

    if (loading) {
        return (
            <div className="rp-page rp-loading">
                Cargando reporte de red...
            </div>
        );
    }

    // Pestañas sin iconos
    const TABS = [
        { id: "usuarios", label: "Usuarios" },
        { id: "camaras", label: "Cámaras" },
        { id: "sensores", label: "Dispositivos Edge" },
    ];

    const rolLabel = role === "superadmin" ? "Super Admin" : role === "adminlocal" ? "Admin Local" : role;

    return (
        <div className="rp-page">
            {/* ── Banner (mismo estilo que Mapa / Risk / Alertas) ── */}
            <div className="rp-banner">
                <div className="rp-banner-bg" style={{ backgroundImage: `url(${reportIcon})` }} />
                <div className="rp-banner-overlay" />

                <div className="rp-banner-main">
                    <div className="rp-banner-avatar">
                        <img src={reportIcon} alt="Reportes" />
                    </div>
                    <div>
                        <h2 className="rp-banner-title">Reportes de inventario</h2>
                        <p className="rp-banner-sub">
                            Acceso de gestión para: <strong>{currentUser.nombre}</strong>
                        </p>
                        <span className="rp-banner-badge">{rolLabel}</span>
                    </div>
                </div>

                <div className="rp-banner-stats">
                    <BannerKPI icon={FaUsers} valor={users.length} label="Usuarios" color="#c084fc" />
                    <div className="rp-banner-sep" />
                    <BannerKPI icon={BiSolidWebcam} valor={camaras.length} label="Cámaras" color="#38bdf8" />
                    <div className="rp-banner-sep" />
                    <BannerKPI icon={MdSensors} valor={dispositivos.length} label="Dispositivos" color="#f97316" />

                    {role === "superadmin" && tab === "usuarios" && (
                        <div className="rp-banner-action">
                            <button className="rp-btn-primary" onClick={() => setIsModalOpen(true)}>
                                <FaUserPlus size={13} /> Registrar staff
                            </button>
                        </div>
                    )}
                </div>
            </div>

            {/* ── Pestañas ── */}
            <div className="rp-tabs">
                {TABS.map(t => (
                    <button
                        key={t.id}
                        className={`rp-tab ${tab === t.id ? "active" : ""}`}
                        onClick={() => setTab(t.id)}
                    >
                        {t.label}
                    </button>
                ))}
            </div>

            {/* ── USUARIOS ── */}
            {tab === "usuarios" && (
                <>
                    <div className="rp-filter-bar">
                        {role === "superadmin" ? (
                            <div className="rp-field">
                                <label>Rol</label>
                                <select className="rp-input" value={filtroRol} onChange={e => setFiltroRol(e.target.value)}>
                                    <option value="">Todos los roles</option>
                                    <option value="user">User</option>
                                    <option value="adminlocal">Admin Local</option>
                                    <option value="superadmin">SuperAdmin</option>
                                </select>
                            </div>
                        ) : (
                            <div className="rp-field">
                                <label>N° Departamento</label>
                                <select className="rp-input" value={filtroDepto} onChange={e => setFiltroDepto(e.target.value)}>
                                    <option value="">Todos los departamentos</option>
                                    {departamentosUsuarios.map(d => <option key={d} value={d}>{d}</option>)}
                                </select>
                            </div>
                        )}
                        <div className="rp-field">
                            <label>Buscar</label>
                            <input
                                className="rp-input"
                                type="text"
                                placeholder="Nombre o email..."
                                value={filtroBusquedaUsuario}
                                onChange={e => setFiltroBusquedaUsuario(e.target.value)}
                            />
                        </div>
                        <button
                            className="rp-btn-primary"
                            onClick={() => { setFiltroRol(""); setFiltroDepto(""); setFiltroBusquedaUsuario(""); }}
                        >
                            Limpiar filtros
                        </button>
                    </div>

                    <div className="rp-tabla-card">
                        {renderUserTable(usuariosPaginados)}
                        <Paginador
                            page={pageUsuarios} pages={pagesUsuarios} total={totalUsuarios}
                            rowsPerPage={rowsPerPageUsuarios}
                            onPageChange={setPageUsuarios}
                            onRowsPerPageChange={n => { setRowsPerPageUsuarios(n); setPageUsuarios(1); }}
                        />
                    </div>
                </>
            )}

            {/* ── CÁMARAS ── */}
            {tab === "camaras" && (
                <>
                    <div className="rp-filter-bar">
                        <div className="rp-field">
                            <label>Edificio</label>
                            <select className="rp-input" value={filtroEdificioCamara} onChange={e => setFiltroEdificioCamara(e.target.value)}>
                                <option value="">Todos los edificios</option>
                                {edificiosCamaras.map(e => <option key={e} value={e}>{e}</option>)}
                            </select>
                        </div>
                        <div className="rp-field">
                            <label>Tipo</label>
                            <select className="rp-input" value={filtroTipoCamara} onChange={e => setFiltroTipoCamara(e.target.value)}>
                                <option value="">Todos los tipos</option>
                                <option value="rgb">RGB</option>
                                <option value="thermal">Térmica</option>
                            </select>
                        </div>
                        <div className="rp-field">
                            <label>Estado</label>
                            <select className="rp-input" value={filtroEstadoCamara} onChange={e => setFiltroEstadoCamara(e.target.value)}>
                                <option value="">Todos los estados</option>
                                <option value="true">Activa</option>
                                <option value="false">Inactiva</option>
                            </select>
                        </div>
                        <button
                            className="rp-btn-primary"
                            onClick={() => { setFiltroTipoCamara(""); setFiltroEstadoCamara(""); setFiltroEdificioCamara(""); }}
                        >
                            Limpiar filtros
                        </button>
                    </div>

                    <div className="rp-tabla-card">
                        {renderCamarasTable(camarasPaginadas)}
                        <Paginador
                            page={pageCamaras} pages={pagesCamaras} total={totalCamaras}
                            rowsPerPage={rowsPerPageCamaras}
                            onPageChange={setPageCamaras}
                            onRowsPerPageChange={n => { setRowsPerPageCamaras(n); setPageCamaras(1); }}
                        />
                    </div>
                </>
            )}

            {/* ── DISPOSITIVOS ── */}
            {tab === "sensores" && (
                <>
                    <div className="rp-filter-bar">
                        <div className="rp-field">
                            <label>Edificio</label>
                            <select className="rp-input" value={filtroEdificioDispositivo} onChange={e => setFiltroEdificioDispositivo(e.target.value)}>
                                <option value="">Todos los edificios</option>
                                {edificiosDispositivos.map(e => <option key={e} value={e}>{e}</option>)}
                            </select>
                        </div>
                        <div className="rp-field">
                            <label>Tipo</label>
                            <input
                                className="rp-input"
                                type="text"
                                placeholder="Tipo de dispositivo..."
                                value={filtroTipoDispositivo}
                                onChange={e => setFiltroTipoDispositivo(e.target.value)}
                            />
                        </div>
                        <button
                            className="rp-btn-primary"
                            onClick={() => { setFiltroTipoDispositivo(""); setFiltroEdificioDispositivo(""); }}
                        >
                            Limpiar filtros
                        </button>
                    </div>

                    <div className="rp-tabla-card">
                        {renderDispositivosTable(dispositivosPaginados)}
                        <Paginador
                            page={pageDispositivos} pages={pagesDispositivos} total={totalDispositivos}
                            rowsPerPage={rowsPerPageDispositivos}
                            onPageChange={setPageDispositivos}
                            onRowsPerPageChange={n => { setRowsPerPageDispositivos(n); setPageDispositivos(1); }}
                        />
                    </div>
                </>
            )}

            {/* Modal de edición de usuario */}
            {editingUser && (
                <ModalEditUser
                    user={editingUser}
                    onClose={handleCloseEdit}
                    onSave={handleSaveEdit}
                />
            )}

            {/* Modal de confirmación para cambiar el rol */}
            <ModalDeleteUser
                isOpen={!!roleChange}
                message={roleChange
                    ? `¿Estás seguro de cambiar el rol de ${roleChange.nombre} de ${ROL_LABELS[roleChange.oldRole] || roleChange.oldRole} a ${ROL_LABELS[roleChange.newRole] || roleChange.newRole}?`
                    : ""}
                confirmText="Sí, cambiar"
                cancelText="No"
                confirmColor="#9436f1"
                confirmHoverColor="#7c2ae8"
                onClose={cancelRoleChange}
                onDelete={confirmRoleChange}
            />

            {/* Modal de confirmación para eliminar usuario */}
            <ModalDeleteUser
                isOpen={!!userToDelete}
                userName={userToDelete?.nombre}
                loading={deleting}
                onClose={() => !deleting && setUserToDelete(null)}
                onDelete={confirmDeleteUser}
            />

            {/* Modal de éxito tras eliminar */}
            <ModalMessage
                isOpen={deleteSuccess.open}
                title="Usuario eliminado"
                description={deleteSuccess.description}
                onClose={() => setDeleteSuccess({ open: false, description: "" })}
            />

            <ModalAddUser
                isOpen={isModalOpen}
                onClose={() => setIsModalOpen(false)}
                onSuccess={fetchReportData}
            />
        </div>
    );
}