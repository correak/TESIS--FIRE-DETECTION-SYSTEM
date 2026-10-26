import bannerWelcome from "../../assets/images/ban_welcome.png";
import "../../styles/welcomeBanner.css";

export default function WelcomeBanner({ onClose }) {
  return (
    <div className="welcome-overlay" onClick={onClose}>
      <div className="welcome-banner" onClick={(e) => e.stopPropagation()}>
        <button
          type="button"
          className="welcome-close"
          onClick={onClose}
          aria-label="Cerrar"
        >
          ✕
        </button>
        <img src={bannerWelcome} alt="¡Bienvenid@ a FireSy!" />
      </div>
    </div>
  );
}