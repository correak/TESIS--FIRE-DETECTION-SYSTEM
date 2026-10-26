import { useState, useEffect, useMemo, useCallback } from "react";
import { createPortal } from "react-dom";
import { FiChevronDown, FiMessageSquare, FiX, FiEye, FiSearch, FiCheckCircle, FiDownload, FiExternalLink, FiPlayCircle, FiClock } from "react-icons/fi";
import "../styles/dashboard.css";
import "../styles/soporte.css";
import soporteIcon from "../assets/images/soport_icon.png";
import ModalMessage from "../components/modal/ModalMessage";

const API = import.meta.env.VITE_API_URL;
const TICKETS_POR_PAGINA = 10;

const FAQS = [
    {
        pregunta: "¿Cómo registro una cámara en el sistema?",
        respuesta: "Ve a la sección Monitoreo IA, haz clic en 'Registrar Cámara' e ingresa el nombre, tipo y URL del stream de tu cámara IP.",
    },
    {
        pregunta: "¿Cómo funciona el sistema de alertas?",
        respuesta: "El sistema analiza el stream de tu cámara en tiempo real con IA. Si detecta fuego o humo con alta confianza, genera una alerta automática y te notifica por SMS al teléfono registrado.",
    },
    {
        pregunta: "¿Qué significan los niveles de riesgo?",
        respuesta: "LOW: sin anomalías. MEDIUM: lecturas elevadas de sensores. HIGH: detección visual confirmada. CRITICAL: incendio activo con alta confianza de la IA.",
    },
    {
        pregunta: "¿Cómo registro un sensor IoT (ESP32)?",
        respuesta: "Ve a la sección Sensores, haz clic en 'Registrar Dispositivo' e ingresa el nombre, tipo de dispositivo, ubicación física y los sensores instalados.",
    },
    {
        pregunta: "¿Mis datos de cámara son privados?",
        respuesta: "Sí. Los administradores globales no tienen acceso a tu cámara en tiempo real. Solo en caso de alerta crítica se habilita visualización limitada para respuesta de emergencia.",
    },
    {
        pregunta: "¿Qué hago si recibo una alerta falsa?",
        respuesta: "Puedes revisar el historial en la sección Reportes. Si el problema persiste, contáctanos a través del formulario de soporte para ajustar los umbrales de detección.",
    },
];

const RECURSOS = {
    user: {
        manualTitulo: "Manual de usuario Residente",
        manualDescripcion: "Guía paso a paso para registrar tus cámaras, sensores y entender las alertas.",
        manualUrl: encodeURI("/manuales/MANUAL DE USUARIO DEL SISTEMA-recidente.pdf"),
        manualArchivo: "Manual_Residente_FireSy.pdf",
        videoTitulo: "Video tutorial Residente",
        videoUrl: "https://www.youtube.com/watch?v=rLkMPkD5xmg",
    },
    adminlocal: {
        manualTitulo: "Manual de usuario Admin Local",
        manualDescripcion: "Guía para gestionar los residentes, cámaras y dispositivos de tu edificio.",
        manualUrl: encodeURI("/manuales/MANUAL DE USUARIO DEL SISTEMA-adminlocal.pdf"),
        manualArchivo: "Manual_AdminLocal_FireSy.pdf",
        videoTitulo: "Video tutorial Admin Local",
        videoUrl: "https://www.youtube.com/watch?v=rLkMPkD5xmg",
    },
};

function obtenerYoutubeId(url) {
    if (!url) return null;
    const m = url.match(/(?:youtu\.be\/|youtube(?:-nocookie)?\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/))([\w-]{11})/);
    return m ? m[1] : null;
}

function formatearHoraPeru(timestamp) {
    if (!timestamp) return "—";
    const texto = String(timestamp).trim();

    let yyyy, mm, dd, hh, min;
    const local = texto.match(/^(\d{2})\/(\d{2})\/(\d{4})[ T](\d{2}):(\d{2})/);
    const iso = texto.match(/(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})/);

    if (local) {
        [, dd, mm, yyyy, hh, min] = local;
    } else if (iso) {
        [, yyyy, mm, dd, hh, min] = iso;
    } else {
        return texto;
    }

    const f = new Date(Date.UTC(+yyyy, +mm - 1, +dd, +hh, +min) - 5 * 60 * 60 * 1000);
    const pad = (n) => String(n).padStart(2, "0");
    return `${pad(f.getUTCDate())}/${pad(f.getUTCMonth() + 1)}/${f.getUTCFullYear()} ${pad(f.getUTCHours())}:${pad(f.getUTCMinutes())}`;
}

const ESTADOS = {
    pendiente:   { label: "Pendiente" },
    en_revision: { label: "En revisión" },
    resuelto:    { label: "Resuelto" },
};

const TABS_TICKETS = [
    ["todos", "Todos"],
    ["pendiente", "Pendientes"],
    ["en_revision", "En revisión"],
    ["resuelto", "Resueltos"],
];

// Mismo morado y celeste que Risk (super admin / residente = morado, admin local = celeste)
const MORADO = {
    accent: "#9436f1", fg: "#ffffff", text: "#a78bfa",
    soft: "rgba(124,58,237,0.15)", border: "rgba(124,58,237,0.55)",
    grad: "rgba(140,80,190,0.85)",
};

const ROLES = {
    superadmin: { ...MORADO, badge: "Super Admin", subtitulo: "Gestión de tickets de soporte" },
    adminlocal: {
        accent: "#38bdf8", fg: "#08151f", text: "#38bdf8",
        soft: "rgba(56,189,248,0.15)", border: "rgba(56,189,248,0.55)",
        grad: "rgba(56,160,220,0.7)",
        badge: "Admin Local", subtitulo: "Ayuda y preguntas frecuentes",
    },
    user: { ...MORADO, badge: "Residente", subtitulo: "Ayuda y preguntas frecuentes" },
};

/* ── Card con cabecera (reemplaza al db-panel) ── */
function Panel({ title, children, flush }) {
    return (
        <div className="sop-card">
            {title && <div className="sop-card-head"><span>{title}</span></div>}
            <div className={flush ? "" : "sop-card-body"}>{children}</div>
        </div>
    );
}

function ChipEstado({ estado }) {
    const e = ESTADOS[estado];
    return (
        <span className={`sop-chip ${e ? estado : "otro"}`}>
            {e ? e.label : (estado || "—")}
        </span>
    );
}

/* ── Footer de la tabla (dentro de la card) ── */
function Paginador({ page, pages, total, onPageChange }) {
    return (
        <div className="sop-table-footer">
            <span>{total} ticket{total !== 1 ? "s" : ""}</span>
            <div className="sop-paginador-btns">
                <button type="button" disabled={page <= 1} onClick={() => onPageChange(page - 1)}>
                    Anterior
                </button>
                <span>Página {page} de {pages}</span>
                <button type="button" disabled={page >= pages} onClick={() => onPageChange(page + 1)}>
                    Siguiente
                </button>
            </div>
        </div>
    );
}

/* ── Banner (mismo estilo que Mapa / Risk / Reportes) ── */
function BannerKPI({ icon: Icon, valor, label, color }) {
    return (
        <div className="sop-banner-stat">
            <div className="sop-banner-kpi-row">
                <span className="sop-banner-num" style={{ color }}>{valor}</span>
                <Icon size={20} color={color} />
            </div>
            <p className="sop-banner-lbl">{label}</p>
        </div>
    );
}

function BannerSoporte({ rol, stats }) {
    return (
        <div className="sop-banner">
            <div className="sop-banner-bg" style={{ backgroundImage: `url(${soporteIcon})` }} />
            <div className="sop-banner-overlay" />

            <div className="sop-banner-main">
                <div className="sop-banner-avatar">
                    <img src={soporteIcon} alt="Soporte" />
                </div>
                <div>
                    <h2 className="sop-banner-title">Centro de soporte</h2>
                    <p className="sop-banner-sub">{rol.subtitulo}</p>
                    <span className="sop-banner-badge">{rol.badge}</span>
                </div>
            </div>

            {stats && (
                <div className="sop-banner-stats">
                    <BannerKPI icon={FiMessageSquare} valor={stats.total} label="Tickets" color="#d8b4fe" />
                    <div className="sop-banner-sep" />
                    <BannerKPI
                        icon={FiClock}
                        valor={stats.pendientes}
                        label="Pendientes"
                        color={stats.pendientes > 0 ? "#fbbf24" : "#22c55e"}
                    />
                </div>
            )}
        </div>
    );
}

function ModalContacto({ form, setForm, email, enviando, onClose, onSubmit }) {
    useEffect(() => {
        const onKey = (e) => { if (e.key === "Escape") onClose(); };
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
    }, [onClose]);

    return (
        <div className="sop-overlay" onClick={onClose}>
            <form className="sop-modal" onClick={(e) => e.stopPropagation()} onSubmit={onSubmit}>
                <div className="sop-modal-header">
                    <div>
                        <h2 className="sop-modal-titulo">Contactar soporte</h2>
                        <p className="sop-modal-sub">Tu mensaje será atendido por el equipo FireSy</p>
                    </div>
                    <button type="button" className="sop-modal-close" onClick={onClose} aria-label="Cerrar">✕</button>
                </div>

                <div className="sop-modal-form">
                    <div>
                        <label className="sop-label">Nombre</label>
                        <input
                            className="sop-input"
                            value={form.nombre}
                            onChange={(e) => setForm({ ...form, nombre: e.target.value })}
                            required
                        />
                    </div>
                    <div>
                        <label className="sop-label">Correo electrónico</label>
                        <input className="sop-input sop-input-readonly" value={email} readOnly />
                    </div>
                    <div>
                        <label className="sop-label">Descripción del problema</label>
                        <textarea
                            className="sop-textarea"
                            placeholder="Describe tu problema o consulta..."
                            value={form.descripcion}
                            onChange={(e) => setForm({ ...form, descripcion: e.target.value })}
                            rows={5}
                            required
                        />
                    </div>
                </div>

                <div className="sop-modal-footer">
                    <button type="button" className="sop-btn-cancelar" onClick={onClose}>Cancelar</button>
                    <button type="submit" className="sop-btn-enviar" disabled={enviando}>
                        {enviando ? "Enviando..." : "Enviar mensaje"}
                    </button>
                </div>
            </form>
        </div>
    );
}

function BtnIcono({ title, onClick, variante, children }) {
    return (
        <button
            type="button"
            title={title}
            aria-label={title}
            onClick={onClick}
            className={`sop-icon-btn ${variante}`}
        >
            {children}
        </button>
    );
}

function CampoDetalle({ label, children }) {
    return (
        <div>
            <span style={{ display: "block", fontSize: 11, fontWeight: 500, color: "#94a3b8", textTransform: "uppercase", marginBottom: 5 }}>
                {label}
            </span>
            <div style={{ fontSize: 14, color: "#e2e8f0", wordBreak: "break-word" }}>{children}</div>
        </div>
    );
}

function ModalTicket({ ticket, onClose, onCambiarEstado }) {
    const [hoverCerrar, setHoverCerrar] = useState(false);

    useEffect(() => {
        const onKey = (e) => { if (e.key === "Escape") onClose(); };
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
    }, [onClose]);

    const btnPildora = (color, bg) => ({
        background: bg, color, border: `1px solid ${color}`, padding: "9px 16px",
        borderRadius: 99, fontSize: 13, fontWeight: 600, cursor: "pointer",
        display: "flex", alignItems: "center", gap: 6, transition: "all 0.2s",
    });

    return createPortal(
        <div
            onClick={onClose}
            style={{
                position: "fixed", inset: 0, zIndex: 99999,
                display: "flex", alignItems: "center", justifyContent: "center",
                background: "rgba(0, 0, 0, 0.76)", backdropFilter: "blur(4px)",
                fontFamily: "Inter, sans-serif",
            }}
        >
            <div
                onClick={(e) => e.stopPropagation()}
                style={{
                    width: "90%", maxWidth: 600, background: "#0b0f19", border: "1px solid rgba(255, 255, 255, 0.08)",
                    borderRadius: 12, boxShadow: "0 20px 50px rgba(0,0,0,0.5)",
                    color: "#f1f5f9", display: "flex", flexDirection: "column",
                    maxHeight: "90vh", overflowY: "auto", overflowX: "hidden",
                }}
            >
                <div style={{
                    position: "relative", overflow: "hidden", padding: "20px 28px",
                    display: "flex", alignItems: "center", justifyContent: "space-between",
                    borderBottom: "1px solid rgba(124, 58, 237, 0.2)",
                }}>
                    <div style={{
                        position: "absolute", inset: 0,
                        backgroundImage: `url(${soporteIcon})`,
                        backgroundSize: "cover", backgroundPosition: "center",
                        filter: "blur(16px) brightness(0.28) saturate(1.4)",
                        transform: "scale(1.5)", zIndex: 0,
                    }} />
                    <div style={{
                        position: "absolute", inset: 0,
                        background: "linear-gradient(90deg, rgba(165,85,211,0.45) 0%, rgba(29,26,46,0.3) 50%, rgba(41,38,63,0.6) 100%)",
                        zIndex: 1,
                    }} />

                    <div style={{ display: "flex", alignItems: "center", gap: 16, position: "relative", zIndex: 2, minWidth: 0 }}>
                        <div style={{
                            width: 52, height: 52, flexShrink: 0, background: "rgba(0,0,0,0.3)",
                            borderRadius: "50%", padding: 6, display: "flex", alignItems: "center",
                            justifyContent: "center", border: "1px solid rgba(255,255,255,0.1)",
                        }}>
                            <img src={soporteIcon} alt="icono" style={{ width: "100%", height: "100%", objectFit: "contain" }} />
                        </div>
                        <div style={{ minWidth: 0 }}>
                            <h2 style={{ margin: 0, fontSize: 18, fontWeight: 700, color: "#f1f5f9", lineHeight: 1.2 }}>
                                Detalle del ticket
                            </h2>
                            <p style={{ margin: "3px 0 0", fontSize: 12, color: "#cbd5e1", fontWeight: 500 }}>
                                {ticket.nombre}
                            </p>
                        </div>
                    </div>

                    <button
                        type="button"
                        onClick={onClose}
                        aria-label="Cerrar"
                        style={{
                            background: "rgba(0,0,0,0.3)", border: "1px solid rgba(255,255,255,0.1)",
                            color: "#94a3b8", cursor: "pointer", fontSize: 18, width: 32, height: 32,
                            borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center",
                            position: "relative", zIndex: 2, flexShrink: 0,
                        }}
                    >
                        <FiX />
                    </button>
                </div>

                <div style={{ padding: 32 }}>
                    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 18 }}>
                        <CampoDetalle label="Usuario">{ticket.nombre}</CampoDetalle>
                        <CampoDetalle label="Correo">{ticket.email || "—"}</CampoDetalle>
                        <CampoDetalle label="Rol">{ticket.role || "—"}</CampoDetalle>
                        <CampoDetalle label="Fecha">{formatearHoraPeru(ticket.timestamp)}</CampoDetalle>
                        <CampoDetalle label="Estado"><ChipEstado estado={ticket.estado} /></CampoDetalle>
                    </div>

                    <div style={{ marginTop: 20 }}>
                        <span style={{ display: "block", fontSize: 11, fontWeight: 500, color: "#94a3b8", textTransform: "uppercase", marginBottom: 6 }}>
                            Descripción del problema
                        </span>
                        <div style={{
                            background: "#020617", border: "1px solid #1e293b", borderRadius: 8,
                            padding: "12px 14px", fontSize: 14, color: "#e2e8f0", lineHeight: 1.5,
                            whiteSpace: "pre-wrap", wordBreak: "break-word", maxHeight: 220, overflowY: "auto",
                        }}>
                            {ticket.descripcion}
                        </div>
                    </div>

                    <div style={{
                        display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap",
                        gap: 12, marginTop: 28, paddingTop: 16, borderTop: "1px solid #1e293b",
                    }}>
                        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                            {ticket.estado !== "en_revision" && (
                                <button
                                    type="button"
                                    onClick={() => onCambiarEstado(ticket._id, "en_revision")}
                                    style={btnPildora("#818cf8", "rgba(129,140,248,0.1)")}
                                >
                                    <FiSearch size={14} /> En revisión
                                </button>
                            )}
                            {ticket.estado !== "resuelto" && (
                                <button
                                    type="button"
                                    onClick={() => onCambiarEstado(ticket._id, "resuelto")}
                                    style={btnPildora("#4ade80", "rgba(34, 197, 94, 0.1)")}
                                >
                                    <FiCheckCircle size={14} /> Marcar resuelto
                                </button>
                            )}
                        </div>

                        <button
                            type="button"
                            onClick={onClose}
                            onMouseEnter={() => setHoverCerrar(true)}
                            onMouseLeave={() => setHoverCerrar(false)}
                            style={{
                                background: hoverCerrar ? "#374151" : "#4b5563",
                                color: "#fff", border: "none", padding: "10px 24px",
                                borderRadius: 99, fontSize: 14, fontWeight: 600, cursor: "pointer",
                                transition: "background 0.2s", marginLeft: "auto",
                            }}
                        >
                            Cerrar
                        </button>
                    </div>
                </div>
            </div>
        </div>,
        document.body
    );
}

function VistaTickets({ tickets, cargando, onCambiarEstado }) {
    const [filtro, setFiltro] = useState("todos");
    const [page, setPage] = useState(1);
    const [verId, setVerId] = useState(null);

    const ticketVer = verId ? tickets.find((t) => t._id === verId) : null;

    const conteos = useMemo(() => ({
        todos: tickets.length,
        pendiente: tickets.filter((t) => t.estado === "pendiente").length,
        en_revision: tickets.filter((t) => t.estado === "en_revision").length,
        resuelto: tickets.filter((t) => t.estado === "resuelto").length,
    }), [tickets]);

    const filtrados = useMemo(
        () => (filtro === "todos" ? tickets : tickets.filter((t) => t.estado === filtro)),
        [tickets, filtro]
    );

    const pages = Math.max(1, Math.ceil(filtrados.length / TICKETS_POR_PAGINA));
    const visibles = filtrados.slice((page - 1) * TICKETS_POR_PAGINA, page * TICKETS_POR_PAGINA);

    useEffect(() => { setPage(1); }, [filtro]);
    useEffect(() => { if (page > pages) setPage(pages); }, [page, pages]);

    return (
        <>
            <div className="sop-tabs-bar">
                {TABS_TICKETS.map(([key, label]) => (
                    <button
                        key={key}
                        type="button"
                        onClick={() => setFiltro(key)}
                        className={`sop-tab ${filtro === key ? "activo" : ""}`}
                    >
                        {label}
                        <span className={`sop-tab-count ${key === "pendiente" && conteos.pendiente > 0 ? "alerta" : ""}`}>
                            {conteos[key]}
                        </span>
                    </button>
                ))}
            </div>

            {cargando ? (
                <div className="sop-spinner-wrap"><div className="sop-spinner" /></div>
            ) : filtrados.length === 0 ? (
                <div className="sop-empty">
                    {filtro === "todos" ? "Sin tickets de soporte" : "Sin tickets en este estado"}
                </div>
            ) : (
                <div className="sop-tabla-card">
                    <div className="sop-table-scroll">
                        <table className="sop-table">
                            <thead>
                                <tr>
                                    <th>Usuario</th>
                                    <th>Rol</th>
                                    <th>Fecha</th>
                                    <th>Descripción</th>
                                    <th>Estado</th>
                                    <th>Acciones</th>
                                </tr>
                            </thead>
                            <tbody>
                                {visibles.map((t) => (
                                    <tr key={t._id}>
                                        <td className="sop-td-nowrap">
                                            <div className="sop-usuario">
                                                <strong>{t.nombre}</strong>
                                                <span>{t.email}</span>
                                            </div>
                                        </td>
                                        <td className="sop-td-nowrap">{t.role || "—"}</td>
                                        <td className="sop-td-nowrap">{formatearHoraPeru(t.timestamp)}</td>
                                        <td className="sop-td-desc">{t.descripcion}</td>
                                        <td className="sop-td-nowrap"><ChipEstado estado={t.estado} /></td>
                                        <td>
                                            <div className="sop-acciones">
                                                <BtnIcono title="Ver detalle" variante="ver" onClick={() => setVerId(t._id)}>
                                                    <FiEye size={14} />
                                                </BtnIcono>
                                                {t.estado !== "en_revision" && (
                                                    <BtnIcono title="Marcar en revisión" variante="revision" onClick={() => onCambiarEstado(t._id, "en_revision")}>
                                                        <FiSearch size={14} />
                                                    </BtnIcono>
                                                )}
                                                {t.estado !== "resuelto" && (
                                                    <BtnIcono title="Marcar resuelto" variante="resolver" onClick={() => onCambiarEstado(t._id, "resuelto")}>
                                                        <FiCheckCircle size={14} />
                                                    </BtnIcono>
                                                )}
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>

                    <Paginador page={page} pages={pages} total={filtrados.length} onPageChange={setPage} />
                </div>
            )}

            {ticketVer && (
                <ModalTicket
                    ticket={ticketVer}
                    onClose={() => setVerId(null)}
                    onCambiarEstado={onCambiarEstado}
                />
            )}
        </>
    );
}

function BtnRecurso({ href, download, children, primario }) {
    return (
        <a
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            download={download}
            className={`sop-btn ${primario ? "primary" : "ghost"}`}
        >
            {children}
        </a>
    );
}

function RecursosAyuda({ recursos }) {
    const videoId = obtenerYoutubeId(recursos.videoUrl);

    return (
        <Panel title="Recursos de ayuda">
            <div className="sop-recursos">
                <div className="sop-video-col">
                    <p className="sop-recurso-titulo">
                        <FiPlayCircle size={20} /> {recursos.videoTitulo}
                    </p>

                    <div className="sop-video-frame">
                        {videoId ? (
                            <iframe
                                src={`https://www.youtube-nocookie.com/embed/${videoId}?rel=0`}
                                title={recursos.videoTitulo}
                                loading="lazy"
                                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                                referrerPolicy="strict-origin-when-cross-origin"
                                allowFullScreen
                            />
                        ) : (
                            <div className="sop-video-vacio">
                                <FiPlayCircle size={46} opacity={0.5} />
                                <span>Video tutorial próximamente</span>
                            </div>
                        )}
                    </div>

                    {videoId && (
                        <div>
                            <BtnRecurso href={`https://www.youtube.com/watch?v=${videoId}`}>
                                <FiExternalLink size={14} /> Abrir en YouTube
                            </BtnRecurso>
                        </div>
                    )}
                </div>

                <div className="sop-manual-col">
                    <div>
                        <p className="sop-recurso-titulo">{recursos.manualTitulo}</p>
                        <p className="sop-manual-desc">{recursos.manualDescripcion}</p>
                    </div>
                    <div className="sop-manual-btns">
                        <BtnRecurso href={recursos.manualUrl} primario>
                            <FiExternalLink size={14} /> Ver manual
                        </BtnRecurso>
                        <BtnRecurso href={recursos.manualUrl} download={recursos.manualArchivo}>
                            <FiDownload size={14} /> Descargar PDF
                        </BtnRecurso>
                    </div>
                </div>
            </div>
        </Panel>
    );
}

function VistaAyuda({ onContactar, role }) {
    const recursos = RECURSOS[role] || RECURSOS.user;
    const [faqAbierto, setFaqAbierto] = useState(null);

    return (
        <>
            <Panel title="Bienvenido al centro de soporte">
                <p className="sop-intro-texto">
                    Bienvenido al centro de soporte de nuestro sistema web basado en IoT y visión por computadora
                    para la detección de incendios en hogares de Lima Metropolitana. Este espacio ha sido diseñado
                    para brindarle asistencia y resolver las dudas más comunes sobre el uso y funcionamiento de la plataforma.
                </p>
                <p className="sop-intro-texto">
                    El sistema permite monitorear en tiempo real posibles riesgos mediante cámaras y dispositivos
                    conectados, utilizando algoritmos de visión por computadora para identificar la presencia de
                    fuego o humo y generar alertas oportunas.
                </p>
                <p className="sop-intro-texto">
                    En esta sección podrá encontrar información sobre la configuración inicial, gestión de dispositivos,
                    recepción de alertas, así como soluciones a problemas frecuentes y aspectos relacionados con la
                    seguridad de sus datos.
                </p>
                <p className="sop-intro-texto">
                    Si requiere ayuda adicional, puede contactarse con nuestro equipo de soporte, quienes atenderán
                    su solicitud a la brevedad posible.{" "}
                    <button type="button" className="sop-link" onClick={onContactar}>Contactarme</button>
                </p>
            </Panel>

            <RecursosAyuda recursos={recursos} />

            <Panel title="Preguntas frecuentes" flush>
                <div className="sop-faq">
                    {FAQS.map((f, i) => (
                        <div key={i} className={`sop-faq-item ${faqAbierto === i ? "abierto" : ""}`}>
                            <button
                                type="button"
                                className="sop-faq-pregunta"
                                onClick={() => setFaqAbierto(faqAbierto === i ? null : i)}
                                aria-expanded={faqAbierto === i}
                            >
                                <span>{f.pregunta}</span>
                                <FiChevronDown size={18} className="sop-faq-chevron" />
                            </button>
                            {faqAbierto === i && <p className="sop-faq-respuesta">{f.respuesta}</p>}
                        </div>
                    ))}

                    <div className="sop-faq-pie">
                        <span>¿No encontraste lo que buscabas?</span>
                        <button type="button" className="sop-btn primary" onClick={onContactar}>
                            <FiMessageSquare size={14} />
                            Enviar mensaje al soporte
                        </button>
                    </div>
                </div>
            </Panel>
        </>
    );
}

export default function Soporte() {
    const token = localStorage.getItem("access_token");
    const role = localStorage.getItem("role") || "user";
    const nombre = localStorage.getItem("userName") || "Usuario";
    const email = useMemo(() => {
        try { return JSON.parse(localStorage.getItem("userData") || "{}")?.email || ""; }
        catch { return ""; }
    }, []);

    const esSuper = role === "superadmin";
    const rol = ROLES[role] || ROLES.user;

    const [tickets, setTickets] = useState([]);
    const [cargando, setCargando] = useState(esSuper);
    const [modalAbierto, setModalAbierto] = useState(false);
    const [form, setForm] = useState({ nombre, descripcion: "" });
    const [enviando, setEnviando] = useState(false);
    const [modalEnviado, setModalEnviado] = useState(false);
    const [resuelto, setResuelto] = useState({ open: false, nombre: "" });

    const headers = useMemo(
        () => ({ Authorization: `Bearer ${token}`, "ngrok-skip-browser-warning": "true" }),
        [token]
    );

    const fetchTickets = useCallback(async () => {
        try {
            const res = await fetch(`${API}/soporte/tickets`, { headers });
            const data = await res.json();
            setTickets(Array.isArray(data) ? data : []);
        } catch (e) { console.error(e); }
        finally { setCargando(false); }
    }, [headers]);

    useEffect(() => { if (esSuper) fetchTickets(); }, [esSuper, fetchTickets]);

    const handleEnviar = async (e) => {
        e.preventDefault();
        setEnviando(true);
        try {
            const res = await fetch(`${API}/soporte/ticket`, {
                method: "POST",
                headers: { "Content-Type": "application/json", ...headers },
                body: JSON.stringify(form),
            });
            if (!res.ok) throw new Error("Error al enviar");
            setModalAbierto(false);
            setForm({ nombre, descripcion: "" });
            setModalEnviado(true);
        } catch (err) { alert("Error al enviar: " + err.message); }
        finally { setEnviando(false); }
    };

    const cambiarEstado = async (id, estado) => {
        try {
            const res = await fetch(`${API}/soporte/tickets/${id}`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json", ...headers },
                body: JSON.stringify({ estado }),
            });
            if (!res.ok) throw new Error("No se pudo actualizar el ticket");

            if (estado === "resuelto") {
                const t = tickets.find((x) => x._id === id);
                setResuelto({ open: true, nombre: t?.nombre || "" });
            }
            fetchTickets();
        } catch (e) { console.error(e); }
    };

    const statsBanner = esSuper
        ? { total: tickets.length, pendientes: tickets.filter((t) => t.estado === "pendiente").length }
        : null;

    const cssVars = {
        "--role": rol.accent,
        "--role-fg": rol.fg,
        "--role-text": rol.text,
        "--role-soft": rol.soft,
        "--role-border": rol.border,
        "--banner-grad": rol.grad,
    };

    return (
        <div className="sop-page" style={cssVars}>
            <BannerSoporte rol={rol} stats={statsBanner} />

            {esSuper ? (
                <VistaTickets tickets={tickets} cargando={cargando} onCambiarEstado={cambiarEstado} />
            ) : (
                <VistaAyuda onContactar={() => setModalAbierto(true)} role={role} />
            )}

            <ModalMessage
                isOpen={resuelto.open}
                onClose={() => setResuelto({ open: false, nombre: "" })}
                title="¡Ticket resuelto!"
                subtitle={resuelto.nombre}
                description={resuelto.nombre
                    ? `El ticket de ${resuelto.nombre} se marcó como resuelto.`
                    : "El ticket se marcó como resuelto."}
                buttonText="Aceptar"
            />

            <ModalMessage
                isOpen={modalEnviado}
                onClose={() => setModalEnviado(false)}
                title="¡Mensaje enviado!"
                description="Tu mensaje fue enviado. El equipo de soporte te responderá pronto."
                buttonText="Aceptar"
            />

            {modalAbierto && (
                <ModalContacto
                    form={form}
                    setForm={setForm}
                    email={email}
                    enviando={enviando}
                    onClose={() => setModalAbierto(false)}
                    onSubmit={handleEnviar}
                />
            )}
        </div>
    );
}