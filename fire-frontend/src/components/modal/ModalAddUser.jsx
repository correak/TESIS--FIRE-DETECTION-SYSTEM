import { useState } from "react";
import { FaTimes, FaUserShield, FaCheckCircle } from "react-icons/fa";
import API from "../../services/api_fire";
import "../../styles/modalAddUser.css";

export default function ModalAddUser({ isOpen, onClose, onSuccess }) {
    const [formData, setFormData] = useState({
        nombre: "",
        apellido: "",
        email: "",
        password: "",
        dni: "",
        telefono: "",
    });
    const [exitoso, setExitoso] = useState(false);
    const [cargando, setCargando] = useState(false);

    if (!isOpen) return null;

    const soloNumeros = (e, field) => {
        const valor = e.target.value.replace(/\D/g, '');
        setFormData({...formData, [field]: valor});
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (formData.dni.length !== 7) return alert("El DNI debe tener exactamente 7 dígitos.");
        if (formData.telefono.length < 9) return alert("El teléfono debe tener al menos 9 dígitos.");

        setCargando(true);
        const dataToSend = {
            nombre: formData.nombre,
            apellido: formData.apellido,
            email: formData.email,
            password: formData.password,
            dni: formData.dni,
            telefono: formData.telefono,
            role: "adminlocal",
            vivienda: {
                location_id: null,
                tipo: "complejo",
                direccion: "Sede Administrativa Complejo",
                nombre_lugar: "Administración",
                numero_residencia: null,
                referencia: null
            }
        };
        try {
            await API.post("/auth/register", dataToSend);
            setCargando(false);
            setExitoso(true);
            onSuccess();
            setTimeout(() => {
                setExitoso(false);
                setFormData({ nombre: "", apellido: "", email: "", password: "", dni: "", telefono: "" });
                onClose();
            }, 2800);
        } catch (error) {
            setCargando(false);
            alert("Error al registrar: " + (error.response?.data?.detail || "Datos inválidos"));
        }
    };

    if (exitoso) {
        return (
            <div className="modal-overlay">
                <div className="modal-success">
                    <div className="success-circle">
                        <FaCheckCircle />
                    </div>
                    <h2 className="success-titulo">¡Registro Exitoso!</h2>
                    <p className="success-sub">
                        <strong>{formData.nombre} {formData.apellido}</strong> fue agregado<br />
                        como Administrador Local.
                    </p>
                    <div className="success-barra">
                        <div className="success-barra-fill"></div>
                    </div>
                </div>
            </div>
        );
    }

    return (
        <div className="modal-overlay">
            <div className="modal-container">
                <div className="modal-header">
                    <h3><FaUserShield /> Registrar Admin Local</h3>
                    <button onClick={onClose} className="close-btn"><FaTimes /></button>
                </div>
                <form onSubmit={handleSubmit}>
                    <div className="modal-grid">
                        <input
                            placeholder="Nombre"
                            value={formData.nombre}
                            onChange={e => setFormData({...formData, nombre: e.target.value.slice(0, 80)})}
                            required
                        />
                        <input
                            placeholder="Apellido"
                            value={formData.apellido}
                            onChange={e => setFormData({...formData, apellido: e.target.value.slice(0, 80)})}
                            required
                        />
                        <input
                            type="email"
                            placeholder="Email"
                            onChange={e => setFormData({...formData, email: e.target.value})}
                            required
                        />
                        <input
                            type="password"
                            placeholder="Contraseña"
                            onChange={e => setFormData({...formData, password: e.target.value})}
                            required
                        />
                        <input
                            placeholder="DNI (7 dígitos)"
                            value={formData.dni}
                            onChange={e => soloNumeros(e, 'dni')}
                            maxLength={7}
                            required
                        />
                        <input
                            placeholder="Teléfono"
                            value={formData.telefono}
                            onChange={e => soloNumeros(e, 'telefono')}
                            maxLength={12}
                            required
                        />
                        <div className="input-group-full">
                            <select className="modal-select" disabled>
                                <option value="adminlocal">Administrador Local</option>
                            </select>
                        </div>
                    </div>
                    <button type="submit" className="btn-confirm-add" disabled={cargando}>
                        {cargando ? (
                            <span className="btn-loading">
                                <span className="spinner-btn"></span> Registrando...
                            </span>
                        ) : "Registrarse"}
                    </button>
                </form>
            </div>
        </div>
    );
}