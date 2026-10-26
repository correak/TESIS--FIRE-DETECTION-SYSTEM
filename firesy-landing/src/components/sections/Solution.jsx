import React from "react";
import { motion } from "framer-motion";

import "../../styles/solution.css";
import IMAGEN from "../../assets/images/fondo.png";

const trazo = {
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.6,
  strokeLinecap: "round",
  strokeLinejoin: "round",
};

const caracteristicas = [
  {
    titulo: "Visión por computadora",
    texto: "Detección de fuego y humo mediante inteligencia artificial.",
    icono: (
      <svg viewBox="0 0 48 48" aria-hidden="true">
        <path d="M5 24s7-12 19-12 19 12 19 12-7 12-19 12S5 24 5 24Z" {...trazo} />
        <circle cx="24" cy="24" r="6" {...trazo} />
        <circle cx="24" cy="24" r="1.6" fill="currentColor" />
      </svg>
    ),
  },
  {
    titulo: "Monitoreo IoT",
    texto: "Recopilación de datos ambientales mediante sensores.",
    icono: (
      <svg viewBox="0 0 48 48" aria-hidden="true">
        <path d="M6 18a26 26 0 0 1 36 0" {...trazo} />
        <path d="M12 25a18 18 0 0 1 24 0" {...trazo} />
        <path d="M18 32a9.5 9.5 0 0 1 12 0" {...trazo} />
        <circle cx="24" cy="38" r="2" fill="currentColor" />
      </svg>
    ),
  },
  {
    titulo: "Evaluación de riesgos",
    texto:
      "Clasificación del riesgo y generación de alertas según las condiciones detectadas.",
    icono: (
      <svg viewBox="0 0 48 48" aria-hidden="true">
        <path
          d="M24 6c-8 0-13 6-13 13 0 8-3 10-5 13h36c-2-3-5-5-5-13 0-7-5-13-13-13Z"
          {...trazo}
        />
        <path d="M20 36a4 4 0 0 0 8 0" {...trazo} />
        <path d="M24 3v3" {...trazo} />
      </svg>
    ),
  },
];

export default function Solution() {
  return (
    <section id="solucion" className="solucion">
      <div className="solucion__container">
        <div className="solucion__texto">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.6 }}
          >
            <h2 className="solucion__titulo">Nuestra solución</h2>
            <p className="solucion__subtitulo">
              Detección inteligente para una respuesta oportuna.
            </p>
            <p className="solucion__descripcion">
              FireSy integra visión por computadora y sensores IoT para
              detectar posibles indicios de incendio, evaluar los niveles de
              riesgo y generar alertas tempranas en viviendas.
            </p>
          </motion.div>

          <ul className="solucion__lista">
            {caracteristicas.map((item, index) => (
              <motion.li
                key={item.titulo}
                initial={{ opacity: 0, y: 16 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.4, delay: index * 0.1 }}
                className="solucion__item"
              >
                <span className="solucion__icono">{item.icono}</span>
                <div>
                  <h3 className="solucion__item-titulo">{item.titulo}</h3>
                  <p className="solucion__item-texto">{item.texto}</p>
                </div>
              </motion.li>
            ))}
          </ul>
        </div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6, delay: 0.15 }}
          className="solucion__imagen-wrapper"
        >
          <img
            className="solucion__imagen"
            src={IMAGEN}
            alt="Vivienda monitoreada por FireSy"
          />
        </motion.div>
      </div>
    </section>
  );
}