import { motion } from "framer-motion";
import { FaRegClock, FaBrain, FaMicrochip, FaBell } from "react-icons/fa6";
import "../../styles/hero.css";
import heroImage from "../../assets/images/FireSy_banner.png";

const SYSTEM_URL = import.meta.env.VITE_SYSTEM_URL;

const FEATURES = [
  { icon: FaRegClock, value: "24/7", label: "Monitoreo continuo" },
  { icon: FaBrain, value: "IA", label: "Detección inteligente" },
  { icon: FaMicrochip, value: "IoT", label: "Sensores conectados" },
  { icon: FaBell, value: "Tiempo real", label: "Alertas inmediatas" },
];

export default function Hero() {
  return (
    <section id="inicio" className="hero">
      <div className="hero__grid">
        <motion.div
          initial={{ opacity: 0, x: -50 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.8, ease: "easeOut" }}
          className="hero__left"
        >
          
          <h1 className="hero__title">
            Detecta el riesgo de incendio <span>antes de que sea tarde</span>
          </h1>
          <p className="hero__text">
            Firesy combina sensores IoT, inteligencia artificial y alertas en
            tiempo real para proteger tu hogar, tu comunidad y tu entorno.
          </p>

          <div className="hero__actions">
            <motion.a
              whileHover={{ scale: 1.03 }}
              whileTap={{ scale: 0.97 }}
              href={`${SYSTEM_URL}/register`}
              className="hero__btn hero__btn--primary"
            >
              Crear cuenta
            </motion.a>
            <a
              href={`${SYSTEM_URL}/login`}
              className="hero__btn hero__btn--secondary"
            >
              Ya tengo cuenta
            </a>
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 50 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, delay: 0.3, ease: "easeOut" }}
          className="hero__right"
        >
          <img
            src={heroImage}
            alt="Panel de monitoreo de Firesy"
            className="hero__image"
          />
        </motion.div>
      </div>

      <div className="hero__trust-bar">
        {FEATURES.map(({ icon: Icon, value, label }) => (
          <div key={label} className="hero__trust-item">
            <span className="hero__trust-icon">
              <Icon />
            </span>
            <div className="hero__trust-text">
              <span className="hero__trust-item-value">{value}</span>
              <span className="hero__trust-item-label">{label}</span>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}