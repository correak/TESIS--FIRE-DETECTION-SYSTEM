import { useState } from "react";
import { FaUser, FaLock } from "react-icons/fa";
import API from "../services/api_fire";
import logoProyecto from "../assets/images/flint_ver1.png";
import "../styles/login.css";
import { useNavigate, Link } from "react-router-dom";

import { setToken, setRole, setNombre, setUser } from "../utils/auth";


export default function Login() {
  const [form, setForm] = useState({ email: "", password: "" });
  const [msg, setMsg] = useState("");
  const [error, setError] = useState("");
  const navigate = useNavigate();



  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      const { data } = await API.post("/auth/login", form);

      if (data.access_token) {
        setToken(data.access_token);
        setRole(data.role);
        setNombre(data.nombre);

        const userToStore = {
          ...data,
          _id: data._id || data.id
        };

        setUser(userToStore);
        setMsg("¡Bienvenida de nuevo!");

        setTimeout(() => {
          navigate("/dashboard");
        }, 1000);
      }
    } catch (err) {
      setError(err.response?.data?.detail || "Credenciales incorrectas");
    }
  };
  
  return (
    <div className="login-page-wrapper">
      <div className="login-content-center">
        <div className="logo-container-top">
          <img src={logoProyecto} alt="Logo Proyecto" className="main-logo" />
        </div>

        <div className="login-card">
          <div className="avatar-header">
            <div className="avatar-circle">
              <FaUser size={35} color="white" />
            </div>
          </div>

          {msg && <div className="alert success">{msg}</div>}
          {error && <div className="alert error">{error}</div>}

          <form onSubmit={handleSubmit} className="login-form">
            <div className="input-group">
              <FaUser className="icon-inside" />
              <input
                name="email"
                type="email"
                placeholder="Username"
                onChange={handleChange} 
                required
              />
            </div>

            <div className="input-group">
              <FaLock className="icon-inside" />
              <input
                name="password"
                type="password"
                placeholder="**********"
                onChange={handleChange} 
                required
              />
            </div>

            <button type="submit" className="btn-login">LOGIN</button>
          </form>

          <div className="footer-links">
            <label className="remember">
              <input type="checkbox" /> Remember me
            </label>
            <Link to="/register" className="forgot">
              Registrarme
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}