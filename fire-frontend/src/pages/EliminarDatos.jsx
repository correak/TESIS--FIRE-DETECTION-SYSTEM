import React, { useEffect } from "react";
import "../styles/politicaPrivacidad.css";
import bannerPolicy from "../assets/images/baner_policy.png";

const CORREO = "tucorreo@gmail.com";

export default function EliminarDatos() {
  useEffect(() => { window.scrollTo(0, 0); }, []);

  return (
    <main className="politica">
      <section className="politica__hero">
        <img
          src={bannerPolicy}
          alt="Política de Privacidad - FireSy"
          className="politica__hero-img"
        />
      </section>
      <section className="politica__contenido">
        <header className="politica__header">
          <span className="politica__etiqueta">FireSy</span>
          <h1>Eliminación de datos de usuario</h1>
          <p>Cómo solicitar la eliminación de tu cuenta</p>
        </header>

        <section className="politica__seccion">
          <h2>CÓMO SOLICITARLO</h2>
          <p>
            Escribe a <strong>{CORREO}</strong> con el asunto “Eliminar mis datos”, desde el
            correo asociado a tu cuenta de FireSy.
          </p>
          <p>
            Eliminaremos tu cuenta y los datos asociados (nombre, correo, DNI, teléfono, vivienda
            y el historial de dispositivos y detecciones) en un plazo máximo de 30 días.
          </p>
        </section>

        <section className="politica__seccion">
          <h2>SI INGRESASTE CON FACEBOOK</h2>
          <p>
            También puedes quitar la app desde Facebook: Configuración → Apps y sitios web →
            FireSy → Eliminar. Para borrar además los datos guardados en FireSy, usa el correo
            indicado arriba.
          </p>
        </section>

        <footer className="politica__footer">
          <p>FireSy © 2026</p>
          <span><a href="/politica-privacidad">Política de Privacidad</a></span>
        </footer>
      </section>
    </main>
  );
}