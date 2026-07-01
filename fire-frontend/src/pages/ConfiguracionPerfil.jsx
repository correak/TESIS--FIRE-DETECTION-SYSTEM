import { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import {
    FaUser, FaIdCard, FaPhone, FaTrash, FaSave, FaTimes,
    FaEye, FaEyeSlash, FaRegUser, FaHome, FaLock, FaChevronDown
} from "react-icons/fa";
import { LuLockKeyhole } from "react-icons/lu";
import { getRole, removeToken, setUser, getUser, setNombre } from "../utils/auth";
import API from "../services/api_fire";
import "../styles/configuracionPerfil.css";
import { FaUserAlt } from "react-icons/fa";
import { PiLockKeyFill } from "react-icons/pi";
import { useToast } from "../utils/useToast";
import { useToastGlobal } from "../components/ui/ToastContext";

export default function ConfiguracionPerfil() {
    const navigate = useNavigate();
    const [loading, setLoading] = useState(true);
    const [isEditing, setIsEditing] = useState(false);
    const [showPassword, setShowPassword] = useState(false);
    const [isOpen, setIsOpen] = useState(false);
    const dropdownRef = useRef(null);
    const { showToast } = useToastGlobal();
    const [userData, setUserData] = useState({
        nombre: "", apellido: "", email: "", password: "",
        dni: "", telefono: "", rol: "",
        vivienda: {
            location_id: "", tipo: "casa", nombre_lugar: "",
            direccion: "", numero_residencia: "", referencia: ""
        }
    });

    // al cargar, si perfil incompleto entra en modo edición automáticamente
    useEffect(() => {
        const currentUser = getUser();
        if (!currentUser || !currentUser._id) {
            navigate("/login");
            return;
        }
        setUserData({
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
                referencia: currentUser.vivienda?.referencia || ""
            }
        });

        // si perfil incompleto, activa edición automáticamente
        if (!currentUser.perfil_completo) {
            setIsEditing(true);
        }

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

    const handleUpdate = async () => {
        const currentUser = getUser();

        // validaciones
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

        try {
            const updatePayload = { ...userData };
            delete updatePayload.rol;
            delete updatePayload.email;
            if (!updatePayload.password || updatePayload.password.trim() === "") {
                delete updatePayload.password;
            }
            updatePayload.perfil_completo = true;
            await API.put(`/auth/profile/update/${currentUser._id}`, updatePayload);
            const storageUser = { ...currentUser, ...userData, perfil_completo: true };
            delete storageUser.password;
            setUser(storageUser);
            setNombre(userData.nombre);
            setIsEditing(false);
            setUserData(prev => ({ ...prev, password: "" }));
            showToast("¡Perfil actualizado!", "Datos de usuario actualizados", "success");

            if (!currentUser.perfil_completo) {
                navigate("/dashboard");
            }
        } catch (error) {
            showToast("Error", error.response?.data?.detail || "Error al actualizar", "error");
        }
    };


    const handleDelete = async () => {
        const currentUser = getUser();
        if (window.confirm("¿Estás segura? Esta acción es permanente.")) {
            try {
                await API.delete(`/auth/profile/delete/${currentUser._id}`);
                removeToken();
                navigate("/login");
            } catch (error) {
                alert("Error al eliminar cuenta.");
            }
        }
    };

    if (loading) return <div className="loading-screen">Cargando...</div>;

    const isResidente = userData.rol === "user";
    const isStaffGlobal = userData.rol === "superadmin" || userData.rol === "analista";
    const canEditLocationID = isEditing && isResidente && userData.vivienda.tipo === "casa";
    const canEditDireccion = isEditing && isResidente && userData.vivienda.tipo === "casa";
    const perfilIncompleto = (() => {
        if (getUser()?.perfil_completo === true) return false;
        if (["superadmin", "analista"].includes(userData.rol)) return false; 
        if (!userData.dni || !userData.telefono) return true;
        if (["user", "adminlocal"].includes(userData.rol)) {
            if (!userData.vivienda?.location_id) return true;
        }
        return false;
    })();


    return (
        <>
            <div className="perfil-container">
                <div className="perfil-card">
                    <div className="perfil-header">
                        <h2>Mi Perfil de Usuario</h2>
                        {perfilIncompleto}

                    </div>

                    <form className="perfil-form" onSubmit={(e) => e.preventDefault()}>

                        <div className="personal-section">
                            <h3><FaUserAlt /> Información Personal</h3>
                            <div className="input-row">
                                <div className="input-field1">
                                    <label>Nombre</label>
                                    <input name="nombre" value={userData.nombre} onChange={handleChange} disabled={!isEditing} />
                                </div>
                                <div className="input-field1">
                                    <label>Apellido</label>
                                    <input name="apellido" value={userData.apellido} onChange={handleChange} disabled={!isEditing} />
                                </div>
                            </div>
                            <div className="input-row">
                                <div className="input-field1">
                                    <label>DNI</label>
                                    <input name="dni" value={userData.dni} onChange={handleChange} disabled={!isEditing} />
                                </div>
                                <div className="input-field1">
                                    <label>Teléfono</label>
                                    <input name="telefono" value={userData.telefono} onChange={handleChange} disabled={!isEditing} />
                                </div>
                            </div>
                        </div>

                        {!isStaffGlobal && (
                            <div className="location-section">
                                <h3><FaHome /> Ubicación Residencial</h3>
                                <div className="input-row">
                                    {/* COMBOBOX MODERNO ACTUALIZADO */}
                                    <div className="input-field1">
                                        <label>Tipo de Vivienda</label>
                                        <div className="custom-combobox-container" ref={dropdownRef}>
                                            <div
                                                className={`combobox-display ${isOpen ? 'active' : ''} ${(!isEditing || !isResidente) ? 'disabled-combo' : ''}`}
                                                onClick={() => isEditing && isResidente && setIsOpen(!isOpen)}
                                            >
                                                <span className="selected-text">
                                                    {userData.vivienda.tipo === "casa" ? "Casa Independiente" : "Edificio / Complejo"}
                                                </span>
                                                {isEditing && isResidente && <FaChevronDown className={`select-arrow ${isOpen ? 'rotate' : ''}`} />}
                                            </div>

                                            {isOpen && (
                                                <ul className="combobox-dropdown">
                                                    <li onClick={() => handleSelectTipo("casa")} className={userData.vivienda.tipo === "casa" ? "active" : ""}>
                                                        Casa Independiente
                                                    </li>
                                                    <li onClick={() => handleSelectTipo("complejo")} className={userData.vivienda.tipo === "complejo" ? "active" : ""}>
                                                        Edificio / Complejo
                                                    </li>
                                                </ul>
                                            )}
                                        </div>
                                    </div>

                                    <div className="input-field1">
                                        <label>ID de Ubicación</label>
                                        <input name="location_id" value={userData.vivienda.location_id} onChange={handleViviendaChange} disabled={!canEditLocationID} className={!canEditLocationID ? "input-readonly" : ""} />
                                    </div>
                                </div>
                                <div className="input-field1 full-width">
                                    <label>Dirección Base</label>
                                    <input name="direccion" value={userData.vivienda.direccion} onChange={handleViviendaChange} disabled={!canEditDireccion} className={!canEditDireccion ? "input-readonly" : ""} />
                                </div>
                                <div className="input-row">
                                    <div className="input-field1">
                                        <label>N° / Departamento</label>
                                        <input name="numero_residencia" value={userData.vivienda.numero_residencia} onChange={handleViviendaChange} disabled={!isEditing} />
                                    </div>
                                    <div className="input-field1">
                                        <label>Referencia</label>
                                        <input name="referencia" value={userData.vivienda.referencia} onChange={handleViviendaChange} disabled={!isEditing} />
                                    </div>
                                </div>
                            </div>
                        )}

                        <div className="personal-section">
                            <h3><PiLockKeyFill /> Seguridad de la Cuenta</h3>
                            <div className="input-field1 password-group" style={{ position: 'relative' }}>
                                <label>Nueva Contraseña</label>
                                <div className="password-wrapper">

                                    <input
                                        type={showPassword ? "text" : "password"}
                                        name="password"
                                        placeholder="Nueva contraseña"
                                        value={userData.password}
                                        onChange={handleChange}
                                        disabled={!isEditing}
                                        className="password-input-perfil"
                                    />
                                    {isEditing && (
                                        <button type="button" className="password-toggle-perfil" onClick={() => setShowPassword(!showPassword)}>
                                            {showPassword ? <FaEyeSlash /> : <FaEye />}
                                        </button>
                                    )}
                                </div>
                                <p className="password-info-label"> !Cifrado de seguridad activo</p>
                            </div>
                        </div>

                        <div className="perfil-actions">
                            {/* oculta eliminar si perfil incompleto */}
                            {!perfilIncompleto && (
                                <button type="button" className="btn-delete" onClick={handleDelete}>
                                    <FaTrash /> Eliminar Cuenta
                                </button>
                            )}

                            {/* si perfil incompleto solo muestra guardar */}
                            {perfilIncompleto ? (
                                <div className="edit-group">
                                    <button type="button" className="btn-save" onClick={handleUpdate}>
                                        <FaSave /> Guardar y continuar
                                    </button>
                                </div>
                            ) : !isEditing ? (
                                <button type="button" className="btn-edit" onClick={() => setIsEditing(true)}>
                                    Modificar Mi Perfil
                                </button>
                            ) : (
                                <div className="edit-group">
                                    <button type="button" className="btn-save" onClick={handleUpdate}><FaSave /> Guardar Cambios</button>
                                    <button type="button" className="btn-cancel" onClick={() => setIsEditing(false)}><FaTimes /> Cancelar</button>
                                </div>
                            )}
                        </div>
                    </form>
                </div>
            </div>
        </>
    );
}