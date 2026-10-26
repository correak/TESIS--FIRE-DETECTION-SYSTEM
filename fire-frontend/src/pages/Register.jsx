import { useState } from "react";
import { useNavigate, Link, useLocation } from "react-router-dom";
import API from "../services/api_fire";
import "../styles/register.css";
import { useToastGlobal } from "../components/ui/ToastContext";
import { setToken, setRole, setNombre, setUser, setLocationId } from "../utils/auth";
import MonitoreoIcon from "../assets/images/register.png";

function ModalTerminos({ onCerrar }) {
  return (
    <div className="terminos-overlay" onClick={onCerrar}>
      <div className="terminos-modal" onClick={(e) => e.stopPropagation()}>
        <div className="terminos-header">
          <div>
            <h3 className="terminos-titulo">Política de Privacidad y Seguridad</h3>
            <p className="terminos-subtitulo">Basado en ISO/IEC 27001:2022</p>
          </div>
          <button type="button" className="terminos-close" onClick={onCerrar}>
            Cerrar
          </button>
        </div>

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
            FireSy © 2026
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

  const navigate = useNavigate();
  const { showToast } = useToastGlobal();

  const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const obtenerUbicacion = () => {
    if (!navigator.geolocation) {
      setUbicacionEstado("error");
      return showToast("Geolocalización no disponible", "Tu navegador no la soporta.", "error");
    }
    setUbicacionEstado("cargando");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setUbicacionEstado("ok");
      },
      () => {
        setUbicacionEstado("error");
        showToast("Ubicación no disponible", "Actívala e inténtalo de nuevo.", "error");
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };


  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!aceptaTerminos) {
      return showToast("Términos requeridos", "Debes aceptar la Política de Privacidad y Seguridad.", "error");
    }
    if (coords.lat === null || coords.lng === null) {
      return showToast("Falta tu ubicación", "Presiona 'Usar mi ubicación actual' antes de continuar.", "error");
    }

    let locationIdBase = form.location_id;
    if (form.tipo_location === "casa") {
      locationIdBase = `CA${form.nombre?.charAt(0).toUpperCase()}${form.dni}1`;
    } else {
      if (!locationIdBase) return showToast("Falta el ID", "Ingresa el ID del complejo.", "error");
    }

    // Teléfono sin espacios, guiones ni signos
    const telefonoLimpio = form.telefono.replace(/\D/g, "");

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
        const userId = location.state?.userId;
        if (!userId) {
          return showToast("Error", "No se encontró tu sesión. Inicia sesión de nuevo.", "error");
        }

        const { data } = await API.put(`/auth/profile/update/${userId}`, {
          dni: form.dni,
          telefono: telefonoLimpio,
          vivienda,
          perfil_completo: true,
        });

        const usuarioActualizado = {
          ...(data?.user || {}),
          _id: userId,
          email: form.email,
          nombre: form.nombre,
          apellido: form.apellido,
          dni: form.dni,
          telefono: telefonoLimpio,
          vivienda: data?.user?.vivienda || vivienda,
          role: data?.user?.role || "user",
          perfil_completo: true,
        };

        setRole(usuarioActualizado.role);
        setNombre(form.nombre);
        setUser(usuarioActualizado);
        setLocationId(usuarioActualizado.vivienda.location_id);

        sessionStorage.setItem("firesy_welcome", JSON.stringify({
          titulo: "¡Perfil completado!",
          descripcion: "Tu cuenta ya está activa",
        }));
        navigate("/dashboard", { replace: true });
      } else {
        const { data } = await API.post("/auth/register", { ...form, telefono: telefonoLimpio, vivienda });

        setToken(data.access_token);
        setRole(data.role);
        setNombre(data.nombre);
        setUser({
          ...data,
          _id: data._id,
          dni: data.dni || form.dni,
          telefono: data.telefono || telefonoLimpio,
          vivienda: data.vivienda || vivienda,
          perfil_completo: true,
        });
        setLocationId(data.vivienda?.location_id);

        sessionStorage.setItem("firesy_welcome", JSON.stringify({
          titulo: `¡Bienvenid@ ${data.nombre}!`,
          descripcion: "Tu cuenta fue creada",
        }));
        navigate("/dashboard", { replace: true });
      }
    } catch (err) {
      const detail = err.response?.data?.detail;
      const msg = Array.isArray(detail) ? detail.map((d) => d.msg).join(", ") : detail;
      showToast("Error", msg || "Error de conexión", "error");
    }
  };

  return (
    <div className="register-split-wrapper">
      <div className="register-split-left">
        <div className="register-left-image-container">
          <img src={MonitoreoIcon} alt="FireSy" />
        </div>
      </div>

      <div className="register-split-right">
        <div className="register-form-container-clean">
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
                <div className="form-section-header">Información personal</div>
                <div className="form-grid">
                  <div className="input-field">
                    <label htmlFor="nombre">Nombres</label>
                    <input id="nombre" name="nombre" placeholder="Ej. María" value={form.nombre} onChange={handleChange} required />
                  </div>
                  <div className="input-field">
                    <label htmlFor="apellido">Apellidos</label>
                    <input id="apellido" name="apellido" placeholder="Ej. Quispe Rojas" value={form.apellido} onChange={handleChange} required />
                  </div>
                </div>
              </>
            )}

            {completarPerfil && <div className="form-section-header">Datos adicionales</div>}

            <div className="form-grid">
              <div className="input-field">
                <label htmlFor="dni">DNI</label>
                <input id="dni" name="dni" placeholder="8 dígitos" inputMode="numeric" onChange={handleChange} required maxLength={8} />
              </div>
              <div className="input-field">
                <label htmlFor="telefono">Teléfono</label>
                <input id="telefono" name="telefono" placeholder="Ej. 987 654 321" inputMode="tel" onChange={handleChange} required />
              </div>
            </div>

            {!completarPerfil && (
              <>
                <div className="input-field">
                  <label htmlFor="email">Correo electrónico</label>
                  <input id="email" name="email" type="email" placeholder="correo@ejemplo.com" onChange={handleChange} required />
                </div>
                <div className="input-field">
                  <label htmlFor="password">Contraseña</label>
                  <input id="password" name="password" type="password" placeholder="Crea una contraseña" autoComplete="new-password" onChange={handleChange} required />
                </div>
              </>
            )}

            <div className="form-section-header">Ubicación y vivienda</div>

            <div className="input-field">
              <label htmlFor="tipo_location">Tipo de vivienda</label>
              <select id="tipo_location" name="tipo_location" value={form.tipo_location} onChange={handleChange}>
                <option value="casa">Vivienda independiente (casa)</option>
                <option value="complejo">Departamento / Condominio</option>
              </select>
            </div>

            {form.tipo_location === "complejo" && (
              <div className="input-field">
                <label htmlFor="location_id">ID del complejo</label>
                <input id="location_id" name="location_id" placeholder="Ej. TORRES-LIMA-01" onChange={handleChange} required />
              </div>
            )}

            <div className="input-field">
              <label htmlFor="nombre_lugar">Nombre del edificio / residencial <span className="opcional">(opcional)</span></label>
              <input id="nombre_lugar" name="nombre_lugar" placeholder="Ej. Residencial Los Olivos" onChange={handleChange} />
            </div>

            <div className="form-grid-70-30">
              <div className="input-field">
                <label htmlFor="direccion">Dirección</label>
                <input id="direccion" name="direccion" placeholder="Calle, avenida y número" onChange={handleChange} required />
              </div>
              <div className="input-field">
                <label htmlFor="numero_residencia">N° / Dpto.</label>
                <input id="numero_residencia" name="numero_residencia" placeholder="302" onChange={handleChange} />
              </div>
            </div>

            <div className="input-field">
              <label htmlFor="referencia">Referencia <span className="opcional">(opcional)</span></label>
              <input id="referencia" name="referencia" placeholder="Ej. Frente al parque" onChange={handleChange} />
            </div>

            <div className="ubicacion-gps-box">
              <button type="button" className="ubicacion-gps-btn" onClick={obtenerUbicacion}>
                {ubicacionEstado === "cargando" ? "Obteniendo ubicación..." : "Usar mi ubicación actual"}
              </button>
              {ubicacionEstado === "ok" && (
                <span className="ubicacion-gps-ok">
                  Ubicación capturada ({coords.lat.toFixed(4)}, {coords.lng.toFixed(4)})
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
              {completarPerfil ? "Completar registro" : "Registrarse"}
            </button>
          </form>

          <div className="modern-register-footer">
            <p>¿Ya tienes una cuenta?</p>
            <Link to="/login" className="login-accent-link">Iniciar sesión</Link>
          </div>
        </div>
      </div>

      {mostrarTerminos && <ModalTerminos onCerrar={() => setMostrarTerminos(false)} />}
    </div>
  );
}