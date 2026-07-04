import { useState, useEffect } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { FaSignOutAlt, FaBars, FaTimes } from "react-icons/fa";
import {
    BsGrid1X2, BsCameraVideo, BsFire, BsBell,
    BsMap, BsBarChart, BsGear
} from "react-icons/bs";
import { getRole, removeToken, getNombre } from "../../utils/auth";
import "../../styles/sidebar.css";
import { GrNext } from "react-icons/gr";
import { RiSettingsLine } from "react-icons/ri";
import { FaMapLocationDot } from "react-icons/fa6";
import { BiSupport } from "react-icons/bi";
import { MdSpaceDashboard } from "react-icons/md";
import { RiNotificationFill } from "react-icons/ri";
import { BiSolidWebcam } from "react-icons/bi";
import { MdSensors } from "react-icons/md";
import { RiLogoutCircleRLine } from "react-icons/ri";
import logo from "../../assets/images/firesy_icon2.png";
import logoIcon from "../../assets/images/flint_ver4.png";
import {
    BiLineChart,
} from "react-icons/bi";


export default function Sidebar() {
    const location = useLocation();
    const navigate = useNavigate();
    const role = getRole();
    const [userName, setUserName] = useState("Usuario");
    const [isOpen, setIsOpen] = useState(false);
    const [alertCount, setAlertCount] = useState(0);

    useEffect(() => {
        setUserName(getNombre());
    }, []);

    // convierte "03/07/2026 04:35:02" -> objeto Date real
    const parseTimestamp = (ts) => {
        if (!ts) return null;
        const [fecha, hora] = ts.split(" ");
        const [dia, mes, anio] = fecha.split("/").map(Number);
        const [h, m, s] = (hora || "0:0:0").split(":").map(Number);
        return new Date(anio, mes - 1, dia, h, m, s);
    };

    useEffect(() => {
        const fetchAlertCount = async () => {
            try {
                const token = localStorage.getItem("access_token");
                const res = await fetch(`${import.meta.env.VITE_API_URL}/alertas/historial?page=1&limit=50`, {
                    headers: {
                        Authorization: `Bearer ${token}`,
                        "ngrok-skip-browser-warning": "true"
                    },
                });
                if (!res.ok) return;
                const data = await res.json();
                const lista = data?.data || [];

                const ultimaVisitaStr = localStorage.getItem("ultima_visita_alertas");
                const ultimaVisita = ultimaVisitaStr ? new Date(ultimaVisitaStr) : new Date(0);

                const nuevas = lista.filter(a => {
                    const fechaAlerta = parseTimestamp(a.timestamp);
                    return fechaAlerta && fechaAlerta > ultimaVisita;
                });

                setAlertCount(nuevas.length);
            } catch (e) {
                console.error("Error al cargar conteo de alertas:", e);
            }
        };
        fetchAlertCount();
    }, [location.pathname]); // 
    
    const handleLogout = () => {
        removeToken();
        navigate("/login");
    };

    const toggleSidebar = () => setIsOpen(!isOpen);

    const menu = [
        { name: "Dashboard", path: "/dashboard", icon: <MdSpaceDashboard />, roles: ["superadmin", "adminlocal", "user", "analista"] },
        { name: "Monitoreo IA", path: "/monitoreo_ai", icon: <BiSolidWebcam />, roles: ["superadmin", "adminlocal", "user"] },
        { name: "Sensor", path: "/sensors_iot", icon: <MdSensors />, roles: ["superadmin", "adminlocal", "user"] },
        { name: "Alertas", path: "/alertas", icon: <RiNotificationFill />, roles: ["superadmin", "adminlocal", "user", "analista"] },
        { name: "Riesgo", path: "/analisis-riesgo", icon: <BiLineChart />, roles: ["superadmin", "adminlocal"] },
        { name: "Mapa", path: "/mapa", icon: <FaMapLocationDot />, roles: ["superadmin"] },
        { name: "Reportes", path: "/reportes", icon: <BsBarChart />, roles: ["superadmin", "adminlocal"] },
        { name: "Soporte", path: "/soporte", icon: <BiSupport />, roles: ["superadmin", "adminlocal", "user", "analista"] },
        { name: "Configuración", path: "/configuracion-perfil", icon: <RiSettingsLine />, roles: ["superadmin", "adminlocal", "user", "analista"] },
    ];

    return (
        <>
            {isOpen && <div className="sidebar-overlay" onClick={toggleSidebar}></div>}

            <aside className={`sidebar-container ${isOpen ? "open" : ""}`}>
                <div className="sidebar-header">
                    <div className="sidebar-brand">
                        <img
                            src={logo}
                            alt="Firesy"
                            className="sidebar-logo sidebar-logo-full"
                        />
                        <img
                            src={logoIcon}
                            alt="Firesy"
                            className="sidebar-logo sidebar-logo-icon"
                        />
                    </div>
                    <button className="mobile-toggle-inner" onClick={toggleSidebar}>
                        {isOpen ? <GrNext /> : <FaBars />}
                    </button>
                </div>

                <div className="user-profile-mini">
                    <div className="user-profile-row">
                        <div className="user-avatar">{userName.charAt(0).toUpperCase()}</div>
                        <div>
                            <p className="user-name">{userName}</p>
                            <p className="user-role">{role}</p>
                        </div>
                    </div>
                    <div className="user-bar">
                        <div className="user-bar-fill"></div>
                    </div>
                </div>

                <nav className="sidebar-navigation">
                    {menu
                        .filter(item => item.roles.includes(role))
                        .map((item, index) => (
                            <Link
                                key={index}
                                to={item.path}
                                className={`nav-link ${location.pathname === item.path ? "active" : ""}`}
                                onClick={() => setIsOpen(false)}
                            >
                                <span className="nav-icon">{item.icon}</span>
                                <span className="nav-text">{item.name}</span>
                                {item.name === "Alertas" && alertCount > 0 && (
                                    <span className="alert-dot">{alertCount}</span>
                                )}
                            </Link>
                        ))}
                </nav>

                <footer className="sidebar-footer">
                    <button onClick={handleLogout} className="logout-action">
                        <RiLogoutCircleRLine />
                        <span>Cerrar Sesión</span>
                    </button>
                </footer>
            </aside>


        </>
    );
}