import React from "react";
import { motion } from "framer-motion";
import {
  FaClock,
  FaBellSlash,
  FaExclamationTriangle
} from "react-icons/fa";
import problemImage from "../../assets/images/incendio.jpg"; 
import problemIcon from "../../assets/images/gorro_graduacion_icon.png"; 
import "../../styles/problem.css";

export default function Problem() {

  const causasProblema = [
    {
      icono: <FaClock />,
      titulo: "Propagación Rápida",
      descripcion: "Los incendios en viviendas pueden extenderse en cuestión de minutos, poniendo en grave peligro la vida y los bienes de las familias."
    },
    {
      icono: <FaBellSlash />,
      titulo: "Falta de Alertas Oportunas",
      descripcion: "Una detección tardía reduce drásticamente el tiempo de reacción de los residentes antes de que la emergencia se vuelva incontrolable."
    },
    {
      icono: <FaExclamationTriangle />,
      titulo: "Limitación Tradicional",
      descripcion: "Depender de un solo método de seguridad limita la información contextual para evaluar con precisión el nivel de un posible peligro."
    }
  ];

  return (
    <section id="problema" className="problem">

      <div className="problem__header-full">
        <motion.h2
          initial={{ opacity: 0, y: -20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6 }}
          className="problem__title"
        >
          EL PROBLEMA
        </motion.h2>
      </div>

      <div className="problem__container">

        <div className="problem__main-grid">

          {/* Caja de contenido (Texto a la izquierda, alternando con Nosotros) */}
          <motion.div
            className="problem__content-box"
            initial={{ opacity: 0, x: -40 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.7 }}
          >
            <h3 className="problem__question">
              Cuando cada segundo cuenta, <br /><strong>la detección temprana es fundamental.</strong>
            </h3>

            <div className="problem__highlight">
              <div className="problem__highlight-icon-wrapper">
                <i className="problem__highlight-icon">
                  <img
                    src={problemIcon}
                    alt=""
                    style={{ width: '100%', height: '100%', display: 'block' }}
                  />
                </i>
              </div>
              <div className="problem__highlight-body">
                
                <p className="problem__text">
                  Los incendios en viviendas pueden propagarse rápidamente, poniendo en riesgo la vida de las personas, sus hogares y sus pertenencias. La detección tardía y la falta de alertas oportunas dificultan una respuesta inmediata antes de que la situación se vuelva peligrosa.
                </p>
                <p className="problem__text">
                  Aunque los sistemas tradicionales de seguridad contra incendios son esenciales, depender de un único método puede limitar la información disponible. La identificación visual de humo y llamas junto al análisis de datos ambientales aporta una capa de protección complementaria y vital.
                </p>
              </div>
            </div>
          </motion.div>

          {/* Imagen a la derecha */}
          <motion.div
            className="problem__image-wrapper"
            initial={{ opacity: 0, x: 40 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.7 }}
          >
            <img
              src={problemImage}
              alt="Riesgos de incendios residenciales"
              className="problem__img"
            />
          </motion.div>

        </div>


      </div>

    </section>
  );
}