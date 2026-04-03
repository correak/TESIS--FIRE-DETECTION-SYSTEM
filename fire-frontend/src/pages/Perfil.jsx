import { useState, useEffect, useRef } from "react"; 
import { useNavigate } from "react-router-dom";
import {
    FaUser, FaIdCard, FaPhone, FaTrash, FaSave, FaTimes, 
    FaEye, FaEyeSlash, FaRegUser, FaHome, FaLock, FaChevronDown
} from "react-icons/fa";
import { LuLockKeyhole } from "react-icons/lu";
import { getRole, removeToken, setUser, getUser, setNombre } from "../utils/auth";
import API from "../services/api_fire";
import "../styles/perfil.css";

export default function Perfil() {
    const navigate = useNavigate();
    const [loading, setLoading] = useState(true);
    const [isEditing, setIsEditing] = useState(false);
    const [showPassword, setShowPassword] = useState(false);
    
    const [isOpen, setIsOpen] = useState(false);
    const dropdownRef = useRef(null);

    const [userData, setUserData] = useState({
        nombre: "", apellido: "", email: "", password: "",
        dni: "", telefono: "", rol: "",
        vivienda: {
            location_id: "", tipo: "casa", nombre_lugar: "",
            direccion: "", numero_residencia: "", referencia: ""
        }
    });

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
        try {
            const updatePayload = { ...userData };
            if (!updatePayload.password || updatePayload.password.trim() === "") {
                delete updatePayload.password;
            }
            await API.put(`/auth/profile/update/${currentUser._id}`, updatePayload);
            const storageUser = { ...currentUser, ...userData };
            delete storageUser.password;
            setUser(storageUser);
            setNombre(userData.nombre);
            setIsEditing(false);
            setUserData(prev => ({ ...prev, password: "" }));
            alert("¡Perfil y seguridad actualizados!");
        } catch (error) {
            alert(error.response?.data?.detail || "Error al actualizar.");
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

    return (
        <div className="perfil-container">
            <div className="perfil-card">
                <div className="perfil-header">
                    <div className="perfil-avatar-large">
                        {userData.nombre ? userData.nombre.charAt(0).toUpperCase() : "U"}
                    </div>
                    <h2>Mi Perfil de Usuario</h2>
                    <p className="badge-role">{userData.rol.toUpperCase()}</p>
                </div>

                <form className="perfil-form" onSubmit={(e) => e.preventDefault()}>
                    
                    <div className="personal-section">
                        <h3><FaRegUser /> Información Personal</h3>
                        <div className="input-row">
                            <div className="input-field">
                                <label>Nombre</label>
                                <input name="nombre" value={userData.nombre} onChange={handleChange} disabled={!isEditing} />
                            </div>
                            <div className="input-field">
                                <label>Apellido</label>
                                <input name="apellido" value={userData.apellido} onChange={handleChange} disabled={!isEditing} />
                            </div>
                        </div>
                        <div className="input-row">
                            <div className="input-field">
                                <label>DNI</label>
                                <input name="dni" value={userData.dni} onChange={handleChange} disabled={!isEditing} />
                            </div>
                            <div className="input-field">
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
                                <div className="input-field">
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

                                <div className="input-field">
                                    <label>ID de Ubicación</label>
                                    <input name="location_id" value={userData.vivienda.location_id} onChange={handleViviendaChange} disabled={!canEditLocationID} className={!canEditLocationID ? "input-readonly" : ""} />
                                </div>
                            </div>
                            <div className="input-field full-width">
                                <label>Dirección Base</label>
                                <input name="direccion" value={userData.vivienda.direccion} onChange={handleViviendaChange} disabled={!canEditDireccion} className={!canEditDireccion ? "input-readonly" : ""} />
                            </div>
                            <div className="input-row">
                                <div className="input-field">
                                    <label>N° / Departamento</label>
                                    <input name="numero_residencia" value={userData.vivienda.numero_residencia} onChange={handleViviendaChange} disabled={!isEditing} />
                                </div>
                                <div className="input-field">
                                    <label>Referencia</label>
                                    <input name="referencia" value={userData.vivienda.referencia} onChange={handleViviendaChange} disabled={!isEditing} />
                                </div>
                            </div>
                        </div>
                    )}

                    <div className="personal-section">
                        <h3><LuLockKeyhole /> Seguridad de la Cuenta</h3>
                        <div className="input-field password-group" style={{ position: 'relative' }}>
                            <label>Nueva Contraseña</label>
                            <div className="password-wrapper">
                                <input
                                    type={showPassword ? "text" : "password"}
                                    name="password"
                                    placeholder="Dejar en blanco para mantener la actual"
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
                            <p className="password-info-label"><FaLock /> Cifrado de seguridad activo</p>
                        </div>
                    </div>

                    <div className="perfil-actions">
                        {!isEditing ? (
                            <button type="button" className="btn-edit" onClick={() => setIsEditing(true)}>Modificar Mi Perfil</button>
                        ) : (
                            <div className="edit-group">
                                <button type="button" className="btn-save" onClick={handleUpdate}><FaSave /> Guardar Cambios</button>
                                <button type="button" className="btn-cancel" onClick={() => setIsEditing(false)}><FaTimes /> Cancelar</button>
                            </div>
                        )}
                        <button type="button" className="btn-delete" onClick={handleDelete}><FaTrash /> Eliminar Cuenta</button>
                    </div>
                </form>
            </div>
        </div>
    );
}