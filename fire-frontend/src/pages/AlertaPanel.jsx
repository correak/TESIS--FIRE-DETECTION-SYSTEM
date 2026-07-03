import { useState, useEffect, useRef } from "react";
import { FiAlertOctagon, FiAlertTriangle, FiEye, FiRefreshCw, FiBell, FiPhone, FiMail, FiMessageSquare, FiCheckCircle, FiXCircle } from "react-icons/fi";
import { RiFileExcel2Fill } from "react-icons/ri";
import { RiFireFill } from "react-icons/ri";
import { TbWind } from "react-icons/tb";
import { FiThermometer, FiWind, FiAlertCircle } from "react-icons/fi";
import "../styles/alerta.css";
import smsIcon from "../assets/images/sms_log.png";
import whatsAppIcon from "../assets/images/WhatsApp_icon.png";
import telegramIcon from "../assets/images/telegram_logo.png";
import cameraIcon from "../assets/images/camera_log.png";
import telephoneIcon from "../assets/images/telephone_white_log.png";
import { IoIosCheckmarkCircleOutline } from "react-icons/io";
import { GoShield } from "react-icons/go";
import { AiOutlineVideoCamera } from "react-icons/ai";
import humoIcon from "../assets/images/alerta_humo.png";
import gasIcon from "../assets/images/gas_icon.png";
import co2Icon from "../assets/images/co2_icon.png";
import temperatureIcon from "../assets/images/temperature_icon.png";
import riskIcon from "../assets/images/risk_icon.png";
import deviceIcon from "../assets/images/anomalia_log.png";
import onlineIcon from "../assets/images/online_icon.png";
import offlineIcon from "../assets/images/offline_icon.png";
import sensorActiveIcon from "../assets/images/sensor_actve_icon.png";
import humedadIcon from "../assets/images/humedad_icon.png";
import coIcon from "../assets/images/co_icon.png";
import ambulanciaIcon from "../assets/images/ambulancia_log.png";
import ubiIcon from "../assets/images/ubi_log.png";
import totalAlertIcon from "../assets/images/alert_log_b.png";
import alertCriticaIcon from "../assets/images/alert_circ_critica.png";
import alertAltaIcon from "../assets/images/alert_circ_alta.png";
import alertMediaIcon from "../assets/images/alert_circ_media.png";
import alertSendIcon from "../assets/images/enviadas_log.png";
import alertFailedIcon from "../assets/images/failed_log.png";
import alertLOGIcon from "../assets/images/alerta_logg.png";
import { RiNotificationFill } from "react-icons/ri";
import { MdSend } from "react-icons/md";
import { MdSmsFailed } from "react-icons/md";
import { BiSolidErrorCircle } from "react-icons/bi";
import { BiSolidCircle } from "react-icons/bi";
import { IoReloadSharp } from "react-icons/io5";

const NIVEL_COLOR = { CRITICAL: "#f80e0e", HIGH: "#fd6b02", MEDIUM: "#f5b411", LOW: "#33d303" };
const NIVEL_BG = { CRITICAL: "rgba(12, 12, 12, 0.62)", HIGH: "rgba(12, 12, 12, 0.62)", MEDIUM: "rgba(12, 12, 12, 0.62)", LOW: "rgba(12, 12, 12, 0.62)" };
const NIVEL_LABEL = { CRITICAL: "Crítico", HIGH: "Alto", MEDIUM: "Medio", LOW: "Normal" };

const CANAL_ICON_IMG = {
  "WhatsApp": whatsAppIcon,
  "Telegram": telegramIcon,
  "SMS": smsIcon,
};

const CANAL_ICON = {
  "WhatsApp": <FiMessageSquare style={{ color: "#09c44e" }} />,
  "SMS": <FiPhone style={{ color: "#60a5fa" }} />,
  "Telegram": <FiMessageSquare style={{ color: "#229ED9" }} />,
};
const CANAL_COLOR = { "WhatsApp": "#25D366", "SMS": "#f0c714", "Telegram": "#d7eaf3", };

const GRADIENT = "linear-gradient(135deg, #0b7d81 30%, #096170 90%)";


function CanalBadge({ canal }) {
  return (
    <span className="al-canal-badge" style={{ borderColor: CANAL_COLOR[canal] || "#334155", color: CANAL_COLOR[canal] || "#94a3b8" }}>
      {CANAL_ICON[canal] || <FiBell />}
      {canal}
    </span>
  );
}

const timeAgo = (ts) => {
  if (!ts) return "—";
  const [fecha, hora] = ts.split(" ");
  const [dia, mes, anio] = fecha.split("/");
  const date = new Date(`${anio}-${mes}-${dia}T${hora}`);
  const diff = Math.floor((Date.now() - date.getTime()) / 1000); // segundos

  if (diff < 60) return `hace ${diff} segundo${diff !== 1 ? "s" : ""}`;
  if (diff < 3600) return `hace ${Math.floor(diff / 60)} minuto${Math.floor(diff / 60) !== 1 ? "s" : ""}`;
  if (diff < 86400) return `hace ${Math.floor(diff / 3600)} hora${Math.floor(diff / 3600) !== 1 ? "s" : ""}`;
  if (diff < 2592000) return `hace ${Math.floor(diff / 86400)} día${Math.floor(diff / 86400) !== 1 ? "s" : ""}`;
  return fecha; 
};

function NivelIcon({ nivel, size = 20 }) {
  const style = { fontSize: size };
  if (nivel === "CRITICAL") return <FiAlertOctagon style={{ ...style, color: "#f31919" }} />;
  if (nivel === "HIGH") return <FiAlertTriangle style={{ ...style, color: "#f97316" }} />;
  if (nivel === "MEDIUM") return <FiEye style={{ ...style, color: "#fbbf24" }} />;
  return <FiBell style={{ ...style, color: "#099e40" }} />;
}

function mensajeAlerta(a) {
  if (a.fuego > 0) return "Fuego detectado por cámara";
  if (a.humo > 0) return "Humo detectado por cámara";
  if ((a.sensores?.co ?? 0) > 100) return "Nivel peligroso de CO";
  if ((a.sensores?.temperatura ?? 0) > 65) return "Temperatura crítica";
  if ((a.sensores?.humo ?? 0) > 600) return "Humo excesivo por sensor";
  if ((a.sensores?.gas ?? 0) > 500) return "Gas elevado por sensor";
  return "Anomalía detectada por sensores";
}


function AlertasResidente({ token }) {
  const [alertas, setAlertas] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [filtro, setFiltro] = useState("Todas las alertas");
  const [detalle, setDetalle] = useState(null); // ← estado del drawer
  const [eliminadas, setEliminadas] = useState(          // ← acá
    JSON.parse(sessionStorage.getItem("alertas_ocultas") || "[]")
  );

  const fetchAlertas = async () => {
    try {
      const res = await fetch(`${import.meta.env.VITE_API_URL}/alertas/historial?page=1&limit=20`, {
        headers: { Authorization: `Bearer ${token}`, "ngrok-skip-browser-warning": "true" }
      });
      const data = await res.json();
      setAlertas(data.data || []);
    } catch (e) { console.error(e); }
    finally { setCargando(false); }
  };

  useEffect(() => {
    fetchAlertas();
    const iv = setInterval(fetchAlertas, 15000);
    return () => clearInterval(iv);
  }, []);

  const criticas = alertas.filter(a => a.nivel === "CRITICAL").length;

  const alertasFiltradas = alertas.filter(a => {
    if (filtro === "Todas las alertas") return true;
    if (filtro === "Crítico") return a.nivel === "CRITICAL";
    if (filtro === "Alto") return a.nivel === "HIGH";
    if (filtro === "Medio") return a.nivel === "MEDIUM";
    return true;
  });

  const getInfo = (a) => {
    if (a.fuego > 0) return { icono: <img src={riskIcon} style={{ width: 58, height: 58, objectFit: "contain" }} />, titulo: "Incendio detectado por cámara", desc: "La cámara detectó fuego en la sala.", color: "#ef4444", bg: "#07070780" };
    if (a.humo > 0 && (a.sensores?.humo ?? 0) > 0) return { icono: <img src={humoIcon} style={{ width: 48, height: 48, objectFit: "contain" }} />, titulo: "HUMO DETECTADO", desc: "Se detectó un nivel elevado de humo en el ambiente (SENSORES).", color: "#fdf3ec", bg: "#0808085e" };
    if (a.humo > 0) return { icono: <img src={humoIcon} style={{ width: 58, height: 58, objectFit: "contain" }} />, titulo: "Humo detectado por cámara", desc: "La cámara detectó presencia de humo.", color: "#f97316", bg: "#07070780" };
    if ((a.sensores?.temperatura ?? 0) > 45) return { icono: <img src={temperatureIcon} style={{ width: 48, height: 48, objectFit: "contain" }} />, titulo: "Temperatura elevada", desc: "La temperatura ha superado el umbral establecido.", color: "#fbbf24", bg: "#07070780" };
    if ((a.sensores?.gas ?? 0) > 200) return { icono: <img src={gasIcon} style={{ width: 48, height: 48, objectFit: "contain" }} />, titulo: "Nivel de gas elevado", desc: "Se detectó un nivel elevado de gas en el ambiente.", color: "#ee8438", bg: "#07070780" };
    if ((a.sensores?.co ?? 0) > 50) return { icono: <img src={coIcon} style={{ width: 48, height: 48, objectFit: "contain" }} />, titulo: "Calidad de aire baja", desc: "Se detectó una disminución en la calidad del aire.", color: "#4ade80", bg: "#4e410480" };
    return { icono: <img src={deviceIcon} style={{ width: 58, height: 28, objectFit: "contain" }} />, titulo: "Anomalía detectada", desc: "Se detectó una situación inusual en tu vivienda.", color: "#94a3b8", bg: "#07070780" };
  };

  const getNivelLabel = (n) => ({ CRITICAL: "Crítico", HIGH: "Alto", MEDIUM: "Medio", LOW: "Bajo" }[n] ?? n);
  const getNivelColor = (n) => ({ CRITICAL: "#ef4444", HIGH: "#f97316", MEDIUM: "#fbbf24", LOW: "#00cc6d" }[n] ?? "#94a3b8");
  const formatHora = (ts) => { if (!ts) return "—"; const [fecha, hora] = ts.split(" "); return `${fecha} · ${hora?.slice(0, 5)}`; };

  return (
    <div style={{ fontFamily: "Inter, sans-serif", padding: "24px", margin: "0 auto" }}>

      {/* Header */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
          <div style={{ width: 50, height: 44, borderRadius: 4, background: "none", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <FiBell size={22} color="#6f00ff" />
          </div>
          <div>
            <h1 style={{ margin: 0, fontSize: 22, fontWeight: 700, color: "#f7f1f9" }}>Mis alertas</h1>
          </div>
        </div>
        {criticas > 0 && (
          <div style={{ display: "flex", alignItems: "center", gap: 8, background: "#ef4444", color: "#fff", padding: "8px 16px", borderRadius: 3, fontSize: 13, fontWeight: 600 }}>
            <RiFireFill /> {criticas} alerta{criticas > 1 ? "s" : ""} crítica{criticas > 1 ? "s" : ""}
          </div>
        )}
      </div>

      {/* Banner crítico */}
      {criticas > 0 && (
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", background: "rgba(241, 114, 114, 0.12)", border: "1px solid #ef444400", borderRadius: 10, padding: "14px 18px", marginBottom: 20 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <div style={{ width: 46, height: 46, borderRadius: "50%", background: "#ff00005e", display: "flex", alignItems: "center", justifyContent: "center" }}>
              <RiFireFill size={29} color="#fff" />
            </div>
            <div>
              <p style={{ margin: 5, fontSize: 14, fontWeight: 600, color: "#f1f5f9" }}>Atención: hay {criticas} alerta{criticas > 1 ? "s" : ""} crítica{criticas > 1 ? "s" : ""} activa{criticas > 1 ? "s" : ""}</p>
              <p style={{ margin: 0, fontSize: 12, color: "#94a3b8" }}>Revisa tus alertas y toma las medidas necesarias.</p>
            </div>
          </div>
        </div>
      )}

      {/* Filtro */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20 }}>
        <span style={{ fontSize: 15, fontWeight: 600, color: "#e2e8f0", paddingLeft: 10 }}>Alertas recientes</span>
        <select value={filtro} onChange={e => setFiltro(e.target.value)} style={{ background: "#2c3a52", color: "#cfd9e7", border: "none", borderRadius: 3, padding: "7px 20px", fontSize: 13, cursor: "pointer" }}>
          <option>Todas las alertas</option>
          <option>Crítico</option>
          <option>Alto</option>
          <option>Medio</option>
        </select>
      </div>

      {/* Lista */}
      {cargando ? (
        <div style={{ textAlign: "center", padding: "40px 0", color: "#475569" }}>Cargando...</div>
      ) : alertasFiltradas.length === 0 ? (
        <div style={{ textAlign: "center", padding: "40px 0", color: "#475569" }}>Sin alertas registradas</div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          {alertasFiltradas.map((a, i) => {
            const info = getInfo(a);
            const nivelColor = getNivelColor(a.nivel);
            return (
              <div key={a._id || i} style={{
                display: "flex", alignItems: "center", gap: 16,
                background: "#1c1e3693",
                borderTop: "1px solid #1e293b05",
                borderRight: "1px solid #1e293b0c",
                borderLeft: "5px solid #a200ff",
                borderBottom: "1px solid #10151f00",

                borderRadius: 2, padding: "14px 18px"
              }}>
                <div style={{ width: 68, height: 68, borderRadius: "50%", background: info.bg, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 60, flexShrink: 0 }}>
                  {info.icono}
                </div>
                <div style={{ flex: 1 }}>
                  <p style={{ margin: "2px 0 6px", fontSize: 14, fontWeight: 600, color: nivelColor }}>{info.titulo}</p>
                  <p style={{ margin: "2px 0 4px", fontSize: 12, color: "#788496" }}>{info.desc}</p>
                  <span style={{ fontSize: 12, color: "#ffffff" }}>
                    {timeAgo(a.timestamp)}
                  </span>
                </div>
                <span style={{ fontSize: 12, fontWeight: 700, padding: "4px 12px", borderRadius: 3, background: info.bg, color: nivelColor, display: "flex", alignItems: "center", gap: 5, whiteSpace: "nowrap" }}>
                  <span style={{ width: 6, height: 6, borderRadius: "50%", background: nivelColor }} />
                  {getNivelLabel(a.nivel)}
                </span>

                <button
                  onClick={() => setDetalle(a)}  // ← abre el drawer
                  style={{ display: "flex", alignItems: "center", gap: 6, background: "#6e06c4", border: "none", color: "#f8f4fc", padding: "7px 14px", borderRadius: 3, fontSize: 12, fontWeight: 600, cursor: "pointer", whiteSpace: "nowrap" }}>
                  <FiEye size={16} /> Ver detalles
                </button>

                <button
                  onClick={() => setEliminadas(prev => [...prev, a._id])}
                  style={{
                    display: "flex", alignItems: "center", justifyContent: "center",
                    background: "#4b55631f",
                    border: "1px solid rgba(255, 255, 255, 0)",
                    color: "#9eacc0",
                    width: 30, height: 30,
                    borderRadius: "50%",
                    cursor: "pointer",
                    flexShrink: 0,
                    fontSize: 14,
                    transition: "all 0.15s"
                  }}
                  onMouseEnter={e => { e.currentTarget.style.borderColor = "#ef4444"; e.currentTarget.style.color = "#ef4444"; }}
                  onMouseLeave={e => { e.currentTarget.style.borderColor = "rgba(255,255,255,0.08)"; e.currentTarget.style.color = "#4b5563"; }}
                  title="Ocultar alerta"
                >
                  ✕
                </button>
              </div>
            );
          })}
        </div>
      )}

      {detalle && (
        <div onClick={() => setDetalle(null)} style={{
          position: "fixed", inset: 0, background: "rgba(0,0,0,0.85)",
          zIndex: 100, display: "flex", alignItems: "center", justifyContent: "center",
          padding: 20, backdropFilter: "blur(6px)"
        }}>
          <div onClick={e => e.stopPropagation()} style={{
            width: "min(900px, 100%)", maxHeight: "90vh", overflowY: "auto",
            background: "#141624", borderRadius: 3,
            fontFamily: "Inter, sans-serif", overflow: "hidden"
          }}>

            {(() => {
              const info = getInfo(detalle);
              const nivelColor = getNivelColor(detalle.nivel);

              return (
                <>
                  {/* Header con degradado */}
                  <div style={{
                    background: `linear-gradient(135deg, ${nivelColor}40 0%, #271735 60%)`,
                    borderBottom: "1px solid rgba(255,255,255,0.05)",
                    padding: "24px 28px",
                    display: "flex", alignItems: "center", gap: 20
                  }}>
                    <div style={{
                      width: 72, height: 72, borderRadius: 12,
                      background: `none`,
                      border: `none`,
                      flexShrink: 0,
                      display: "flex", alignItems: "center", justifyContent: "center",
                      fontSize: 40, overflow: "hidden"
                    }}>
                      {detalle.frame_b64
                        ? <img src={`data:image/jpeg;base64,${detalle.frame_b64}`} style={{ width: 72, height: 72, objectFit: "cover", borderRadius: 12 }} />
                        : <img src={alertLOGIcon} style={{ width: 72, height: 72, objectFit: "contain", background: "transparent" }} />
                      }
                    </div>

                    <div style={{ flex: 1 }}>
                      <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 4 }}>
                        <span style={{
                          fontSize: 10, fontWeight: 700, padding: "2px 8px", borderRadius: 13,
                          background: "#1513229a", color: "#ffffff",
                          textTransform: "uppercase", letterSpacing: "0.06em"
                        }}>{getNivelLabel(detalle.nivel)}</span>
                      </div>
                      <h2 style={{ margin: 0, fontSize: 20, fontWeight: 700, color: "#f1f5f9" }}>
                        {info.titulo}
                      </h2>
                      <p style={{ margin: "4px 0 0", fontSize: 12, color: "#8a9cb4" }}>
                        {detalle.ubicacion_camara || "Sala"} 
                      </p>
                    </div>

                    <div style={{ display: "flex", gap: 24, flexShrink: 0 }}>
                      <div style={{ textAlign: "center" }}>
                        <p style={{ margin: 0, fontSize: 22, fontWeight: 700, color: nivelColor }}>{Number(detalle.score).toFixed(1)}</p>
                        <p style={{ margin: 0, fontSize: 10, color: "#b0b7c0", textTransform: "uppercase", letterSpacing: "0.05em" }}>Score</p>
                      </div>
                      <div style={{ textAlign: "center" }}>
                        <p style={{ margin: 0, fontSize: 22, fontWeight: 700, color: detalle.fuego > 0 ? "#ef4444" : "#58677a" }}>{detalle.fuego}</p>
                        <p style={{ margin: 0, fontSize: 10, color: "#b0b7c0", textTransform: "uppercase", letterSpacing: "0.05em" }}>Fuego</p>
                      </div>
                      <div style={{ textAlign: "center" }}>
                        <p style={{ margin: 0, fontSize: 22, fontWeight: 700, color: detalle.humo > 0 ? "#f97316" : "#334155" }}>{detalle.humo}</p>
                        <p style={{ margin: 0, fontSize: 10, color: "#b0b7c0", textTransform: "uppercase", letterSpacing: "0.05em" }}>Humo</p>
                      </div>
                    </div>

                    <button onClick={() => setDetalle(null)} style={{
                      background: "rgba(255,255,255,0.06)", border: "none",
                      color: "#94a3b8", width: 34, height: 34, borderRadius: 2,
                      cursor: "pointer", fontSize: 16,
                      display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0
                    }}>✕</button>
                  </div>

                  {/* Body — 2 columnas */}
                  <div style={{ display: "grid", gridTemplateColumns: "1.2fr 1fr", minHeight: 400 }}>

                    {/* Columna izquierda */}
                    <div style={{ padding: "20px 24px", borderRight: "1px solid rgba(255,255,255,0.05)" }}>

                      <p style={{ fontSize: 12, fontWeight: 600, color: "#8590a0", letterSpacing: "0.01em", marginBottom: 8 }}>Evidencia visual</p>
                      <div style={{ borderRadius: 8, overflow: "hidden", aspectRatio: "16/9", background: "#0a0c18", position: "relative", marginBottom: 16 }}>
                        {detalle.frame_b64 ? (
                          <img src={`data:image/jpeg;base64,${detalle.frame_b64}`} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                        ) : (
                          <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", flexDirection: "column", gap: 8, color: "#334155" }}>
                            <FiEye size={28} />
                            <span style={{ fontSize: 12 }}>Sin evidencia visual</span>
                          </div>
                        )}

                        {detalle.fuego > 0 && (
                          <div style={{ position: "absolute", bottom: 8, left: 8, background: "rgba(239,68,68,0.9)", color: "#fff", fontSize: 10, fontWeight: 700, padding: "3px 8px", borderRadius: 4, display: "flex", alignItems: "center", gap: 4 }}>
                            <span style={{ width: 5, height: 5, borderRadius: "50%", background: "#fff" }} />
                            FUEGO · {detalle.confianza ?? "—"}%
                          </div>
                        )}
                        <div style={{ position: "absolute", bottom: 8, right: 8, display: "flex", gap: 6 }}>
                          <span style={{ background: "#fc00bd", color: "#fff", fontSize: 10, fontWeight: 700, padding: "3px 8px", borderRadius: 4 }}>RGB</span>
                          <span style={{ background: "#c000fa", color: "#fff", fontSize: 10, fontWeight: 700, padding: "3px 8px", borderRadius: 4 }}>Térmica</span>
                        </div>
                      </div>

                      <p style={{ fontSize: 12, fontWeight: 600, color: "#8a9cb4", letterSpacing: "0.01em", marginBottom: 8 }}>Resumen del evento</p>
                      <div style={{ display: "flex", flexDirection: "column", gap: 1, borderRadius: 8, overflow: "hidden" }}>
                        {[
                          ["Tipo de evento", info.titulo],
                          ["Nivel de riesgo", <span style={{ color: nivelColor, fontWeight: 700 }}>{getNivelLabel(detalle.nivel)}</span>],
                          ["Ubicación", detalle.ubicacion_camara || "Sala"],
                          ["ID de alerta", <span style={{ fontFamily: "monospace", fontSize: 11, color: "#94a3b8" }}>{detalle._id?.slice(-8) || "—"}</span>],
                          ["Fuente", detalle.fuego > 0 || detalle.humo > 0 ? "Cámara RGB + Sensores" : "Sensores"],
                          ["Estado", detalle.enviado ? <span style={{ color: "#4ade80" }}>Enviado</span> : <span style={{ color: "#ef4444" }}>Fallido</span>],
                        ].map(([label, val]) => (
                          <div key={label} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "9px 14px", background: "#0f1020", borderBottom: "1px solid rgba(255,255,255,0.04)" }}>
                            <span style={{ fontSize: 11, color: "#8f949b" }}>{label}</span>
                            <span style={{ fontSize: 12, color: "#e2e8f0", fontWeight: 500 }}>{val}</span>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Columna derecha */}
                    <div style={{ padding: "20px 24px" }}>

                      <p style={{ fontSize: 12, fontWeight: 600, color: "#a0a7b1", letterSpacing: "0.03em", marginBottom: 8 }}>Notificaciones enviadas</p>
                      <div style={{ display: "flex", flexDirection: "column", gap: 6, marginBottom: 16 }}>
                        {(detalle.canal || []).map(c => (
                          <div key={c} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", background: "#23243a", borderRadius: 8, padding: "8px 14px" }}>
                            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                              <img src={CANAL_ICON_IMG[c]} alt={c} style={{ width: 22, height: 22, objectFit: "contain" }} />
                              <span style={{ fontSize: 12, color: "#e2e8f0" }}>{c}</span>
                            </div>
                            <span style={{ fontSize: 11, display: "flex", alignItems: "center", gap: 4 }}>
                              <IoIosCheckmarkCircleOutline size={16} color="#26c207" />
                              <span style={{ color: "#ffffff" }}>Enviado</span>
                            </span>
                          </div>
                        ))}
                      </div>

                      <p style={{ fontSize: 12, fontWeight: 600, color: "#a6aaaf", letterSpacing: "0.03em", marginBottom: 8 }}>Respuesta del residente</p>
                      {detalle.respuesta_residente && detalle.respuesta_residente !== "sin_respuesta" ? (
                        <div style={{
                          background: detalle.respuesta_residente === "salvo" ? "#2b4735a6" : "#ef444410",
                          border: `1px solid ${detalle.respuesta_residente === "salvo" ? "#4ade8000" : "#ef444430"}`,
                          borderRadius: 3, padding: "12px 14px", display: "flex", alignItems: "center", gap: 10, marginBottom: 16
                        }}>
                          {detalle.respuesta_residente === "salvo"
                            ? <IoIosCheckmarkCircleOutline size={22} color="rgb(15, 99, 8) 187, 9)" />
                            : detalle.respuesta_residente === "ayuda"
                              ? <FiAlertOctagon size={22} color="#ee2424" />
                              : <img src={ambulanciaIcon} style={{ width: 28, height: 28, objectFit: "contain" }} />
                          }
                          <div>
                            <p style={{ margin: 0, fontSize: 13, fontWeight: 600, color: "#f1f5f9" }}>
                              {detalle.respuesta_residente === "salvo" ? "Está a salvo" : detalle.respuesta_residente === "ayuda" ? "Necesita ayuda" : "Llamó a bomberos"}
                            </p>
                            {detalle.timestamp_respuesta && <p style={{ margin: "2px 0 0", fontSize: 11, color: "#9fa2a5" }}>{detalle.timestamp_respuesta}</p>}
                          </div>
                        </div>
                      ) : detalle.respuesta_residente === "sin_respuesta" ? (
                        <div style={{ background: "#9c212149", border: "1px solid rgba(59, 30, 30, 0)", borderRadius: 3, padding: "12px 14px", display: "flex", alignItems: "center", gap: 10, marginBottom: 16 }}>
                          <FiAlertOctagon size={22} color="rgb(136, 131, 131)" />
                          <div>
                            <p style={{ margin: 0, fontSize: 13, fontWeight: 600, color: "#ffffff" }}>Sin respuesta</p>
                            <p style={{ margin: "2px 0 0", fontSize: 11, color: "#dfdfdf" }}>No respondió · {detalle.timestamp_respuesta}</p>
                          </div>
                        </div>
                      ) : (
                        <div style={{ background: "#0f1020", border: "1px solid rgba(255,255,255,0.05)", borderRadius: 8, padding: "12px 14px", display: "flex", alignItems: "center", gap: 10, marginBottom: 16 }}>
                          <span>⏳</span>
                          <p style={{ margin: 0, fontSize: 12, color: "#475569" }}>Esperando respuesta...</p>
                        </div>
                      )}

                      <p style={{ fontSize: 12, fontWeight: 600, color: "#acb1b8", letterSpacing: "0.02em", marginBottom: 8 }}>Acciones rápidas</p>
                      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
                        <a href="tel:116" style={{ textDecoration: "none" }}>
                          <button style={{ width: "100%", display: "flex", alignItems: "center", gap: 10, background: "#f76606", border: "none", borderRadius: 5, padding: "12px 14px", cursor: "pointer" }}>
                            <img src={telephoneIcon} style={{ width: 22, height: 22, objectFit: "contain" }} />
                            <div style={{ textAlign: "left" }}>
                              <p style={{ margin: 0, fontSize: 12, fontWeight: 700, color: "#fff" }}>Llamar 116</p>
                              <p style={{ margin: 0, fontSize: 10, color: "#eed4d4" }}>Bomberos</p>
                            </div>
                          </button>
                        </a>
                        <button onClick={() => { setDetalle(null); window.location.href = "/monitoreo"; }} style={{ width: "100%", display: "flex", alignItems: "center", gap: 10, background: "rgb(52,49,83)", border: "none", borderRadius: 5, padding: "12px 14px", cursor: "pointer" }}>
                          <img src={cameraIcon} style={{ width: 22, height: 22, objectFit: "contain", opacity: 0.85 }} />
                          <div style={{ textAlign: "left" }}>
                            <p style={{ margin: 0, fontSize: 12, fontWeight: 700, color: "#f1f5f9" }}>Ver cámaras</p>
                            <p style={{ margin: 0, fontSize: 10, color: "#94a3b8" }}>Monitoreo en vivo</p>
                          </div>
                        </button>
                      </div>
                    </div>
                  </div>
                </>
              );
            })()}
          </div>
        </div>
      )}

    </div>
  );
}

function AlertasSuperAdmin({ token }) {
  const [alertas, setAlertas] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [pages, setPages] = useState(1);
  const [filtroNivel, setFiltroNivel] = useState("");
  const [filtroCanal, setFiltroCanal] = useState("");
  const [filtroFecha, setFiltroFecha] = useState("");
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [detalle, setDetalle] = useState(null);
  const intervalRef = useRef(null);
  const LIMIT = 50;
  const [esMobile, setEsMobile] = useState(window.innerWidth < 700);

  useEffect(() => {
    const handleResize = () => setEsMobile(window.innerWidth < 700);
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  const fetchAlertas = async (p = page) => {
    try {
      setCargando(true);
      const res = await fetch(`${import.meta.env.VITE_API_URL}/alertas/historial?page=${p}&limit=${LIMIT}`, { headers: { Authorization: `Bearer ${token}`, "ngrok-skip-browser-warning": "true" } });
      const data = await res.json();
      setAlertas(data.data || []);
      setTotal(data.total || 0);
      setPages(data.pages || 1);
    } catch (e) { console.error(e); }
    finally { setCargando(false); }
  };

  useEffect(() => { fetchAlertas(page); }, [page]);
  useEffect(() => {
    if (!autoRefresh) { clearInterval(intervalRef.current); return; }
    intervalRef.current = setInterval(() => fetchAlertas(page), 15000);
    return () => clearInterval(intervalRef.current);
  }, [autoRefresh, page]);

  const alertasFiltradas = alertas.filter(a => {
    if (filtroNivel && a.nivel !== filtroNivel) return false;
    if (filtroCanal && !(a.canal || []).includes(filtroCanal)) return false;
    if (filtroFecha && !a.timestamp?.includes(filtroFecha.split("-").reverse().join("/"))) return false;
    return true;
  });

  const stats = {
    total: total,
    criticas: alertas.filter(a => a.nivel === "CRITICAL").length,
    altas: alertas.filter(a => a.nivel === "HIGH").length,
    medias: alertas.filter(a => a.nivel === "MEDIUM").length,
    enviadas: alertas.filter(a => a.enviado).length,
    fallidas: alertas.filter(a => !a.enviado).length,
  };

  const exportarCSV = () => {
    const cols = ["timestamp", "location_id", "residente", "nivel", "score", "fuego", "humo", "canal", "enviado", "telefono"];
    const blob = new Blob(
      [[cols.join(","), ...alertasFiltradas.map(a =>
        cols.map(c => c === "canal" ? (a.canal || []).join("|") : (a[c] ?? "")).join(",")
      )].join("\n")],
      { type: "text/csv;charset=utf-8;" }
    );
    Object.assign(document.createElement("a"), { href: URL.createObjectURL(blob), download: `alertas_${Date.now()}.csv` }).click();
  };

  return (
    <div className="al-page">
      <div className="al-header-row">
        <div>
          <h1 className="al-titulo">Alertas</h1>
        </div>
        <div className="al-header-actions">
          <button className={`al-btn-refresh ${autoRefresh ? "activo" : ""}`} onClick={() => setAutoRefresh(p => !p)}>
            <FiRefreshCw style={{ animation: autoRefresh ? "al-spin 2s linear infinite" : "none" }} />
            {autoRefresh ? "En vivo" : "Pausado"}
          </button>
          <button className="al-btn-export" onClick={exportarCSV}><RiFileExcel2Fill /> Exportar</button>
        </div>
      </div>
      <div className="al-divider" />

      <div className="al-stats-row">
        {[
          { label: "Total alertas", val: stats.total, color: "#ffffff", bg: GRADIENT, icon: <RiNotificationFill size={24} color="#e9cffa" /> },
          { label: "Críticas", val: stats.criticas, color: "#ffffff", bg: GRADIENT, icon: <BiSolidCircle size={24} color="#fa2d1e" /> },
          { label: "Altas", val: stats.altas, color: "#ffffff", bg: GRADIENT, icon: <BiSolidCircle size={24} color="#f87e0c" /> },
          { label: "Medias", val: stats.medias, color: "#ffffff", bg: GRADIENT, icon: <BiSolidCircle size={24} color="#ffd208" /> },
          { label: "Notif. enviadas", val: stats.enviadas, color: "#ffffff", bg: GRADIENT, icon: <MdSend size={24} color="#ffffff" /> },
          { label: "Notif. fallidas", val: stats.fallidas, color: "#ffffff", bg: GRADIENT, icon: <MdSmsFailed size={24} color="#ffffff" /> },
        ].map(({ label, val, color, bg, icon }) => (
          <div key={label} className="al-stat-card" style={{ background: bg, borderColor: "rgba(255,255,255,0.12)" }}>
            <div style={{
              width: 46, height: 46, borderRadius: "50%",
              background: "rgba(0, 0, 0, 0.22)",
              display: "flex", alignItems: "center", justifyContent: "center",
              flexShrink: 0
            }}>
              {typeof icon === "string"
                ? <img src={icon} style={{ width: 24, height: 24, objectFit: "contain" }} />
                : icon
              }
            </div>
            <div>
              <p className="al-stat-label" style={{ fontSize: 11, color: "#f1f0fa", marginBottom: 2 }}>{label}</p>
              <p className="al-stat-val" style={{ color, fontSize: "1.4rem", margin: 0 }}>{val}</p>
            </div>
          </div>
        ))}
      </div>
      <div style={{
        background: "#1e2038", border: "none",
        borderRadius: 3, padding: "0.5rem 1.25rem", marginBottom: "1.25rem"
      }}>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))", gap: 10 }}>
          <div style={{ display: "flex", flexDirection: "column", gap: 5 }}>
            <label style={{ fontSize: 12, color: "#727a85", fontWeight: 500, letterSpacing: ".05em" }}>Nivel</label>
            <select className="al-filtro-select" value={filtroNivel} onChange={e => setFiltroNivel(e.target.value)}>
              <option value="">Todos</option>
              <option value="CRITICAL">Crítico</option>
              <option value="HIGH">Alto</option>
              <option value="MEDIUM">Medio</option>
            </select>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 5 }}>
            <label style={{ fontSize: 11, color: "#98a2b1", fontWeight: 500, letterSpacing: ".05em" }}>Canal</label>
            <select className="al-filtro-select" value={filtroCanal} onChange={e => setFiltroCanal(e.target.value)}>
              <option value="">Todos</option>
              <option value="WhatsApp">WhatsApp</option>
              <option value="SMS">SMS</option>
              <option value="Telegram">Telegram</option>
            </select>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 5 }}>
            <label style={{ fontSize: 11, color: "#475569", fontWeight: 500, letterSpacing: ".05em" }}>Fecha</label>
            <input type="date" className="al-filtro-input" value={filtroFecha} onChange={e => setFiltroFecha(e.target.value)} />
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 5, alignSelf: "flex-end" }}>
            <button className="al-filtro-clear" onClick={() => { setFiltroNivel(""); setFiltroCanal(""); setFiltroFecha(""); }}>
              Limpiar
            </button>
          </div>
        </div>
      </div>

      {cargando ? (
        <div className="al-spinner-wrap"><div className="al-spinner" /></div>
      ) : alertasFiltradas.length === 0 ? (
        <div className="al-empty">Sin alertas registradas</div>
      ) : (
        <div className="al-tabla-card">
          <div className="al-tabla-wrap">
            <table className="al-tabla">
              <thead>
                <tr>
                  <th>Fecha / Hora</th><th>Residente</th><th>Residencia</th><th>Nivel</th><th>Score</th><th>Detección</th><th>Sensores</th><th>Canal</th><th>Teléfono</th><th>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {alertasFiltradas.map((a, i) => (
                  <tr key={a._id || i} className="al-fila-click" onClick={() => setDetalle(a)}>
                    <td style={{ color: "#64748b", whiteSpace: "nowrap" }}>{a.timestamp}</td>
                    <td style={{ color: "#a9b3c0", fontWeight: 500 }}>
                      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                        {a.residente}
                      </div>
                    </td>
                    <td style={{ color: "#adb5fa", fontFamily: "monospace", fontSize: 11 }}>{a.location_id}</td>
                    <td>
                      <span style={{
                        display: "inline-flex", alignItems: "center", gap: 5,
                        fontSize: 11, fontWeight: 700,
                        padding: "3px 10px", borderRadius: 999,
                        background: "#4a588634",
                        color: NIVEL_COLOR[a.nivel],
                        border: `none`
                      }}>
                        <span style={{ width: 5, height: 5, borderRadius: "50%", background: NIVEL_COLOR[a.nivel] }} />
                        {NIVEL_LABEL[a.nivel]}
                      </span>
                    </td>
                    <td style={{ color: NIVEL_COLOR[a.nivel], fontWeight: 700 }}>{Number(a.score).toFixed(1)}</td>
                    <td>
                      <div style={{ display: "flex", gap: 5 }}>
                        {a.fuego > 0 && (
                          <span className="al-det-chip al-det-fuego">
                            <RiFireFill size={12} /> Fuego
                          </span>
                        )}
                        {a.humo > 0 && (
                          <span className="al-det-chip al-det-humo">
                            <TbWind size={12} /> Humo
                          </span>
                        )}
                        {a.fuego === 0 && a.humo === 0 && (
                          <span style={{ color: "#d1d7e0", fontSize: 11 }}>Sensores</span>
                        )}
                      </div>
                    </td>
                    <td>
                      <div className="al-sensores-mini">
                        {(a.sensores?.temperatura ?? 0) > 0 && <span style={{ color: a.sensores.temperatura > 65 ? "#ef4444" : "#64748b" }}>{Number(a.sensores.temperatura).toFixed(0)}°C</span>}
                        {(a.sensores?.humo ?? 0) > 0 && <span style={{ color: a.sensores.humo > 600 ? "#f97316" : "#64748b" }}>H:{Number(a.sensores.humo).toFixed(0)}</span>}
                        {(a.sensores?.co ?? 0) > 0 && <span style={{ color: a.sensores.co > 100 ? "#a78bfa" : "#64748b" }}>CO:{Number(a.sensores.co).toFixed(0)}</span>}
                      </div>
                    </td>
                    <td>
                      <div style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
                        {(a.canal || []).map(c => (
                          <div key={c} style={{ display: "flex", alignItems: "center", gap: 5, padding: "3px 8px", borderRadius: 5, border: `none`, background: "#2e2f50" }}>
                            <img src={CANAL_ICON_IMG[c]} alt={c} style={{ width: 16, height: 16, objectFit: "contain" }} />
                            <span style={{ fontSize: 11, color: CANAL_COLOR[c] || "#94a3b8" }}>{c}</span>
                          </div>
                        ))}
                      </div>
                    </td>
                    <td style={{ color: "#a0b3ce", fontSize: 11, fontFamily: "monospace" }}>{a.telefono || "—"}</td>
                    <td>
                      <button
                        onClick={() => setDetalle(a)}
                        style={{
                          display: "flex", alignItems: "center", gap: 5,
                          background: "#20657a",
                          border: "1px solid rgba(255, 255, 255, 0)",
                          color: "#fdfdfd", padding: "5px 10px",
                          borderRadius: 3, fontSize: 11,
                          fontWeight: 600, cursor: "pointer",
                          whiteSpace: "nowrap"
                        }}>
                        <FiEye size={13} /> Ver detalles
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/*paginacion*/}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "12px 16px", borderTop: "1px solid rgba(245, 0, 0, 0.05)" }}>
        <span style={{ fontSize: 12, color: "#5d6b80" }}>
          Página {Math.min((page - 1) * 50 + 1, total)}–{Math.min(page * 50, total)} de {total}
        </span>
        <div style={{ display: "flex", gap: 4 }}>
          <button onClick={() => setPage(1)} disabled={page === 1} style={{ padding: "5px 10px", borderRadius: 3, border: "1px solid rgba(255, 255, 255, 0.14)", background: "transparent", color: page === 1 ? "#334155" : "#94a3b8", cursor: page === 1 ? "not-allowed" : "pointer", fontSize: 12 }}>«</button>
          <button onClick={() => setPage(p => p - 1)} disabled={page === 1} style={{ padding: "5px 10px", borderRadius: 3, border: "1px solid rgba(255, 255, 255, 0.13)", background: "transparent", color: page === 1 ? "#334155" : "#94a3b8", cursor: page === 1 ? "not-allowed" : "pointer", fontSize: 12 }}>‹</button>
          {Array.from({ length: Math.max(pages, 1) }, (_, i) => i + 1)
            .filter(p => p === 1 || p === pages || (p >= page - 2 && p <= page + 2))
            .reduce((acc, p, idx, arr) => {
              if (idx > 0 && p - arr[idx - 1] > 1) acc.push("...");
              acc.push(p);
              return acc;
            }, [])
            .map((p, i) => p === "..." ? (
              <span key={i} style={{ padding: "5px 4px", fontSize: 12, color: "#475569" }}>...</span>
            ) : (
              <button key={i} onClick={() => setPage(p)} style={{
                padding: "5px 10px", borderRadius: 3, fontSize: 12, cursor: "pointer",
                border: page === p ? "none" : "1px solid rgba(255,255,255,0.08)",
                background: page === p ? "#a304ff" : "transparent",
                color: page === p ? "#fff" : "#94a3b8",
                fontWeight: page === p ? 700 : 400,
              }}>{p}</button>
            ))}
          <button onClick={() => setPage(p => p + 1)} disabled={page === pages} style={{ padding: "5px 10px", borderRadius: 3, border: "1px solid rgba(255, 255, 255, 0.17)", background: "transparent", color: page === pages ? "#334155" : "#94a3b8", cursor: page === pages ? "not-allowed" : "pointer", fontSize: 12 }}>›</button>
          <button onClick={() => setPage(pages)} disabled={page === pages} style={{ padding: "5px 10px", borderRadius: 3, border: "1px solid rgba(255, 255, 255, 0.14)", background: "transparent", color: page === pages ? "#334155" : "#94a3b8", cursor: page === pages ? "not-allowed" : "pointer", fontSize: 12 }}>»</button>
        </div>
      </div>

      {detalle && (
        <div onClick={() => setDetalle(null)} style={{
          position: "fixed", inset: 0, background: "rgba(0,0,0,0.85)",
          zIndex: 100, display: "flex", alignItems: "center", justifyContent: "center",
          padding: 20, backdropFilter: "blur(6px)"
        }}>
          <div onClick={e => e.stopPropagation()} style={{
            width: "min(900px, 100%)", maxHeight: "90vh", overflowY: "auto",
            background: "#141624", borderRadius: 3,
            border: "1px solid rgba(255, 255, 255, 0)",
            fontFamily: "Inter, sans-serif", overflow: "hidden"
          }}>

            {/* Header estilo HTB — con gradiente de fondo */}
            <div style={{
              background: `linear-gradient(135deg, ${NIVEL_COLOR[detalle.nivel]}56 0%, #271735 60%)`,
              borderBottom: "1px solid rgba(22, 21, 21, 0.06)",
              padding: "24px 28px",
              display: "flex", alignItems: "center", gap: 20
            }}>
              {/* Avatar / frame thumbnail */}
              <div style={{
                width: 72, height: 72, borderRadius: 12, overflow: "hidden",

                background: "#0010ec00", flexShrink: 0,
                display: "flex", alignItems: "center", justifyContent: "center"
              }}>

                {detalle.frame_b64
                  ? <img src={`data:image/jpeg;base64,${detalle.frame_b64}`} style={{ width: 72, height: 72, objectFit: "cover", borderRadius: 12, flexShrink: 0 }} />
                  : <img src={alertLOGIcon} style={{ width: 72, height: 72, objectFit: "contain", flexShrink: 0, background: "transparent" }} />
                }
              </div>

              {/* Info principal */}
              <div style={{ flex: 1 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 4 }}>
                  <span style={{
                    fontSize: 10, fontWeight: 700, padding: "2px 8px", borderRadius: "13px",
                    background: "#1513229a", color: "#ffffff",
                    border: `none`, textTransform: "uppercase", letterSpacing: "0.06em"
                  }}>{NIVEL_LABEL[detalle.nivel]}</span>
                  <span style={{ fontSize: 10, color: "#9faec2" }}></span>
                </div>
                <h2 style={{ margin: 0, fontSize: 20, fontWeight: 700, color: "#f1f5f9" }}>{detalle.residente}</h2>
              </div>

              {/* Stats al estilo HTB */}
              <div style={{ display: "flex", gap: 24, flexShrink: 0 }}>
                <div style={{ textAlign: "center" }}>
                  <p style={{ margin: 0, fontSize: 22, fontWeight: 700, color: NIVEL_COLOR[detalle.nivel] }}>{Number(detalle.score).toFixed(1)}</p>
                  <p style={{ margin: 0, fontSize: 10, color: "#b0b7c0", textTransform: "uppercase", letterSpacing: "0.05em" }}>Score</p>
                </div>
                <div style={{ textAlign: "center" }}>
                  <p style={{ margin: 0, fontSize: 22, fontWeight: 700, color: detalle.fuego > 0 ? "#ef4444" : "#58677a" }}>{detalle.fuego}</p>
                  <p style={{ margin: 0, fontSize: 10, color: "#b0b7c0", textTransform: "uppercase", letterSpacing: "0.05em" }}>Fuego</p>
                </div>
                <div style={{ textAlign: "center" }}>
                  <p style={{ margin: 0, fontSize: 22, fontWeight: 700, color: detalle.humo > 0 ? "#f97316" : "#334155" }}>{detalle.humo}</p>
                  <p style={{ margin: 0, fontSize: 10, color: "#b0b7c0", textTransform: "uppercase", letterSpacing: "0.05em" }}>Humo</p>
                </div>
              </div>

              <button onClick={() => setDetalle(null)} style={{
                background: "rgba(255, 255, 255, 0.06)", border: "none",
                color: "#94a3b8", width: 34, height: 34, borderRadius: 2,
                cursor: "pointer", fontSize: 16, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0
              }}>✕</button>
            </div>

            {/* Body — 2 columnas */}
            <div style={{ display: "grid", gridTemplateColumns: "1.2fr 1fr", minHeight: 400 }}>

              {/* Columna izquierda */}
              <div style={{ padding: "20px 24px", borderRight: "1px solid rgba(255,255,255,0.05)" }}>

                {/* Frame grande */}
                <p style={{ fontSize: 12, fontWeight: 600, color: "#8590a0", letterSpacing: "0.01em", marginBottom: 8 }}>Evidencia visual</p>
                <div style={{ borderRadius: 8, overflow: "hidden", aspectRatio: "16/9", background: "#0a0c18", position: "relative", marginBottom: 16 }}>
                  {detalle.frame_b64 ? (
                    <img src={`data:image/jpeg;base64,${detalle.frame_b64}`} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                  ) : (
                    <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", flexDirection: "column", gap: 8, color: "#334155" }}>
                      <FiEye size={28} />
                      <span style={{ fontSize: 12 }}>Sin evidencia visual</span>
                    </div>
                  )}
                  {detalle.fuego > 0 && (
                    <div style={{ position: "absolute", bottom: 8, left: 8, background: "rgba(239,68,68,0.9)", color: "#fff", fontSize: 10, fontWeight: 700, padding: "3px 8px", borderRadius: 4, display: "flex", alignItems: "center", gap: 4 }}>
                      <span style={{ width: 5, height: 5, borderRadius: "50%", background: "#fff", animation: "wsPulse 1.5s infinite" }} />
                      FUEGO · {detalle.confianza ?? "—"}%
                    </div>
                  )}
                </div>

                {/* Sensores */}
                <p style={{ fontSize: 12, fontWeight: 600, color: "#8a9cb4", letterSpacing: "0.01em", marginBottom: 8 }}>Lecturas de sensores</p>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6 }}>
                  {[
                    { label: "Temperatura", val: detalle.sensores?.temperatura, unidad: "°C", umbral: 45, bg: "#231e38" },
                    { label: "Humo", val: detalle.sensores?.humo, unidad: " ppm", umbral: 300, bg: "#231e38" },
                    { label: "Gas", val: detalle.sensores?.gas, unidad: " ppm", umbral: 200, bg: "#231e38" },
                    { label: "CO", val: detalle.sensores?.co, unidad: " ppm", umbral: 50, bg: "#231e38" },
                    { label: "Humedad", val: detalle.sensores?.humedad, unidad: "%", umbral: 80, bg: "#231e38" },
                  ].filter(s => (s.val ?? 0) > 0).map(({ label, val, unidad, umbral, bg }) => (
                    <div key={label} style={{ background: bg, borderRadius: 6, padding: "8px 12px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                      <span style={{ fontSize: 11, color: "#af8bd8" }}>{label}</span>
                      <span style={{ fontSize: 13, fontWeight: 700, color: "#b9b9b9" }}>{Number(val).toFixed(1)}{unidad}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Columna derecha */}
              <div style={{ padding: "20px 24px" }}>

                {/* Resumen */}
                <p style={{ fontSize: 12, fontWeight: 600, color: "#adb3bd", letterSpacing: "0.03em", marginBottom: 8 }}>Resumen del evento</p>
                <div style={{ display: "flex", flexDirection: "column", gap: 1, background: "#1e2038", borderRadius: 8, overflow: "hidden", marginBottom: 16 }}>
                  {[
                    ["Residente", detalle.residente],
                    ["Residencia", <span style={{ fontFamily: "monospace", fontSize: 12, color: "#818cf8" }}>{detalle.location_id}</span>],
                    ["ID alerta", <span style={{ fontFamily: "monospace", fontSize: 12, color: "#94a3b8" }}>{detalle._id?.slice(-8)}</span>],
                    ["Fuente", detalle.fuego > 0 || detalle.humo > 0 ? "Cámara + Sensores" : "Sensores"],
                  ].map(([label, val]) => (
                    <div key={label} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "9px 14px", background: "#0f1020", borderBottom: "1px solid rgba(255,255,255,0.04)" }}>
                      <span style={{ fontSize: 11, color: "#8f949b" }}>{label}</span>
                      <span style={{ fontSize: 12, color: "#e2e8f0", fontWeight: 500 }}>{val}</span>
                    </div>
                  ))}
                </div>

                {/* Notificaciones */}
                <p style={{ fontSize: 12, fontWeight: 600, color: "#a0a7b1", letterSpacing: "0.03em", marginBottom: 8 }}>Notificaciones</p>
                <div style={{ display: "flex", flexDirection: "column", gap: 6, marginBottom: 16 }}>
                  {(detalle.canal || []).map(c => (
                    <div key={c} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", background: "#23243a", border: "1px solid rgba(255, 255, 255, 0)", borderRadius: 8, padding: "8px 14px" }}>
                      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                        <img src={CANAL_ICON_IMG[c]} alt={c} style={{ width: 22, height: 22, objectFit: "contain" }} />
                        <span style={{ fontSize: 12, color: "#e2e8f0" }}>{c}</span>
                      </div>
                      <span style={{ fontSize: 11, display: "flex", alignItems: "center", gap: 4 }}>
                        <IoIosCheckmarkCircleOutline size={16} color="#26c207" />
                        <span style={{ color: "#ffffff" }}>Enviado</span>
                      </span>
                    </div>
                  ))}
                </div>

                {/* Respuesta residente */}
                <p style={{ fontSize: 12, fontWeight: 600, color: "#a6aaaf", letterSpacing: "0.03em", marginBottom: 8 }}>Respuesta del residente</p>
                {detalle.respuesta_residente && detalle.respuesta_residente !== "sin_respuesta" ? (
                  <div style={{ background: detalle.respuesta_residente === "salvo" ? "#4ade8010" : "#ef444410", border: `1px solid ${detalle.respuesta_residente === "salvo" ? "#4ade8030" : "#ef444430"}`, borderRadius: 8, padding: "12px 14px", display: "flex", alignItems: "center", gap: 10, marginBottom: 16 }}>
                    {detalle.respuesta_residente === "salvo"
                      ? <IoIosCheckmarkCircleOutline size={22} color="#4ade80" />
                      : detalle.respuesta_residente === "ayuda"
                        ? <FiAlertOctagon size={22} color="#ee2424" />
                        : <img src={ambulanciaIcon} style={{ width: 28, height: 28, objectFit: "contain" }} />
                    }
                    <div>
                      <p style={{ margin: 0, fontSize: 13, fontWeight: 600, color: "#f1f5f9" }}>
                        {detalle.respuesta_residente === "salvo" ? "Está a salvo" : detalle.respuesta_residente === "ayuda" ? "Necesita ayuda" : "Llamó a bomberos"}
                      </p>
                      {detalle.timestamp_respuesta && <p style={{ margin: "2px 0 0", fontSize: 11, color: "#64748b" }}>{detalle.timestamp_respuesta}</p>}
                    </div>
                  </div>
                ) : detalle.respuesta_residente === "sin_respuesta" ? (
                  <div style={{ background: "#f774742c", border: "1px solid #3624245b", borderRadius: 3, padding: "12px 14px", display: "flex", alignItems: "center", gap: 10, marginBottom: 16 }}>
                    <FiAlertOctagon size={25} color="#ec2828" />
                    <div>
                      <p style={{ margin: 0, fontSize: 13, fontWeight: 600, color: "#ffffff" }}>Sin respuesta</p>
                      <p style={{ margin: "2px 0 0", fontSize: 11, color: "#dfdfdf" }}>No respondió · {detalle.timestamp_respuesta}</p>
                    </div>
                  </div>
                ) : (
                  <div style={{ background: "#0f1020", border: "1px solid rgba(255,255,255,0.05)", borderRadius: 8, padding: "12px 14px", display: "flex", alignItems: "center", gap: 10, marginBottom: 16 }}>
                    <span><IoReloadSharp /> </span>
                    <p style={{ margin: 0, fontSize: 12, color: "#475569" }}>Esperando respuesta...</p>
                  </div>
                )}

                {/* Acciones */}
                {(!detalle.respuesta_residente || detalle.respuesta_residente === "sin_respuesta") && (
                  <>
                    <p style={{ fontSize: 12, fontWeight: 600, color: "#acb1b8", letterSpacing: "0.02em", marginBottom: 8 }}>Acciones recomendadas</p>
                    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 8 }}>
                      <a href="tel:116" style={{ textDecoration: "none" }}>
                        <button style={{ width: "100%", display: "flex", flexDirection: "column", alignItems: "center", gap: 5, background: "#dc2626", border: "1px solid #dc262600", borderRadius: 5, padding: "10px 8px", cursor: "pointer" }}>
                          <img src={telephoneIcon} style={{ width: 20, height: 20, objectFit: "contain" }} />
                          <p style={{ margin: 0, fontSize: 11, fontWeight: 700, color: "#fdfdfd" }}>Llamar 116</p>
                          <p style={{ margin: 0, fontSize: 10, color: "#d8d8d8" }}>Bomberos</p>
                        </button>
                      </a>
                      <button onClick={() => window.location.href = `/mapa?location=${detalle.location_id}`} style={{ width: "100%", display: "flex", flexDirection: "column", alignItems: "center", gap: 5, background: "rgb(52, 49, 83)", border: "1px solid #ea5a0c00", borderRadius: 5, padding: "10px 8px", cursor: "pointer" }}>
                        <img src={ubiIcon} style={{ width: 20, height: 20, objectFit: "contain" }} />
                        <p style={{ margin: 0, fontSize: 11, fontWeight: 700, color: "#f8f8f8" }}>Ver ubicación</p>
                        <p style={{ margin: 0, fontSize: 10, color: "#f5f5f5" }}>De la vivienda</p>
                      </button>
                      <button onClick={() => { setDetalle(null); window.location.href = "/monitoreo"; }} style={{ width: "100%", display: "flex", flexDirection: "column", alignItems: "center", gap: 5, background: "rgb(52, 49, 83)", border: "1px solid rgba(255, 255, 255, 0)", borderRadius: 5, padding: "10px 8px", cursor: "pointer" }}>
                        <img src={cameraIcon} style={{ width: 20, height: 20, objectFit: "contain", opacity: 0.7 }} />
                        <p style={{ margin: 0, fontSize: 11, fontWeight: 700, color: "#cdd4df" }}>Ver cámaras</p>
                        <p style={{ margin: 0, fontSize: 10, color: "#adb3bd" }}>Monitoreo</p>
                      </button>
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}

function AlertasAdminLocal({ token }) {
  const userData = JSON.parse(localStorage.getItem("userData") || "{}");

  const [alertas, setAlertas] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [filtroNivel, setFiltroNivel] = useState("");
  const [filtroFecha, setFiltroFecha] = useState("");
  const [detalle, setDetalle] = useState(null);

  useEffect(() => {
    const fetch_ = async () => {
      try {
        setCargando(true);
        const res = await fetch(`${import.meta.env.VITE_API_URL}/alertas/historial?page=1&limit=50`, {
          headers: { Authorization: `Bearer ${token}`, "ngrok-skip-browser-warning": "true" }
        });
        const data = await res.json();
        setAlertas(data.data || []);
      } catch (e) { console.error(e); }
      finally { setCargando(false); }
    };
    fetch_();
    const iv = setInterval(fetch_, 15000);
    return () => clearInterval(iv);
  }, []);

  const alertasFiltradas = alertas.filter(a => {
    if (filtroNivel && a.nivel !== filtroNivel) return false;
    if (filtroFecha && !a.timestamp?.includes(filtroFecha.split("-").reverse().join("/"))) return false;
    return true;
  });

  const criticas = alertas.filter(a => a.nivel === "CRITICAL").length;

  const stats = {
    total: alertas.length,
    criticas,
    altas: alertas.filter(a => a.nivel === "HIGH").length,
    enviadas: alertas.filter(a => a.enviado).length,
  };

  return (
    <div className="al-page">
      <div className="al-header-row">
        <div>
          <h1 className="al-titulo">Alertas</h1>
        </div>
      </div>
      <div className="al-divider" />

      {criticas > 0 && (
        <div className="al-res-banner-critico">
          <FiAlertOctagon /> {criticas} alerta{criticas > 1 ? "s" : ""} crítica{criticas > 1 ? "s" : ""}
        </div>
      )}

      {/* KPI cards — mismo diseño SuperAdmin */}
      <div className="al-stats-row">
        {[
          { label: "Total alertas", val: stats.total, icon: <RiNotificationFill size={24} color="#e9cffa" /> },
          { label: "Críticas", val: stats.criticas, icon: <BiSolidCircle size={24} color="#fa2d1e" /> },
          { label: "Altas", val: stats.altas, icon: <BiSolidCircle size={24} color="#f87e0c" /> },
          { label: "Enviadas", val: stats.enviadas, icon: <MdSend size={24} color="#ffffff" /> },
        ].map(({ label, val, icon }) => (
          <div key={label} className="al-stat-card" style={{ background: GRADIENT, borderColor: "rgba(255,255,255,0.12)" }}>
            <div style={{
              width: 46, height: 46, borderRadius: "50%",
              background: "rgba(255,255,255,0.06)",
              display: "flex", alignItems: "center", justifyContent: "center",
              flexShrink: 0
            }}>
              {icon}
            </div>
            <div>
              <p className="al-stat-label" style={{ fontSize: 11, color: "#e0c8f8", marginBottom: 2 }}>{label}</p>
              <p className="al-stat-val" style={{ color: "#ffffff", fontSize: "1.4rem", margin: 0 }}>{val}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Filtros */}
      <div style={{
        background: "#1e2038", borderRadius: 3,
        padding: "0.5rem 1.25rem", marginBottom: "1.25rem"
      }}>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))", gap: 10 }}>
          <div style={{ display: "flex", flexDirection: "column", gap: 5 }}>
            <label style={{ fontSize: 12, color: "#727a85", fontWeight: 500, letterSpacing: ".05em" }}>Nivel</label>
            <select className="al-filtro-select" value={filtroNivel} onChange={e => setFiltroNivel(e.target.value)}>
              <option value="">Todos</option>
              <option value="CRITICAL">Crítico</option>
              <option value="HIGH">Alto</option>
              <option value="MEDIUM">Medio</option>
            </select>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 5 }}>
            <label style={{ fontSize: 11, color: "#98a2b1", fontWeight: 500, letterSpacing: ".05em" }}>Fecha</label>
            <input type="date" className="al-filtro-input" value={filtroFecha} onChange={e => setFiltroFecha(e.target.value)} />
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 5, alignSelf: "flex-end" }}>
            <button className="al-filtro-clear" onClick={() => { setFiltroNivel(""); setFiltroFecha(""); }}>
              Limpiar
            </button>
          </div>
        </div>
      </div>

      {/* Tabla */}
      {cargando ? (
        <div className="al-spinner-wrap"><div className="al-spinner" /></div>
      ) : alertasFiltradas.length === 0 ? (
        <div className="al-empty">Sin alertas registradas</div>
      ) : (
        <div className="al-tabla-card">
          <div className="al-tabla-wrap">
            <table className="al-tabla">
              <thead>
                <tr>
                  <th>Fecha / Hora</th>
                  <th>Departamento</th>
                  <th>Residente</th>
                  <th>Nivel</th>
                  <th>Score</th>
                  <th>Detección</th>
                  <th>Canal</th>
                  <th>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {alertasFiltradas.map((a, i) => (
                  <tr key={a._id || i} className="al-fila-click" onClick={() => setDetalle(a)}>
                    <td style={{ color: "#64748b", whiteSpace: "nowrap" }}>{a.timestamp}</td>
                    <td style={{ color: "#adb5fa", fontFamily: "monospace", fontSize: 11 }}>{a.location_id}</td>
                    <td style={{ color: "#a9b3c0", fontWeight: 500 }}>{a.residente || "—"}</td>
                    <td>
                      <span style={{
                        display: "inline-flex", alignItems: "center", gap: 5,
                        fontSize: 11, fontWeight: 700,
                        padding: "3px 10px", borderRadius: 999,
                        background: "#4a588634",
                        color: NIVEL_COLOR[a.nivel],
                      }}>
                        <span style={{ width: 5, height: 5, borderRadius: "50%", background: NIVEL_COLOR[a.nivel] }} />
                        {NIVEL_LABEL[a.nivel]}
                      </span>
                    </td>
                    <td style={{ color: NIVEL_COLOR[a.nivel], fontWeight: 700 }}>{Number(a.score).toFixed(1)}</td>
                    <td>
                      <div style={{ display: "flex", gap: 5 }}>
                        {a.fuego > 0 && <span className="al-det-chip al-det-fuego"><RiFireFill size={12} /> Fuego</span>}
                        {a.humo > 0 && <span className="al-det-chip al-det-humo"><TbWind size={12} /> Humo</span>}
                        {a.fuego === 0 && a.humo === 0 && <span style={{ color: "#64748b", fontSize: 11 }}>Sensores</span>}
                      </div>
                    </td>
                    <td>
                      <div style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
                        {(a.canal || []).map(c => (
                          <div key={c} style={{ display: "flex", alignItems: "center", gap: 5, padding: "3px 8px", borderRadius: 5, background: "#2e2f50" }}>
                            <img src={CANAL_ICON_IMG[c]} alt={c} style={{ width: 16, height: 16, objectFit: "contain" }} />
                            <span style={{ fontSize: 11, color: CANAL_COLOR[c] || "#94a3b8" }}>{c}</span>
                          </div>
                        ))}
                      </div>
                    </td>
                    <td>
                      <button
                        onClick={e => { e.stopPropagation(); setDetalle(a); }}
                        style={{
                          display: "flex", alignItems: "center", gap: 5,
                          background: "#20657a", border: "1px solid rgba(255,255,255,0)",
                          color: "#fdfdfd", padding: "5px 10px",
                          borderRadius: 3, fontSize: 11, fontWeight: 600, cursor: "pointer",
                          whiteSpace: "nowrap"
                        }}>
                        <FiEye size={13} /> Ver detalles
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
      {detalle && (
        <div onClick={() => setDetalle(null)} style={{
          position: "fixed", inset: 0, background: "rgba(0,0,0,0.85)",
          zIndex: 100, display: "flex", alignItems: "center", justifyContent: "center",
          padding: 20, backdropFilter: "blur(6px)"
        }}>
          <div onClick={e => e.stopPropagation()} style={{
            width: "min(900px, 100%)", maxHeight: "90vh", overflowY: "auto",
            background: "#141624", borderRadius: 3,
            fontFamily: "Inter, sans-serif", overflow: "hidden"
          }}>
            <div style={{
              background: `linear-gradient(135deg, ${NIVEL_COLOR[detalle.nivel]}56 0%, #271735 60%)`,
              borderBottom: "1px solid rgba(22,21,21,0.06)",
              padding: "24px 28px",
              display: "flex", alignItems: "center", gap: 20
            }}>
              <div style={{
                width: 72, height: 72, borderRadius: 12, overflow: "hidden",
                background: "#00000000", flexShrink: 0,
                display: "flex", alignItems: "center", justifyContent: "center"
              }}>
                {detalle.frame_b64
                  ? <img src={`data:image/jpeg;base64,${detalle.frame_b64}`} style={{ width: 72, height: 72, objectFit: "cover", borderRadius: 12 }} />
                  : <img src={alertLOGIcon} style={{ width: 72, height: 72, objectFit: "contain", background: "transparent" }} />
                }
              </div>

              <div style={{ flex: 1 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 4 }}>
                  <span style={{
                    fontSize: 10, fontWeight: 700, padding: "2px 8px", borderRadius: 13,
                    background: "#1513229a", color: "#ffffff",
                    textTransform: "uppercase", letterSpacing: "0.06em"
                  }}>{NIVEL_LABEL[detalle.nivel]}</span>
                </div>
                <h2 style={{ margin: 0, fontSize: 20, fontWeight: 700, color: "#f1f5f9" }}>{detalle.residente}</h2>
                <p style={{ margin: "4px 0 0", fontSize: 12, color: "#b8c3d1" }}>
                  N° departamento: {detalle.location_id?.split("-").at(-1) ?? "—"}
                </p>
              </div>

              <div style={{ display: "flex", gap: 24, flexShrink: 0 }}>
                <div style={{ textAlign: "center" }}>
                  <p style={{ margin: 0, fontSize: 22, fontWeight: 700, color: NIVEL_COLOR[detalle.nivel] }}>{Number(detalle.score).toFixed(1)}</p>
                  <p style={{ margin: 0, fontSize: 10, color: "#b0b7c0", textTransform: "uppercase", letterSpacing: "0.05em" }}>Score</p>
                </div>
                <div style={{ textAlign: "center" }}>
                  <p style={{ margin: 0, fontSize: 22, fontWeight: 700, color: detalle.fuego > 0 ? "#ef4444" : "#58677a" }}>{detalle.fuego}</p>
                  <p style={{ margin: 0, fontSize: 10, color: "#b0b7c0", textTransform: "uppercase", letterSpacing: "0.05em" }}>Fuego</p>
                </div>
                <div style={{ textAlign: "center" }}>
                  <p style={{ margin: 0, fontSize: 22, fontWeight: 700, color: detalle.humo > 0 ? "#f97316" : "#334155" }}>{detalle.humo}</p>
                  <p style={{ margin: 0, fontSize: 10, color: "#b0b7c0", textTransform: "uppercase", letterSpacing: "0.05em" }}>Humo</p>
                </div>
              </div>

              <button onClick={() => setDetalle(null)} style={{
                background: "rgba(255,255,255,0.06)", border: "none",
                color: "#94a3b8", width: 34, height: 34, borderRadius: 2,
                cursor: "pointer", fontSize: 16,
                display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0
              }}>✕</button>
            </div>

            {/* Body — 2 columnas */}
            <div style={{ display: "grid", gridTemplateColumns: "1.2fr 1fr", minHeight: 400 }}>

              {/* Columna izquierda */}
              <div style={{ padding: "20px 24px", borderRight: "1px solid rgba(255,255,255,0.05)" }}>
                <p style={{ fontSize: 12, fontWeight: 600, color: "#8590a0", letterSpacing: "0.01em", marginBottom: 8 }}>Evidencia visual</p>
                <div style={{ borderRadius: 8, overflow: "hidden", aspectRatio: "16/9", background: "#0a0c18", position: "relative", marginBottom: 16 }}>
                  {detalle.frame_b64 ? (
                    <img src={`data:image/jpeg;base64,${detalle.frame_b64}`} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                  ) : (
                    <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", flexDirection: "column", gap: 8, color: "#334155" }}>
                      <FiEye size={28} />
                      <span style={{ fontSize: 12 }}>Sin evidencia visual</span>
                    </div>
                  )}
                  {detalle.fuego > 0 && (
                    <div style={{ position: "absolute", bottom: 8, left: 8, background: "rgba(239,68,68,0.9)", color: "#fff", fontSize: 10, fontWeight: 700, padding: "3px 8px", borderRadius: 4, display: "flex", alignItems: "center", gap: 4 }}>
                      <span style={{ width: 5, height: 5, borderRadius: "50%", background: "#fff" }} />
                      FUEGO · {detalle.confianza ?? "—"}%
                    </div>
                  )}
                </div>

                <p style={{ fontSize: 12, fontWeight: 600, color: "#8a9cb4", letterSpacing: "0.01em", marginBottom: 8 }}>Lecturas de sensores</p>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6 }}>
                  {[
                    { label: "Temperatura", val: detalle.sensores?.temperatura, unidad: "°C", umbral: 45 },
                    { label: "Humo", val: detalle.sensores?.humo, unidad: " ppm", umbral: 300 },
                    { label: "Gas", val: detalle.sensores?.gas, unidad: " ppm", umbral: 200 },
                    { label: "CO", val: detalle.sensores?.co, unidad: " ppm", umbral: 50 },
                    { label: "Humedad", val: detalle.sensores?.humedad, unidad: "%", umbral: 80 },
                  ].filter(s => (s.val ?? 0) > 0).map(({ label, val, unidad, umbral }) => (
                    <div key={label} style={{ background: "#231e38", borderRadius: 6, padding: "8px 12px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                      <span style={{ fontSize: 11, color: "#af8bd8" }}>{label}</span>
                      <span style={{ fontSize: 13, fontWeight: 700, color: val > umbral ? "#ef4444" : "#b9b9b9" }}>{Number(val).toFixed(1)}{unidad}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div style={{ padding: "20px 24px" }}>

                <p style={{ fontSize: 12, fontWeight: 600, color: "#adb3bd", letterSpacing: "0.03em", marginBottom: 8 }}>Resumen del evento</p>
                <div style={{ display: "flex", flexDirection: "column", gap: 1, background: "#1e2038", borderRadius: 8, overflow: "hidden", marginBottom: 16 }}>
                  {[
                    ["Residente", detalle.residente],
                    ["Residencia", <span style={{ fontFamily: "monospace", fontSize: 12, color: "#818cf8" }}>{detalle.location_id}</span>],
                    ["ID alerta", <span style={{ fontFamily: "monospace", fontSize: 12, color: "#94a3b8" }}>{detalle._id?.slice(-8)}</span>],
                    ["Fuente", detalle.fuego > 0 || detalle.humo > 0 ? "Cámara + Sensores" : "Sensores"],
                  ].map(([label, val]) => (
                    <div key={label} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "9px 14px", background: "#0f1020", borderBottom: "1px solid rgba(255,255,255,0.04)" }}>
                      <span style={{ fontSize: 11, color: "#8f949b" }}>{label}</span>
                      <span style={{ fontSize: 12, color: "#e2e8f0", fontWeight: 500 }}>{val}</span>
                    </div>
                  ))}
                </div>

                <p style={{ fontSize: 12, fontWeight: 600, color: "#a0a7b1", letterSpacing: "0.03em", marginBottom: 8 }}>Notificaciones</p>
                <div style={{ display: "flex", flexDirection: "column", gap: 6, marginBottom: 16 }}>
                  {(detalle.canal || []).map(c => (
                    <div key={c} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", background: "#23243a", borderRadius: 8, padding: "8px 14px" }}>
                      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                        <img src={CANAL_ICON_IMG[c]} alt={c} style={{ width: 22, height: 22, objectFit: "contain" }} />
                        <span style={{ fontSize: 12, color: "#e2e8f0" }}>{c}</span>
                      </div>
                      <span style={{ fontSize: 11, display: "flex", alignItems: "center", gap: 4 }}>
                        <IoIosCheckmarkCircleOutline size={16} color="#26c207" />
                        <span style={{ color: "#ffffff" }}>Enviado</span>
                      </span>
                    </div>
                  ))}
                </div>

                <p style={{ fontSize: 12, fontWeight: 600, color: "#a6aaaf", letterSpacing: "0.03em", marginBottom: 8 }}>Respuesta del residente</p>
                {detalle.respuesta_residente && detalle.respuesta_residente !== "sin_respuesta" ? (
                  <div style={{
                    background: detalle.respuesta_residente === "salvo" ? "#073d1b79" : "#ef444410",
                    border: `1px solid ${detalle.respuesta_residente === "salvo" ? "#4ade8000" : "#ef444430"}`,
                    borderRadius: 10, padding: "12px 14px", display: "flex", alignItems: "center", gap: 10, marginBottom: 16
                  }}>
                    {detalle.respuesta_residente === "salvo"
                      ? <IoIosCheckmarkCircleOutline size={22} color="#14ca03" />
                      : detalle.respuesta_residente === "ayuda"
                        ? <FiAlertOctagon size={22} color="#ee2424" />
                        : <img src={ambulanciaIcon} style={{ width: 28, height: 28, objectFit: "contain" }} />
                    }
                    <div>
                      <p style={{ margin: 0, fontSize: 13, fontWeight: 600, color: "#f1f5f9" }}>
                        {detalle.respuesta_residente === "salvo" ? "Está a salvo" : detalle.respuesta_residente === "ayuda" ? "Necesita ayuda" : "Llamó a bomberos"}
                      </p>
                      {detalle.timestamp_respuesta && <p style={{ margin: "2px 0 0", fontSize: 11, color: "#64748b" }}>{detalle.timestamp_respuesta}</p>}
                    </div>
                  </div>
                ) : detalle.respuesta_residente === "sin_respuesta" ? (
                  <div style={{ background: "#68000094", border: "1px solid #411d1d00", borderRadius: 8, padding: "12px 14px", display: "flex", alignItems: "center", gap: 10, marginBottom: 16 }}>
                    <FiAlertOctagon size={25} color="#eb8787" />
                    <div>
                      <p style={{ margin: 0, fontSize: 13, fontWeight: 600, color: "#ffffff" }}>Sin respuesta</p>
                      <p style={{ margin: "2px 0 0", fontSize: 11, color: "#dfdfdf" }}>No respondió · {detalle.timestamp_respuesta}</p>
                    </div>
                  </div>
                ) : (
                  <div style={{ background: "#0f1020", border: "1px solid rgba(255,255,255,0.05)", borderRadius: 8, padding: "12px 14px", display: "flex", alignItems: "center", gap: 10, marginBottom: 16 }}>
                    <span>⏳</span>
                    <p style={{ margin: 0, fontSize: 12, color: "#475569" }}>Esperando respuesta...</p>
                  </div>
                )}

                {(!detalle.respuesta_residente || detalle.respuesta_residente === "sin_respuesta") && (
                  <>
                    <p style={{ fontSize: 12, fontWeight: 600, color: "#acb1b8", letterSpacing: "0.02em", marginBottom: 8 }}>Acciones recomendadas</p>
                    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 8 }}>
                      <a href="tel:116" style={{ textDecoration: "none" }}>
                        <button style={{ width: "100%", display: "flex", flexDirection: "column", alignItems: "center", gap: 5, background: "#f77801e5", border: "none", borderRadius: 5, padding: "10px 8px", cursor: "pointer" }}>
                          <img src={telephoneIcon} style={{ width: 20, height: 20, objectFit: "contain" }} />
                          <p style={{ margin: 0, fontSize: 11, fontWeight: 700, color: "#fdfdfd" }}>Llamar 116</p>
                          <p style={{ margin: 0, fontSize: 10, color: "#f7dede" }}>Bomberos</p>
                        </button>
                      </a>
                      <button onClick={() => window.location.href = `/mapa?location=${detalle.location_id}`} style={{ width: "100%", display: "flex", flexDirection: "column", alignItems: "center", gap: 5, background: "rgb(52,49,83)", border: "none", borderRadius: 5, padding: "10px 8px", cursor: "pointer" }}>
                        <img src={ubiIcon} style={{ width: 20, height: 20, objectFit: "contain" }} />
                        <p style={{ margin: 0, fontSize: 11, fontWeight: 700, color: "#f8f8f8" }}>Ver ubicación</p>
                        <p style={{ margin: 0, fontSize: 10, color: "#f5f5f5" }}>De la vivienda</p>
                      </button>
                      <button onClick={() => { setDetalle(null); window.location.href = "/monitoreo"; }} style={{ width: "100%", display: "flex", flexDirection: "column", alignItems: "center", gap: 5, background: "rgb(52,49,83)", border: "none", borderRadius: 5, padding: "10px 8px", cursor: "pointer" }}>
                        <img src={cameraIcon} style={{ width: 20, height: 20, objectFit: "contain", opacity: 0.7 }} />
                        <p style={{ margin: 0, fontSize: 11, fontWeight: 700, color: "#cdd4df" }}>Ver cámaras</p>
                        <p style={{ margin: 0, fontSize: 10, color: "#adb3bd" }}>Monitoreo</p>
                      </button>
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function AlertaPanel() {
  const role = localStorage.getItem("role") || "user";
  const token = localStorage.getItem("access_token");

  useEffect(() => {
    localStorage.setItem("ultima_visita_alertas", new Date().toISOString());
  }, []);

  if (role === "user") return <AlertasResidente token={token} />;
  if (role === "adminlocal") return <AlertasAdminLocal token={token} />;
  if (role === "superadmin") return <AlertasSuperAdmin token={token} />;

  return <AlertasAdmin token={token} />;
}