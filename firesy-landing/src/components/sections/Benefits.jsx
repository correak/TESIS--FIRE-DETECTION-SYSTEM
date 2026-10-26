import React, { useState } from "react";
import { motion } from "framer-motion";

import "../../styles/benefits.css";
import logo from "../../assets/images/fireSy_log3.png";
import dashboard from "../../assets/images/galeria/dashboard.png";
import mapa from "../../assets/images/galeria/mapa.png";
import alertas from "../../assets/images/galeria/alertas.png";
import reportes from "../../assets/images/galeria/reportes.png";

const capturas = [
  { src: dashboard, titulo: "Monitoreo AI" },
  { src: mapa, titulo: "Mapa de residencias" },
  { src: alertas, titulo: "Alertas" },
  { src: reportes, titulo: "Reportes" },
];

export default function Benefits() {
  const [activa, setActiva] = useState(0);

  return (
    <section id="beneficios" className="galeria">
      <div className="galeria__container">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6 }}
          className="galeria__encabezado"
        >
          <h2 className="galeria__titulo">
            <img className="galeria__logo" src={logo} alt="FireSy" />
          </h2>
          <p className="galeria__subtitulo">
            Conoce la plataforma web del sistema.
          </p>
        </motion.div>

        {/* Todas las capturas van en la misma celda del grid y solo cambia la opacidad:
            nunca hay dos imágenes visibles a la vez, sin depender de AnimatePresence */}
        <div className="galeria__principal" style={{ display: "grid" }}>
          {capturas.map((item, index) => (
            <motion.img
              key={item.titulo}
              src={item.src}
              alt={`Captura de FireSy: ${item.titulo}`}
              className="galeria__imagen"
              style={{ gridArea: "1 / 1", pointerEvents: "none" }}
              initial={false}
              animate={{ opacity: activa === index ? 1 : 0 }}
              transition={{ duration: 0.25 }}
              aria-hidden={activa !== index}
            />
          ))}
        </div>

        <p className="galeria__leyenda">{capturas[activa].titulo}</p>

        <div className="galeria__miniaturas">
          {capturas.map((item, index) => (
            <button
              key={item.titulo}
              type="button"
              className={`galeria__miniatura ${
                activa === index ? "galeria__miniatura--activa" : ""
              }`}
              onClick={() => setActiva(index)}
              aria-label={`Ver ${item.titulo}`}
              aria-pressed={activa === index}
            >
              <img src={item.src} alt="" />
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}