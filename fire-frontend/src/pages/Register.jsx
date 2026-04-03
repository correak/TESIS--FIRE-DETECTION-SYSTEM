import { useState, useRef, useEffect } from "react";
import { FaUser, FaLock, FaIdCard, FaPhone, FaMapMarkerAlt, FaEnvelope, FaHome, FaChevronDown, FaBuilding, FaHashtag, FaInfoCircle, FaArrowRight, FaCheckCircle } from "react-icons/fa";
import { useNavigate, Link } from "react-router-dom";
import API from "../services/api_fire";
import "../styles/register.css";
import { FaMapMarker } from "react-icons/fa";


export default function Register() {
  const [form, setForm] = useState({
    email: "", password: "", nombre: "", apellido: "", dni: "",
    telefono: "", direccion: "", role: "user", tipo_location: "casa",
    location_id: "", nombre_lugar: "", numero_residencia: "", referencia: ""
  });

  const [isOpen, setIsOpen] = useState(false);
  const navigate = useNavigate();
  const dropdownRef = useRef(null);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const handleSelect = (value) => {
    setForm({ ...form, tipo_location: value });
    setIsOpen(false);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    let finalLocationId = "";
    if (form.tipo_location === "casa") {
      finalLocationId = `CA${form.nombre?.charAt(0).toUpperCase()}${form.dni}1`;
    } else {
      finalLocationId = form.location_id;
      if (!finalLocationId) return alert("Ingresa el ID del complejo.");
    }

    const dataToSend = {
      ...form,
      vivienda: {
        location_id: finalLocationId,
        tipo: form.tipo_location,
        direccion: form.direccion,
        nombre_lugar: form.nombre_lugar || (form.tipo_location === "casa" ? `Casa de ${form.nombre}` : "Edificio"),
        numero_residencia: form.numero_residencia,
        referencia: form.referencia
      }
    };

    try {
      await API.post("/auth/register", dataToSend);
      alert(`Registro exitoso. ID: ${finalLocationId}`);
      navigate("/login");
    } catch (err) {
      alert("Error: " + (err.response?.data?.detail || "Error de conexión"));
    }
  };

  return (
    <div className="login-page-wrapper1">
      <div className="login-content-center1">
        <div className="modern-register-card">
          <div className="register-branding">

            <h2>Crea tu cuenta</h2>
          </div>

          <form onSubmit={handleSubmit} className="modern-form">

            <div className="form-section-header">
              <span> <FaUser />  Información Personal</span>
            </div>

            <div className="form-grid">
              <div className="input-field">

                <input name="nombre" placeholder="Nombres" onChange={handleChange} required />
              </div>
              <div className="input-field">

                <input name="apellido" placeholder="Apellidos" onChange={handleChange} required />
              </div>
            </div>

            <div className="form-grid">
              <div className="input-field">

                <input name="dni" placeholder="DNI" onChange={handleChange} required maxLength={8} />
              </div>
              <div className="input-field">

                <input name="telefono" placeholder="Teléfono" onChange={handleChange} required />
              </div>
            </div>

            <div className="input-field">

              <input name="email" type="email" placeholder="Correo electrónico" onChange={handleChange} required />
            </div>

            <div className="input-field">

              <input name="password" type="password" placeholder="Contraseña de acceso" onChange={handleChange} required />
            </div>

            <div className="form-section-header">
              <span> <FaMapMarker />     Ubicación y Vivienda</span>
            </div>

            <div className="custom-combobox-container" ref={dropdownRef}>
              <div className={`combobox-display ${isOpen ? 'active' : ''}`} onClick={() => setIsOpen(!isOpen)}>

                <span className="selected-text">
                  {form.tipo_location === "casa" ? "Vivienda Independiente (Casa)" : "Departamento / Condominio"}
                </span>
                <FaChevronDown className={`select-arrow ${isOpen ? 'rotate' : ''}`} />
              </div>

              {isOpen && (
                <ul className="combobox-dropdown">
                  <li onClick={() => handleSelect("casa")} className={form.tipo_location === "casa" ? "active" : ""}>
                    Vivienda Independiente (Casa)
                  </li>
                  <li onClick={() => handleSelect("complejo")} className={form.tipo_location === "complejo" ? "active" : ""}>
                    Departamento / Condominio
                  </li>
                </ul>
              )}
            </div>

            {form.tipo_location === "complejo" && (
              <div className="input-field highlight">

                <input name="location_id" placeholder="ID del Complejo" onChange={handleChange} required />
              </div>
            )}

            <div className="input-field">

              <input name="nombre_lugar" placeholder="Nombre del Edificio / Residencial" onChange={handleChange} />
            </div>

            <div className="form-grid-70-30">
              <div className="input-field">

                <input name="direccion" placeholder="Dirección exacta" onChange={handleChange} required />
              </div>
              <div className="input-field">

                <input name="numero_residencia" placeholder="N°/Dpto" onChange={handleChange} />
              </div>
            </div>

            <div className="input-field">

              <input name="referencia" placeholder="Referencia de ubicación" onChange={handleChange} />
            </div>

            <div className="button_sumint_n">
              <button type="submit" className="modern-submit-btn">
                <span>Registrarse</span>
                <FaArrowRight />
              </button>
            </div>
          </form>

          <div className="modern-register-footer">
            <p>¿Ya tienes una cuenta?</p>
            <Link to="/login" className="login-accent-link">Iniciar Sesión</Link>
          </div>
        </div>
      </div>
    </div>
  );
}