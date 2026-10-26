import { useState, useEffect, useRef, useCallback, useMemo } from "react";
import { createPortal } from "react-dom";
import { FiEye, FiRefreshCw } from "react-icons/fi";
import { RiFileExcel2Fill, RiFireFill } from "react-icons/ri";
import { TbWind } from "react-icons/tb";
import { IoIosCheckmarkCircleOutline } from "react-icons/io";
import { MdSend, MdSmsFailed, MdWarningAmber, MdNotificationsActive } from "react-icons/md";
import { BiX } from "react-icons/bi";
import "../styles/alerta.css";
import smsIcon from "../assets/images/sms_log.png";
import whatsAppIcon from "../assets/images/WhatsApp_icon.png";
import telegramIcon from "../assets/images/telegram_logo.png";
import riskIcon from "../assets/images/risk_icon.png";
import humoIcon from "../assets/images/alerta_humo.png";
import deviceIcon from "../assets/images/anomalia_log.png";
import totalAlertIcon from "../assets/images/alert_log_b.png";
import alertLOGIcon from "../assets/images/alerta_logg.png";
import firesyIcon from "../assets/images/fireSy (9).png";
import ModalMessage from "../components/modal/ModalMessage";

const API = import.meta.env.VITE_API_URL;

/* ═════════════ Constantes ═════════════ */

const C = {
  bg: "#0d0f1a",
  panel: "#14161f",
  panelAlt: "#262a3f",
  border: "rgba(255,255,255,0.06)",
  text: "#f1f5f9",
  dim: "#cbd5e1",
  faint: "#94a3b8",
};

const NIVEL_COLOR = { CRITICAL: "#f80e0e", HIGH: "#fd6b02", MEDIUM: "#f5b411", LOW: "#33d303" };
const NIVEL_LABEL = { CRITICAL: "Crítico", HIGH: "Alto", MEDIUM: "Medio", LOW: "Bajo" };

const CANAL_ICON_IMG = { WhatsApp: whatsAppIcon, Telegram: telegramIcon, SMS: smsIcon };

const ESTADO_DESPACHO = {
  esperando: { label: "Esperando respuesta", color: "#f511d7" },
  salvo: { label: "Residente a salvo", color: "#22c55e" },
  ayuda: { label: "Solicitó ayuda", color: "#ef4444" },
  vencida: { label: "Sin respuesta · requiere atención", color: "#16c4f9" },
  resuelto: { label: "Resuelta", color: "#94a3b8" },
};

const CANAL_COLOR = { WhatsApp: "#25D366", SMS: "#f0c714", Telegram: "#d7eaf3" };
const TIPO_VIVIENDA_LABEL = { casa: "Casa independiente", complejo: "Complejo / Edificio" };

// El residente tiene como máximo 1.5 min para responder; luego la alerta queda
// "vencida" y la administración debe atenderla y resolverla
const TIEMPO_ESPERA_SEG = 90;
// "Urgente" (rojo y parpadeando) desde que se agota la espera del residente (1.5 min)
const UMBRAL_URGENTE_SEG = TIEMPO_ESPERA_SEG;
const OPCIONES_ROWS = [10, 20, 50];

// Posibles nombres del campo que trae la imagen de la alerta
const FRAME_KEYS = [
  "frame_b64", "frame", "imagen_b64", "imagen", "image",
  "snapshot", "foto", "evidencia", "frame_url", "imagen_url", "evidencia_url",
];

const ROLES = {
  superadmin: {
    titulo: "Alertas y Monitoreo",
    subtitulo: "Centro de Control de Emergencias en Tiempo Real",
    badge: "Super Admin",
    accent: "#9436f1", accentText: "#a78bfa", resolverBg: "#9436f1", limpiarFg: "#e5e8ec",
    badgeBg: "rgba(124,58,237,0.15)", badgeBorder: "rgba(124,58,237,0.55)",
    bannerGrad: "rgba(140,80,190,0.85)",
    tabActivas: "Activas (Tiempo Real)", tabHistorial: "Historial General",
    notaDefault: "Atendido por administración central",
    vacioActivas: "Sin incidentes activos en tiempo real",
    vacioHistorial: "Sin historial registrado",
  },
  adminlocal: {
    titulo: "Alertas",
    subtitulo: "Notificaciones y eventos del edificio",
    badge: "Admin Local",
    accent: "#38bdf8", accentText: "#38bdf8", resolverBg: "#0ea5e9", limpiarFg: "#08151f",
    badgeBg: "rgba(56,189,248,0.15)", badgeBorder: "rgba(56,189,248,0.55)",
    bannerGrad: "rgba(56,160,220,0.7)",
    tabActivas: "Activas", tabHistorial: "Historial",
    notaDefault: "Atendido por administración local",
    vacioActivas: "Sin alertas activas",
    vacioHistorial: "Sin historial",
  },
};

/* ═════════════ Helpers ═════════════ */

function parseTimestamp(timestamp) {
  if (!timestamp) return null;
  if (timestamp instanceof Date) return isNaN(timestamp.getTime()) ? null : timestamp;
  if (String(timestamp).includes("T")) {
    const d = new Date(timestamp);
    return isNaN(d.getTime()) ? null : d;
  }
  const partes = String(timestamp).trim().split(" ");
  if (partes.length < 2) return null;
  const [fecha, hora] = partes;
  const [dia, mes, anio] = fecha.split("/");
  if (!dia || !mes || !anio || !hora) return null;
  const d = new Date(`${anio}-${mes}-${dia}T${hora}`);
  return isNaN(d.getTime()) ? null : d;
}

const timeAgo = (ts) => {
  const date = parseTimestamp(ts);
  if (!date) return "—";
  const diff = Math.floor((Date.now() - date.getTime()) / 1000);
  const plural = (n, u) => `hace ${n} ${u}${n !== 1 ? "s" : ""}`;
  if (diff < 60) return plural(diff, "segundo");
  if (diff < 3600) return plural(Math.floor(diff / 60), "minuto");
  if (diff < 86400) return plural(Math.floor(diff / 3600), "hora");
  if (diff < 2592000) {
    const dias = Math.floor(diff / 86400);
    return `hace ${dias} ${dias !== 1 ? "días" : "día"}`;
  }
  return String(ts).split(" ")[0];
};

const residenciaCorta = (locationId) => {
  if (!locationId) return "—";
  const ultimo = locationId.split("-").at(-1);
  return /^\d+$/.test(ultimo) ? `Depto ${ultimo}` : ultimo;
};

const getDireccionResidencia = (a) => a.direccion || a.nombre_lugar || residenciaCorta(a.location_id);
const getNumeroResidencia = (a) => a.numero_residencia || null;
const getTimestampNotificacion = (a) => a.timestamp_notificacion || a.timestamp_enviado || a.timestamp || null;

function getEstadoDespacho(a) {
  if (a.estado === "resuelto") return "resuelto";
  if (a.estado === "vencida") return "vencida";
  if (a.respuesta_residente === "salvo") return "salvo";
  if (a.respuesta_residente === "ayuda" || a.respuesta_residente === "bomberos") return "ayuda";
  return "esperando";
}

// El cronómetro cuenta desde la notificación y solo se detiene cuando el residente
// responde o la administración cierra la alerta (vencida NO lo detiene: sigue sin atender).
// Si está "esperando" o "vencida" el cronómetro SIEMPRE corre, aunque el registro traiga
// algún timestamp suelto de pruebas o de versiones anteriores.
const getTimestampFin = (a) => {
  const estado = getEstadoDespacho(a);
  if (estado === "esperando" || estado === "vencida") return null;
  if (estado === "resuelto") return a.timestamp_cierre || null;
  return a.timestamp_respuesta || null; // salvo / ayuda: se detiene al responder el residente
};

function getFrameSrc(a) {
  if (!a) return null;
  for (const k of FRAME_KEYS) {
    const v = a[k];
    if (typeof v !== "string" || !v.trim()) continue;
    if (v.startsWith("data:") || /^https?:\/\//.test(v)) return v;
    // Una ruta real es corta; un base64 JPEG empieza con "/9j/" y es larguísimo
    if (v.startsWith("/") && v.length < 300) return `${API}${v}`;
    return `data:image/jpeg;base64,${v}`;
  }
  return null;
}

// Activa = nadie de administración la resolvió todavía.
// Incluye "vencida": el residente ya no puede responder, pero el admin debe actuar.
function esAlertaActiva(a) {
  if (a.estado === "resuelto") return false;
  const estado = getEstadoDespacho(a);
  if (estado !== "esperando" && estado !== "vencida") return false;
  if (a.enviado !== undefined && a.enviado !== true) return false;
  return true;
}

// Ícono del evento para la cabecera del modal (distinto de la evidencia visual)
function getIconoEvento(a) {
  if (Number(a.fuego) > 0) return riskIcon;
  if (Number(a.humo) > 0) return humoIcon;
  return alertLOGIcon;
}

function getDescripcionCorta(a) {
  if (Number(a.fuego) > 0) return "Fuego detectado por cámara";
  if (Number(a.humo) > 0) return "Humo detectado en el ambiente";
  if ((a.sensores?.temperatura ?? 0) > 45) return "Temperatura elevada";
  if ((a.sensores?.gas ?? 0) > 200) return "Nivel de gas elevado";
  if ((a.sensores?.co ?? 0) > 50) return "Calidad de aire baja (CO)";
  return "Anomalía en sensores";
}

function getDescripcionLarga(a) {
  if (a.descripcion) return a.descripcion;
  if (a.mensaje) return a.mensaje;

  const s = a.sensores || {};
  const eventos = [];
  if (Number(a.fuego) > 0) eventos.push("fuego detectado por la cámara");
  if (Number(a.humo) > 0) eventos.push("humo detectado por la cámara");
  if (Number(s.temperatura) > 0) eventos.push(`temperatura de ${s.temperatura} °C`);
  if (Number(s.gas) > 0) eventos.push(`gas en ${s.gas} ppm`);
  if (Number(s.co) > 0) eventos.push(`monóxido de carbono en ${s.co} ppm`);
  if (Number(s.humo) > 0 && Number(a.humo) === 0) eventos.push("humo detectado por los sensores");

  if (eventos.length === 0 && a.estado !== "vencida") {
    return "Se registró una anomalía en la vivienda y se avisó al residente por los canales configurados.";
  }
  if (a.estado === "vencida") {
    return `Eventos registrados: ${eventos.join(", ") || "anomalía en la vivienda"}. El residente no respondió en 1.5 min; la administración debe atender y resolver la alerta.`;
  }
  return `Eventos registrados: ${eventos.join(", ")}. Se avisó al residente y se espera su confirmación.`;
}

const csvCelda = (v) => {
  const s = String(v ?? "");
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

/* ═════════════ Estilos compartidos ═════════════ */

const inputStyle = {
  background: "#0a0d14", border: "1px solid transparent", color: C.text,
  borderRadius: 6, padding: "8px 10px", fontSize: 13, fontFamily: "inherit", outline: "none",
};
const sectionTitle = { fontSize: 13, fontWeight: 500, color: C.faint, margin: "0 0 8px" };

/* ═════════════ Componentes pequeños ═════════════ */

// Cronómetro de máx. 1.5 min: un intervalo simple por fila es suficiente
function CronometroActivo({ timestamp, timestampFin = null, compact = false, unidad = false }) {
  const [texto, setTexto] = useState("00:00");
  const [urgente, setUrgente] = useState(false);

  useEffect(() => {
    const calcular = () => {
      const inicio = parseTimestamp(timestamp);
      if (!inicio) { setTexto("00:00"); setUrgente(false); return; }
      const fin = timestampFin ? parseTimestamp(timestampFin) : null;
      const diff = Math.floor(((fin ? fin.getTime() : Date.now()) - inicio.getTime()) / 1000);
      if (diff < 0) { setTexto("00:00"); setUrgente(false); return; }

      const h = Math.floor(diff / 3600);
      const m = Math.floor((diff % 3600) / 60);
      const s = diff % 60;
      setTexto(
        h > 0
          ? `${h}h ${m}m${compact ? "" : ` ${s}s`}`
          : `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`
      );
      setUrgente(!fin && diff >= UMBRAL_URGENTE_SEG);
    };

    calcular();
    if (timestampFin) return;
    const t = setInterval(calcular, 1000);
    return () => clearInterval(t);
  }, [timestamp, timestampFin, compact]);

  const color = timestampFin ? (compact ? "#cbd5e1" : C.faint) : urgente ? "#ef4444" : (compact ? "#f5b411" : "#e0a82e");
  return (
    <span style={{
      fontVariantNumeric: "tabular-nums", fontWeight: 700, fontSize: compact ? 13 : 12, color,
      animation: urgente ? "al-parpadeo 1s ease-in-out infinite" : "none",
    }}>
      {texto}{unidad && !texto.includes("h") ? " min" : ""}
    </span>
  );
}

function Paginador({ page, pages, rowsPerPage, onPageChange, onRowsPerPageChange }) {
  const btn = (disabled) => ({
    padding: "6px 14px", borderRadius: 6, fontSize: 12, fontFamily: "inherit", border: "none",
    background: disabled ? "transparent" : "#2d2f4d",
    color: disabled ? "#475569" : "#e2e8f0",
    cursor: disabled ? "default" : "pointer",
  });
  return (
    <div style={{
      display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 10,
      padding: "12px 18px", background: "#212238", borderRadius: "0 0 8px 8px",
      borderTop: "1px solid rgba(255,255,255,0.05)", fontSize: 12, color: "#94a3b8",
    }}>
      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
        <span>Mostrar:</span>
        <select value={rowsPerPage} onChange={(e) => onRowsPerPageChange(Number(e.target.value))}
          style={{ ...inputStyle, padding: "3px 8px", fontSize: 12 }}>
          {OPCIONES_ROWS.map((n) => <option key={n} value={n}>{n}</option>)}
        </select>
        <span>registros por página</span>
      </div>
      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
        <button disabled={page <= 1} onClick={() => onPageChange(page - 1)} style={btn(page <= 1)}>Anterior</button>
        <span style={{ color: "#e2e8f0" }}>Página {page} de {pages}</span>
        <button disabled={page >= pages} onClick={() => onPageChange(page + 1)} style={btn(page >= pages)}>Siguiente</button>
      </div>
    </div>
  );
}

function ChipTipo({ tipo }) {
  if (!tipo) return <span style={{ fontSize: 11, color: "#475569" }}>—</span>;
  return (
    <span style={{ fontSize: 11, fontWeight: 600, padding: "3px 8px", borderRadius: 4, background: "#2d2f4d", color: "#e2e8f0", whiteSpace: "nowrap" }}>
      {TIPO_VIVIENDA_LABEL[tipo] || tipo}
    </span>
  );
}

function ChipEstado({ alerta, grande = false }) {
  const clave = getEstadoDespacho(alerta);
  const e = ESTADO_DESPACHO[clave];
  const tam = 13;
  return (
    <span style={{
      display: "inline-flex", alignItems: "center", gap: 6, whiteSpace: "nowrap", background: `${e.color}26`, color: e.color,
      fontSize: grande ? 12 : 11, fontWeight: 600, padding: grande ? "5px 12px" : "3px 10px", borderRadius: 4,
    }}>
      {grande && clave === "esperando" && (
        <span
          aria-hidden="true"
          style={{
            width: tam, height: tam, flexShrink: 0, boxSizing: "border-box", borderRadius: "50%",
            border: `2px solid ${e.color}55`, borderTopColor: e.color,
            animation: "al-girar 0.8s linear infinite",
          }}
        />
      )}
      {e.label}
    </span>
  );
}

function ResidenciaTexto({ alerta }) {
  const num = getNumeroResidencia(alerta);
  return <>{getDireccionResidencia(alerta)}{num ? ` · N° ${num}` : ""}</>;
}

/* ═════════════ Tabla (admin) ═════════════ */

function TablaAlertas({ alertas, onVer, historial = false }) {
  const tiposIncidente = (a) => {
    const t = [];
    if (Number(a.fuego) > 0) t.push({ label: "Fuego", icon: <RiFireFill size={13} />, color: "#ef4444" });
    if (Number(a.humo) > 0) t.push({ label: "Humo", icon: <TbWind size={13} />, color: "#38bdf8" });
    if (!t.length) t.push({ label: "Sensores", icon: null, color: "#f5b411" });
    return t;
  };

  const headers = historial
    ? ["#", "Fecha / hora", "Fecha de envío", "Residente", "Vivienda", "Incidente", "Estado", "Atendido por", "Canal", "Ver"]
    : ["#", "Residente", "Vivienda", "Incidente", "Descripción", "Fecha de envío", "Estado", "Tiempo de espera", "Canal", "Ver"];

  const td = { padding: "11px 16px", whiteSpace: "nowrap" };

  return (
    <div style={{ background: "#25263f", borderRadius: "8px 8px 0 0", overflow: "hidden" }}>
      <div className="al-table-scroll">
        <table className="al-report-table" style={{ width: "100%", minWidth: 1150, borderCollapse: "collapse", textAlign: "left" }}>
          <thead>
            <tr>
              {headers.map((h) => (
                <th key={h} style={{ ...td, fontSize: 10, fontWeight: 600, color: "#a3afc4", textTransform: "uppercase", letterSpacing: "0.06em", background: "#1b1c30" }}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {alertas.map((a, i) => {
              const notif = getTimestampNotificacion(a);
              const fin = getTimestampFin(a);
              return (
                <tr key={a._id || i} onClick={() => onVer(a)} style={{ cursor: "pointer", borderBottom: "1px solid rgba(255,255,255,0.04)" }}>
                  <td style={{ ...td, fontSize: 11, color: "#c3c9da", fontFamily: "monospace", textTransform: "uppercase" }}>{a._id?.slice(-5)}</td>

                  {historial && <td style={{ ...td, fontSize: 12, color: C.text }}>{a.timestamp || "—"}</td>}
                  {historial && <td style={{ ...td, fontSize: 12, color: C.text }}>{notif || "—"}</td>}

                  <td style={td}>
                    <div style={{ display: "flex", flexDirection: "column" }}>
                      <span style={{ fontSize: 12, color: "#f1f5f9", fontWeight: 600 }}>{a.residente || "—"}</span>
                      <span style={{ fontSize: 11, color: "#a3afc4", marginTop: 2 }}><ResidenciaTexto alerta={a} /></span>
                    </div>
                  </td>
                  <td style={td}><ChipTipo tipo={a.tipo} /></td>
                  <td style={td}>
                    <div style={{ display: "flex", flexDirection: historial ? "row" : "column", flexWrap: "wrap", gap: historial ? 8 : 4 }}>
                      {tiposIncidente(a).map((t) => (
                        <span key={t.label} style={{ display: "flex", alignItems: "center", gap: 5, fontSize: 12, fontWeight: 700, color: t.color }}>{t.icon}{t.label}</span>
                      ))}
                    </div>
                  </td>

                  {!historial && (
                    <td style={{ ...td, maxWidth: 260, minWidth: 200 }}>
                      <p style={{ margin: 0, fontSize: 12, color: "#cbd5e1", overflow: "hidden", textOverflow: "ellipsis" }}>{getDescripcionCorta(a)}</p>
                    </td>
                  )}
                  {!historial && <td style={{ ...td, fontSize: 12, color: C.text }}>{notif || "—"}</td>}

                  <td style={td}><ChipEstado alerta={a} /></td>

                  <td style={td}>
                    {historial
                      ? <span style={{ fontSize: 12, fontWeight: 600, color: a.atendido_por ? "#4ade80" : "#94a3b8" }}>{a.atendido_por?.nombre || "—"}</span>
                      : <CronometroActivo timestamp={notif} timestampFin={fin} compact unidad />}
                  </td>

                  <td style={td}>
                    <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                      {!(a.canal || []).length && <span style={{ fontSize: 11, color: "#64748b" }}>—</span>}
                      {(a.canal || []).map((c) => (
                        <div key={c} style={{ display: "flex", alignItems: "center", gap: 5, padding: "3px 8px", borderRadius: 4, background: "#2d2f4d" }}>
                          {CANAL_ICON_IMG[c] && <img src={CANAL_ICON_IMG[c]} alt="" style={{ width: 13, height: 13, objectFit: "contain" }} />}
                          <span style={{ fontSize: 11, fontWeight: 700, color: CANAL_COLOR[c] || "#cbd5e1" }}>{c}</span>
                        </div>
                      ))}
                    </div>
                  </td>

                  <td style={td}>
                    <button
                      onClick={(e) => { e.stopPropagation(); onVer(a); }}
                      style={{ background: "#9436f1", border: "none", color: "#fff", padding: "6px 14px", borderRadius: 6, fontSize: 12, fontWeight: 600, cursor: "pointer", fontFamily: "inherit", transition: "background 0.2s" }}
                      onMouseEnter={(e) => { e.currentTarget.style.background = "#7c2ae8"; }}
                      onMouseLeave={(e) => { e.currentTarget.style.background = "#9436f1"; }}
                    >
                      Ver detalle
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/* ═════════════ Modal de detalle (compartido) ═════════════ */

function ModalDetalle({ detalle, onClose, onResolver, token }) {
  const [frame, setFrame] = useState(() => getFrameSrc(detalle));
  const [cargandoFrame, setCargandoFrame] = useState(false);
  const [ampliada, setAmpliada] = useState(false);
  const [hoverCerrar, setHoverCerrar] = useState(false);
  const [hoverResolver, setHoverResolver] = useState(false);
  const [hoverLlamar, setHoverLlamar] = useState(false);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key !== "Escape") return;
      if (ampliada) setAmpliada(false); else onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose, ampliada]);

  // Si la lista no trae la imagen, la pedimos al detalle de la alerta
  useEffect(() => {
    const inicial = getFrameSrc(detalle);
    setFrame(inicial);
    if (inicial || !detalle._id || !token) return;

    let cancelado = false;
    setCargandoFrame(true);
    fetch(`${API}/alertas/${detalle._id}`, {
      headers: { Authorization: `Bearer ${token}`, "ngrok-skip-browser-warning": "true" },
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => { if (!cancelado && d) setFrame(getFrameSrc(d.data || d)); })
      .catch(() => {})
      .finally(() => { if (!cancelado) setCargandoFrame(false); });

    return () => { cancelado = true; };
  }, [detalle, token]);

  const nivelColor = NIVEL_COLOR[detalle.nivel] || C.faint;
  const icono = getIconoEvento(detalle);
  const resuelta = detalle.estado === "resuelto";
  const puedeResolver = !!onResolver && !resuelta;

  const fila = { display: "flex", justifyContent: "space-between", fontSize: 12, gap: 15 };
  const valorFila = { color: C.text, textAlign: "right" };
  const caja = { background: "#131929", borderRadius: 12 };
  const pildora = {
    border: "none", padding: "10px 20px", borderRadius: 99, fontSize: 14, fontWeight: 600,
    cursor: "pointer", fontFamily: "inherit", transition: "background 0.2s", color: "#fff",
    display: "flex", alignItems: "center", justifyContent: "center",
  };

  return createPortal(
    <>
      <div
        onClick={onClose}
        style={{
          position: "fixed", inset: 0, zIndex: 99990,
          display: "flex", alignItems: "center", justifyContent: "center", padding: 20,
          background: "rgba(0, 0, 0, 0.76)", backdropFilter: "blur(4px)",
          fontFamily: "Inter, sans-serif",
        }}
      >
        <div
          onClick={(e) => e.stopPropagation()}
          style={{
            width: "100%", maxWidth: 920, background: "#0b0f19",
            borderRadius: 11, boxShadow: "0 20px 50px rgba(0,0,0,0.5)", color: "#f1f5f9",
            display: "flex", flexDirection: "column", maxHeight: "90vh", overflowY: "auto", overflowX: "hidden",
          }}
        >
          {/* Banner de cabecera (estilo "Editar cámara": imagen difuminada + degradado morado → oscuro) */}
          <div style={{
            position: "relative", overflow: "hidden", padding: "18px 24px",
            display: "flex", alignItems: "center", justifyContent: "space-between", gap: 16, flexWrap: "wrap",
          }}>
            <div style={{
              position: "absolute", inset: 0, zIndex: 0,
              backgroundImage: `url(${icono})`, backgroundSize: "cover", backgroundPosition: "center",
              filter: "blur(18px) brightness(0.3) saturate(1.4)", transform: "scale(1.6)",
            }} />
            <div style={{
              position: "absolute", inset: 0, zIndex: 1,
              background: "linear-gradient(90deg, rgba(110,56,200,0.75) 0%, rgba(70,50,110,0.55) 35%, rgba(34,32,46,0.85) 70%, rgba(26,26,34,0.95) 100%)",
            }} />

            <div style={{ position: "relative", zIndex: 2, display: "flex", alignItems: "center", gap: 16, minWidth: 0, flex: "1 1 280px" }}>
              <div style={{
                width: 52, height: 52, flexShrink: 0, background: "rgba(0,0,0,0.3)", borderRadius: "50%",
                padding: 6, display: "flex", alignItems: "center", justifyContent: "center", boxSizing: "border-box",
                border: "1px solid rgba(255,255,255,0.15)",
              }}>
                <img src={icono} alt="" style={{ width: "100%", height: "100%", objectFit: "contain", borderRadius: "50%" }} />
              </div>
              <div style={{ minWidth: 0 }}>
                <div style={{ marginBottom: 6 }}><InsigniaNivel nivel={detalle.nivel} /></div>
                <h2 style={{ margin: 0, fontSize: 18, fontWeight: 700, color: "#f1f5f9", lineHeight: 1.2 }}>{detalle.residente}</h2>
                <p style={{ margin: "3px 0 0", fontSize: 12, color: "#cbd5e1", fontWeight: 500 }}>
                  <ResidenciaTexto alerta={detalle} />
                  {detalle.tipo ? ` · ${TIPO_VIVIENDA_LABEL[detalle.tipo] || detalle.tipo}` : ""}
                </p>
              </div>
            </div>

            <div style={{ position: "relative", zIndex: 2, display: "flex", alignItems: "center", gap: 20 }}>
              {[
                ["Score", Number(detalle.score || 0).toFixed(1), nivelColor],
                ["Fuego", detalle.fuego ?? 0, detalle.fuego > 0 ? "#ef4444" : C.faint],
                ["Humo", detalle.humo ?? 0, detalle.humo > 0 ? "#f97316" : C.faint],
              ].map(([label, val, color]) => (
                <div key={label} style={{ textAlign: "center" }}>
                  <p style={{ margin: 0, fontSize: 18, fontWeight: 700, color }}>{val}</p>
                  <p style={{ margin: 0, fontSize: 11, color: "#cbd5e1" }}>{label}</p>
                </div>
              ))}
              <button
                onClick={onClose}
                aria-label="Cerrar"
                style={{
                  background: "rgba(0,0,0,0.45)", border: "1px solid rgba(255,255,255,0.1)",
                  color: "#cbd5e1", cursor: "pointer", fontSize: 18, width: 32, height: 32,
                  borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center",
                }}
              >
                <BiX />
              </button>
            </div>
          </div>

          {/* Cuerpo */}
          <div style={{ padding: 32 }}>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))", gap: 24, alignItems: "start" }}>
              {/* Columna izquierda: evidencia y descripción */}
              <div>
                <p style={sectionTitle}>Evidencia visual</p>
                <div style={{ ...caja, background: "#020617", overflow: "hidden", aspectRatio: "16/9", marginBottom: 18 }}>
                  {frame ? (
                    <img
                      src={frame}
                      alt="Frame de la alerta"
                      onClick={() => setAmpliada(true)}
                      onError={() => setFrame(null)}
                      title="Clic para ampliar"
                      style={{ width: "100%", height: "100%", objectFit: "cover", cursor: "zoom-in", display: "block" }}
                    />
                  ) : (
                    <div style={{ height: "100%", display: "flex", alignItems: "center", justifyContent: "center", gap: 8, color: "#64748b", fontSize: 13 }}>
                      {cargandoFrame
                        ? <div className="al-spinner" />
                        : <><FiEye size={18} /> Sin evidencia visual</>}
                    </div>
                  )}
                </div>

                <p style={sectionTitle}>Descripción del incidente</p>
                <p style={{ ...caja, margin: 0, fontSize: 13, color: C.dim, lineHeight: 1.6, padding: 14 }}>
                  {getDescripcionLarga(detalle)}
                </p>
              </div>

              {/* Columna derecha: estado, tiempos y canales */}
              <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
                <div>
                  <p style={sectionTitle}>Estado</p>
                  <ChipEstado alerta={detalle} grande />
                </div>

                <div>
                  <p style={sectionTitle}>Línea de tiempo</p>
                  <div style={{ ...caja, padding: "12px 14px", display: "flex", flexDirection: "column", gap: 8 }}>
                    <div style={fila}><span style={{ color: C.faint }}>Incidente detectado</span><span style={valorFila}>{detalle.timestamp || "—"}</span></div>
                    <div style={fila}><span style={{ color: C.faint }}>Notificación enviada</span><span style={valorFila}>{getTimestampNotificacion(detalle) || "—"}</span></div>
                    <div style={{ ...fila, alignItems: "center" }}>
                      <span style={{ color: C.faint }}>
                        {detalle.timestamp_respuesta && getTimestampFin(detalle) ? "Tiempo de respuesta"
                          : detalle.timestamp_cierre ? "Tiempo hasta el cierre"
                          : detalle.timestamp_vencimiento ? "Sin atender desde la notificación"
                          : "Esperando respuesta"}
                      </span>
                      <CronometroActivo timestamp={getTimestampNotificacion(detalle)} timestampFin={getTimestampFin(detalle)} />
                    </div>
                    {detalle.timestamp_respuesta && <div style={fila}><span style={{ color: C.faint }}>Respuesta del residente</span><span style={{ ...valorFila, color: "#4ade80" }}>{detalle.timestamp_respuesta}</span></div>}
                    {detalle.timestamp_vencimiento && !detalle.timestamp_respuesta && (
                      <div style={fila}><span style={{ color: C.faint }}>Venció sin respuesta</span><span style={{ ...valorFila, color: "#f97316" }}>{detalle.timestamp_vencimiento}</span></div>
                    )}
                    {detalle.timestamp_cierre && <div style={fila}><span style={{ color: C.faint }}>Cerrada por administración</span><span style={valorFila}>{detalle.timestamp_cierre}</span></div>}
                  </div>
                </div>

                <div>
                  <p style={sectionTitle}>Canales de notificación</p>
                  <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                    {!(detalle.canal || []).length && <span style={{ fontSize: 12, color: C.faint }}>Sin canales</span>}
                    {(detalle.canal || []).map((c) => (
                      <div key={c} style={{ ...caja, display: "flex", alignItems: "center", gap: 6, borderRadius: 8, padding: "6px 12px" }}>
                        {CANAL_ICON_IMG[c] && <img src={CANAL_ICON_IMG[c]} alt="" style={{ width: 16, height: 16, objectFit: "contain" }} />}
                        <span style={{ fontSize: 12, color: C.text }}>{c}</span>
                        <IoIosCheckmarkCircleOutline size={14} color="#22c55e" />
                      </div>
                    ))}
                  </div>
                </div>

                {onResolver && resuelta && (
                  <div>
                    <p style={sectionTitle}>Cierre</p>
                    <p style={{ margin: 0, fontSize: 13, color: "#4ade80", fontWeight: 500 }}>Resuelta por {detalle.atendido_por?.nombre || "administración"}</p>
                    {detalle.nota_cierre && <p style={{ margin: "4px 0 0", fontSize: 12, color: C.faint }}>Nota: {detalle.nota_cierre}</p>}
                  </div>
                )}
              </div>
            </div>

            {/* Acciones: Cancelar/Cerrar a la izquierda · Llamar al 116 + Marcar como resuelta juntos a la derecha */}
            <div style={{
              display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12,
              marginTop: 28, padding: "14px 18px", background: "#131929", borderRadius: 12,
            }}>
              <button
                type="button"
                onClick={onClose}
                onMouseEnter={() => setHoverCerrar(true)}
                onMouseLeave={() => setHoverCerrar(false)}
                style={{ ...pildora, background: hoverCerrar ? "#374151" : "#4b5563" }}
              >
                {puedeResolver ? "Cancelar" : "Cerrar"}
              </button>

              {puedeResolver && (
                <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
                  <a href="tel:116" style={{ textDecoration: "none" }}>
                    <button
                      type="button"
                      onMouseEnter={() => setHoverLlamar(true)}
                      onMouseLeave={() => setHoverLlamar(false)}
                      style={{
                        ...pildora, color: "#ef4444",
                        background: hoverLlamar ? "rgba(239, 68, 68, 0.28)" : "rgba(239, 68, 68, 0.15)",
                      }}
                    >
                      Llamar al 116
                    </button>
                  </a>

                  <button
                    type="button"
                    onClick={onResolver}
                    onMouseEnter={() => setHoverResolver(true)}
                    onMouseLeave={() => setHoverResolver(false)}
                    style={{ ...pildora, padding: "10px 24px", background: hoverResolver ? "#7c2ae8" : "#9436f1" }}
                  >
                    Marcar como resuelta
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Foto ampliada */}
      {ampliada && frame && (
        <div
          onClick={() => setAmpliada(false)}
          style={{ position: "fixed", inset: 0, zIndex: 99995, background: "rgba(0,0,0,0.92)", display: "flex", alignItems: "center", justifyContent: "center", padding: 24, cursor: "zoom-out" }}
        >
          <img src={frame} alt="Frame de la alerta" style={{ maxWidth: "100%", maxHeight: "100%", objectFit: "contain", borderRadius: 4 }} />
        </div>
      )}
    </>,
    document.body
  );
}

/* ═════════════ Modal: nota de cierre ═════════════ */

function ModalNota({ notaInicial, loading, accent, onConfirm, onClose }) {
  const [nota, setNota] = useState(notaInicial);
  const [hoverOk, setHoverOk] = useState(false);
  const [hoverCancel, setHoverCancel] = useState(false);

  // Escape cierra solo este modal (en fase de captura, para que no cierre también el detalle)
  useEffect(() => {
    const onKey = (e) => {
      if (e.key !== "Escape") return;
      e.stopImmediatePropagation();
      if (!loading) onClose();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [onClose, loading]);

  const baseBtn = {
    color: "#fff", fontWeight: 600, fontSize: 14, padding: "10px 24px", borderRadius: 99,
    border: "none", cursor: loading ? "not-allowed" : "pointer", transition: "all 0.2s",
    opacity: loading ? 0.7 : 1, display: "flex", alignItems: "center", justifyContent: "center",
    gap: 8, minWidth: 130, fontFamily: "inherit",
  };

  return createPortal(
    <>
      <style>{`@keyframes spin { 0% { transform: rotate(0deg); } 100% { transform: rotate(360deg); } }`}</style>
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          position: "fixed", inset: 0, zIndex: 99999,
          display: "flex", alignItems: "center", justifyContent: "center",
          background: "rgba(0,0,0,0.6)", backdropFilter: "blur(4px)",
          fontFamily: "Inter, sans-serif",
        }}
      >
        <div
          style={{
            width: "90%", maxWidth: 450, padding: 32, textAlign: "center",
            background: "#ffffff", border: "1px solid #1e293b",
            borderRadius: 16, boxShadow: "0 20px 50px rgba(0,0,0,0.5)",
            display: "flex", flexDirection: "column", alignItems: "center",
          }}
        >
          <div style={{ marginBottom: 20 }}>
            <img src={firesyIcon} alt="FireSy" style={{ height: 38, objectFit: "contain" }} />
          </div>

          <h2 style={{ margin: 0, fontSize: 20, fontWeight: 700, color: "#1e293b" }}>Resolver alerta</h2>

          <div style={{ margin: "16px auto" }}>
            <img
              src={humoIcon}
              alt="Alerta"
              style={{ width: 64, height: 64, objectFit: "cover", borderRadius: "50%" }}
            />
          </div>

          <p style={{ margin: "0 0 14px", fontSize: 14, fontWeight: 500, color: "#475569", lineHeight: 1.4 }}>
            Agrega una nota de cierre (opcional) antes de marcar la alerta como resuelta.
          </p>

          <textarea
            value={nota}
            onChange={(e) => setNota(e.target.value)}
            rows={3}
            disabled={loading}
            placeholder="Nota de cierre..."
            style={{
              width: "100%", boxSizing: "border-box", resize: "none", marginBottom: 24,
              padding: "10px 14px", borderRadius: 8, border: "1px solid #cbd5e1",
              background: "#f8fafc", color: "#1d2133", fontSize: 14, fontFamily: "inherit",
              outline: "none", lineHeight: 1.4,
            }}
          />

          <div style={{ display: "flex", justifyContent: "center", gap: 14, width: "100%" }}>
            <button
              type="button"
              onClick={() => onConfirm(nota.trim())}
              disabled={loading}
              onMouseEnter={() => setHoverOk(true)}
              onMouseLeave={() => setHoverOk(false)}
              style={{ ...baseBtn, background: accent, filter: hoverOk && !loading ? "brightness(0.88)" : "none" }}
            >
              {loading ? (
                <div style={{ width: 18, height: 18, border: "3px solid rgba(255,255,255,0.3)", borderTop: "3px solid #fff", borderRadius: "50%", animation: "spin 0.8s linear infinite" }} />
              ) : (
                "Marcar resuelta"
              )}
            </button>

            <button
              type="button"
              onClick={onClose}
              disabled={loading}
              onMouseEnter={() => setHoverCancel(true)}
              onMouseLeave={() => setHoverCancel(false)}
              style={{ ...baseBtn, background: hoverCancel && !loading ? "#374151" : "#4b5563" }}
            >
              Cancelar
            </button>
          </div>
        </div>
      </div>
    </>,
    document.body
  );
}

/* ═════════════ Panel de filtros (admin) ═════════════ */

function PanelFiltros({ filtros, setFiltros, mostrarEstado }) {
  const set = (k) => (e) => setFiltros((f) => ({ ...f, [k]: e.target.value }));
  const sel = { ...inputStyle };
  const campo = (label, children) => (
    <div style={{ display: "flex", flexDirection: "column", gap: 5 }}>
      <label style={{ fontSize: 11, color: "#94a3b8", fontWeight: 500, textTransform: "uppercase" }}>{label}</label>
      {children}
    </div>
  );

  return (
    <div style={{ background: "#141a29", borderRadius: 8, padding: "14px 18px", marginBottom: 20 }}>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))", gap: 12, alignItems: "flex-end" }}>
        {campo("Nivel", (
          <select style={sel} value={filtros.nivel} onChange={set("nivel")}>
            <option value="">Todos los niveles</option>
            <option value="CRITICAL">Crítico</option><option value="HIGH">Alto</option><option value="MEDIUM">Medio</option>
          </select>
        ))}
        {campo("Canal", (
          <select style={sel} value={filtros.canal} onChange={set("canal")}>
            <option value="">Todos los canales</option>
            <option value="WhatsApp">WhatsApp</option><option value="SMS">SMS</option><option value="Telegram">Telegram</option>
          </select>
        ))}
        {mostrarEstado && campo("Estado", (
          <select style={sel} value={filtros.estado} onChange={set("estado")}>
            <option value="">Todos los estados</option>
            <option value="esperando">Esperando respuesta</option>
            <option value="salvo">Residente a salvo</option>
            <option value="ayuda">Solicitó ayuda</option>
            <option value="vencida">Sin respuesta · requiere atención</option>
            <option value="resuelto">Resuelta</option>
          </select>
        ))}
        {campo("Fecha", <input type="date" style={sel} value={filtros.fecha} onChange={set("fecha")} />)}
        <div>
          <button
            onClick={() => setFiltros({ nivel: "", canal: "", fecha: "", estado: "" })}
            style={{ background: "#9436f1", border: "none", color: "#fff", borderRadius: 6, padding: "8px 14px", fontSize: 13, fontWeight: 600, cursor: "pointer", height: 35, fontFamily: "inherit", transition: "background 0.2s" }}
            onMouseEnter={(e) => { e.currentTarget.style.background = "#7c2ae8"; }}
            onMouseLeave={(e) => { e.currentTarget.style.background = "#9436f1"; }}
          >
            Limpiar filtros
          </button>
        </div>
      </div>
    </div>
  );
}

/* ═════════════ Banner, stats y tabs (admin) ═════════════ */

function BannerAlertas({ rol, conteo }) {
  return (
    <div className="al-banner">
      <div style={{ position: "absolute", inset: 0, backgroundImage: `url(${totalAlertIcon})`, backgroundSize: "cover", backgroundPosition: "center", filter: "blur(20px) brightness(0.3) saturate(1.4)", transform: "scale(1.6)", zIndex: 0 }} />
      <div style={{ position: "absolute", inset: 0, background: `linear-gradient(90deg, ${rol.bannerGrad} 0%, rgba(80,60,120,0.4) 45%, rgba(14,16,30,0.7) 100%)`, zIndex: 1 }} />

      <div className="al-banner-main">
        <div className="al-banner-avatar"><img src={totalAlertIcon} alt="" /></div>
        <div style={{ minWidth: 0 }}>
          <p className="al-banner-title">{rol.titulo}</p>
          <p className="al-banner-sub">{rol.subtitulo}</p>
          <span className="al-banner-badge">{rol.badge}</span>
        </div>
      </div>

      <div className="al-banner-stats">
        <div className="al-banner-stat">
          <div className="al-banner-stat-top">
            <span className="al-banner-num" style={{ color: "#c4a4f5" }}>{conteo.total}</span>
            <MdNotificationsActive size={20} color="#a855f7" />
          </div>
          <p className="al-banner-lbl">Activas</p>
        </div>
        <div className="al-banner-sep" />
        <div className="al-banner-stat">
          <div className="al-banner-stat-top">
            <span className="al-banner-num" style={{ color: "#ef4444" }}>{conteo.criticas}</span>
            <RiFireFill size={20} color="#ef4444" />
          </div>
          <p className="al-banner-lbl">Críticas</p>
        </div>
      </div>
    </div>
  );
}

function StatsRow({ stats }) {
  const items = [
    { label: "Altas", valor: stats.altas, Icono: RiFireFill, color: "#f87e0c" },
    { label: "Medias", valor: stats.medias, Icono: MdWarningAmber, color: "#ffd208" },
    { label: "Notif. enviadas", valor: stats.enviadas, Icono: MdSend, color: "#94a3b8" },
    { label: "Notif. fallidas", valor: stats.fallidas, Icono: MdSmsFailed, color: "#94a3b8" },
  ];
  return (
    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))", gap: 12, marginBottom: 20 }}>
      {items.map(({ label, valor, Icono, color }) => (
        <div key={label} style={{ background: "#141a29", borderRadius: 8, padding: "14px 16px", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
          <div>
            <p style={{ margin: "0 0 4px", fontSize: 12, color: "#94a3b8", fontWeight: 500 }}>{label}</p>
            <p style={{ margin: 0, fontSize: 22, fontWeight: 700, color: "#fff" }}>{valor}</p>
          </div>
          <Icono size={24} color={color} style={{ opacity: 0.6 }} />
        </div>
      ))}
    </div>
  );
}

// Tabs con línea inferior + acciones a la derecha
function Tabs({ tab, setTab, conteoTotal, rol, acciones }) {
  const badge = conteoTotal > 0 && (
    <span style={{ background: "#f80e0e", color: "#fff", fontSize: 10, padding: "1px 7px", borderRadius: 4 }}>{conteoTotal}</span>
  );

  return (
    <div className="al-tabs-bar">
      <div className="al-tabs">
        {[["activas", rol.tabActivas], ["historial", rol.tabHistorial]].map(([key, label]) => (
          <button
            key={key}
            onClick={() => setTab(key)}
            className={`al-tab ${tab === key ? "activo" : ""}`}
            style={tab === key ? { color: "#fff", borderBottomColor: rol.accent } : undefined}
          >
            {label}{key === "activas" && badge}
          </button>
        ))}
      </div>
      <div className="al-tabs-actions">{acciones}</div>
    </div>
  );
}

/* ═════════════ Lógica compartida de SuperAdmin y AdminLocal ═════════════ */

function useAlertasPanel(token, notaDefault) {
  const headers = useMemo(
    () => ({ Authorization: `Bearer ${token}`, "ngrok-skip-browser-warning": "true" }),
    [token]
  );

  const [tab, setTab] = useState("activas");
  const [detalle, setDetalle] = useState(null);
  const [filtros, setFiltros] = useState({ nivel: "", canal: "", fecha: "", estado: "" });
  const [liveOn, setLiveOn] = useState(true);

  const [activas, setActivas] = useState([]);
  const [cargandoActivas, setCargandoActivas] = useState(true);
  const [pageActivas, setPageActivas] = useState(1);
  const [rowsActivas, setRowsActivas] = useState(10);
  const [pagesActivas, setPagesActivas] = useState(1);
  const [totalActivas, setTotalActivas] = useState(0);

  const [historial, setHistorial] = useState([]);
  const [cargandoHistorial, setCargandoHistorial] = useState(true);
  const [pageHist, setPageHist] = useState(1);
  const [rowsHist, setRowsHist] = useState(10);
  const [pagesHist, setPagesHist] = useState(1);
  const [totalHist, setTotalHist] = useState(0);

  const [conteo, setConteo] = useState({ total: 0, criticas: 0 });

  // El spinner solo se muestra en la primera carga; los refrescos no desmontan la tabla
  const fetchActivas = useCallback(async () => {
    try {
      const res = await fetch(`${API}/alertas/historial?page=${pageActivas}&limit=${rowsActivas}&estado=pendiente`, { headers });
      const data = await res.json();
      setActivas((data.data || []).filter(esAlertaActiva));
      setPagesActivas(data.pages || 1);
      setTotalActivas(data.total || 0);
    } catch (e) { console.error(e); }
    finally { setCargandoActivas(false); }
  }, [headers, pageActivas, rowsActivas]);

  const fetchHistorial = useCallback(async () => {
    try {
      const res = await fetch(`${API}/alertas/historial?page=${pageHist}&limit=${rowsHist}`, { headers });
      const data = await res.json();
      setHistorial(data.data || []);
      setPagesHist(data.pages || 1);
      setTotalHist(data.total || 0);
    } catch (e) { console.error(e); }
    finally { setCargandoHistorial(false); }
  }, [headers, pageHist, rowsHist]);

  // Refs para que el intervalo siempre use los valores actuales
  const tabRef = useRef(tab);
  const liveRef = useRef(liveOn);
  const conteoRef = useRef(0);
  const fetchActivasRef = useRef(fetchActivas);
  useEffect(() => { tabRef.current = tab; }, [tab]);
  useEffect(() => { liveRef.current = liveOn; }, [liveOn]);
  useEffect(() => { fetchActivasRef.current = fetchActivas; }, [fetchActivas]);

  useEffect(() => {
    const tick = async () => {
      if (!liveRef.current || document.hidden) return;
      try {
        const res = await fetch(`${API}/alertas/activas/count`, { headers });
        const data = await res.json();
        setConteo(data);
        if (data.total !== conteoRef.current) {
          conteoRef.current = data.total;
          if (tabRef.current === "activas") fetchActivasRef.current();
        }
      } catch (e) { console.error(e); }
    };
    tick();
    const iv = setInterval(tick, 5000);
    return () => clearInterval(iv);
  }, [headers]);

  useEffect(() => { if (tab === "activas") fetchActivas(); }, [tab, fetchActivas]);
  useEffect(() => { if (tab === "historial") fetchHistorial(); }, [tab, fetchHistorial]);

  const aplicarFiltros = useCallback((lista) => lista.filter((a) => {
    if (filtros.nivel && a.nivel !== filtros.nivel) return false;
    if (filtros.canal && !(a.canal || []).includes(filtros.canal)) return false;
    if (filtros.fecha && !a.timestamp?.includes(filtros.fecha.split("-").reverse().join("/"))) return false;
    if (filtros.estado && getEstadoDespacho(a) !== filtros.estado) return false;
    return true;
  }), [filtros]);

  const activasFiltradas = useMemo(() => aplicarFiltros(activas), [activas, aplicarFiltros]);
  const historialFiltrado = useMemo(() => aplicarFiltros(historial), [historial, aplicarFiltros]);
  const listaActual = tab === "activas" ? activasFiltradas : historialFiltrado;

  const stats = useMemo(() => ({
    altas: listaActual.filter((a) => a.nivel === "HIGH").length,
    medias: listaActual.filter((a) => a.nivel === "MEDIUM").length,
    enviadas: listaActual.filter((a) => a.enviado).length,
    fallidas: listaActual.filter((a) => !a.enviado).length,
  }), [listaActual]);

  const exportarCSV = () => {
    const cols = ["timestamp", "location_id", "residente", "nivel", "score", "fuego", "humo", "canal", "enviado", "telefono"];
    const filas = listaActual.map((a) =>
      cols.map((c) => csvCelda(c === "canal" ? (a.canal || []).join("|") : a[c])).join(",")
    );
    const blob = new Blob([[cols.join(","), ...filas].join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    Object.assign(document.createElement("a"), { href: url, download: `alertas_${tab}_${Date.now()}.csv` }).click();
    URL.revokeObjectURL(url);
  };

  // Resolver alerta: modal de nota → petición → modal de éxito / error
  const [notaAbierta, setNotaAbierta] = useState(false);
  const [resolviendo, setResolviendo] = useState(false);
  const [resueltaOk, setResueltaOk] = useState(false);
  const [errorResolver, setErrorResolver] = useState(false);

  const abrirResolver = () => setNotaAbierta(true);
  const cerrarNota = () => { if (!resolviendo) setNotaAbierta(false); };

  const confirmarResolver = async (nota) => {
    if (!detalle) return;
    setResolviendo(true);
    try {
      const res = await fetch(`${API}/alertas/resolver/${detalle._id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...headers },
        body: JSON.stringify({ nota: nota || notaDefault }),
      });
      if (!res.ok) throw new Error("No se pudo resolver");
      setNotaAbierta(false);
      setDetalle(null);
      setResueltaOk(true);
      fetchActivas();
      if (tab === "historial") fetchHistorial();
    } catch (e) {
      console.error(e);
      setNotaAbierta(false);
      setErrorResolver(true);
    } finally {
      setResolviendo(false);
    }
  };

  return {
    tab, setTab, detalle, setDetalle, filtros, setFiltros, liveOn, setLiveOn, conteo,
    activasFiltradas, cargandoActivas, pageActivas, setPageActivas, rowsActivas, setRowsActivas, pagesActivas, totalActivas,
    historialFiltrado, cargandoHistorial, pageHist, setPageHist, rowsHist, setRowsHist, pagesHist, totalHist,
    stats, exportarCSV,
    notaAbierta, resolviendo, resueltaOk, setResueltaOk, errorResolver, setErrorResolver,
    abrirResolver, cerrarNota, confirmarResolver,
  };
}

/* ═════════════ Panel para SuperAdmin y AdminLocal ═════════════ */

function AlertasAdmin({ token, rolKey }) {
  const rol = ROLES[rolKey];
  const p = useAlertasPanel(token, rol.notaDefault);

  const acciones = (
    <>
      <button className={`al-btn-refresh ${p.liveOn ? "activo" : ""}`} onClick={() => p.setLiveOn((v) => !v)}>
        <FiRefreshCw />
        {p.liveOn ? "En vivo" : "Pausado"}
      </button>
      <button className="al-btn-export" onClick={p.exportarCSV}><RiFileExcel2Fill /> Exportar</button>
    </>
  );

  return (
    <div className="al-page">
      <BannerAlertas rol={rol} conteo={p.conteo} />
      <StatsRow stats={p.stats} />
      <Tabs tab={p.tab} setTab={p.setTab} conteoTotal={p.conteo.total} rol={rol} acciones={acciones} />
      <PanelFiltros filtros={p.filtros} setFiltros={p.setFiltros} mostrarEstado={p.tab === "historial"} />

      {p.tab === "activas" ? (
        p.cargandoActivas ? <div className="al-spinner-wrap"><div className="al-spinner" /></div>
        : p.activasFiltradas.length === 0 ? <div style={{ padding: 40, textAlign: "center", color: C.faint }}>{rol.vacioActivas}</div>
        : (
          <>
            <TablaAlertas alertas={p.activasFiltradas} onVer={p.setDetalle} />
            <Paginador page={p.pageActivas} pages={p.pagesActivas} rowsPerPage={p.rowsActivas}
              onPageChange={p.setPageActivas} onRowsPerPageChange={(n) => { p.setRowsActivas(n); p.setPageActivas(1); }} />
          </>
        )
      ) : (
        p.cargandoHistorial ? <div className="al-spinner-wrap"><div className="al-spinner" /></div>
        : p.historialFiltrado.length === 0 ? <div style={{ padding: 40, textAlign: "center", color: C.faint }}>{rol.vacioHistorial}</div>
        : (
          <>
            <TablaAlertas alertas={p.historialFiltrado} onVer={p.setDetalle} historial />
            <Paginador page={p.pageHist} pages={p.pagesHist} rowsPerPage={p.rowsHist}
              onPageChange={p.setPageHist} onRowsPerPageChange={(n) => { p.setRowsHist(n); p.setPageHist(1); }} />
          </>
        )
      )}

      {p.detalle && (
        <ModalDetalle
          detalle={p.detalle}
          onClose={() => p.setDetalle(null)}
          onResolver={p.abrirResolver}
          token={token}
        />
      )}

      {/* Nota de cierre */}
      {p.notaAbierta && (
        <ModalNota
          notaInicial={rol.notaDefault}
          loading={p.resolviendo}
          accent={rol.resolverBg}
          onConfirm={p.confirmarResolver}
          onClose={p.cerrarNota}
        />
      )}

      {/* Éxito */}
      <ModalMessage
        isOpen={p.resueltaOk}
        onClose={() => p.setResueltaOk(false)}
        title="¡Alerta resuelta!"
        description="La alerta se marcó como resuelta correctamente."
        buttonText="Aceptar"
      />

      {/* Error */}
      <ModalMessage
        isOpen={p.errorResolver}
        onClose={() => p.setErrorResolver(false)}
        title="No se pudo resolver"
        description="Ocurrió un problema al marcar la alerta como resuelta. Inténtalo nuevamente."
        icon={<img src={humoIcon} alt="Error" style={{ width: 94, height: 94, objectFit: "cover", borderRadius: "50%" }} />}
        buttonText="Aceptar"
      />
    </div>
  );
}

/* Insignia de nivel: texto resaltado sobre fondo oscuro tintado, con brillo suave */
function InsigniaNivel({ nivel }) {
  const color = NIVEL_COLOR[nivel] || C.faint;
  return (
    <span style={{
      display: "inline-flex", alignItems: "center", flexShrink: 0,
      fontSize: 11, fontWeight: 800, letterSpacing: "0.08em", textTransform: "uppercase",
      padding: "5px 12px", borderRadius: 4,
      color, background: `${color}1f`,
      textShadow: `0 0 8px ${color}80`,
    }}>
      {NIVEL_LABEL[nivel] || nivel}
    </span>
  );
}

/* ═════════════ Tarjeta de alerta del residente ═════════════ */

function AlertaCardResidente({ a, info, onVer, onOcultar }) {
  const esCritica = a.nivel === "CRITICAL";
  return (
    <div
      className="res-hcard"
      onClick={() => onVer(a)}
      style={{ border: `3px solid ${esCritica ? "#88183462" : "#1e293b05"}` }}
    >
      {/* Ícono redondo del evento */}
      <div className="res-hcard-media">
        <div style={{
          width: 52, height: 52, borderRadius: "50%", background: "#07070780",
          display: "flex", alignItems: "center", justifyContent: "center", overflow: "hidden",
        }}>
          {info.icono}
        </div>
      </div>

      {/* Información */}
      <div className="res-hcard-body">
        <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
          <InsigniaNivel nivel={a.nivel} />
          <span style={{ fontSize: 12, color: "#94a3b8", fontWeight: 500 }}>{timeAgo(a.timestamp)}</span>
        </div>
        <p style={{ margin: "10px 0 0", fontSize: 14, fontWeight: 700, color: "#fff", letterSpacing: "0.02em" }}>{info.titulo}</p>
        <p style={{ margin: "4px 0 0", fontSize: 12, color: "#94a3b8", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{info.desc}</p>
      </div>

      {/* Acciones */}
      <div className="res-hcard-actions">
        <button
          onClick={(e) => { e.stopPropagation(); onVer(a); }}
          style={{
            padding: "8px 14px", background: "#9436f1", border: "none", borderRadius: 8,
            color: "#fff", fontSize: 13, fontWeight: 600, cursor: "pointer", fontFamily: "inherit",
            display: "flex", alignItems: "center", justifyContent: "center", gap: 8,
            whiteSpace: "nowrap", transition: "background 0.2s",
          }}
          onMouseEnter={e => { e.currentTarget.style.background = "#7c2ae8"; }}
          onMouseLeave={e => { e.currentTarget.style.background = "#9436f1"; }}
        >
          <FiEye size={16} /> Ver detalles
        </button>

        <button
          onClick={(e) => { e.stopPropagation(); onOcultar(a._id); }}
          title="Ocultar alerta"
          aria-label="Ocultar alerta"
          style={{
            background: "rgba(255,255,255,0.05)", border: "1px solid #1e293b",
            color: "#94a3b8", width: 28, height: 28, borderRadius: 99, flexShrink: 0,
            display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer",
            transition: "color 0.2s, border-color 0.2s",
          }}
          onMouseEnter={e => { e.currentTarget.style.color = "#ef4444"; e.currentTarget.style.borderColor = "#ef4444"; }}
          onMouseLeave={e => { e.currentTarget.style.color = "#94a3b8"; e.currentTarget.style.borderColor = "#1e293b"; }}
        >
          ✕
        </button>
      </div>
    </div>
  );
}

/* ═════════════ Panel del residente ═════════════ */

function AlertasResidente({ token }) {
  const [alertas, setAlertas] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [filtro, setFiltro] = useState("Todas las alertas");
  const [detalle, setDetalle] = useState(null);

  const [eliminadas, setEliminadas] = useState(() => {
    try { return JSON.parse(sessionStorage.getItem("alertas_ocultas") || "[]"); } catch { return []; }
  });
  useEffect(() => { sessionStorage.setItem("alertas_ocultas", JSON.stringify(eliminadas)); }, [eliminadas]);

  useEffect(() => {
    const headers = { Authorization: `Bearer ${token}`, "ngrok-skip-browser-warning": "true" };
    let busy = false;
    const cargar = async () => {
      if (busy || document.hidden) return;
      busy = true;
      try {
        const res = await fetch(`${API}/alertas/historial?page=1&limit=10`, { headers });
        const data = await res.json();
        setAlertas(data.data || []);
      } catch (e) { console.error("Error obteniendo alertas:", e); }
      finally { busy = false; setCargando(false); }
    };
    cargar();
    const iv = setInterval(cargar, 15000);
    return () => clearInterval(iv);
  }, [token]);

  const visibles = useMemo(() => alertas.filter((a) => !eliminadas.includes(a._id)), [alertas, eliminadas]);
  const criticas = visibles.filter((a) => a.nivel === "CRITICAL").length;
  const filtradas = visibles.filter((a) => {
    if (filtro === "Crítico") return a.nivel === "CRITICAL";
    if (filtro === "Alto") return a.nivel === "HIGH";
    if (filtro === "Medio") return a.nivel === "MEDIUM";
    return true;
  });

  const ocultar = (id) => {
    if (!id) return;
    if (detalle?._id === id) setDetalle(null);
    setEliminadas((prev) => (prev.includes(id) ? prev : [...prev, id]));
  };

  const getInfo = (a) => {
    const circulo = (src) => <img src={src} alt="" style={{ width: "100%", height: "100%", objectFit: "cover", borderRadius: "50%" }} />;
    const suelto = (src) => <img src={src} alt="" style={{ width: "70%", objectFit: "contain" }} />;
    if (a.fuego > 0) return { icono: circulo(riskIcon), titulo: "Incendio detectado por cámara", desc: "La cámara detectó fuego en la sala." };
    if (a.humo > 0 && (a.sensores?.humo ?? 0) > 0) return { icono: circulo(humoIcon), titulo: "Humo detectado", desc: "Se detectó un nivel elevado de humo en el ambiente." };
    if (a.humo > 0) return { icono: circulo(humoIcon), titulo: "Humo detectado por cámara", desc: "La cámara detectó presencia de humo." };
    return { icono: suelto(deviceIcon), titulo: "Anomalía detectada", desc: "Se detectó una situación inusual en tu vivienda." };
  };

  return (
    <div className="res-alertas-page">
      <div className="res-alert-header">
        <div className="res-alert-header-left"><h1 className="res-alert-title">Mis alertas</h1></div>
        {criticas > 0 && (
          <div className="res-critical-count"><RiFireFill />{criticas} alerta{criticas > 1 ? "s" : ""} crítica{criticas > 1 ? "s" : ""}</div>
        )}
      </div>
      <div className="res-alert-divider" />

      {criticas > 0 && (
        <div className="res-critical-banner">
          <div className="res-critical-content">
            <div className="res-critical-icon"><RiFireFill size={29} color="#fff" /></div>
            <div>
              <p className="res-critical-title">Hay {criticas} alerta{criticas > 1 ? "s" : ""} crítica{criticas > 1 ? "s" : ""} activa{criticas > 1 ? "s" : ""}</p>
              <p className="res-critical-description">Revisa tus alertas y toma las medidas necesarias.</p>
            </div>
          </div>
        </div>
      )}

      <div className="res-alert-filter">
        <span className="res-alert-recent">Alertas recientes</span>
        <select className="res-alert-select" value={filtro} onChange={(e) => setFiltro(e.target.value)}>
          <option>Todas las alertas</option><option>Crítico</option><option>Alto</option><option>Medio</option>
        </select>
      </div>

      {cargando ? <div className="res-alert-empty">Cargando...</div>
        : filtradas.length === 0 ? <div className="res-alert-empty">Sin alertas registradas</div>
        : (
          <div className="res-alert-list">
            {filtradas.map((a, i) => (
              <AlertaCardResidente
                key={a._id || i}
                a={a}
                info={getInfo(a)}
                onVer={setDetalle}
                onOcultar={ocultar}
              />
            ))}
          </div>
        )}

      {detalle && (
        <ModalDetalle
          detalle={detalle}
          onClose={() => setDetalle(null)}
          onResolver={null}
          token={token}
        />
      )}
    </div>
  );
}

/* ═════════════ Entrada ═════════════ */

export default function AlertaPanel() {
  const role = localStorage.getItem("role") || "user";
  const token = localStorage.getItem("access_token");

  useEffect(() => {
    localStorage.setItem("ultima_visita_alertas", new Date().toISOString());
  }, []);

  let contenido;
  if (role === "user") contenido = <AlertasResidente token={token} />;
  else if (role === "superadmin") contenido = <AlertasAdmin token={token} rolKey="superadmin" />;
  else contenido = <AlertasAdmin token={token} rolKey="adminlocal" />;

  return (
    <div style={{ padding: "0 0 40px", boxSizing: "border-box" }}>
      <style>{`
        @keyframes al-girar { to { transform: rotate(360deg); } }
        @keyframes al-parpadeo { 0%, 100% { opacity: 1; } 50% { opacity: 0.2; } }
      `}</style>
      {contenido}
    </div>
  );
}