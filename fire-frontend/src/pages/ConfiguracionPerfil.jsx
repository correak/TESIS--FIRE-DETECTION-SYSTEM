import { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { FaTrash, FaSave, FaTimes, FaEye, FaEyeSlash, FaChevronDown } from "react-icons/fa";
import { removeToken, setUser, getUser, setNombre } from "../utils/auth";
import API from "../services/api_fire";
import "../styles/configuracionPerfil.css";
import { useToastGlobal } from "../components/ui/ToastContext";
import ModalDeleteUser from "../components/modal/ModalDeleteUser";
import ModalMessage from "../components/modal/ModalMessage";
import perfilIcon from "../assets/images/perfil.png";

// ─── Etiqueta del rol (el color lo da la clase pf-local: celeste solo para adminlocal) ───
const BADGE_ROL = {
    superadmin: "Super Admin",
    analista: "Analista",
    user: "Residente",
    adminlocal: "Admin Local",
};

// ─── Banner de cabecera ──────────────────────────────────────────────────────
function BannerPerfil({ badge, titulo, subtitulo }) {
    return (
        <div className="pf-banner">
            <div className="pf-banner-bg" style={{ backgroundImage: `url(${perfilIcon})` }} />
            <div className="pf-banner-overlay" />

            <div className="pf-banner-main">
                <div className="pf-banner-avatar">
                    <img src={perfilIcon} alt="Perfil" />
                </div>
                <div>
                    <h2 className="pf-banner-title">{titulo}</h2>
                    <p className="pf-banner-sub">{subtitulo}</p>
                    <span className="pf-banner-badge">{badge}</span>
                </div>
            </div>
        </div>
    );
}

// ─── Helpers de formulario ───────────────────────────────────────────────────
function Panel({ title, children }) {
    return (
        <div className="pf-panel">
            <div className="pf-panel-head"><span>{title}</span></div>
            <div className="pf-panel-body">{children}</div>
        </div>
    );
}

function Campo({ label, children }) {
    return (
        <div className="pf-field">
            <label>{label}</label>
            {children}
        </div>
    );
}

// Normaliza para comparar sin que "12.5" vs 12.5 cuente como cambio
const normalizar = (d) => ({
    nombre: d.nombre ?? "",
    apellido: d.apellido ?? "",
    dni: String(d.dni ?? ""),
    telefono: String(d.telefono ?? ""),
    vivienda: {
        location_id: d.vivienda?.location_id ?? "",
        tipo: d.vivienda?.tipo ?? "casa",
        nombre_lugar: d.vivienda?.nombre_lugar ?? "",
        direccion: d.vivienda?.direccion ?? "",
        numero_residencia: d.vivienda?.numero_residencia ?? "",
        referencia: d.vivienda?.referencia ?? "",
        lat: String(d.vivienda?.lat ?? ""),
        lng: String(d.vivienda?.lng ?? ""),
    },
});

export default function ConfiguracionPerfil() {
    const navigate = useNavigate();
    const [loading, setLoading] = useState(true);
    const [isEditing, setIsEditing] = useState(false);
    const [showPassword, setShowPassword] = useState(false);
    const [isOpen, setIsOpen] = useState(false);
    const dropdownRef = useRef(null);
    const { showToast } = useToastGlobal();

    // Guardado de perfil
    const [perfilGuardado, setPerfilGuardado] = useState(false);
    const [veniaIncompleto, setVeniaIncompleto] = useState(false);

    // Eliminación de cuenta
    const [confirmDelete, setConfirmDelete] = useState(false);
    const [deleting, setDeleting] = useState(false);
    const [cuentaEliminada, setCuentaEliminada] = useState(false);

    // Detección de cambios y geolocalización
    const [datosIniciales, setDatosIniciales] = useState(null); // copia de lo que hay guardado
    const [ubicando, setUbicando] = useState(false);

    const [userData, setUserData] = useState({
        nombre: "", apellido: "", email: "", password: "",
        dni: "", telefono: "", rol: "",
        vivienda: {
            location_id: "", tipo: "casa", nombre_lugar: "",
            direccion: "", numero_residencia: "", referencia: "",
            lat: "", lng: ""
        }
    });

    useEffect(() => {
        const currentUser = getUser();
        if (!currentUser || !currentUser._id) {
            navigate("/login");
            return;
        }

        const inicial = {
            nombre: currentUser.nombre || "",
            apellido: currentUser.apellido || "",
            email: currentUser.email || "",
            password: "",
            dni: currentUser.dni || "",
            telefono: currentUser.telefono || "",
            rol: currentUser.role || "user",
            vivienda: {
                location_id: currentUser.vivienda?.location_id || "",
                tipo: currentUser.vivienda?.tipo || "casa",
                nombre_lugar: currentUser.vivienda?.nombre_lugar || "",
                direccion: currentUser.vivienda?.direccion || "",
                numero_residencia: currentUser.vivienda?.numero_residencia || "",
                referencia: currentUser.vivienda?.referencia || "",
                lat: currentUser.vivienda?.lat ?? "",
                lng: currentUser.vivienda?.lng ?? ""
            }
        };
        setUserData(inicial);
        setDatosIniciales(normalizar(inicial));

        // si perfil incompleto, activa edición automáticamente
        if (!currentUser.perfil_completo) setIsEditing(true);

        setLoading(false);
    }, [navigate]);

    useEffect(() => {
        const handleClickOutside = (event) => {
            if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
                setIsOpen(false);
            }
        };
        document.addEventListener("mousedown", handleClickOutside);
        return () => document.removeEventListener("mousedown", handleClickOutside);
    }, []);

    const handleChange = (e) => {
        const { name, value } = e.target;
        setUserData(prev => ({ ...prev, [name]: value }));
    };

    const handleViviendaChange = (e) => {
        const { name, value } = e.target;
        setUserData(prev => ({
            ...prev,
            vivienda: { ...prev.vivienda, [name]: value }
        }));
    };

    const handleSelectTipo = (value) => {
        setUserData(prev => ({
            ...prev,
            vivienda: { ...prev.vivienda, tipo: value }
        }));
        setIsOpen(false);
    };

    const handleUsarMiUbicacion = () => {
        if (!navigator.geolocation) {
            showToast("No disponible", "Tu navegador no soporta geolocalización", "warning");
            return;
        }
        setUbicando(true);
        navigator.geolocation.getCurrentPosition(
            (pos) => {
                const lat = pos.coords.latitude.toFixed(6);
                const lng = pos.coords.longitude.toFixed(6);
                setUserData(prev => ({
                    ...prev,
                    vivienda: { ...prev.vivienda, lat, lng }
                }));
                setUbicando(false);
                showToast("Ubicación obtenida", `Lat: ${lat} · Lng: ${lng}`, "success");
            },
            () => {
                setUbicando(false);
                showToast("No se pudo obtener la ubicación", "Revisa los permisos del navegador", "warning");
            },
            { enableHighAccuracy: true, timeout: 10000 }
        );
    };

    const cancelarEdicion = () => {
        if (datosIniciales) {
            setUserData(prev => ({
                ...prev,
                nombre: datosIniciales.nombre,
                apellido: datosIniciales.apellido,
                dni: datosIniciales.dni,
                telefono: datosIniciales.telefono,
                vivienda: { ...datosIniciales.vivienda },
                password: "",
            }));
        }
        setShowPassword(false);
        setIsEditing(false);
    };

    // Valores derivados (se calculan en cada render, antes de handleUpdate se usan solo al hacer clic)
    const hayCambios = (() => {
        if (!datosIniciales) return false;
        if (userData.password && userData.password.trim() !== "") return true;
        return JSON.stringify(normalizar(userData)) !== JSON.stringify(datosIniciales);
    })();

    const gpsCambio =
        !!datosIniciales &&
        (String(userData.vivienda.lat) !== datosIniciales.vivienda.lat ||
            String(userData.vivienda.lng) !== datosIniciales.vivienda.lng);

    const perfilIncompleto = (() => {
        if (getUser()?.perfil_completo === true) return false;
        if (["superadmin", "analista"].includes(userData.rol)) return false;
        if (!userData.dni || !userData.telefono) return true;
        if (["user", "adminlocal"].includes(userData.rol)) {
            if (!userData.vivienda?.location_id) return true;
        }
        return false;
    })();

    const handleUpdate = async () => {
        const currentUser = getUser();

        if (!perfilIncompleto && !hayCambios) {
            showToast("Sin cambios", "No hay nada que guardar", "info");
            return;
        }

        if (!userData.dni || !/^\d{8}$/.test(userData.dni)) {
            showToast("DNI inválido", "El DNI debe tener exactamente 8 dígitos", "warning");
            return;
        }
        if (!userData.telefono || !/^\d{9,15}$/.test(userData.telefono)) {
            showToast("Teléfono inválido", "El teléfono debe tener entre 9 y 15 dígitos", "warning");
            return;
        }
        if (["user", "adminlocal"].includes(userData.rol) && !userData.vivienda?.location_id) {
            showToast("Campos incompletos", "Debes ingresar el ID de ubicación", "warning");
            return;
        }

        const { lat, lng } = userData.vivienda;
        const hayGps = lat !== "" || lng !== "";
        if (hayGps) {
            const la = Number(lat), lo = Number(lng);
            if (lat === "" || lng === "" || Number.isNaN(la) || Number.isNaN(lo)
                || la < -90 || la > 90 || lo < -180 || lo > 180) {
                showToast("GPS inválido", "Latitud entre -90 y 90, longitud entre -180 y 180", "warning");
                return;
            }
        }
        const viviendaFinal = {
            ...userData.vivienda,
            lat: hayGps ? Number(lat) : undefined,
            lng: hayGps ? Number(lng) : undefined,
        };

        try {
            const updatePayload = { ...userData, vivienda: viviendaFinal };
            delete updatePayload.rol;
            delete updatePayload.email;
            if (!updatePayload.password || updatePayload.password.trim() === "") {
                delete updatePayload.password;
            }
            updatePayload.perfil_completo = true;
            await API.put(`/auth/profile/update/${currentUser._id}`, updatePayload);

            setVeniaIncompleto(!currentUser.perfil_completo);

            const storageUser = { ...currentUser, ...userData, vivienda: viviendaFinal, perfil_completo: true };
            delete storageUser.password;
            setUser(storageUser);
            setNombre(userData.nombre);
            setIsEditing(false);
            setShowPassword(false);
            setUserData(prev => ({ ...prev, password: "" }));

            // Nueva copia base: el botón "Guardar cambios" vuelve a quedar deshabilitado
            setDatosIniciales(normalizar({ ...userData, vivienda: viviendaFinal }));

            setPerfilGuardado(true);
        } catch (error) {
            showToast("Error", error.response?.data?.detail || "Error al actualizar", "error");
        }
    };

    const cerrarPerfilGuardado = () => {
        setPerfilGuardado(false);
        if (veniaIncompleto) navigate("/dashboard");
    };

    const handleDelete = async () => {
        const currentUser = getUser();
        setDeleting(true);
        try {
            await API.delete(`/auth/profile/delete/${currentUser._id}`);
            setConfirmDelete(false);
            setCuentaEliminada(true);
        } catch (error) {
            setConfirmDelete(false);
            showToast("Error", error.response?.data?.detail || "Error al eliminar la cuenta", "error");
        } finally {
            setDeleting(false);
        }
    };

    const finalizarEliminacion = () => {
        setCuentaEliminada(false);
        removeToken();
        navigate("/login");
    };

    if (loading) return <div className="loading-screen">Cargando...</div>;

    const isResidente = userData.rol === "user";
    const isStaffGlobal = userData.rol === "superadmin" || userData.rol === "analista";
    const canEditLocationID = isEditing && isResidente && userData.vivienda.tipo === "casa";
    const canEditDireccion = isEditing && isResidente && userData.vivienda.tipo === "casa";
    const canEditGps = isEditing && isResidente;

    const hayCoords = userData.vivienda.lat !== "" && userData.vivienda.lng !== "";

    return (
        <div className={`pf-page ${userData.rol === "adminlocal" ? "pf-local" : ""}`}>
            <BannerPerfil
                badge={BADGE_ROL[userData.rol] || BADGE_ROL.user}
                titulo="Mi perfil de usuario"
                subtitulo="Administra tu información personal y de seguridad"
            />

            <form className="pf-form" onSubmit={(e) => e.preventDefault()}>

                <Panel title="Información personal">
                    <div className="pf-row">
                        <Campo label="Nombre">
                            <input className="pf-input" name="nombre" value={userData.nombre} onChange={handleChange} disabled={!isEditing} />
                        </Campo>
                        <Campo label="Apellido">
                            <input className="pf-input" name="apellido" value={userData.apellido} onChange={handleChange} disabled={!isEditing} />
                        </Campo>
                    </div>
                    <div className="pf-row">
                        <Campo label="DNI">
                            <input className="pf-input" name="dni" value={userData.dni} onChange={handleChange} disabled={!isEditing} />
                        </Campo>
                        <Campo label="Teléfono">
                            <input className="pf-input" name="telefono" value={userData.telefono} onChange={handleChange} disabled={!isEditing} />
                        </Campo>
                    </div>
                </Panel>

                {!isStaffGlobal && (
                    <Panel title="Ubicación residencial">
                        <div className="pf-row">
                            <Campo label="Tipo de vivienda">
                                <div className="pf-combo" ref={dropdownRef}>
                                    <div
                                        className={`pf-combo-display${isOpen ? " is-open" : ""}${(!isEditing || !isResidente) ? " is-disabled" : ""}`}
                                        onClick={() => isEditing && isResidente && setIsOpen(!isOpen)}
                                    >
                                        <span>{userData.vivienda.tipo === "casa" ? "Casa independiente" : "Edificio / Complejo"}</span>
                                        {isEditing && isResidente && <FaChevronDown className={`pf-combo-arrow${isOpen ? " is-open" : ""}`} />}
                                    </div>
                                    {isOpen && (
                                        <ul className="pf-combo-list">
                                            <li className={userData.vivienda.tipo === "casa" ? "is-active" : ""} onClick={() => handleSelectTipo("casa")}>
                                                Casa independiente
                                            </li>
                                            <li className={userData.vivienda.tipo === "complejo" ? "is-active" : ""} onClick={() => handleSelectTipo("complejo")}>
                                                Edificio / Complejo
                                            </li>
                                        </ul>
                                    )}
                                </div>
                            </Campo>
                            <Campo label="ID de ubicación">
                                <input className="pf-input" name="location_id" value={userData.vivienda.location_id} onChange={handleViviendaChange} disabled={!canEditLocationID} />
                            </Campo>
                        </div>
                        <div className="pf-row pf-row--single">
                            <Campo label="Dirección base">
                                <input className="pf-input" name="direccion" value={userData.vivienda.direccion} onChange={handleViviendaChange} disabled={!canEditDireccion} />
                            </Campo>
                        </div>
                        <div className="pf-row">
                            <Campo label="N° / Departamento">
                                <input className="pf-input" name="numero_residencia" value={userData.vivienda.numero_residencia} onChange={handleViviendaChange} disabled={!isEditing} />
                            </Campo>
                            <Campo label="Referencia">
                                <input className="pf-input" name="referencia" value={userData.vivienda.referencia} onChange={handleViviendaChange} disabled={!isEditing} />
                            </Campo>
                        </div>

                        <Campo label="Ubicación">
                            <button
                                type="button"
                                className="pf-btn pf-btn--primary"
                                onClick={handleUsarMiUbicacion}
                                disabled={!canEditGps || ubicando}
                                style={{ width: "100%" }}
                            >
                                {ubicando ? "Obteniendo ubicación..." : "Actualizar mi ubicación actual"}
                            </button>

                            {hayCoords && (
                                <p className="pf-coords">
                                    📍 Lat: <strong>{userData.vivienda.lat}</strong> · Lng: <strong>{userData.vivienda.lng}</strong>
                                    {gpsCambio && <span className="pf-coords-new"> (sin guardar)</span>}
                                </p>
                            )}
                        </Campo>
                    </Panel>
                )}

                <Panel title="Seguridad de la cuenta">
                    <Campo label="Nueva contraseña">
                        <div className="pf-pass">
                            <input
                                className="pf-input"
                                type={showPassword ? "text" : "password"}
                                name="password"
                                placeholder="Déjalo vacío para mantener la actual"
                                value={userData.password}
                                onChange={handleChange}
                                disabled={!isEditing}
                            />
                            {isEditing && (
                                <button type="button" className="pf-pass-toggle" onClick={() => setShowPassword(!showPassword)}>
                                    {showPassword ? <FaEyeSlash /> : <FaEye />}
                                </button>
                            )}
                        </div>
                    </Campo>
                </Panel>

                <div className="pf-actions">
                    {!perfilIncompleto && (
                        <button type="button" className="pf-btn pf-btn--danger" onClick={() => setConfirmDelete(true)}>
                            <FaTrash /> Eliminar cuenta
                        </button>
                    )}

                    <div className="pf-actions-right">
                        {perfilIncompleto ? (
                            <button type="button" className="pf-btn pf-btn--primary" onClick={handleUpdate}>
                                <FaSave /> Guardar y continuar
                            </button>
                        ) : !isEditing ? (
                            <button type="button" className="pf-btn pf-btn--primary" onClick={() => setIsEditing(true)}>
                                Modificar mi perfil
                            </button>
                        ) : (
                            <>
                                <button type="button" className="pf-btn pf-btn--ghost" onClick={cancelarEdicion}>
                                    <FaTimes /> Cancelar
                                </button>
                                <button
                                    type="button"
                                    className="pf-btn pf-btn--primary"
                                    onClick={handleUpdate}
                                    disabled={!hayCambios}
                                    title={!hayCambios ? "No hay cambios para guardar" : ""}
                                >
                                    <FaSave /> Guardar cambios
                                </button>
                            </>
                        )}
                    </div>
                </div>
            </form>

            {/* Mensaje de éxito después de guardar */}
            <ModalMessage
                isOpen={perfilGuardado}
                onClose={cerrarPerfilGuardado}
                title="¡Perfil actualizado!"
                description="Tus datos se guardaron correctamente."
                buttonText="Aceptar"
            />

            {/* Confirmación antes de eliminar */}
            <ModalDeleteUser
                isOpen={confirmDelete}
                onClose={() => setConfirmDelete(false)}
                onDelete={handleDelete}
                loading={deleting}
                message="¿Estás seguro de eliminar tu cuenta? Esta acción es permanente."
            />

            {/* Mensaje de éxito después de eliminar */}
            <ModalMessage
                isOpen={cuentaEliminada}
                onClose={finalizarEliminacion}
                title="¡Cuenta eliminada!"
                description="Tu cuenta se eliminó correctamente. Te redirigiremos al inicio de sesión."
                buttonText="Aceptar"
            />
        </div>
    );
}