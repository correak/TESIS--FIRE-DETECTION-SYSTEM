import { useEffect } from "react";
import { useLocation } from "react-router-dom";

export default function ScrollTracker() {
  const { pathname, hash } = useLocation();

  useEffect(() => {
    if (hash) {
      // Espera un tick para que la sección ya esté renderizada
      const timer = setTimeout(() => {
        const el = document.querySelector(hash);
        if (el) el.scrollIntoView({ behavior: "smooth" });
      }, 50);
      return () => clearTimeout(timer);
    }

    // Sin ancla: sube al inicio al cambiar de página
    window.scrollTo({ top: 0, behavior: "instant" });
  }, [pathname, hash]);

  return null;
}