import { useState } from "react";
import { useNavigate, Link, useLocation } from "react-router-dom";
import API from "../services/api_fire";
import "../styles/register.css";
import { useToastGlobal } from "../components/ui/ToastContext";
import { setToken, setRole, setNombre, setUser, setLocationId } from "../utils/auth";
import MonitoreoIcon from "../assets/images/register.png";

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
  const sinCorreoReal = completarPerfil && (!form.email || form.email.endsWith("@sin-correo.local"));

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
        // google, facebook, apple
        const userId = location.state?.userId;
        if (!userId) {
          return showToast("Error", "No se encontró tu sesión. Inicia sesión de nuevo.", "error");
        }

        const { data } = await API.put(`/auth/profile/update/${userId}`, {
          dni: form.dni,
          telefono: telefonoLimpio,
          vivienda,
          perfil_completo: true,
          ...(sinCorreoReal && { email: form.email }),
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
        // registro tradicional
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
            {sinCorreoReal && (
              <div className="input-field">
                <label htmlFor="email">Correo electrónico</label>
                <input
                  id="email"
                  name="email"
                  type="email"
                  placeholder="correo@ejemplo.com"
                  value={form.email.endsWith("@sin-correo.local") ? "" : form.email}
                  onChange={handleChange}
                  required
                />
              </div>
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
                  <a
                    href="/politica-privacidad"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="terminos-link-btn"
                  >
                    Política de Privacidad y Seguridad
                  </a>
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
    </div>
  );
}