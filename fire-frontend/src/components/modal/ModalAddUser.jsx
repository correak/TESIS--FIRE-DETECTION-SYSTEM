import { useState } from "react";
import { FaTimes, FaUserShield, FaIdCard } from "react-icons/fa";
import API from "../../services/api_fire";
import "../../styles/modalAddUser.css";

export default function ModalAddUser({ isOpen, onClose, onSuccess }) {
    const [formData, setFormData] = useState({
        nombre: "",
        apellido: "",
        email: "",
        password: "",
        role: "adminlocal",
        dni: "",
        telefono: "",
        location_id: "",
    });

    if (!isOpen) return null;

    const handleSubmit = async (e) => {
        e.preventDefault();

        const dataToSend = {
            nombre: formData.nombre,
            apellido: formData.apellido,
            email: formData.email,
            password: formData.password,
            dni: formData.dni,
            telefono: formData.telefono,
            role: formData.role,
            vivienda: {
                location_id: formData.role === "adminlocal" ? formData.location_id : null,
                tipo: formData.role === "adminlocal" ? "complejo" : null,
                direccion: formData.role === "adminlocal" ? "Sede Administrativa Complejo" : null,
                nombre_lugar: formData.role === "adminlocal" ? "Administración" : null,
                numero_residencia: null,
                referencia: null
            }
        };

        try {
            await API.post("/auth/register", dataToSend);
            alert(`Personal (${formData.role}) registrado con éxito`);
            onSuccess();
            onClose();
        } catch (error) {
            console.error("Error detallado:", error.response?.data);
            alert("Error al registrar: " + (error.response?.data?.detail || "Datos inválidos"));
        }
    };

    return (
        <div className="modal-overlay">
            <div className="modal-container">
                <div className="modal-header">
                    <h3><FaUserShield /> Registrar Personal Staff</h3>
                    <button onClick={onClose} className="close-btn"><FaTimes /></button>
                </div>
                <form onSubmit={handleSubmit}>
                    <div className="modal-grid">
                        <input placeholder="Nombre" onChange={e => setFormData({...formData, nombre: e.target.value})} required />
                        <input placeholder="Apellido" onChange={e => setFormData({...formData, apellido: e.target.value})} required />
                        
                        <input type="email" placeholder="Email Corporativo" onChange={e => setFormData({...formData, email: e.target.value})} required />
                        <input type="password" placeholder="Contraseña Temporal" onChange={e => setFormData({...formData, password: e.target.value})} required />
                        
                        <input placeholder="DNI" onChange={e => setFormData({...formData, dni: e.target.value})} required maxLength={8} />
                        <input placeholder="Teléfono" onChange={e => setFormData({...formData, telefono: e.target.value})} required />
                        
                        <div className="input-group-full">
                            <label style={{fontSize: '12px', color: '#666', marginBottom: '5px', display: 'block'}}>Asignar Privilegios:</label>
                            <select 
                                value={formData.role} 
                                onChange={e => setFormData({...formData, role: e.target.value})}
                                className="modal-select"
                            >
                                <option value="adminlocal">Administrador Local (Gestión de Edificio)</option>
                                <option value="analista">Analista (Gestión Global de Datos)</option>
                            </select>
                        </div>
                        
                        {formData.role === "adminlocal" && (
                            <div className="input-group-full animate-fade-in">
                                <input 
                                    placeholder="ID de Complejo a Administrar" 
                                    onChange={e => setFormData({...formData, location_id: e.target.value})} 
                                    required 
                                    className="highlight-input"
                                />
                                <small style={{color: '#b709bd', fontSize: '10px'}}>* Obligatorio para vincular al Admin con su sede.</small>
                            </div>
                        )}
                    </div>
                    <button type="submit" className="btn-confirm-add">Crear Cuenta de Staff</button>
                </form>
            </div>
        </div>
    );
}