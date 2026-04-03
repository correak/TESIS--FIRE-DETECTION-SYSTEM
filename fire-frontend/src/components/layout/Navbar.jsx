import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { FaUserCircle, FaChevronDown } from "react-icons/fa";
import { getNombre, getRole, removeToken } from "../../utils/auth";
import "../../styles/Navbar.css";
import { BiLogOutCircle } from "react-icons/bi";
import { FaRegUser } from "react-icons/fa";
import logoFlint from "../../assets/images/flint_ver4.png";

export default function Navbar() {
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  const userName = getNombre();
  const userRole = getRole();

  const handleLogout = () => {
    removeToken();
    navigate("/login");
  };

  useEffect(() => {
    const closeDropdown = (e) => {
      if (!e.target.closest(".user-profile-trigger")) {
        setOpen(false);
      }
    };
    document.addEventListener("click", closeDropdown);
    return () => document.removeEventListener("click", closeDropdown);
  }, []);

  const menu = [
    { name: "Perfil", path: "/perfil", icon: <FaRegUser />, roles: ["superadmin", "adminlocal", "user", "analista"] },
    { name: "Cerrar Sesión", path: "/logout", icon: <BiLogOutCircle />, roles: ["superadmin", "adminlocal", "user", "analista"] },
  ];

  return (
    <nav className="topbar">
      {/* LOGO --- */}
      <div className="topbar-left">
        <img 
          src={logoFlint} 
          alt="FireSystem Logo" 
          className="sidebar-logo-img" 
          onClick={() => navigate("/dashboard")}
          style={{ cursor: 'pointer' }}
        />
      </div>

      {/* PERFIL --- */}
      <div className="topbar-right">
        <div className="user-profile-trigger" onClick={() => setOpen(!open)}>
          <span className="user-name-display">{userName}</span>
          <FaUserCircle size={28} className="user-icon-nav" style={{ color: '#6e0872' }} />
          <FaChevronDown size={10} className={`chevron-nav ${open ? 'rotate' : ''}`} />
        </div>

        {open && (
          <div className="nav-dropdown">
            {menu
              .filter(item => item.roles.includes(userRole))
              .map((item, index) => (
                <button
                  key={index}
                  className={`dropdown-item ${item.name === "Cerrar Sesión" ? "logout-item" : ""}`}
                  onClick={() => {
                    setOpen(false);
                    if (item.name === "Cerrar Sesión") {
                      handleLogout();
                    } else {
                      navigate(item.path);
                    }
                  }}
                >
                  {item.icon}
                  <span>{item.name}</span>
                </button>
              ))}
          </div>
        )}
      </div>
    </nav>
  );
}