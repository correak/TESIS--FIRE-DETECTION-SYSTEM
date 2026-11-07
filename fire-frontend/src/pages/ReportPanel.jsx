import { useState, useEffect } from "react";
import { FaSave, FaUserPlus, FaUsers, FaTrashAlt } from "react-icons/fa";
import { BiSolidWebcam } from "react-icons/bi";
import { MdSensors } from "react-icons/md";
import { FiEdit2, FiEye } from "react-icons/fi";
import API from "../services/api_fire";
import { getRole, getUser } from "../utils/auth";
import ModalDetalle from "../components/modal/ModalDetalle";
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
    superadmin: "SuperAdmin",
};

function extraerDepto(locId) {
    if (!locId) return null;
    const dashIndex = locId.lastIndexOf("-");
    if (dashIndex <= 0) return null;
    return locId.slice(dashIndex + 1);
}

function valorDepto(locId) {
    return extraerDepto(locId) || locId || "";
}

function valorEdificio(locId) {
    if (!locId) return "";
    const dashIndex = locId.lastIndexOf("-");
    return dashIndex > 0 ? locId.slice(0, dashIndex) : locId;
}

function normalizar(texto) {
    return String(texto || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}

function ordenar(valores) {
    return [...new Set(valores.filter(Boolean))]
        .sort((a, b) => String(a).localeCompare(String(b), undefined, { numeric: true }));
}

function departamentosUnicos(lista, getLocId) {
    return ordenar(lista.map(x => valorDepto(getLocId(x))));
}

function codigoEdificio(locId, codigosEdificio) {
    if (!locId) return "";
    let mejor = "";
    for (const codigo of codigosEdificio) {
        const coincide = locId === codigo || locId.startsWith(`${codigo}-`);
        if (coincide && codigo.length > mejor.length) mejor = codigo;
    }
    return mejor || valorEdificio(locId);
}

function detalleVivienda(usuario) {
    const v = usuario?.vivienda;
    if (!v) return "";
    const numero = String(v.numero_residencia || (usuario.role === "adminlocal" ? "Oficina Adm" : "")).trim();
    const etiquetaNumero = /^\d+$/.test(numero) ? `N° ${numero}` : numero;
    return [etiquetaNumero, v.direccion]
        .filter(x => x && String(x).trim())
        .join(" · ");
}

function comoOpciones(valores) {
    return valores.map(v => ({ value: v, label: v }));
}

function opcionesResidencia(lista, getLocId, edificioDe, nombreDeCodigo) {
    return ordenar(lista.map(x => edificioDe(getLocId(x))))
        .map(codigo => ({ value: codigo, label: nombreDeCodigo(codigo) }))
        .sort((a, b) => a.label.localeCompare(b.label, undefined, { numeric: true }));
}

function filtrarPorUbicacionAdmin(lista, role, currentUser) {
    if (role === "superadmin") return lista;
    const adminLocId = String(currentUser.vivienda?.location_id || "");
    if (!adminLocId) return [];
    return lista.filter((u) => {
        const userLocId = String(u.vivienda?.location_id || "");
        return userLocId === adminLocId || userLocId.startsWith(`${adminLocId}-`);
    });
}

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

function paginar(lista, page, rowsPerPage) {
    const total = lista.length;
    const pages = Math.ceil(total / rowsPerPage) || 1;
    const items = lista.slice((page - 1) * rowsPerPage, page * rowsPerPage);
    return { total, pages, items };
}

export default function ReportPanel() {
    const role = getRole();
    const currentUser = getUser();
    const esSuper = role === "superadmin";
    const { showToast } = useToastGlobal();

    const [users, setUsers] = useState([]);
    const [camaras, setCamaras] = useState([]);
    const [dispositivos, setDispositivos] = useState([]);
    const [loading, setLoading] = useState(true);
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [pendingChanges, setPendingChanges] = useState({});
    const [tab, setTab] = useState("usuarios");
    const [userToDelete, setUserToDelete] = useState(null);
    const [deleting, setDeleting] = useState(false);
    const [deleteSuccess, setDeleteSuccess] = useState({ open: false, description: "" });
    const [roleChange, setRoleChange] = useState(null);
    const [editingUser, setEditingUser] = useState(null);
    const [filtroRol, setFiltroRol] = useState("");
    const [filtroDepto, setFiltroDepto] = useState("");
    const [filtroEdificioUsuario, setFiltroEdificioUsuario] = useState("");
    const [filtroBusquedaUsuario, setFiltroBusquedaUsuario] = useState("");
    const [pageUsuarios, setPageUsuarios] = useState(1);
    const [rowsPerPageUsuarios, setRowsPerPageUsuarios] = useState(10);
    const [filtroTipoCamara, setFiltroTipoCamara] = useState("");
    const [filtroEstadoCamara, setFiltroEstadoCamara] = useState("");
    const [filtroEdificioCamara, setFiltroEdificioCamara] = useState("");
    const [pageCamaras, setPageCamaras] = useState(1);
    const [rowsPerPageCamaras, setRowsPerPageCamaras] = useState(10);
    const [detalle, setDetalle] = useState(null);
    const [filtroTipoDispositivo, setFiltroTipoDispositivo] = useState("");
    const [filtroEdificioDispositivo, setFiltroEdificioDispositivo] = useState("");
    const [pageDispositivos, setPageDispositivos] = useState(1);
    const [rowsPerPageDispositivos, setRowsPerPageDispositivos] = useState(10);

    useEffect(() => {
        fetchReportData();
    }, []);
    useEffect(() => { setPageUsuarios(1); }, [filtroRol, filtroDepto, filtroEdificioUsuario, filtroBusquedaUsuario]);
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
            const unicos = Array.from(new Map(filteredUsers.map(u => [u._id, u])).values());
            setUsers(unicos);
            setCamaras(camarasRes.data);
            setDispositivos(dispositivosRes.data);
            setLoading(false);
            setPendingChanges({});
        } catch (error) {
            console.error("Error al obtener reportes:", error);
            setLoading(false);
        }
    };

    const adminLocales = esSuper ? users.filter(u => u.role === "adminlocal") : [];

    const residentesComplejo = filtrarPorUbicacionAdmin(
        users.filter(u => u.role === "user" && u.vivienda?.tipo === "complejo"),
        role,
        currentUser
    );

    const viviendasIndependientes = filtrarPorUbicacionAdmin(
        users.filter(u => u.role === "user" && u.vivienda?.tipo === "casa"),
        role,
        currentUser
    );

    const usuariosConGrupo = [
        ...adminLocales.map(u => ({ ...u, __grupo: "Admin Local", __grupoColor: SECTION_COLORS.orange })),
        ...residentesComplejo.map(u => ({ ...u, __grupo: "Residente Complejo", __grupoColor: SECTION_COLORS.purple })),
        ...viviendasIndependientes.map(u => ({ ...u, __grupo: "Vivienda Independiente", __grupoColor: SECTION_COLORS.green })),
    ];

    const admins = [
        ...users.filter(u => u.role === "adminlocal"),
        ...(role === "adminlocal" ? [currentUser] : []),
    ];
    const codigosEdificio = [...new Set(
        admins.map(a => String(a.vivienda?.location_id || "")).filter(Boolean)
    )];
    const edificioDe = (locId) => codigoEdificio(String(locId || ""), codigosEdificio);

    const nombresResidencia = {};
    const registrarNombre = (codigo, nombre) => {
        const limpio = String(nombre || "").trim();
        if (codigo && limpio && !nombresResidencia[codigo]) nombresResidencia[codigo] = limpio;
    };
    admins.forEach(a => registrarNombre(String(a.vivienda?.location_id || ""), a.vivienda?.nombre_lugar));
    users.forEach(u => registrarNombre(edificioDe(u.vivienda?.location_id), u.vivienda?.nombre_lugar));
    const nombreDeCodigo = (codigo) => nombresResidencia[codigo] || codigo || "—";
    const residentePorLoc = {};
    const residentePorId = {};
    users.forEach(u => {
        if (u.role === "user") residentePorId[String(u._id)] = u;
    });
    users.forEach(u => {
        const loc = u.vivienda?.location_id;
        if (u.role === "user" && loc) residentePorLoc[String(loc)] = u;
    });

    const residenteDe = (item) =>
        residentePorId[String(item.user_id || "")] || residentePorLoc[String(item.location_id || "")];

    const nombreCompleto = (p) => `${p?.nombre || ""} ${p?.apellido || ""}`.trim();

    const camposResidente = (r) => [
        { label: "Nombre", value: r ? nombreCompleto(r) : "Sin residente" },
        { label: "DNI", value: r?.dni },
        { label: "Teléfono", value: r?.telefono },
    ];

    const detalleUsuario = (u) => ({
        titulo: nombreCompleto(u),
        subtitulo: "Detalle de usuario",
        icono: reportIcon,
        secciones: [
            {
                titulo: "Usuario",
                campos: [
                    { label: "Nombre", value: nombreCompleto(u) },
                    { label: "DNI", value: u.dni },
                    { label: "Teléfono", value: u.telefono },
                    { label: "Email corporativo", value: u.email, full: true },
                    { label: "Rol", value: ROL_LABELS[u.role] || u.role },
                    { label: "Grupo", value: u.__grupo },
                ],
            },
            {
                titulo: "Ubicación",
                campos: [
                    { label: "Residencia", value: u.vivienda?.location_id ? nombreDeCodigo(edificioDe(u.vivienda.location_id)) : "" },
                    { label: "Tipo de vivienda", value: u.vivienda?.tipo },
                    { label: "Código", value: u.vivienda?.location_id || "GLOBAL", mono: true },
                    { label: "Detalle", value: detalleVivienda(u), full: true },
                ],
            },
        ],
    });

    const detalleCamara = (c) => ({
        titulo: c.nombre,
        subtitulo: "Detalle de cámara",
        icono: reportIcon,
        secciones: [
            {
                titulo: "Cámara",
                campos: [
                    { label: "Nombre", value: c.nombre },
                    { label: "Tipo", value: String(c.tipo || "").toUpperCase() },
                    { label: "Estado", value: c.online ? "Activa" : "Inactiva", tone: c.online ? "ok" : "off" },
                    { label: "Ubicación", value: c.ubicacion },
                    { label: "Filtro térmico", value: c.filtro_termico ? "Sí" : "No" },
                    { label: "Código", value: c.location_id, mono: true },
                ],
            },
            { titulo: "Residente", campos: camposResidente(residenteDe(c)) },
            {
                titulo: "Residencia",
                campos: [{ label: "Residencia", value: c.__edificio, full: true }],
            },
        ],
    });

    const detalleDispositivo = (d) => ({
        titulo: d.nombre,
        subtitulo: "Detalle de dispositivo edge",
        icono: reportIcon,
        secciones: [
            {
                titulo: "Dispositivo",
                campos: [
                    { label: "Nombre", value: d.nombre },
                    { label: "Tipo", value: String(d.tipo || "").toUpperCase() },
                    { label: "Estado", value: d.online ? "Online" : "Offline", tone: d.online ? "ok" : "off" },
                    { label: "Ubicación física", value: d.ubicacion_fisica },
                    { label: "MAC", value: d.mac_address, mono: true },
                    { label: "Código", value: d.location_id, mono: true },
                    { label: "Sensores instalados", value: Array.isArray(d.sensores) ? d.sensores.join(", ") : "", full: true },
                ],
            },
            { titulo: "Residente", campos: camposResidente(residenteDe(d)) },
            {
                titulo: "Residencia",
                campos: [{ label: "Residencia", value: d.__edificio, full: true }],
            },
        ],
    });

    const celdasUbicacionResidente = (item, nombreResidencia) => {
        const locId = item.location_id;
        const r = residentePorId[String(item.user_id || "")]
            || residentePorLoc[String(locId || "")];
        const nombre = r ? `${r.nombre || ""} ${r.apellido || ""}`.trim() : "";

        const celdaResidente = (
            <td>
                {r ? (
                    <>
                        <p className="rp-cell-main">{nombre}</p>
                        {r.dni && <p className="rp-cell-sub">DNI {r.dni}</p>}
                    </>
                ) : (
                    <span className="rp-cell-muted">Sin residente</span>
                )}
            </td>
        );

        if (esSuper) {
            return (
                <>
                    <td>
                        <p className="rp-cell-main">{nombreResidencia || "—"}</p>
                        {r?.vivienda?.direccion && <p className="rp-cell-sub">{r.vivienda.direccion}</p>}
                    </td>
                    {celdaResidente}
                </>
            );
        }

        const depto = r?.vivienda?.numero_residencia
            || (extraerDepto(locId) || "").replace(/^DPTO[-_]?/i, "")
            || "—";
        return (
            <>
                <td className="rp-cell-main">Dpto. {depto}</td>
                {celdaResidente}
            </>
        );
    };

    const departamentosUsuarios = departamentosUnicos(usuariosConGrupo, u => u.vivienda?.location_id);
    const edificiosUsuarios = opcionesResidencia(usuariosConGrupo, u => u.vivienda?.location_id, edificioDe, nombreDeCodigo);

    const usuariosFiltrados = usuariosConGrupo.filter(u => {
        const locId = u.vivienda?.location_id;
        if (filtroRol && u.role !== filtroRol) return false;
        if (filtroDepto && valorDepto(locId) !== filtroDepto) return false;
        if (filtroEdificioUsuario && edificioDe(locId) !== filtroEdificioUsuario) return false;
        if (filtroBusquedaUsuario) {
            const q = normalizar(filtroBusquedaUsuario.trim());
            const nombre = normalizar(`${u.nombre || ""} ${u.apellido || ""}`);
            const email = normalizar(u.email);
            if (!nombre.includes(q) && !email.includes(q)) return false;
        }
        return true;
    });

    const { total: totalUsuarios, pages: pagesUsuarios, items: usuariosPaginados } =
        paginar(usuariosFiltrados, pageUsuarios, rowsPerPageUsuarios);

    const camarasConEdificio = camaras.map(c => ({
        ...c,
        __edificioCodigo: edificioDe(c.location_id),
        __edificio: nombreDeCodigo(edificioDe(c.location_id)),
    }));
    const departamentosCamaras = departamentosUnicos(camaras, c => c.location_id);
    const edificiosCamaras = opcionesResidencia(camaras, c => c.location_id, edificioDe, nombreDeCodigo);

    const camarasFiltradas = camarasConEdificio.filter(c => {
        if (filtroTipoCamara && c.tipo !== filtroTipoCamara) return false;
        if (filtroEstadoCamara && String(!!c.online) !== filtroEstadoCamara) return false;
        if (filtroEdificioCamara) {
            const valor = esSuper ? c.__edificioCodigo : valorDepto(c.location_id);
            if (valor !== filtroEdificioCamara) return false;
        }
        return true;
    });

    const { total: totalCamaras, pages: pagesCamaras, items: camarasPaginadas } =
        paginar(camarasFiltradas, pageCamaras, rowsPerPageCamaras);

    const dispositivosConEdificio = dispositivos.map(d => ({
        ...d,
        __edificioCodigo: edificioDe(d.location_id),
        __edificio: nombreDeCodigo(edificioDe(d.location_id)),
    }));
    const departamentosDispositivos = departamentosUnicos(dispositivos, d => d.location_id);
    const edificiosDispositivos = opcionesResidencia(dispositivos, d => d.location_id, edificioDe, nombreDeCodigo);

    const dispositivosFiltrados = dispositivosConEdificio.filter(d => {
        if (filtroTipoDispositivo) {
            const q = filtroTipoDispositivo.trim().toLowerCase();
            const enTipo = String(d.tipo || "").toLowerCase().includes(q);
            const enSensores = Array.isArray(d.sensores) &&
                d.sensores.some(s => String(s).toLowerCase().includes(q));
            if (!enTipo && !enSensores) return false;
        }
        if (filtroEdificioDispositivo) {
            const valor = esSuper ? d.__edificioCodigo : valorDepto(d.location_id);
            if (valor !== filtroEdificioDispositivo) return false;
        }
        return true;
    });

    const { total: totalDispositivos, pages: pagesDispositivos, items: dispositivosPaginados } =
        paginar(dispositivosFiltrados, pageDispositivos, rowsPerPageDispositivos);

    const handleLocalRoleChange = (userId, newRole) => {
        const u = users.find(x => x._id === userId);
        if (!u) return;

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

    const confirmRoleChange = () => {
        if (!roleChange) return;
        setPendingChanges(prev => ({ ...prev, [roleChange.userId]: roleChange.newRole }));
        setRoleChange(null);
    };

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

    const handleDeleteUser = (userId, userName) => {
        if (!userId) {
            showToast("Error", "No se encontró el ID del usuario", "error");
            return;
        }
        setUserToDelete({ id: userId, nombre: userName });
    };

    const confirmDeleteUser = async () => {
        if (!userToDelete) return;
        setDeleting(true);
        try {
            await API.delete(`/auth/profile/delete/${userToDelete.id}`);
            setUsers(prev => prev.filter(u => u._id !== userToDelete.id));
            setDeleteSuccess({
                open: true,
                description: `${userToDelete.nombre} fue eliminado con éxito`,
            });
            setUserToDelete(null);
            fetchReportData();
        } catch (error) {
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

    const handleSaveEdit = async (payload) => {
        await API.put(`/auth/profile/update/${editingUser._id}`, payload);
        const { password, ...visibles } = payload;
        setUsers(prev => prev.map(u => u._id === editingUser._id
            ? { ...u, ...visibles, vivienda: { ...u.vivienda, ...(visibles.vivienda || {}) } }
            : u));
    };

    const limpiarFiltrosUsuarios = () => {
        setFiltroRol("");
        setFiltroDepto("");
        setFiltroEdificioUsuario("");
        setFiltroBusquedaUsuario("");
    };

    const limpiarFiltrosCamaras = () => {
        setFiltroTipoCamara("");
        setFiltroEstadoCamara("");
        setFiltroEdificioCamara("");
    };

    const limpiarFiltrosDispositivos = () => {
        setFiltroTipoDispositivo("");
        setFiltroEdificioDispositivo("");
    };

    const renderUserTable = (userList) => {
        const cols = esSuper
            ? ["ID", "Residente", "Grupo", "Email corporativo", "Privilegios", "Código", "Detalle", "Acciones"]
            : ["ID", "Residente", "Grupo", "Email corporativo", "Privilegios", "N° Departamento", "Acciones"];

        const offset = (pageUsuarios - 1) * rowsPerPageUsuarios;

        return (
            <div className="rp-tabla-wrap">
                <table className="rp-tabla">
                    <thead>
                        <tr>{cols.map(h => <th key={h}>{h}</th>)}</tr>
                    </thead>
                    <tbody>
                        {userList.length === 0 ? (
                            <EmptyRow colSpan={cols.length} />
                        ) : userList.map((u, i) => {
                            const isChanged = pendingChanges[u._id] !== undefined;
                            const currentDisplayRole = isChanged ? pendingChanges[u._id] : u.role;
                            const locId = u.vivienda?.location_id;
                            return (
                                <tr key={u._id} className={isChanged ? "rp-row-changed" : ""}>
                                    <td className="rp-cell-muted">{offset + i + 1}</td>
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
                                        {esSuper ? (
                                            <select
                                                className={`rp-select-inline ${isChanged ? "changed" : ""}`}
                                                value={currentDisplayRole}
                                                onChange={(e) => handleLocalRoleChange(u._id, e.target.value)}
                                            >
                                                <option value="user">User</option>
                                                <option value="adminlocal">Admin Local</option>
                                                <option value="superadmin">SuperAdmin</option>
                                            </select>
                                        ) : (
                                            <span className="rp-badge role">{u.role}</span>
                                        )}
                                    </td>
                                    <td>
                                        <code className="rp-code">
                                            {esSuper
                                                ? (locId || "GLOBAL")
                                                : (extraerDepto(locId) || locId || "GLOBAL")}
                                        </code>
                                    </td>
                                    {esSuper && (
                                        <td className="rp-cell-muted">
                                            {locId ? nombreDeCodigo(edificioDe(locId)) : "—"}
                                            {detalleVivienda(u) && <p className="rp-cell-sub">{detalleVivienda(u)}</p>}
                                        </td>
                                    )}
                                    <td>
                                        <div className="rp-actions">
                                            <button
                                                className="rp-icon-btn view"
                                                onClick={() => setDetalle(detalleUsuario(u))}
                                                title="Ver detalle"
                                            >
                                                <FiEye size={13} />
                                            </button>
                                            {esSuper && (
                                                <>
                                                    <button className="rp-icon-btn edit" onClick={() => handleOpenEdit(u)} title="Editar usuario">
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
                                                </>
                                            )}
                                        </div>
                                    </td>
                                </tr>
                            );
                        })}
                    </tbody>
                </table>
            </div>
        );
    };

    const renderCamarasTable = (lista) => {
        const cols = esSuper
            ? ["ID", "Nombre", "Residencia", "Residente", "Tipo", "Código", "Ubicación", "Filtro térmico", "Estado", "Acciones"]
            : ["ID", "Nombre", "Departamento", "Residente", "Tipo", "Ubicación", "Filtro térmico", "Estado", "Acciones"];

        const offset = (pageCamaras - 1) * rowsPerPageCamaras;

        return (
            <div className="rp-tabla-wrap">
                <table className="rp-tabla">
                    <thead>
                        <tr>{cols.map(h => <th key={h}>{h}</th>)}</tr>
                    </thead>
                    <tbody>
                        {lista.length === 0 ? (
                            <EmptyRow colSpan={cols.length} />
                        ) : lista.map((c, i) => (
                            <tr key={c._id}>
                                <td className="rp-cell-muted">{offset + i + 1}</td>
                                <td className="rp-cell-name">{c.nombre}</td>
                                {celdasUbicacionResidente(c, c.__edificio)}
                                <td>
                                    <span className={`rp-badge ${c.tipo === "rgb" ? "rgb" : "thermal"}`}>
                                        {String(c.tipo || "").toUpperCase()}
                                    </span>
                                </td>
                                {esSuper && (
                                    <td><code className="rp-code">{c.location_id || "—"}</code></td>
                                )}
                                <td className="rp-cell-muted">{c.ubicacion || "—"}</td>
                                <td className="rp-cell-muted">{c.filtro_termico ? "Sí" : "No"}</td>
                                <td>
                                    <span className={`rp-badge ${c.online ? "ok" : "off"}`}>
                                        {c.online ? "Activa" : "Inactiva"}
                                    </span>
                                </td>
                                <td>
                                    <div className="rp-actions">
                                        <button
                                            className="rp-icon-btn view"
                                            onClick={() => setDetalle(detalleCamara(c))}
                                            title="Ver detalle"
                                        >
                                            <FiEye size={13} />
                                        </button>
                                    </div>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div >
        );
    };

    const renderDispositivosTable = (lista) => {
        const cols = esSuper
            ? ["ID", "Nombre", "Residencia", "Residente", "Tipo dispositivo", "Código", "Ubicación física", "Sensores instalados", "MAC", "Estado", "Acciones"]
            : ["ID", "Nombre", "Departamento", "Residente", "Tipo dispositivo", "Ubicación física", "Sensores instalados", "MAC", "Estado", "Acciones"];

        const offset = (pageDispositivos - 1) * rowsPerPageDispositivos;

        return (
            <div className="rp-tabla-wrap">
                <table className="rp-tabla">
                    <thead>
                        <tr>{cols.map(h => <th key={h}>{h}</th>)}</tr>
                    </thead>
                    <tbody>
                        {lista.length === 0 ? (
                            <EmptyRow colSpan={cols.length} />
                        ) : lista.map((d, i) => (
                            <tr key={d._id}>
                                <td className="rp-cell-muted">{offset + i + 1}</td>
                                <td className="rp-cell-name">{d.nombre}</td>
                                {celdasUbicacionResidente(d, d.__edificio)}
                                <td>
                                    <span className="rp-badge device">{String(d.tipo || "").toUpperCase()}</span>
                                </td>
                                {esSuper && (
                                    <td><code className="rp-code">{d.location_id || "—"}</code></td>
                                )}
                                <td className="rp-cell-muted">{d.ubicacion_fisica || "—"}</td>
                                <td className="rp-cell-muted">
                                    {Array.isArray(d.sensores) && d.sensores.length > 0 ? d.sensores.join(", ") : "—"}
                                </td>
                                <td className="rp-mono">{d.mac_address || "—"}</td>
                                <td>
                                    <span className={`rp-badge ${d.online ? "ok" : "off"}`}>
                                        {d.online ? "Online" : "Offline"}
                                    </span>
                                </td>
                                <td>
                                    <div className="rp-actions">
                                        <button
                                            className="rp-icon-btn view"
                                            onClick={() => setDetalle(detalleDispositivo(d))}
                                            title="Ver detalle"
                                        >
                                            <FiEye size={13} />
                                        </button>
                                    </div>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div >
        );
    };

    if (loading) {
        return (
            <div className="rp-page rp-loading">
                Cargando reporte de red...
            </div>
        );
    }

    const TABS = [
        { id: "usuarios", label: "Usuarios" },
        { id: "camaras", label: "Cámaras" },
        { id: "sensores", label: "Dispositivos Edge" },
    ];

    const rolLabel = esSuper ? "Super Admin" : role === "adminlocal" ? "Admin Local" : role;
    const labelUbicacion = esSuper ? "Residencia / Edificio" : "N° Departamento";
    const placeholderUbicacion = esSuper ? "Todas las residencias" : "Todos los departamentos";

    return (
        <div className="rp-page">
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

                    {esSuper && tab === "usuarios" && (
                        <div className="rp-banner-action">
                            <button className="rp-btn-primary" onClick={() => setIsModalOpen(true)}>
                                <FaUserPlus size={13} /> Registrar staff
                            </button>
                        </div>
                    )}
                </div>
            </div>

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

            {tab === "usuarios" && (
                <>
                    <div className="rp-filter-bar">
                        {esSuper ? (
                            <>
                                <div className="rp-field">
                                    <label>Rol</label>
                                    <select className="rp-input" value={filtroRol} onChange={e => setFiltroRol(e.target.value)}>
                                        <option value="">Todos los roles</option>
                                        <option value="user">User</option>
                                        <option value="adminlocal">Admin Local</option>
                                        <option value="superadmin">SuperAdmin</option>
                                    </select>
                                </div>
                                <div className="rp-field">
                                    <label>{labelUbicacion}</label>
                                    <select className="rp-input" value={filtroEdificioUsuario} onChange={e => setFiltroEdificioUsuario(e.target.value)}>
                                        <option value="">{placeholderUbicacion}</option>
                                        {edificiosUsuarios.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
                                    </select>
                                </div>
                            </>
                        ) : (
                            <div className="rp-field">
                                <label>{labelUbicacion}</label>
                                <select className="rp-input" value={filtroDepto} onChange={e => setFiltroDepto(e.target.value)}>
                                    <option value="">{placeholderUbicacion}</option>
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
                        <button className="rp-btn-primary" onClick={limpiarFiltrosUsuarios}>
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

            {tab === "camaras" && (
                <>
                    <div className="rp-filter-bar">
                        <div className="rp-field">
                            <label>{labelUbicacion}</label>
                            <select className="rp-input" value={filtroEdificioCamara} onChange={e => setFiltroEdificioCamara(e.target.value)}>
                                <option value="">{placeholderUbicacion}</option>
                                {(esSuper ? edificiosCamaras : comoOpciones(departamentosCamaras)).map(o => (
                                    <option key={o.value} value={o.value}>{o.label}</option>
                                ))}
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
                        <button className="rp-btn-primary" onClick={limpiarFiltrosCamaras}>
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

            {tab === "sensores" && (
                <>
                    <div className="rp-filter-bar">
                        <div className="rp-field">
                            <label>{labelUbicacion}</label>
                            <select className="rp-input" value={filtroEdificioDispositivo} onChange={e => setFiltroEdificioDispositivo(e.target.value)}>
                                <option value="">{placeholderUbicacion}</option>
                                {(esSuper ? edificiosDispositivos : comoOpciones(departamentosDispositivos)).map(o => (
                                    <option key={o.value} value={o.value}>{o.label}</option>
                                ))}
                            </select>
                        </div>
                        <div className="rp-field">
                            <label>Tipo</label>
                            <input
                                className="rp-input"
                                type="text"
                                placeholder="Tipo de dispositivo o sensor..."
                                value={filtroTipoDispositivo}
                                onChange={e => setFiltroTipoDispositivo(e.target.value)}
                            />
                        </div>
                        <button className="rp-btn-primary" onClick={limpiarFiltrosDispositivos}>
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

            {editingUser && (
                <ModalEditUser
                    user={editingUser}
                    onClose={handleCloseEdit}
                    onSave={handleSaveEdit}
                />
            )}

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

            <ModalDeleteUser
                isOpen={!!userToDelete}
                userName={userToDelete?.nombre}
                loading={deleting}
                onClose={() => !deleting && setUserToDelete(null)}
                onDelete={confirmDeleteUser}
            />

            <ModalMessage
                isOpen={deleteSuccess.open}
                title="Usuario eliminado"
                description={deleteSuccess.description}
                onClose={() => setDeleteSuccess({ open: false, description: "" })}
            />
            <ModalDetalle
                isOpen={!!detalle}
                onClose={() => setDetalle(null)}
                {...detalle}
            />

            <ModalAddUser
                isOpen={isModalOpen}
                onClose={() => setIsModalOpen(false)}
                onSuccess={fetchReportData}
            />
        </div>
    );
}