import React, { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";

import "../../styles/faq.css";

const preguntas = [
  {
    pregunta: "¿Qué es FireSy?",
    respuesta:
      "FireSy es un sistema web de alerta temprana que integra visión por computadora y sensores IoT para detectar posibles indicios de incendio y evaluar los niveles de riesgo en viviendas.",
  },
  {
    pregunta: "¿Cómo funciona FireSy?",
    respuesta:
      "El sistema analiza imágenes mediante modelos de visión por computadora y recopila datos ambientales de sensores IoT. Esta información se utiliza para evaluar las condiciones detectadas y generar alertas según la lógica configurada.",
  },
  {
    pregunta: "¿Qué tecnologías utiliza FireSy?",
    respuesta:
      "FireSy utiliza YOLOv8n para la detección visual, sensores IoT para la recopilación de datos ambientales y una arquitectura Edge–Cloud–IoT para el procesamiento y la gestión de información.",
  },
  {
    pregunta: "¿Qué significan los niveles de riesgo?",
    respuesta:
      "FireSy contempla cuatro niveles: LOW (bajo), MEDIUM (medio), HIGH (alto) y CRITICAL (crítico). Estos niveles representan la clasificación del riesgo realizada por el sistema según las condiciones evaluadas.",
  },
  {
    pregunta: "¿Quiénes pueden utilizar FireSy?",
    respuesta:
      "La plataforma está diseñada para residentes y administradores locales autorizados. También puede ser de interés para organizaciones y potenciales aliados interesados en soluciones tecnológicas para la prevención y detección temprana de incendios.",
  },
  {
    pregunta: "¿Cómo puedo obtener más información o colaborar con FireSy?",
    respuesta:
      "Puedes utilizar la sección de contacto de la página para consultar sobre el proyecto, conocer sus avances o explorar posibles oportunidades de colaboración.",
  },
];

export default function FAQ() {
  const [abierta, setAbierta] = useState(-1);

  const toggle = (index) => {
    setAbierta(abierta === index ? -1 : index);
  };

  return (
    <section id="preguntas-frecuentes" className="faq">
      <div className="faq__container">

        <motion.h2
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6 }}
          className="faq__title"
        >
          Preguntas frecuentes
        </motion.h2>

        <div className="faq__list">
          {preguntas.map((item, index) => (
            <motion.div
              key={index}
              initial={{ opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.4, delay: index * 0.05 }}
              className={`faq__item ${abierta === index ? "faq__item--activo" : ""}`}
            >
              <button
                className="faq__pregunta"
                onClick={() => toggle(index)}
                aria-expanded={abierta === index}
              >
                <span>{item.pregunta}</span>
                <span className="faq__icono">
                  <span className="faq__icono-linea faq__icono-linea--v" />
                  <span className="faq__icono-linea faq__icono-linea--h" />
                </span>
              </button>

              <AnimatePresence initial={false}>
                {abierta === index && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: "auto", opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.3, ease: "easeInOut" }}
                    className="faq__respuesta-wrapper"
                  >
                    <p className="faq__respuesta">{item.respuesta}</p>
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.div>
          ))}
        </div>

      </div>
    </section>
  );
}