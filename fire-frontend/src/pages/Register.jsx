import { useState, useRef, useEffect } from "react";
import { FaUser, FaMapMarkerAlt, FaArrowRight, FaChevronDown, FaCheckCircle, FaTimes, FaShieldAlt } from "react-icons/fa";
import { useNavigate, Link } from "react-router-dom";
import API from "../services/api_fire";
import "../styles/register.css";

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
  const [form, setForm] = useState({
    email: "", password: "", nombre: "", apellido: "", dni: "",
    telefono: "", direccion: "", role: "user", tipo_location: "casa",
    location_id: "", nombre_lugar: "", numero_residencia: "", referencia: ""
  });
  const [isOpen, setIsOpen] = useState(false);
  const [exitoso, setExitoso] = useState(false);
  const [aceptaTerminos, setAceptaTerminos] = useState(false);
  const [verTerminos, setVerTerminos] = useState(false);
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

  const soloNumeros = (field, valor) => {
    setForm({ ...form, [field]: valor.replace(/\D/g, '') });
  };

  const soloLetras = (field, valor) => {
    setForm({ ...form, [field]: valor.replace(/[0-9]/g, '').slice(0, 80) });
  };

  const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const handleSelect = (value) => {
    setForm({ ...form, tipo_location: value });
    setIsOpen(false);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (form.nombre.trim() === "") return alert("Ingresa tu nombre.");
    if (form.apellido.trim() === "") return alert("Ingresa tu apellido.");
    if (form.dni.length !== 7) return alert("El DNI debe tener exactamente 7 dígitos.");
    if (form.telefono.length < 9) return alert("El teléfono debe tener al menos 9 dígitos.");
    if (!aceptaTerminos) return alert("Debes aceptar los términos y condiciones para continuar.");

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
      setExitoso(true);
      setTimeout(() => {
        setExitoso(false);
        navigate("/login");
      }, 3000);
    } catch (err) {
      alert("Error: " + (err.response?.data?.detail || "Error de conexión"));
    }
  };

  if (exitoso) {
    return (
      <div className="reg-page">
        <div className="reg-success">
          <div className="reg-success-icono"><FaCheckCircle /></div>
          <h2 className="reg-success-titulo">¡Registro Exitoso!</h2>
          <p className="reg-success-sub">
            Bienvenido/a <strong>{form.nombre} {form.apellido}</strong>.<br />
            Redirigiendo al inicio de sesión...
          </p>
          <div className="reg-success-barra">
            <div className="reg-success-barra-fill"></div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="reg-page">
      {verTerminos && <ModalTerminos onCerrar={() => setVerTerminos(false)} />}

      <div className="reg-card">
        <h2 className="reg-titulo">Crea tu cuenta</h2>
        <div className="reg-divider"></div>

        <form onSubmit={handleSubmit}>
          <div className="reg-dos-columnas">

            {/* ── Columna izquierda ── */}
            <div className="reg-columna">
              <p className="reg-seccion-titulo"><FaUser className="reg-seccion-icon" /> Nombres y Apellidos</p>
              <input className="reg-input" placeholder="Nombre" value={form.nombre} onChange={e => soloLetras('nombre', e.target.value)} required />
              <input className="reg-input" placeholder="Apellidos" value={form.apellido} onChange={e => soloLetras('apellido', e.target.value)} required />

              <p className="reg-seccion-titulo" style={{marginTop: '1.25rem'}}>DNI</p>
              <input className="reg-input" placeholder="7 dígitos" value={form.dni} onChange={e => soloNumeros('dni', e.target.value)} maxLength={7} required />

              <p className="reg-seccion-titulo" style={{marginTop: '1.25rem'}}>Celular</p>
              <input className="reg-input" placeholder="Número de teléfono" value={form.telefono} onChange={e => soloNumeros('telefono', e.target.value)} maxLength={9} required />

              <p className="reg-seccion-titulo" style={{marginTop: '1.25rem'}}><FaMapMarkerAlt className="reg-seccion-icon" /> Ubicación y vivienda</p>
              <div className="reg-combobox" ref={dropdownRef}>
                <div className={`reg-combobox-display ${isOpen ? 'activo' : ''}`} onClick={() => setIsOpen(!isOpen)}>
                  <span>{form.tipo_location === "casa" ? "Vivienda Independiente (Casa)" : "Departamento / Condominio"}</span>
                  <FaChevronDown className={`reg-chevron ${isOpen ? 'rotado' : ''}`} />
                </div>
                {isOpen && (
                  <ul className="reg-combobox-dropdown">
                    <li onClick={() => handleSelect("casa")} className={form.tipo_location === "casa" ? "activo" : ""}>Vivienda Independiente (Casa)</li>
                    <li onClick={() => handleSelect("complejo")} className={form.tipo_location === "complejo" ? "activo" : ""}>Departamento / Condominio</li>
                  </ul>
                )}
              </div>
              {form.tipo_location === "complejo" && (
                <input className="reg-input reg-input-highlight" name="location_id" placeholder="ID del Complejo" onChange={handleChange} required />
              )}
              <input className="reg-input" name="direccion" placeholder="Dirección del domicilio" onChange={handleChange} required />
            </div>

            {/* ── Columna derecha ── */}
            <div className="reg-columna">
              <p className="reg-seccion-titulo">✉ Correo electrónico</p>
              <input className="reg-input" type="email" name="email" placeholder="correo@ejemplo.com" onChange={handleChange} required />

              <p className="reg-seccion-titulo" style={{marginTop: '1.25rem'}}>🔑 Contraseña</p>
              <input className="reg-input" type="password" name="password" placeholder="Ingresa tu contraseña" onChange={handleChange} required />

              <p className="reg-seccion-titulo" style={{marginTop: '1.25rem'}}>N° Departamento</p>
              <input className="reg-input" name="numero_residencia" placeholder="Ingresa aquí" onChange={handleChange} />

              <p className="reg-seccion-titulo" style={{marginTop: '1.25rem'}}>Referencia de domicilio</p>
              <input className="reg-input" name="referencia" placeholder="Referencia" onChange={handleChange} />

              <p className="reg-seccion-titulo" style={{marginTop: '1.25rem'}}>Nombre del Edificio / Residencial</p>
              <input className="reg-input" name="nombre_lugar" placeholder="Nombre del lugar" onChange={handleChange} />
            </div>
          </div>

          {/* ── Términos ── */}
          <div className="reg-terminos">
            <label className="reg-terminos-label">
              <input
                type="checkbox"
                checked={aceptaTerminos}
                onChange={e => setAceptaTerminos(e.target.checked)}
                className="reg-checkbox"
              />
              <span>
                He leído y acepto la{' '}
                <button type="button" className="reg-terminos-link" onClick={() => setVerTerminos(true)}>
                  Política de Privacidad y Seguridad
                </button>
              </span>
            </label>
          </div>

          <div className="reg-footer-form">
            <button type="submit" className="reg-btn-submit" disabled={!aceptaTerminos}>
              Registrarse <FaArrowRight />
            </button>
          </div>
        </form>

        <div className="reg-footer">
          <p>¿Ya tienes una cuenta? <Link to="/login" className="reg-link">Iniciar Sesión</Link></p>
        </div>
      </div>
    </div>
  );
}