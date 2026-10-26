import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { CiMenuBurger } from "react-icons/ci";
import { IoClose } from "react-icons/io5";
import "../../styles/navbar.css";
import logo from "../../assets/images/fireSy_log3.png";

export default function Navbar() {
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    document.body.style.overflow = isOpen ? "hidden" : "auto";
    return () => {
      document.body.style.overflow = "auto";
    };
  }, [isOpen]);

  const closeMenu = () => setIsOpen(false);

  return (
    <header className="navbar">
      <div className="navbar__container">
        <Link to="/" className="navbar__logo" onClick={closeMenu}>
          <img src={logo} alt="Firesy" />
        </Link>

        <nav className={`navbar__menu ${isOpen ? "navbar__menu--open" : ""}`}>
          <a href="/#inicio" onClick={closeMenu}>Inicio</a>
          <a href="/#problema" onClick={closeMenu}>Problema</a>
          <a href="/#solucion" onClick={closeMenu}>Solución</a>
          <a href="/#tecnologia" onClick={closeMenu}>Tecnología</a>
          <a href="/#preguntas-frecuentes" onClick={closeMenu}>FAQ</a>
          <a href="/#contacto" onClick={closeMenu}>Contacto</a>
        </nav>

        <a
          href="/#contacto"
          className="navbar__button navbar__button--desktop"
          onClick={closeMenu}
        >
          Contáctanos
        </a>

        <button
          className="navbar__toggle"
          onClick={() => setIsOpen(!isOpen)}
          aria-label={isOpen ? "Cerrar menú" : "Abrir menú"}
        >
          {isOpen ? <IoClose size={26} /> : <CiMenuBurger size={24} />}
        </button>

        {isOpen && <div className="navbar__overlay" onClick={closeMenu} />}
      </div>
    </header>
  );
}