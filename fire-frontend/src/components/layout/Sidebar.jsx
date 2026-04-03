import { useState, useEffect } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { FaSignOutAlt, FaBars, FaTimes } from "react-icons/fa"; 
import {
    BsGrid1X2, BsCameraVideo, BsFire, BsBell,
    BsMap, BsBarChart, BsGear, BsChevronRight
} from "react-icons/bs";
import { getRole, removeToken, getNombre } from "../../utils/auth";
import "../../styles/Sidebar.css";
import logoFlint from "../../assets/images/flint_marc.png";

export default function Sidebar() {
    const location = useLocation();
    const navigate = useNavigate();
    const role = getRole();
    const [userName, setUserName] = useState("Usuario");
    const [isOpen, setIsOpen] = useState(false); 
    const alertCount = 3;

    useEffect(() => {
        setUserName(getNombre());
    }, []);

    const handleLogout = () => {
        removeToken();
        navigate("/login");
    };

    const toggleSidebar = () => setIsOpen(!isOpen);

    const menu = [
        { name: "Dashboard", path: "/dashboard", icon: <BsGrid1X2 />, roles: ["superadmin", "adminlocal", "user", "analista"] },
        { name: "Monitoreo IA", path: "/monitor", icon: <BsCameraVideo />, roles: ["superadmin", "adminlocal"] },
        { name: "Sensores", path: "/sensores", icon: <BsFire />, roles: ["superadmin", "adminlocal"] },
        { name: "Alertas", path: "/alertas", icon: <BsBell />, roles: ["superadmin", "adminlocal", "user", "analista"] },
        { name: "Mapa", path: "/mapa", icon: <BsMap />, roles: ["superadmin", "adminlocal", "user"] },
        { name: "Reportes", path: "/reportes", icon: <BsBarChart />, roles: ["superadmin", "adminlocal"] },
        { name: "Configuración", path: "/config", icon: <BsGear />, roles: ["superadmin"] },
        
    ];

    return (
        <>
           
            <button className="mobile-toggle" onClick={toggleSidebar}>
                {isOpen ? <FaTimes /> : <FaBars />}
            </button>

          
            {isOpen && <div className="sidebar-overlay" onClick={toggleSidebar}></div>}

            <aside className={`sidebar-container ${isOpen ? "open" : ""}`}>
                <div className="sidebar-header">
                    
                    <div className="divider"></div>
                </div>

                <div className="user-profile-mini">
                    <div className="user-avatar">{userName.charAt(0).toUpperCase()}</div>
                    <div className="user-details">
                        <p className="user-name">{userName}</p>
                        <p className="user-role">{role}</p>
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
                                onClick={() => setIsOpen(false)} // cierra el navegador al hacer clic en un enlace
                            >
                                <span className="nav-icon">{item.icon}</span>
                                <span className="nav-text">{item.name}</span>
                                {item.name === "Alertas" && alertCount > 0 && (
                                    <span className="alert-dot">{alertCount}</span>
                                )}
                                <BsChevronRight className="nav-arrow" />
                            </Link>
                        ))}
                </nav>

                <footer className="sidebar-footer">
                    <button onClick={handleLogout} className="logout-action">
                        <FaSignOutAlt />
                        <span>Cerrar Sesión</span>
                    </button>
                </footer>
            </aside>
        </>
    );
}