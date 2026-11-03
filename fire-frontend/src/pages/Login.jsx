import { useState } from "react";
import API from "../services/api_fire";
import "../styles/login.css";
import { useNavigate, Link } from "react-router-dom";
import { setToken, setRole, setNombre, setUser, setLocationId } from "../utils/auth";
import logoFireSy from "../assets/images/fireSy_log3.png";
import { useGoogleLogin } from "@react-oauth/google";
import { useToastGlobal } from "../components/ui/ToastContext";
import ModalMessage from "../components/modal/ModalMessage";
import { BiArrowBack } from "react-icons/bi";

// Detecta si el backend no responde (sin conexión, caído o dormido)
const isServerDown = (err) =>
  !err?.response ||
  err?.code === "ERR_NETWORK" ||
  err?.response?.status >= 502;

export default function Login() {
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [step, setStep] = useState("email");
  const [password, setPassword] = useState("");
  const [showServerModal, setShowServerModal] = useState(false);
  const navigate = useNavigate();
  const { showToast } = useToastGlobal();

  // Lógica común para email, Google, Facebook y Apple
  const handleAuthSuccess = (data) => {
    setToken(data.access_token);
    setRole(data.role);
    setNombre(data.nombre);
    setUser({ ...data, _id: data._id || data.id });
    setLocationId(data.vivienda?.location_id);

    if (data.perfil_completo === false) {
      showToast("¡Bienvenid@!", "Completa tus datos para continuar", "warning");
      setTimeout(() => {
        navigate("/register", {
          state: {
            completarPerfil: true,
            userId: data._id || data.id,
            email: data.email,
            nombre: data.nombre,
            apellido: data.apellido || "",
          },
        });
      }, 1000);
    } else {
      sessionStorage.setItem(
        "firesy_welcome",
        JSON.stringify({
          titulo: "¡Bienvenid@ de nuevo!",
          descripcion: "Accede a tu panel",
        })
      );
      navigate("/dashboard");
    }
  };

  const handleContinue = async (e) => {
    e.preventDefault();
    if (step === "email") {
      setStep("password");
      return;
    }
    try {
      const { data } = await API.post("/auth/login", { email, password });
      if (data.access_token) handleAuthSuccess(data);
    } catch (err) {
      if (isServerDown(err)) {
        setError("");
        setShowServerModal(true);
        return;
      }
      setError(err.response?.data?.detail || "Credenciales incorrectas");
    }
  };

  // Volver al paso del correo (limpia contraseña y error)
  const handleBack = () => {
    setStep("email");
    setPassword("");
    setError("");
  };

  // google
  const handleGoogleLogin = useGoogleLogin({
    onSuccess: async (tokenResponse) => {
      try {
        const { data } = await API.post("/auth/google", {
          token: tokenResponse.access_token,
        });
        if (data.access_token) handleAuthSuccess(data);
      } catch (err) {
        if (isServerDown(err)) {
          setError("");
          setShowServerModal(true);
          return;
        }
        setError("Error al iniciar sesión con Google");
      }
    },
    onError: () => setError("Error al iniciar sesión con Google"),
  });

  // facebook
  const handleFacebookLogin = () => {
    if (!window.FB) {
      setError("Facebook no está disponible, intenta recargar la página");
      return;
    }
    window.FB.login(
      (response) => {
        if (!response.authResponse) {
          setError("Login con Facebook cancelado");
          return;
        }
        // FB.login no acepta callbacks async, por eso va dentro de una función interna
        (async () => {
          try {
            const { data } = await API.post("/auth/facebook", {
              token: response.authResponse.accessToken,
            });
            if (data.access_token) handleAuthSuccess(data);
          } catch (err) {
            if (isServerDown(err)) {
              setError("");
              setShowServerModal(true);
              return;
            }
            setError(
              err.response?.data?.detail || "Error al iniciar sesión con Facebook"
            );
          }
        })();
      },
      { scope: "email,public_profile" }
    );
  };

  // apple
  const handleAppleLogin = async () => {
    if (!window.AppleID) {
      setError("Apple Sign In no está disponible, intenta recargar la página");
      return;
    }
    try {
      const response = await window.AppleID.auth.signIn();
      const { data } = await API.post("/auth/apple", {
        id_token: response.authorization.id_token,
        code: response.authorization.code,
        user: response.user || {},
      });
      if (data.access_token) handleAuthSuccess(data);
    } catch (err) {
      if (err?.error === "popup_closed_by_user") {
        setError("Login con Apple cancelado");
      } else if (isServerDown(err)) {
        setError("");
        setShowServerModal(true);
      } else {
        setError(
          err.response?.data?.detail || "Error al iniciar sesión con Apple"
        );
      }
    }
  };

  return (
    <div className="firesy-wrapper">
      <div className="firesy-left" />

      <div className="firesy-right">
        <div className="firesy-form-container">
          <div className="firesy-logo">
            <img src={logoFireSy} alt="Logo FireSy" className="firesy-logo-icon" />
          </div>

          <h2 className="firesy-greeting">¡Hola!</h2>
          <p className="firesy-subtitle">
            Ingresa a tu cuenta y accede a los avisos que contactaste, tus
            favoritos, las búsquedas guardadas ¡y más!
          </p>

          {error && <div className="firesy-alert error">{error}</div>}

          <form onSubmit={handleContinue} className="firesy-form">
            {step === "email" ? (
              <>
                <label className="firesy-label">Ingresa tu email</label>
                <input
                  type="email"
                  placeholder="example@domain.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="firesy-input"
                  required
                />
              </>
            ) : (
              <>
                <div className="firesy-back-row">
                  <button
                    type="button"
                    className="firesy-back-btn"
                    onClick={handleBack}
                    aria-label="Volver al correo"
                  >
                    <BiArrowBack />
                  </button>
                  <span className="firesy-back-email">{email}</span>
                </div>
                <label className="firesy-label">Contraseña</label>
                <input
                  type="password"
                  placeholder="**********"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="firesy-input"
                  autoFocus
                  required
                />
              </>
            )}
            <button type="submit" className="firesy-btn-primary">Continuar</button>
          </form>

          <div className="firesy-divider"><span>O ingresa con</span></div>

          <div className="firesy-social">
            <button className="firesy-social-btn google" onClick={() => handleGoogleLogin()} aria-label="Google">
              <svg viewBox="0 0 24 24" width="22" height="22">
                <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
                <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
              </svg>
            </button>

            <button className="firesy-social-btn facebook" onClick={handleFacebookLogin} aria-label="Facebook">
              <svg viewBox="0 0 24 24" width="22" height="22">
                <path fill="#1877F2" d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
              </svg>
            </button>

            {window.AppleID && (
              <button className="firesy-social-btn apple" onClick={handleAppleLogin} aria-label="Apple">
                <svg viewBox="0 0 24 24" width="22" height="22" fill="white">
                  <path d="M18.71 19.5c-.83 1.24-1.71 2.45-3.05 2.47-1.34.03-1.77-.79-3.29-.79-1.53 0-2 .77-3.27.82-1.31.05-2.3-1.32-3.14-2.53C4.25 17 2.94 12.45 4.7 9.39c.87-1.52 2.43-2.48 4.12-2.51 1.28-.02 2.5.87 3.29.87.78 0 2.26-1.07 3.8-.91.65.03 2.47.26 3.64 1.98-.09.06-2.17 1.28-2.15 3.81.03 3.02 2.65 4.03 2.68 4.04-.03.07-.42 1.44-1.38 2.83M13 3.5c.73-.83 1.94-1.46 2.94-1.5.13 1.17-.34 2.35-1.04 3.19-.69.85-1.83 1.51-2.95 1.42-.15-1.15.41-2.35 1.05-3.11z" />
                </svg>
              </button>
            )}
          </div>

          <div className="firesy-register-box">
            <span>¿Aún no tienes cuenta?</span>
            <Link to="/register" className="firesy-register-link">Regístrate aquí</Link>
          </div>
        </div>
      </div>

      {/* Modal: backend sin conexión */}
      <ModalMessage
        isOpen={showServerModal}
        onClose={() => setShowServerModal(false)}
        title="Servidor no disponible"
        icon={<span style={{ fontSize: 64 }}>🔌</span>}
        description={
          <>
            El servidor está disponible de{" "}
            <b>lunes a sábado, de 11:00 am a 10:00 pm</b>.
            <br />
            <br />
            Si necesitas que se reactive, escríbenos por correo{" "}
            
          </>
        }
        buttonText="Entendido"
      />
    </div>
  );
}