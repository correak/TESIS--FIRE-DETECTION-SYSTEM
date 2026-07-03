import { useState, useEffect } from "react";
import "../styles/soporte.css";

const token  = localStorage.getItem("access_token");
const role   = localStorage.getItem("role") || "user";
const nombre = localStorage.getItem("userName") || "Usuario";
const userData = JSON.parse(localStorage.getItem("userData") || "{}");
const email  = userData?.email || "";

const FAQS = [
    {
        pregunta: "¿Cómo registro una cámara en el sistema?",
        respuesta: "Ve a la sección Monitoreo IA, haz clic en 'Registrar Cámara' e ingresa el nombre, tipo y URL del stream de tu cámara IP."
    },
    {
        pregunta: "¿Cómo funciona el sistema de alertas?",
        respuesta: "El sistema analiza el stream de tu cámara en tiempo real con IA. Si detecta fuego o humo con alta confianza, genera una alerta automática y te notifica por SMS al teléfono registrado."
    },
    {
        pregunta: "¿Qué significan los niveles de riesgo?",
        respuesta: "LOW: sin anomalías. MEDIUM: lecturas elevadas de sensores. HIGH: detección visual confirmada. CRITICAL: incendio activo con alta confianza de la IA."
    },
    {
        pregunta: "¿Cómo registro un sensor IoT (ESP32)?",
        respuesta: "Ve a la sección Sensores, haz clic en 'Registrar Dispositivo' e ingresa el nombre, tipo de dispositivo, ubicación física y los sensores instalados."
    },
    {
        pregunta: "¿Mis datos de cámara son privados?",
        respuesta: "Sí. Los administradores globales no tienen acceso a tu cámara en tiempo real. Solo en caso de alerta crítica se habilita visualización limitada para respuesta de emergencia."
    },
    {
        pregunta: "¿Qué hago si recibo una alerta falsa?",
        respuesta: "Puedes revisar el historial en la sección Reportes. Si el problema persiste, contáctanos a través del formulario de soporte para ajustar los umbrales de detección."
    },
];

const ESTADO_COLOR = {
    pendiente:   { color: "#fbbf24", bg: "rgba(251,191,36,0.10)", border: "rgba(251,191,36,0.25)" },
    en_revision: { color: "#818cf8", bg: "rgba(129,140,248,0.10)", border: "rgba(129,140,248,0.25)" },
    resuelto:    { color: "#ffffff", bg: "rgb(4, 155, 59)", border: "rgba(13, 177, 73, 0.73)" },
};

const S = {
    page: {
        background: "#161924", minHeight: "100vh",
        padding: "28px", fontFamily: "Inter, sans-serif",
    },
    titulo: {
        fontSize: 20, fontWeight: 700,
        color: "#f1f5f9", letterSpacing: "0.04em", textTransform: "uppercase",
        display: "flex", alignItems: "center", gap: 10, margin: 0,
    },
    tituloDot: {
        width: 10, height: 10, borderRadius: "50%",
        background: "#a300ef", boxShadow: "0 0 8px #b083bb", flexShrink: 0,
    },
    divider: {
        height: 1,
        background: "linear-gradient(90deg, #bf00ef69, #a21caf20, transparent)",
        margin: "14px 0 24px",
    },
    // tickets superadmin
    ticketsWrap: { display: "flex", flexDirection: "column", gap: 10 },
    ticketsHeader: {
        display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12,
    },
    sectionLabel: {
        fontSize: 12,
        color: "#8c97a7", textTransform: "uppercase", letterSpacing: "0.08em",
    },
    ticketsCount: {
        fontSize: 11,
        color: "#d5d7da", background: "#3b4057",
        border: "1px solid #22242c", borderRadius: 3, padding: "4px 10px",
    },
    ticketCard: {
        background: "#24273681", border: "1px solid #22242c",
        borderLeft: "7px solid #800dcc", borderRadius: 4, padding: "12px 18px",
    },
    ticketHeader: {
        display: "flex", justifyContent: "space-between",
        alignItems: "flex-start", marginBottom: 8,
    },
    ticketNombre: {
        fontSize: 16,
        fontWeight: 700, color: "#e2e8f0", margin: 0, letterSpacing: "0.02em",
    },
    ticketMeta: {
        fontSize: 11,
        color: "#6c717a", margin: "3px 0 0",
    },
    ticketEstado: {
        fontSize: 11, fontWeight: 700, padding: "3px 10px",
        borderRadius: 3, border: "1px solid",
        textTransform: "uppercase", letterSpacing: "0.05em", whiteSpace: "nowrap",
    },
    ticketDesc: {
        fontSize: 13, color: "#adadad", margin: "0 0 12px",
        lineHeight: 1.6,
    },
    ticketActions: { display: "flex", gap: 8 },
    btnAzul: {
        background: "#a200ffbd", border: "1px solid #0a20e400",
        color: "#ffffff", padding: "5px 14px", borderRadius: 3,
        fontSize: 12, fontWeight: 600, cursor: "pointer",
        letterSpacing: "0.02em",
    },
    btnVerde: {
        background: "#23aa12", border: "1px solid #4ade8000",
        color: "#fefffe", padding: "5px 14px", borderRadius: 3,
        fontSize: 12, fontWeight: 600, cursor: "pointer",
        letterSpacing: "0.02em",
    },
    // vista usuario
    introCard: {
        background: "#202333", border: "1px solid #22242c",
        borderLeft: "none", borderRadius: 4,
        padding: "20px 24px", marginBottom: 24,
    },
    introTexto: {
        fontSize: 13, color: "#a3a5a8", lineHeight: 1.8,
        margin: "0 0 10px",
    },
    introLink: {
        background: "transparent", border: "none",
        color: "#b13ef3", cursor: "pointer", fontSize: 13,
        textDecoration: "underline",
        padding: 0,
    },
    notif: {
        background: "rgba(159,239,0,0.06)", border: "1px solid rgba(159,239,0,0.2)",
        borderLeft: "3px solid #9fef00", borderRadius: 4,
        padding: "12px 16px", marginBottom: 20,
        fontSize: 12, color: "#9fef00",
    },
    faqLista: { display: "flex", flexDirection: "column", gap: 6, marginBottom: 24 },
    faqItem: {
        background: "#1d2030", border: "1px solid #22242c00", borderRadius: 4, overflow: "hidden",
    },
    faqPregunta: {
        width: "100%", display: "flex", justifyContent: "space-between",
        alignItems: "center", gap: 12, padding: "14px 18px",
        background: "transparent", border: "none", cursor: "pointer",
        fontSize: 13, fontWeight: 600,
        color: "#ac67e4", letterSpacing: "0.02em", textAlign: "left",
    },
    faqRespuesta: {
        fontSize: 12,
        color: "#c1c2c5", lineHeight: 1.8,
        padding: "15px 18px 14px", margin: 0,
        borderTop: "1px solid #363b50",
    },
    btnContactar: {
        display: "inline-flex", alignItems: "center", gap: 8,
        background: "#9b08f0", border: "1px solid #7B2FF7",
        color: "#f1e9f8", padding: "10px 20px", borderRadius: 3,
        fontSize: 13, fontWeight: 600, cursor: "pointer",
        letterSpacing: "0.02em",
    },
    // modal
    overlay: {
        position: "fixed", inset: 0, background: "rgba(16, 14, 26, 0.83)",
        zIndex: 100, display: "flex", alignItems: "center",
        justifyContent: "center", padding: 20, backdropFilter: "blur(6px)",
    },
    modal: {
        width: "min(520px, 100%)", background: "#2328429f",
        border: "1px solid #22242c", borderTop: "6px solid #9900ff",
        borderRadius: 4, overflow: "hidden",
    },
    modalHeader: {
        padding: "20px 24px", borderBottom: "1px solid #434858",
        display: "flex", justifyContent: "space-between", alignItems: "flex-start",
    },
    modalTitulo: {
        fontSize: 20,
        fontWeight: 700, color: "#f1f5f9", letterSpacing: "0.03em", margin: 0,
    },
    modalSub: {
        fontSize: 12,
        color: "#909cad", margin: "4px 0 0",
    },
    modalClose: {
        background: "rgba(255,255,255,0.05)", border: "1px solid #22242c",
        color: "#6b7280", width: 32, height: 32, borderRadius: 3,
        cursor: "pointer", fontSize: 14, display: "flex",
        alignItems: "center", justifyContent: "center", flexShrink: 0,
    },
    modalForm: { padding: "20px 24px", display: "flex", flexDirection: "column", gap: 14 },
    label: {
        fontSize: 11,
        color: "#b6c0ce", textTransform: "uppercase", letterSpacing: "0.06em",
        display: "block", marginBottom: 6,
    },
    input: {
        width: "100%", background: "#0f1020", border: "1px solid #22242c",
        borderRadius: 3, padding: "9px 12px", color: "#e2e8f0",
        fontSize: 13, outline: "none",
    },
    inputReadonly: { color: "#374151", cursor: "not-allowed" },
    textarea: {
        width: "100%", background: "#0f1020", border: "1px solid #22242c",
        borderRadius: 3, padding: "9px 12px", color: "#e2e8f0",
        outline: "none", resize: "vertical",
    },
    modalFooter: {
        display: "flex", justifyContent: "flex-end", gap: 8,
        padding: "16px 24px", borderTop: "1px solid #22242c",
    },
    btnCancelar: {
        background: "#5d5885", border: "1px solid #22242c",
        color: "#d4d5d6", padding: "8px 18px", borderRadius: 3,
        fontSize: 13, cursor: "pointer",
    },
    btnEnviar: {
        background: "#8a11db", border: "none",
        color: "#fff", padding: "8px 18px", borderRadius: 3,
        fontSize: 13, fontWeight: 600, cursor: "pointer", 
    },
};

export default function Soporte() {
    const [faqAbierto,   setFaqAbierto]   = useState(null);
    const [modalAbierto, setModalAbierto] = useState(false);
    const [tickets,      setTickets]      = useState([]);
    const [form,         setForm]         = useState({ nombre, descripcion: "" });
    const [enviando,     setEnviando]     = useState(false);
    const [enviado,      setEnviado]      = useState(false);

    useEffect(() => {
        if (role === "superadmin") fetchTickets();
    }, []);

    const fetchTickets = async () => {
        try {
            const res = await fetch(`${import.meta.env.VITE_API_URL}/soporte/tickets`, {
                headers: { Authorization: `Bearer ${token}`, "ngrok-skip-browser-warning": "true" },
            });
            const data = await res.json();
            setTickets(data);
        } catch (e) { console.error(e); }
    };

    const handleEnviar = async (e) => {
        e.preventDefault();
        setEnviando(true);
        try {
            const res = await fetch(`${import.meta.env.VITE_API_URL}/soporte/ticket`, {
                method: "POST",
                headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}`, "ngrok-skip-browser-warning": "true" },
                body: JSON.stringify(form),
            });
            if (!res.ok) throw new Error("Error al enviar");
            setEnviado(true);
            setModalAbierto(false);
            setForm({ nombre, descripcion: "" });
            setTimeout(() => setEnviado(false), 4000);
        } catch (e) { alert("Error al enviar: " + e.message); }
        finally { setEnviando(false); }
    };

    const cambiarEstado = async (id, estado) => {
        try {
            await fetch(`${import.meta.env.VITE_API_URL}/soporte/tickets/${id}`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}`, "ngrok-skip-browser-warning": "true" },
                body: JSON.stringify({ estado }),
            });
            fetchTickets();
        } catch (e) { console.error(e); }
    };

    return (
        <div style={S.page}>
            <h1 style={S.titulo}>
                <span style={S.tituloDot} />
                Centro de Soporte
            </h1>
            <div style={S.divider} />

            {/* Vista SuperAdmin */}
            {role === "superadmin" ? (
                <div style={S.ticketsWrap}>
                    <div style={S.ticketsHeader}>
                        <span style={S.sectionLabel}> Tickets de soporte</span>
                        <span style={S.ticketsCount}>{tickets.length} total</span>
                    </div>
                    {tickets.length === 0 ? (
                        <div style={{ ...S.introCard, color: "#374151", fontSize: 13 }}>
                            sin tickets pendientes
                        </div>
                    ) : (
                        tickets.map(t => (
                            <div key={t._id} style={{
                                ...S.ticketCard,
                                borderLeftColor: ESTADO_COLOR[t.estado]?.border || "#2d2f36",
                            }}>
                                <div style={S.ticketHeader}>
                                    <div>
                                        <p style={S.ticketNombre}>{t.nombre}</p>
                                        <p style={S.ticketMeta}>{t.email} · {t.role} · {t.timestamp}</p>
                                    </div>
                                    <span style={{
                                        ...S.ticketEstado,
                                        color: ESTADO_COLOR[t.estado]?.color || "#94a3b8",
                                        background: ESTADO_COLOR[t.estado]?.bg || "transparent",
                                        borderColor: ESTADO_COLOR[t.estado]?.border || "#22242c",
                                    }}>
                                        {t.estado}
                                    </span>
                                </div>
                                <p style={S.ticketDesc}>{t.descripcion}</p>
                                <div style={S.ticketActions}>
                                    {t.estado !== "en_revision" && (
                                        <button style={S.btnAzul} onClick={() => cambiarEstado(t._id, "en_revision")}>
                                            En revisión 
                                        </button>
                                    )}
                                    {t.estado !== "resuelto" && (
                                        <button style={S.btnVerde} onClick={() => cambiarEstado(t._id, "resuelto")}>
                                            Marcar resuelto
                                        </button>
                                    )}
                                </div>
                            </div>
                        ))
                    )}
                </div>
            ) : (
                /* Vista usuario/admin local */
                <>
                    <div style={S.introCard}>
                        <p style={S.introTexto}>
                            Bienvenido al centro de soporte de nuestro sistema web basado en IoT y visión por computadora
                            para la detección de incendios en hogares de Lima Metropolitana. Este espacio ha sido diseñado
                            para brindarle asistencia y resolver las dudas más comunes sobre el uso y funcionamiento de la plataforma.
                        </p>
                        <p style={S.introTexto}>
                            El sistema permite monitorear en tiempo real posibles riesgos mediante cámaras y dispositivos
                            conectados, utilizando algoritmos de visión por computadora para identificar la presencia de
                            fuego o humo y generar alertas oportunas.
                        </p>
                        <p style={S.introTexto}>
                            En esta sección podrá encontrar información sobre la configuración inicial, gestión de dispositivos,
                            recepción de alertas, así como soluciones a problemas frecuentes y aspectos relacionados con la
                            seguridad de sus datos.
                        </p>
                        <p style={{ ...S.introTexto, marginBottom: 0 }}>
                            Si requiere ayuda adicional, puede contactarse con nuestro equipo de soporte, quienes atenderán
                            su solicitud a la brevedad posible.{" "}
                            <button style={S.introLink} onClick={() => setModalAbierto(true)}>
                                Contactarme
                            </button>
                        </p>
                    </div>

                    {enviado && (
                        <div style={S.notif}>
                            ✓ Tu mensaje fue enviado. El equipo de soporte te responderá pronto.
                        </div>
                    )}

                    <span style={{ ...S.sectionLabel, display: "block", marginBottom: 12 }}>
                        Preguntas frecuentes
                    </span>
                    <div style={S.faqLista}>
                        {FAQS.map((f, i) => (
                            <div key={i} style={{
                                ...S.faqItem,
                                borderLeftColor: faqAbierto === i ? "#30395f" : "#30395f",
                                borderLeft: `5px solid ${faqAbierto === i ? "#9a03ff" : "#30395f"}`,
                            }}>
                                <button
                                    style={S.faqPregunta}
                                    onClick={() => setFaqAbierto(faqAbierto === i ? null : i)}
                                >
                                    <span>{f.pregunta}</span>
                                    <svg xmlns="http://www.w3.org/2000/svg" width="21" height="26"
                                        viewBox="0 0 24 24" fill="none" stroke="#8993a1" strokeWidth="2"
                                        style={{ transform: faqAbierto === i ? "rotate(180deg)" : "rotate(0deg)", transition: "transform 0.2s", flexShrink: 0 }}>
                                        <polyline points="6 9 12 15 18 9" />
                                    </svg>
                                </button>
                                {faqAbierto === i && (
                                    <p style={S.faqRespuesta}>{f.respuesta}</p>
                                )}
                            </div>
                        ))}
                    </div>

                    <div style={{ display: "flex", justifyContent: "center", marginTop: 8 }}>
                        <button style={S.btnContactar} onClick={() => setModalAbierto(true)}>
                            <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
                            </svg>
                            Enviar mensaje al soporte
                        </button>
                    </div>
                </>
            )}

            {/* Modal */}
            {modalAbierto && (
                <div style={S.overlay} onClick={() => setModalAbierto(false)}>
                    <div style={S.modal} onClick={e => e.stopPropagation()}>
                        <div style={S.modalHeader}>
                            <div>
                                <h2 style={S.modalTitulo}>Contactar soporte</h2>
                                <p style={S.modalSub}> Tu mensaje será atendido por el equipo FireSy</p>
                            </div>
                            <button style={S.modalClose} onClick={() => setModalAbierto(false)}>✕</button>
                        </div>

                        <div style={S.modalForm}>
                            <div>
                                <label style={S.label}>nombre</label>
                                <input
                                    style={S.input}
                                    value={form.nombre}
                                    onChange={e => setForm({ ...form, nombre: e.target.value })}
                                    required
                                />
                            </div>
                            <div>
                                <label style={S.label}>correo electrónico</label>
                                <input
                                    style={{ ...S.input, ...S.inputReadonly }}
                                    value={email}
                                    readOnly
                                />
                            </div>
                            <div>
                                <label style={S.label}>descripción del problema</label>
                                <textarea
                                    style={S.textarea}
                                    placeholder="describe tu problema o consulta..."
                                    value={form.descripcion}
                                    onChange={e => setForm({ ...form, descripcion: e.target.value })}
                                    rows={5}
                                    required
                                />
                            </div>
                        </div>

                        <div style={S.modalFooter}>
                            <button style={S.btnCancelar} onClick={() => setModalAbierto(false)}>
                                Cancelar
                            </button>
                            <button style={S.btnEnviar} disabled={enviando} onClick={handleEnviar}>
                                {enviando ? "enviando..." : "enviar mensaje"}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}