import React, { useState } from "react";
import { motion } from "framer-motion";

import "../../styles/contact.css";

const CORREO = "contacto@firesy.com"; 
const FORMSPREE_URL = "https://formspree.io/f/TU_ID";

export default function Contact() {
  const [datos, setDatos] = useState({ nombre: "", correo: "", mensaje: "" });
  const [estado, setEstado] = useState("idle"); // idle | enviando | ok | error

  const handleChange = (e) => {
    setDatos({ ...datos, [e.target.name]: e.target.value });
    if (estado !== "enviando") setEstado("idle");
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setEstado("enviando");

    try {
      const res = await fetch(FORMSPREE_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({
          nombre: datos.nombre,
          email: datos.correo,
          mensaje: datos.mensaje,
        }),
      });

      if (!res.ok) throw new Error("Error al enviar");

      setEstado("ok");
      setDatos({ nombre: "", correo: "", mensaje: "" });
    } catch {
      setEstado("error");
    }
  };

  return (
    <section id="contacto" className="contacto">
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true }}
        transition={{ duration: 0.5 }}
        className="contacto__card"
      >
        <div className="contacto__texto">
          <h2 className="contacto__titulo">¿Te interesa FireSy?</h2>
          <p className="contacto__descripcion">
            Conoce nuestro proyecto o exploremos oportunidades de colaboración.
          </p>
          <a className="contacto__correo" href={`mailto:${CORREO}`}>
            {CORREO}
          </a>
        </div>

        <form className="contacto__form" onSubmit={handleSubmit}>
          <label className="contacto__campo">
            <span className="contacto__label">Nombre completo</span>
            <input
              type="text"
              name="nombre"
              value={datos.nombre}
              onChange={handleChange}
              autoComplete="name"
              required
            />
          </label>

          <label className="contacto__campo">
            <span className="contacto__label">Correo electrónico</span>
            <input
              type="email"
              name="correo"
              value={datos.correo}
              onChange={handleChange}
              autoComplete="email"
              required
            />
          </label>

          <label className="contacto__campo">
            <span className="contacto__label">Mensaje</span>
            <textarea
              name="mensaje"
              rows="3"
              value={datos.mensaje}
              onChange={handleChange}
              required
            />
          </label>

          <button
            type="submit"
            className="contacto__boton"
            disabled={estado === "enviando"}
          >
            <span>{estado === "enviando" ? "Enviando..." : "Contáctanos"}</span>
            <svg
              className="contacto__boton-icono"
              viewBox="0 0 24 24"
              width="18"
              height="18"
              aria-hidden="true"
            >
              <path d="M3 11.5 21 3l-5.5 18-4.2-6.3L3 11.5Z" fill="currentColor" />
            </svg>
          </button>

          {estado === "ok" && (
            <p className="contacto__ok" role="status">
              ¡Gracias! Recibimos tu mensaje y te responderemos pronto.
            </p>
          )}
          {estado === "error" && (
            <p className="contacto__ok" role="alert">
              No se pudo enviar. Inténtalo de nuevo o escríbenos a {CORREO}.
            </p>
          )}
        </form>
      </motion.div>
    </section>
  );
}