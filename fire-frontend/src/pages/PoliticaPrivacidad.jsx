import React, { useEffect } from "react";
import "../styles/politicaPrivacidad.css";
import bannerPolicy from "../assets/images/baner_policy.png";

const CORREO = "zaab31582@gmail.com";

export default function PoliticaPrivacidad() {
    useEffect(() => {
        window.scrollTo(0, 0);
    }, []);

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
                    <h1>Política de Privacidad y Seguridad</h1>
                    <p>Sistema de detección temprana de incendios. Última actualización: octubre de 2026</p>
                </header>

                <section className="politica__seccion politica__seccion--intro">
                    <p>
                        Esta política explica qué datos personales recopila FireSy, para qué los usa y cómo los
                        protege. FireSy es un sistema de detección temprana de incendios para hogares y
                        edificios de Lima Metropolitana, y se alinea con la Ley N° 29733, Ley de Protección de
                        Datos Personales, y con los principios de ISO/IEC 27001:2022. Al registrarte o iniciar
                        sesión, aceptas el tratamiento de tus datos conforme a este documento.
                    </p>
                </section>

                <section className="politica__seccion">
                    <h2>DATOS QUE RECOPILAMOS</h2>
                    <div className="politica__subseccion">
                        <h3>1.1 Datos de registro</h3>
                        <p>
                            Nombres y apellidos, DNI, teléfono, correo electrónico, dirección de la vivienda,
                            coordenadas de ubicación y contraseña (almacenada con hash).
                        </p>
                    </div>
                    <div className="politica__subseccion">
                        <h3>1.2 Inicio de sesión con Facebook, Google o Apple</h3>
                        <p>
                            Si ingresas con una de estas cuentas, solo recibimos tu <strong>nombre</strong> y tu{" "}
                            <strong>correo electrónico</strong>. No accedemos a tus contactos, publicaciones,
                            fotos ni a otros datos de tu perfil. El DNI, teléfono y datos de vivienda los
                            ingresas tú al completar tu perfil.
                        </p>
                    </div>
                    <div className="politica__subseccion">
                        <h3>1.3 Datos del sistema</h3>
                        <p>
                            Lecturas de los sensores IoT (humo, gas, temperatura, entre otros), registros de
                            detección y cámaras asociadas a tu vivienda.
                        </p>
                    </div>
                </section>

                <section className="politica__seccion">
                    <h2>FINALIDAD DEL TRATAMIENTO</h2>
                    <p>
                        <strong>2.1</strong> Usamos tus datos para identificarte dentro del sistema, gestionar
                        tu cuenta, enviarte alertas ante eventos de riesgo de incendio por WhatsApp y correo
                        electrónico, y administrar los sensores, dispositivos y cámaras asociados a tu
                        vivienda. No vendemos tus datos ni los usamos con fines publicitarios.
                    </p>
                </section>

                <section className="politica__seccion">
                    <h2>COMPARTIR DATOS CON TERCEROS</h2>
                    <p>
                        <strong>3.1</strong> No compartimos tus datos personales con terceros sin tu
                        consentimiento, salvo con los proveedores necesarios para operar el servicio
                        (alojamiento, base de datos y envío de notificaciones) o por obligación legal.
                    </p>
                </section>

                <section className="politica__seccion">
                    <h2>SEGURIDAD Y CONFIDENCIALIDAD</h2>
                    <p>
                        <strong>4.1</strong> Aplicamos control de acceso por roles, de modo que cada usuario
                        solo ve los datos que le corresponden. Las contraseñas se almacenan con hash
                        criptográfico y nunca en texto plano, y las comunicaciones entre tu navegador y el
                        servidor usan HTTPS/TLS.
                    </p>
                </section>

                <section className="politica__seccion">
                    <h2>NOTIFICACIONES DE ALERTA</h2>
                    <p>
                        <strong>5.1</strong> Al registrarte aceptas recibir alertas de riesgo de incendio.
                        Son parte esencial del servicio.
                    </p>
                </section>

                <section className="politica__seccion">
                    <h2>TUS DERECHOS</h2>
                    <p>
                        <strong>6.1</strong> Puedes solicitar acceso, rectificación, cancelación u oposición
                        respecto de tus datos desde la sección “Mi Perfil” o escribiendo a{" "}
                        <strong>{CORREO}</strong>.
                    </p>
                </section>

                <section className="politica__seccion">
                    <h2>ELIMINACIÓN DE DATOS</h2>
                    <p>
                        <strong>7.1</strong> Para eliminar tu cuenta y tus datos, visita la{" "}
                        <a href="/eliminar-datos">página de eliminación de datos</a> o escribe a{" "}
                        <strong>{CORREO}</strong> con el asunto “Eliminar mis datos”. Procesamos la solicitud
                        en un plazo máximo de 30 días.
                    </p>
                </section>

                <section className="politica__seccion">
                    <h2>RESPONSABILIDADES DEL USUARIO</h2>
                    <p>
                        <strong>8.1</strong> Debes brindar información veraz, no compartir tus credenciales y
                        avisarnos ante cualquier uso no autorizado de tu cuenta.
                    </p>
                </section>

                <section className="politica__seccion">
                    <h2>CAMBIOS A ESTA POLÍTICA</h2>
                    <p>
                        <strong>9.1</strong> Podemos actualizar esta política y te avisaremos de los cambios
                        importantes. El uso continuado del servicio implica aceptar la versión vigente.
                    </p>
                </section>

                <footer className="politica__footer">
                    <p>FireSy © 2026</p>
                    <span>Contacto: {CORREO}</span>
                </footer>
            </section>
        </main>
    );
}