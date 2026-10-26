import { Link } from "react-router-dom";
import { FaFacebook, FaInstagram, FaTiktok, FaYoutube, FaLinkedin } from "react-icons/fa6";
import logo from "../../assets/images/fireSy_log3.png"; // logo de Firesy
import "../../styles/footer.css";

export default function Footer() {
  return (
    <footer className="footer">
      <div className="footer__container">

        {/* brand */}
        <div className="footer__col footer__col--brand">
          <div className="footer__logo">
            <img src={logo} alt="Logo Firesy" />
          </div>

          <p className="footer__lema">
            Una breve frase sobre lo que hace Firesy y el valor que aporta.
          </p>

          <div className="footer__contacto">
            <p>contacto@firesy.com</p>
            <p>Teléfono: 000 000 000</p>
            <p>Ciudad, País</p>
          </div>

          <div className="footer__social">
            <a href="https://www.facebook.com/" target="_blank" rel="noopener noreferrer" aria-label="Facebook">
              <FaFacebook />
            </a>
            <a href="https://www.instagram.com/" target="_blank" rel="noopener noreferrer" aria-label="Instagram">
              <FaInstagram />
            </a>
            <a href="https://www.linkedin.com/" target="_blank" rel="noopener noreferrer" aria-label="LinkedIn">
              <FaLinkedin />
            </a>
            <a href="https://www.tiktok.com/" target="_blank" rel="noopener noreferrer" aria-label="TikTok">
              <FaTiktok />
            </a>
            <a href="https://www.youtube.com/" target="_blank" rel="noopener noreferrer" aria-label="YouTube">
              <FaYoutube />
            </a>
          </div>
        </div>

        {/* enlaces */}
        <div className="footer__col">
          <h4 className="footer__title">Enlaces</h4>
          <ul className="footer__menu">
            <li><a href="/#inicio">Inicio</a></li>
            <li><a href="/#solucion">Solución</a></li>
            <li><a href="/#como-funciona">Cómo funciona</a></li>
            <li><a href="/#beneficios">Beneficios</a></li>
            <li><a href="/#faq">Preguntas frecuentes</a></li>
            <li><a href="/#contacto">Contacto</a></li>
          </ul>
        </div>

        {/* legal + CTA */}
        <div className="footer__col">
          <h4 className="footer__title">Legal</h4>
          <ul className="footer__menu footer__menu--legal">
            <li><Link to="/privacy-policy">Política de Privacidad</Link></li>
          </ul>

          <h4 className="footer__title footer__title--sub">¿Quieres verlo en acción?</h4>
          <p className="footer__text">
            Agenda una demo y conoce cómo Firesy puede ayudarte.
          </p>
          <a href="/#contacto" className="footer__button">Solicitar demo</a>
        </div>

      </div>

      <div className="footer__bottom">
        <p>
          &copy; {new Date().getFullYear()} Firesy. Todos los derechos reservados.
        </p>
      </div>
    </footer>
  );
}