import { useState, useRef, useEffect } from "react";
import { FaUser, FaLock, FaIdCard, FaPhone, FaMapMarkerAlt, FaEnvelope, FaHome, FaChevronDown, FaBuilding, FaHashtag, FaInfoCircle, FaArrowRight, FaCheckCircle, FaCrosshairs, FaShieldAlt, FaTimes } from "react-icons/fa";
import { useNavigate, Link, useLocation } from "react-router-dom";
import API from "../services/api_fire";
import "../styles/register.css";
import { FaMapMarker } from "react-icons/fa";
import { useToastGlobal } from "../components/ui/ToastContext";
import { setToken, setRole, setNombre, setUser, setLocationId } from "../utils/auth";

function ModalTerminos({ onCerrar }) {
  return (
    <div className="terminos-overlay" onClick={onCerrar}>
      <div className="terminos-modal" onClick={e => e.stopPropagation()}>
        <div className="terminos-header">
          <div className="terminos-header-left">
            <FaShieldAlt className="terminos-icono" />
            <div>
              <h3 className="terminos-titulo">Política de Privacidad y Seguridad</h3>
              <p className="terminos-subtitulo">Basado en ISO/IEC 27001:2022</p>
            </div>
          </div>
          <button className="terminos-close" onClick={onCerrar}><FaTimes /></button>
        </div>
        <div className="terminos-divider"></div>
        <div className="terminos-contenido">

          <div className="terminos-seccion">
            <h4>1. Objeto y Ámbito de Aplicación</h4>
            <p>El presente documento establece la Política de Seguridad de la Información del Sistema FireSy, desarrollado para la detección temprana de incendios en hogares de Lima Metropolitana. Esta política es de cumplimiento obligatorio para todos los usuarios registrados en la plataforma y se alinea con los principios del estándar internacional ISO/IEC 27001:2022.</p>
          </div>

          <div className="terminos-seccion">
            <h4>2. Principios de Seguridad de la Información</h4>
            <p>FireSy garantiza la protección de la información bajo tres pilares fundamentales:</p>
            <ul>
              <li><strong>Confidencialidad:</strong> Los datos personales del usuario (nombre, DNI, dirección, teléfono) son tratados con carácter confidencial y no serán compartidos con terceros sin consentimiento expreso.</li>
              <li><strong>Integridad:</strong> La plataforma implementa mecanismos de control para asegurar que la información no sea alterada de manera no autorizada.</li>
              <li><strong>Disponibilidad:</strong> Se garantiza el acceso continuo al sistema para los usuarios autorizados, con mecanismos de recuperación ante fallos.</li>
            </ul>
          </div>

          <div className="terminos-seccion">
            <h4>3. Recolección y Tratamiento de Datos Personales</h4>
            <p>Los datos recopilados durante el registro incluyen: nombre completo, documento de identidad (DNI), dirección de domicilio, número de teléfono y correo electrónico. Estos datos son utilizados exclusivamente para:</p>
            <ul>
              <li>Identificar al usuario dentro del sistema.</li>
              <li>Enviar notificaciones de alerta ante eventos de detección de incendio.</li>
              <li>Gestionar la ubicación del sensor IoT asociado al hogar del usuario.</li>
            </ul>
          </div>

          <div className="terminos-seccion">
            <h4>4. Control de Acceso</h4>
            <p>Conforme al Anexo A.9 de ISO/IEC 27001:2022, el sistema implementa control de acceso basado en roles (RBAC). Cada usuario accede únicamente a los recursos y funcionalidades correspondientes a su nivel de privilegio asignado (Usuario, Administrador Local, Analista o SuperAdmin).</p>
          </div>

          <div className="terminos-seccion">
            <h4>5. Gestión de Contraseñas</h4>
            <p>Las contraseñas son almacenadas mediante algoritmos de hash criptográfico. El usuario es responsable de mantener la confidencialidad de sus credenciales de acceso. FireSy no almacena contraseñas en texto plano bajo ninguna circunstancia.</p>
          </div>

          <div className="terminos-seccion">
            <h4>6. Seguridad en las Comunicaciones</h4>
            <p>Todas las comunicaciones entre el cliente y el servidor se realizan mediante protocolos seguros (HTTPS/TLS). Los datos transmitidos por los sensores IoT son validados y cifrados antes de ser procesados por el sistema de inteligencia artificial.</p>
          </div>

          <div className="terminos-seccion">
            <h4>7. Notificaciones de Alerta</h4>
            <p>Al registrarse, el usuario consiente recibir notificaciones de alerta a través de los canales configurados (WhatsApp, correo electrónico) en caso de que el sistema detecte condiciones de riesgo de incendio en su hogar. Estas notificaciones son parte esencial del servicio y no pueden desactivarse sin afectar la funcionalidad del sistema.</p>
          </div>

          <div className="terminos-seccion">
            <h4>8. Derechos del Usuario</h4>
            <p>Conforme a la Ley N° 29733 de Protección de Datos Personales del Perú, el usuario tiene derecho a acceder, rectificar, cancelar u oponerse al tratamiento de sus datos personales. Para ejercer estos derechos, puede hacerlo desde la sección "Mi Perfil" de la plataforma.</p>
          </div>

          <div className="terminos-seccion">
            <h4>9. Responsabilidades del Usuario</h4>
            <p>El usuario se compromete a proporcionar información veraz durante el registro, no compartir sus credenciales de acceso con terceros, notificar de inmediato al administrador ante cualquier uso no autorizado de su cuenta, y utilizar la plataforma únicamente para los fines establecidos.</p>
          </div>

          <div className="terminos-seccion">
            <h4>10. Vigencia y Actualizaciones</h4>
            <p>Esta política entra en vigor desde el momento del registro del usuario y puede ser actualizada por el equipo de FireSy. Los usuarios serán notificados ante cambios significativos. El uso continuado de la plataforma implica la aceptación de las versiones actualizadas.</p>
          </div>

          <div className="terminos-version">
            Versión 1.0 — FireSy © 2026 — Basado en ISO/IEC 27001:2022
          </div>
        </div>
      </div>
    </div>
  );
}

export default function Register() {
  const location = useLocation();
  const completarPerfil = location.state?.completarPerfil || false;

  const [form, setForm] = useState({
    email: location.state?.email || "",
    password: "",
    nombre: location.state?.nombre || "",
    apellido: location.state?.apellido || "",
    dni: "", telefono: "", direccion: "", role: "user", tipo_location: "casa",
    location_id: "", nombre_lugar: "", numero_residencia: "", referencia: ""
  });

  const [coords, setCoords] = useState({ lat: null, lng: null });
  const [ubicacionEstado, setUbicacionEstado] = useState("idle");
  const [aceptaTerminos, setAceptaTerminos] = useState(false);
  const [mostrarTerminos, setMostrarTerminos] = useState(false);

  const [isOpen, setIsOpen] = useState(false);
  const navigate = useNavigate();
  const dropdownRef = useRef(null);
  const { showToast } = useToastGlobal();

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

  const obtenerUbicacion = () => {
    if (!navigator.geolocation) {
      setUbicacionEstado("error");
      return showToast("Tu navegador no soporta geolocalización.", "error");
    }
    setUbicacionEstado("cargando");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setUbicacionEstado("ok");
      },
      () => {
        setUbicacionEstado("error");
        showToast("No se pudo obtener tu ubicación. Actívala e inténtalo de nuevo.", "error");
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!aceptaTerminos) {
      return showToast("Debes aceptar la Política de Privacidad y Seguridad para registrarte.", "error");
    }
    if (coords.lat === null || coords.lng === null) {
      return showToast("Necesitamos tu ubicación. Presiona 'Usar mi ubicación actual' antes de continuar.", "error");
    }

    let locationIdBase = form.location_id;
    if (form.tipo_location === "casa") {
      locationIdBase = `CA${form.nombre?.charAt(0).toUpperCase()}${form.dni}1`;
    } else {
      if (!locationIdBase) return showToast("Ingresa el ID del complejo.", "error");
    }

    const vivienda = {
      location_id: locationIdBase,
      tipo: form.tipo_location,
      direccion: form.direccion,
      nombre_lugar: form.nombre_lugar || (form.tipo_location === "casa" ? `Casa de ${form.nombre}` : "Edificio"),
      numero_residencia: form.numero_residencia,
      referencia: form.referencia,
      lat: coords.lat,
      lng: coords.lng,
    };

    try {
      if (completarPerfil) {
        // google, apple, facebook
        await API.put(`/auth/profile/update/${location.state.userId}`, {
          dni: form.dni,
          telefono: form.telefono,
          vivienda,
          perfil_completo: true,
        });
        showToast("¡Perfil completado con éxito!", "success");
        setTimeout(() => navigate("/dashboard"), 1200);
      } else {
        // registro tradicional
        const { data } = await API.post("/auth/register", { ...form, vivienda });

        setToken(data.access_token);
        setRole(data.role);
        setNombre(data.nombre);
        setUser({
          ...data,
          _id: data._id,
          dni: data.dni || form.dni,
          telefono: data.telefono || form.telefono,
          vivienda: data.vivienda || vivienda,
          perfil_completo: true,
        });
        setLocationId(data.vivienda?.location_id);

        showToast(`¡Bienvenid@ ${data.nombre}! Tu cuenta fue creada.`, "success");
        setTimeout(() => navigate("/dashboard"), 1200);
      }
    } catch (err) {
      showToast(err.response?.data?.detail || "Error de conexión", "error");
    }
  };

  return (
    <div className="login-page-wrapper1">
      <div className="login-content-center1">
        <div className="modern-register-card">
          <div className="register-branding">
            <h2>{completarPerfil ? "Completa tu perfil" : "Crea tu cuenta"}</h2>
            {completarPerfil && (
              <p className="register-welcome-sub">
                Hola <strong>{form.nombre}</strong>, solo necesitamos algunos datos más para activar tu cuenta.
              </p>
            )}
          </div>

          <form onSubmit={handleSubmit} className="modern-form">

            {!completarPerfil && (
              <>
                <div className="form-section-header">
                  <span> <FaUser />  Información Personal</span>
                </div>
                <div className="form-grid">
                  <div className="input-field">
                    <input name="nombre" placeholder="Nombres" value={form.nombre} onChange={handleChange} required />
                  </div>
                  <div className="input-field">
                    <input name="apellido" placeholder="Apellidos" value={form.apellido} onChange={handleChange} required />
                  </div>
                </div>
              </>
            )}

            {completarPerfil && (
              <div className="form-section-header">
                <span> <FaIdCard />  Datos adicionales</span>
              </div>
            )}

            <div className="form-grid">
              <div className="input-field">
                <input name="dni" placeholder="DNI" onChange={handleChange} required maxLength={8} />
              </div>
              <div className="input-field">
                <input name="telefono" placeholder="Teléfono" onChange={handleChange} required />
              </div>
            </div>

            {!completarPerfil && (
              <>
                <div className="input-field">
                  <input name="email" type="email" placeholder="Correo electrónico" onChange={handleChange} required />
                </div>
                <div className="input-field">
                  <input name="password" type="password" placeholder="Contraseña de acceso" onChange={handleChange} required />
                </div>
              </>
            )}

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
                <input name="location_id" placeholder="ID del Complejo (ej: TORRES-LIMA-01)" onChange={handleChange} required />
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

            <div className="ubicacion-gps-box">
              <button type="button" className="ubicacion-gps-btn" onClick={obtenerUbicacion}>
                <FaCrosshairs />
                {ubicacionEstado === "cargando" ? "Obteniendo ubicación..." : "Usar mi ubicación actual"}
              </button>
              {ubicacionEstado === "ok" && (
                <span className="ubicacion-gps-ok">
                  <FaCheckCircle /> Ubicación capturada ({coords.lat.toFixed(4)}, {coords.lng.toFixed(4)})
                </span>
              )}
              {ubicacionEstado === "error" && (
                <span className="ubicacion-gps-error">No se pudo obtener tu ubicación, inténtalo de nuevo.</span>
              )}
            </div>

            <div className="terminos-check-row">
              <label className="terminos-check-label">
                <input
                  type="checkbox"
                  checked={aceptaTerminos}
                  onChange={(e) => setAceptaTerminos(e.target.checked)}
                />
                <span>
                  He leído y acepto la{" "}
                  <button type="button" className="terminos-link-btn" onClick={() => setMostrarTerminos(true)}>
                    Política de Privacidad y Seguridad
                  </button>
                </span>
              </label>
            </div>

            <button type="submit" className="modern-submit-btn" disabled={!aceptaTerminos}>
              <span>{completarPerfil ? "Completar registro" : "Registrarse"}</span>
              <FaArrowRight />
            </button>
          </form>

          <div className="modern-register-footer">
            <p>¿Ya tienes una cuenta?</p>
            <Link to="/login" className="login-accent-link">Iniciar Sesión</Link>
          </div>
        </div>
      </div>

      {mostrarTerminos && <ModalTerminos onCerrar={() => setMostrarTerminos(false)} />}
    </div>
  );
}