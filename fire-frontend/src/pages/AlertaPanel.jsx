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
import { marcarAlertasVistas } from "../utils/alertasVisita";

const API = import.meta.env.VITE_API_URL;

const NIVEL_LABEL = { CRITICAL: "Crítico", HIGH: "Alto", MEDIUM: "Medio", LOW: "Bajo" };

const CANAL_ICON_IMG = { WhatsApp: whatsAppIcon, Telegram: telegramIcon, SMS: smsIcon };

const ESTADO_LABEL = {
  esperando: "Esperando respuesta",
  salvo: "Residente a salvo",
  ayuda: "Solicitó ayuda",
  vencida: "Sin respuesta · requiere atención",
  resuelto: "Resuelta",
};

const TIPO_VIVIENDA = {
  complejo: { label: "Residente Complejo" },
  casa: { label: "Vivienda Independiente" },
};

const ICONO_EVENTO = { fuego: riskIcon, humo: humoIcon, otro: alertLOGIcon };

const TIEMPO_ESPERA_SEG = 90;
const UMBRAL_URGENTE_SEG = TIEMPO_ESPERA_SEG;
const OPCIONES_ROWS = [10, 20, 50];

const FRAME_KEYS = [
  "frame_b64", "frame", "imagen_b64", "imagen", "image",
  "snapshot", "foto", "evidencia", "frame_url", "imagen_url", "evidencia_url",
];

const ROLES = {
  superadmin: {
    titulo: "Alertas y Monitoreo",
    subtitulo: "Centro de Control de Emergencias en Tiempo Real",
    badge: "Super Admin",
    tabActivas: "Activas (Tiempo Real)", tabHistorial: "Historial General",
    notaDefault: "Atendido por administración central",
    vacioActivas: "Sin incidentes activos en tiempo real",
    vacioHistorial: "Sin historial registrado",
  },
  adminlocal: {
    titulo: "Alertas",
    subtitulo: "Notificaciones y eventos del edificio",
    badge: "Admin Local",
    tabActivas: "Activas (Tiempo Real)", tabHistorial: "Historial",
    notaDefault: "Atendido por administración local",
    vacioActivas: "Sin alertas activas",
    vacioHistorial: "Sin historial",
  },
};

const fechaISODe = (ts) => {
  const m = String(ts || "").match(/^(\d{2})\/(\d{2})\/(\d{4})/);
  if (m) return `${m[3]}-${m[2]}-${m[1]}`;
  const d = parseTimestamp(ts);
  return d ? d.toLocaleDateString("en-CA", { timeZone: "America/Lima" }) : "";
};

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

const normId = (id) => String(id || "").trim().toLowerCase();

const FILTROS_VACIOS = { texto: "", lugar: "", depto: "", nivel: "", canal: "", estado: "", fecha: "" };

const norm = (s) => (s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

const lugarDe = (a) =>
  a?.nombre_lugar && a.nombre_lugar !== a.location_id ? a.nombre_lugar : (a?.location_id || "");

const deptoDe = (a) => {
  if (a?.departamento != null && a.departamento !== "") return String(a.departamento);
  const m = (a?.location_id || "").match(/DPTO[-_]?(\w+)$/i);
  return m ? m[1] : null;
};

const numeroDepto = (id) => (id ? String(id).split("-").pop() : "—");

const nombreCompleto = (o) =>
  o?.residente ||
  o?.nombre_completo ||
  o?.full_name ||
  o?.nombre ||
  [o?.nombres, o?.apellidos].filter(Boolean).join(" ") ||
  "";

const getDireccionResidencia = (a) =>
  /^\d+$/.test(numeroDepto(a.location_id))
    ? `Depto ${numeroDepto(a.location_id)}`
    : a.direccion || a.nombre_lugar || residenciaCorta(a.location_id);
const getNumeroResidencia = (a) => a.numero_residencia || null;
const getTimestampNotificacion = (a) => a.timestamp_notificacion || a.timestamp_enviado || a.timestamp || null;

const getResidencia = (a) => {
  const directo = a.nombre_lugar || a.residencia || a.nombre_residencia || a.edificio || a.nombre_edificio || a.complejo || a.building;
  if (directo) return typeof directo === "string" ? directo : directo.nombre || null;
  const partes = String(a.location_id || "").split("-");
  if (partes.length < 2) return null;
  return partes
    .slice(0, -1)
    .join(" ")
    .replace(/_/g, " ")
    .replace(/\b\w/g, (l) => l.toUpperCase());
};

function getTipoVivienda(a) {
  const raw = String(a.tipo || a.tipo_vivienda || a.tipo_residencia || "").toLowerCase();
  if (raw) {
    if (raw.includes("complejo") || raw.includes("edificio") || raw.includes("depart")) return "complejo";
    if (raw.includes("casa") || raw.includes("independiente")) return "casa";
    return null;
  }
  const ultimo = String(a.location_id || "").split("-").at(-1);
  return /^\d+$/.test(ultimo) ? "complejo" : null;
}

function getEstadoDespacho(a) {
  if (a.estado === "resuelto") return "resuelto";
  if (a.estado === "vencida") return "vencida";
  if (a.respuesta_residente === "salvo") return "salvo";
  if (a.respuesta_residente === "ayuda" || a.respuesta_residente === "bomberos") return "ayuda";
  return "esperando";
}

const getTimestampFin = (a) => {
  const estado = getEstadoDespacho(a);
  if (estado === "esperando" || estado === "vencida") return null;
  if (estado === "resuelto") return a.timestamp_cierre || null;
  return a.timestamp_respuesta || null;
};

function getFrameSrc(a) {
  if (!a) return null;
  for (const k of FRAME_KEYS) {
    const v = a[k];
    if (typeof v !== "string" || !v.trim()) continue;
    if (v.startsWith("data:") || /^https?:\/\//.test(v)) return v;
    if (v.startsWith("/") && v.length < 300) return `${API}${v}`;
    return `data:image/jpeg;base64,${v}`;
  }
  return null;
}

function esAlertaActiva(a) {
  if (a.estado === "resuelto") return false;
  const estado = getEstadoDespacho(a);
  if (estado !== "esperando" && estado !== "vencida") return false;
  if (a.enviado !== undefined && a.enviado !== true) return false;
  return true;
}

function getTipoEvento(a) {
  if (Number(a.fuego) > 0) return "fuego";
  if (Number(a.humo) > 0) return "humo";
  return "otro";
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

  const clases = [
    "al-crono",
    compact && "al-crono--compact",
    timestampFin ? "al-crono--fin" : urgente && "al-crono--urgente",
  ].filter(Boolean).join(" ");

  return (
    <span className={clases}>
      {texto}{unidad && !texto.includes("h") ? " min" : ""}
    </span>
  );
}

function Paginador({ page, pages, rowsPerPage, onPageChange, onRowsPerPageChange }) {
  return (
    <div className="al-pager">
      <div className="al-pager-group">
        <span>Mostrar:</span>
        <select className="al-input al-input--sm" value={rowsPerPage} onChange={(e) => onRowsPerPageChange(Number(e.target.value))}>
          {OPCIONES_ROWS.map((n) => <option key={n} value={n}>{n}</option>)}
        </select>
        <span>registros por página</span>
      </div>
      <div className="al-pager-group al-pager-group--nav">
        <button className="al-pager-btn" disabled={page <= 1} onClick={() => onPageChange(page - 1)}>Anterior</button>
        <span className="al-pager-page">Página {page} de {pages}</span>
        <button className="al-pager-btn" disabled={page >= pages} onClick={() => onPageChange(page + 1)}>Siguiente</button>
      </div>
    </div>
  );
}

function ChipTipo({ tipo }) {
  const info = TIPO_VIVIENDA[tipo];
  if (!info) return <span className="al-chip-tipo-vacio">—</span>;
  return <span className={`al-chip-tipo al-chip-tipo--${tipo}`}>{info.label}</span>;
}

function ChipEstado({ alerta, grande = false }) {
  const clave = getEstadoDespacho(alerta);
  return (
    <span className={`al-chip-estado al-estado--${clave}${grande ? " al-chip-estado--grande" : ""}`}>
      {grande && clave === "esperando" && <span aria-hidden="true" className="al-estado-spin" />}
      {ESTADO_LABEL[clave]}
    </span>
  );
}

function InsigniaNivel({ nivel }) {
  return <span className={`al-nivel al-nivel--${nivel}`}>{NIVEL_LABEL[nivel] || nivel}</span>;
}

function ResidenciaTexto({ alerta, conResidencia = false }) {
  const num = getNumeroResidencia(alerta);
  const residencia = conResidencia ? getResidencia(alerta) : null;
  return <>{residencia ? `${residencia} · ` : ""}{getDireccionResidencia(alerta)}{num ? ` · N° ${num}` : ""}</>;
}

function TablaAlertas({ alertas, onVer, historial = false, mostrarResidencia = false }) {
  const tiposIncidente = (a) => {
    const t = [];
    if (Number(a.fuego) > 0) t.push({ label: "Fuego", clave: "fuego", icon: <RiFireFill size={13} /> });
    if (Number(a.humo) > 0) t.push({ label: "Humo", clave: "humo", icon: <TbWind size={13} /> });
    if (!t.length) t.push({ label: "Sensores", clave: "sensores", icon: null });
    return t;
  };

  const headers = historial
    ? ["#", "Fecha / hora", "Fecha de envío", "Residente", "Vivienda", "Incidente", "Nivel", "Estado", "Atendido por", "Canal", "Ver"]
    : ["#", "Residente", "Vivienda", "Incidente", "Nivel", "Descripción", "Fecha de envío", "Estado", "Tiempo de espera", "Canal", "Ver"];

  return (
    <div className="al-table-card">
      <div className="al-table-scroll">
        <table className="al-report-table">
          <thead>
            <tr>
              {headers.map((h) => <th key={h}>{h}</th>)}
            </tr>
          </thead>
          <tbody>
            {alertas.map((a, i) => {
              const notif = getTimestampNotificacion(a);
              const fin = getTimestampFin(a);
              return (
                <tr key={a._id || i} onClick={() => onVer(a)}>
                  <td className="al-td-id">{a._id?.slice(-5)}</td>

                  {historial && <td className="al-td-fecha">{a.timestamp || "—"}</td>}
                  {historial && <td className="al-td-fecha">{notif || "—"}</td>}

                  <td>
                    <div className="al-residente">
                      <span className="al-residente-nombre">{a.residente || "—"}</span>
                      <span className="al-residente-sub"><ResidenciaTexto alerta={a} conResidencia={mostrarResidencia} /></span>
                    </div>
                  </td>

                  <td><ChipTipo tipo={getTipoVivienda(a)} /></td>

                  <td>
                    <div className={`al-incidentes${historial ? " al-incidentes--fila" : ""}`}>
                      {tiposIncidente(a).map((t) => (
                        <span key={t.label} className={`al-incidente al-incidente--${t.clave}`}>{t.icon}{t.label}</span>
                      ))}
                    </div>
                  </td>

                  <td><InsigniaNivel nivel={a.nivel} /></td>

                  {!historial && (
                    <td className="al-td-desc">
                      <p className="al-desc-corta">{getDescripcionCorta(a)}</p>
                    </td>
                  )}
                  {!historial && <td className="al-td-fecha">{notif || "—"}</td>}

                  <td><ChipEstado alerta={a} /></td>

                  <td>
                    {historial
                      ? <span className={`al-atendido${a.atendido_por ? " al-atendido--si" : ""}`}>{a.atendido_por?.nombre || "—"}</span>
                      : <CronometroActivo timestamp={notif} timestampFin={fin} compact unidad />}
                  </td>

                  <td>
                    <div className="al-canales">
                      {!(a.canal || []).length && <span className="al-canal-vacio">—</span>}
                      {(a.canal || []).map((c) => (
                        <div key={c} className="al-canal-chip">
                          {CANAL_ICON_IMG[c] && <img src={CANAL_ICON_IMG[c]} alt="" />}
                          <span className={`al-canal-nombre al-canal-nombre--${c}`}>{c}</span>
                        </div>
                      ))}
                    </div>
                  </td>

                  <td>
                    <button
                      className="al-btn-morado al-btn-ver"
                      onClick={(e) => { e.stopPropagation(); onVer(a); }}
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

function FilaTiempo({ label, children, tono = "", centro = false }) {
  return (
    <div className={`al-md-fila${centro ? " al-md-fila--centro" : ""}`}>
      <span className="al-md-fila-label">{label}</span>
      <span className={`al-md-fila-valor ${tono}`}>{children}</span>
    </div>
  );
}

function ModalDetalle({ detalle, onClose, onResolver, token, conResidencia = false }) {
  const [frame, setFrame] = useState(() => getFrameSrc(detalle));
  const [cargandoFrame, setCargandoFrame] = useState(false);
  const [ampliada, setAmpliada] = useState(false);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key !== "Escape") return;
      if (ampliada) setAmpliada(false); else onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose, ampliada]);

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
      .catch(() => { })
      .finally(() => { if (!cancelado) setCargandoFrame(false); });

    return () => { cancelado = true; };
  }, [detalle, token]);

  const tipoEvento = getTipoEvento(detalle);
  const icono = ICONO_EVENTO[tipoEvento];
  const tipoInfo = TIPO_VIVIENDA[getTipoVivienda(detalle)];
  const resuelta = detalle.estado === "resuelto";
  const puedeResolver = !!onResolver && !resuelta;
  const fin = getTimestampFin(detalle);

  const estadisticas = [
    ["Score", Number(detalle.score || 0).toFixed(1), `al-nivel-texto--${detalle.nivel}`],
    ["Fuego", detalle.fuego ?? 0, detalle.fuego > 0 ? "al-md-stat-num--fuego" : "al-md-stat-num--tenue"],
    ["Humo", detalle.humo ?? 0, detalle.humo > 0 ? "al-md-stat-num--humo" : "al-md-stat-num--tenue"],
  ];

  const etiquetaTiempo = detalle.timestamp_respuesta && fin ? "Tiempo de respuesta"
    : detalle.timestamp_cierre ? "Tiempo hasta el cierre"
      : detalle.timestamp_vencimiento ? "Sin atender desde la notificación"
        : "Esperando respuesta";

  return createPortal(
    <>
      <div className="al-md-overlay" onClick={onClose}>
        <div className="al-md" onClick={(e) => e.stopPropagation()}>
          <div className="al-md-banner">
            <div className={`al-md-banner-bg al-md-banner-bg--${tipoEvento}`} />
            <div className="al-md-banner-grad" />

            <div className="al-md-banner-main">
              <div className="al-md-icono">
                <img src={icono} alt="" />
              </div>
              <div className="al-md-info">
                <div className="al-md-insignia"><InsigniaNivel nivel={detalle.nivel} /></div>
                <h2 className="al-md-nombre">{detalle.residente}</h2>
                <p className="al-md-sub">
                  <ResidenciaTexto alerta={detalle} conResidencia={conResidencia} />
                  {tipoInfo ? ` · ${tipoInfo.label}` : ""}
                </p>
              </div>
            </div>

            <div className="al-md-stats">
              {estadisticas.map(([label, val, clase]) => (
                <div key={label} className="al-md-stat">
                  <p className={`al-md-stat-num ${clase}`}>{val}</p>
                  <p className="al-md-stat-lbl">{label}</p>
                </div>
              ))}
              <button className="al-md-cerrar" onClick={onClose} aria-label="Cerrar">
                <BiX />
              </button>
            </div>
          </div>

          <div className="al-md-body">
            <div className="al-md-grid">
              <div>
                <p className="al-md-titulo">Evidencia visual</p>
                <div className="al-md-caja al-md-evidencia">
                  {frame ? (
                    <img
                      src={frame}
                      alt="Frame de la alerta"
                      onClick={() => setAmpliada(true)}
                      onError={() => setFrame(null)}
                      title="Clic para ampliar"
                    />
                  ) : (
                    <div className="al-md-evidencia-vacia">
                      {cargandoFrame
                        ? <div className="al-spinner" />
                        : <><FiEye size={18} /> Sin evidencia visual</>}
                    </div>
                  )}
                </div>

                <p className="al-md-titulo">Descripción del incidente</p>
                <p className="al-md-caja al-md-descripcion">{getDescripcionLarga(detalle)}</p>
              </div>

              <div className="al-md-col">
                <div>
                  <p className="al-md-titulo">Estado</p>
                  <ChipEstado alerta={detalle} grande />
                </div>

                <div>
                  <p className="al-md-titulo">Línea de tiempo</p>
                  <div className="al-md-caja al-md-timeline">
                    <FilaTiempo label="Incidente detectado">{detalle.timestamp || "—"}</FilaTiempo>
                    <FilaTiempo label="Notificación enviada">{getTimestampNotificacion(detalle) || "—"}</FilaTiempo>
                    <FilaTiempo label={etiquetaTiempo} centro>
                      <CronometroActivo timestamp={getTimestampNotificacion(detalle)} timestampFin={fin} />
                    </FilaTiempo>
                    {detalle.timestamp_respuesta && (
                      <FilaTiempo label="Respuesta del residente" tono="al-md-fila-valor--ok">{detalle.timestamp_respuesta}</FilaTiempo>
                    )}
                    {detalle.timestamp_vencimiento && !detalle.timestamp_respuesta && (
                      <FilaTiempo label="Venció sin respuesta" tono="al-md-fila-valor--warn">{detalle.timestamp_vencimiento}</FilaTiempo>
                    )}
                    {detalle.timestamp_cierre && (
                      <FilaTiempo label="Cerrada por administración">{detalle.timestamp_cierre}</FilaTiempo>
                    )}
                  </div>
                </div>

                <div>
                  <p className="al-md-titulo">Canales de notificación</p>
                  <div className="al-md-canales">
                    {!(detalle.canal || []).length && <span className="al-md-sin-canales">Sin canales</span>}
                    {(detalle.canal || []).map((c) => (
                      <div key={c} className="al-md-caja al-md-canal">
                        {CANAL_ICON_IMG[c] && <img src={CANAL_ICON_IMG[c]} alt="" />}
                        <span className="al-md-canal-nombre">{c}</span>
                        <IoIosCheckmarkCircleOutline size={14} className="al-md-check" />
                      </div>
                    ))}
                  </div>
                </div>

                {onResolver && resuelta && (
                  <div>
                    <p className="al-md-titulo">Cierre</p>
                    <p className="al-md-cierre-texto">Resuelta por {detalle.atendido_por?.nombre || "administración"}</p>
                    {detalle.nota_cierre && <p className="al-md-cierre-nota">Nota: {detalle.nota_cierre}</p>}
                  </div>
                )}
              </div>
            </div>

            <div className="al-md-acciones">
              <button type="button" className="al-pildora al-pildora--gris" onClick={onClose}>
                {puedeResolver ? "Cancelar" : "Cerrar"}
              </button>

              {puedeResolver && (
                <div className="al-md-acciones-der">
                  <a href="tel:116" className="al-md-llamar">
                    <button type="button" className="al-pildora al-pildora--rojo">Llamar al 116</button>
                  </a>
                  <button type="button" className="al-pildora al-pildora--morado" onClick={onResolver}>
                    Marcar como resuelta
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {ampliada && frame && (
        <div className="al-md-zoom" onClick={() => setAmpliada(false)}>
          <img src={frame} alt="Frame de la alerta" />
        </div>
      )}
    </>,
    document.body
  );
}

function ModalNota({ rolKey, notaInicial, loading, onConfirm, onClose }) {
  const [nota, setNota] = useState(notaInicial);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key !== "Escape") return;
      e.stopImmediatePropagation();
      if (!loading) onClose();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [onClose, loading]);

  return createPortal(
    <div className={`al-nota-overlay al-rol--${rolKey}`} onClick={(e) => e.stopPropagation()}>
      <div className="al-nota">
        <div className="al-nota-logo">
          <img src={firesyIcon} alt="FireSy" />
        </div>

        <h2 className="al-nota-titulo">Resolver alerta</h2>

        <div className="al-nota-icono">
          <img src={humoIcon} alt="Alerta" />
        </div>

        <p className="al-nota-texto">
          Agrega una nota de cierre (opcional) antes de marcar la alerta como resuelta.
        </p>

        <textarea
          className="al-nota-textarea"
          value={nota}
          onChange={(e) => setNota(e.target.value)}
          rows={3}
          disabled={loading}
          placeholder="Nota de cierre..."
        />

        <div className="al-nota-botones">
          <button
            type="button"
            className="al-nota-btn al-nota-btn--ok"
            onClick={() => onConfirm(nota.trim())}
            disabled={loading}
          >
            {loading ? <div className="al-nota-spinner" /> : "Marcar resuelta"}
          </button>

          <button
            type="button"
            className="al-nota-btn al-nota-btn--cancel"
            onClick={onClose}
            disabled={loading}
          >
            Cancelar
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}

function PanelFiltros({ filtros, setFiltros, mostrarEstado, mostrarLugar, lugares = [], departamentos = [] }) {
  const set = (k) => (e) => {
    const v = e.target.value;
    setFiltros((f) => ({ ...f, [k]: v, ...(k === "lugar" ? { depto: "" } : {}) }));
  };
  const campo = (label, children) => (
    <div className="al-campo">
      <label>{label}</label>
      {children}
    </div>
  );

  return (
    <div className="al-filtros">
      <div className="al-filtros-grid">
        {campo("Buscar", (
          <input className="al-input" placeholder="Residente..." value={filtros.texto} onChange={set("texto")} />
        ))}

        {mostrarLugar && campo("Residencia", (
          <select className="al-input" value={filtros.lugar} onChange={set("lugar")}>
            <option value="">Todas</option>
            {lugares.map((l) => <option key={l} value={l}>{l}</option>)}
          </select>
        ))}

        {campo("Departamento", (
          <select className="al-input" value={filtros.depto} onChange={set("depto")} disabled={departamentos.length === 0}>
            <option value="">
              {departamentos.length > 0
                ? "Todos"
                : (!mostrarLugar || filtros.lugar ? "Sin departamentos" : "Elige una residencia")}
            </option>
            {departamentos.map((n) => <option key={n} value={n}>Dep. {n}</option>)}
          </select>
        ))}

        {campo("Nivel", (
          <select className="al-input" value={filtros.nivel} onChange={set("nivel")}>
            <option value="">Todos los niveles</option>
            <option value="CRITICAL">Crítico</option>
            <option value="HIGH">Alto</option>
            <option value="MEDIUM">Medio</option>
            <option value="LOW">Bajo</option>
          </select>
        ))}

        {campo("Canal", (
          <select className="al-input" value={filtros.canal} onChange={set("canal")}>
            <option value="">Todos los canales</option>
            <option value="WhatsApp">WhatsApp</option>
            <option value="SMS">SMS</option>
            <option value="Telegram">Telegram</option>
          </select>
        ))}

        {mostrarEstado && campo("Estado", (
          <select className="al-input" value={filtros.estado} onChange={set("estado")}>
            <option value="">Todos los estados</option>
            <option value="esperando">Esperando respuesta</option>
            <option value="salvo">Residente a salvo</option>
            <option value="ayuda">Solicitó ayuda</option>
            <option value="vencida">Sin respuesta · requiere atención</option>
            <option value="resuelto">Resuelta</option>
          </select>
        ))}

        {campo("Fecha", <input type="date" className="al-input" value={filtros.fecha} onChange={set("fecha")} />)}

        <div>
          <button className="al-btn-morado al-btn-limpiar" onClick={() => setFiltros(FILTROS_VACIOS)}>
            Limpiar filtros
          </button>
        </div>
      </div>
    </div>
  );
}

function BannerAlertas({ rol, conteo }) {
  return (
    <div className="al-banner">
      <div className="al-banner-bg" />
      <div className="al-banner-grad" />

      <div className="al-banner-main">
        <div className="al-banner-avatar"><img src={totalAlertIcon} alt="" /></div>
        <div className="al-banner-texto">
          <p className="al-banner-title">{rol.titulo}</p>
          <p className="al-banner-sub">{rol.subtitulo}</p>
          <span className="al-banner-badge">{rol.badge}</span>
        </div>
      </div>

      <div className="al-banner-stats">
        <div className="al-banner-stat">
          <div className="al-banner-stat-top">
            <span className="al-banner-num al-banner-num--activas">{conteo.total}</span>
            <MdNotificationsActive size={20} className="al-banner-ico al-banner-ico--activas" />
          </div>
          <p className="al-banner-lbl">Activas</p>
        </div>
        <div className="al-banner-sep" />
        <div className="al-banner-stat">
          <div className="al-banner-stat-top">
            <span className="al-banner-num al-banner-num--criticas">{conteo.criticas}</span>
            <RiFireFill size={20} className="al-banner-ico al-banner-ico--criticas" />
          </div>
          <p className="al-banner-lbl">Críticas</p>
        </div>
      </div>
    </div>
  );
}

function StatsRow({ stats }) {
  const items = [
    { label: "Altas", valor: stats.altas, Icono: RiFireFill, clase: "al-stat-icono--altas" },
    { label: "Medias", valor: stats.medias, Icono: MdWarningAmber, clase: "al-stat-icono--medias" },
    { label: "Notif. enviadas", valor: stats.enviadas, Icono: MdSend, clase: "" },
    { label: "Notif. fallidas", valor: stats.fallidas, Icono: MdSmsFailed, clase: "" },
  ];
  return (
    <div className="al-stats">
      {items.map(({ label, valor, Icono, clase }) => (
        <div key={label} className="al-stat">
          <div>
            <p className="al-stat-label">{label}</p>
            <p className="al-stat-valor">{valor}</p>
          </div>
          <Icono size={24} className={`al-stat-icono ${clase}`} />
        </div>
      ))}
    </div>
  );
}

function Tabs({ tab, setTab, conteoTotal, rol, acciones }) {
  const badge = conteoTotal > 0 && <span className="al-tab-badge">{conteoTotal}</span>;

  return (
    <div className="al-tabs-bar">
      <div className="al-tabs">
        {[["activas", rol.tabActivas], ["historial", rol.tabHistorial]].map(([key, label]) => (
          <button
            key={key}
            onClick={() => setTab(key)}
            className={`al-tab ${tab === key ? "activo" : ""}`}
          >
            {label}{key === "activas" && badge}
          </button>
        ))}
      </div>
      <div className="al-tabs-actions">{acciones}</div>
    </div>
  );
}

function useAlertasPanel(token, notaDefault, esSuperAdmin) {
  const headers = useMemo(
    () => ({ Authorization: `Bearer ${token}`, "ngrok-skip-browser-warning": "true" }),
    [token]
  );

  const [tab, setTab] = useState("activas");
  const [detalle, setDetalle] = useState(null);
  const [filtros, setFiltros] = useState(FILTROS_VACIOS);
  const [filtrosAplicados, setFiltrosAplicados] = useState(FILTROS_VACIOS);
  useEffect(() => {
    const t = setTimeout(() => setFiltrosAplicados(filtros), 350);
    return () => clearTimeout(t);
  }, [filtros]);

  const [opciones, setOpciones] = useState([]);
  useEffect(() => {
    fetch(`${API}/alertas/opciones/filtros`, { headers })
      .then((r) => (r.ok ? r.json() : []))
      .then(setOpciones)
      .catch(() => { });
  }, [headers]);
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
  const [notaAbierta, setNotaAbierta] = useState(false);
  const [resolviendo, setResolviendo] = useState(false);
  const [resueltaOk, setResueltaOk] = useState(false);
  const [errorResolver, setErrorResolver] = useState(false);

  const qs = useCallback((extra) => {
    const p = new URLSearchParams(extra);
    ["texto", "lugar", "depto", "nivel", "canal", "fecha"].forEach((k) => {
      if (filtrosAplicados[k]) p.set(k, filtrosAplicados[k]);
    });
    if (tab === "historial" && filtrosAplicados.estado) p.set("estado_despacho", filtrosAplicados.estado);
    return p.toString();
  }, [filtrosAplicados, tab]);

  const fetchActivas = useCallback(async () => {
    try {
      const res = await fetch(`${API}/alertas/historial?${qs({ page: pageActivas, limit: rowsActivas, estado: "pendiente" })}`, { headers });
      const data = await res.json();
      setActivas(data.data || []);
      setPagesActivas(data.pages || 1);
      setTotalActivas(data.total || 0);
    } catch (e) { console.error(e); }
    finally { setCargandoActivas(false); }
  }, [headers, pageActivas, rowsActivas, qs]);

  const fetchHistorial = useCallback(async () => {
    try {
      const res = await fetch(`${API}/alertas/historial?${qs({ page: pageHist, limit: rowsHist })}`, { headers });
      const data = await res.json();
      setHistorial(data.data || []);
      setPagesHist(data.pages || 1);
      setTotalHist(data.total || 0);
    } catch (e) { console.error(e); }
    finally { setCargandoHistorial(false); }
  }, [headers, pageHist, rowsHist, qs]);

  const tabRef = useRef(tab);
  const liveRef = useRef(liveOn);
  const conteoRef = useRef(0);
  const fetchActivasRef = useRef(fetchActivas);
  useEffect(() => { tabRef.current = tab; }, [tab]);
  useEffect(() => { liveRef.current = liveOn; }, [liveOn]);
  useEffect(() => { fetchActivasRef.current = fetchActivas; }, [fetchActivas]);
  useEffect(() => { setPageActivas(1); setPageHist(1); }, [filtrosAplicados]);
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

  const nombrePorDepto = useMemo(() => {
    const m = new Map();
    [...activas, ...historial].forEach((a) => {
      const n = nombreCompleto(a);
      if (n && a.location_id) m.set(normId(a.location_id), n);
    });
    return m;
  }, [activas, historial]);

  const conNombre = useCallback(
    (lista) => lista.map((a) => ({
      ...a,
      residente: nombreCompleto(a) || nombrePorDepto.get(normId(a.location_id)) || "",
    })),
    [nombrePorDepto]
  );

  const lugares = useMemo(() => opciones.map((o) => o.lugar), [opciones]);

  const departamentos = useMemo(() => {
    const lista = esSuperAdmin
      ? (opciones.find((o) => o.lugar === filtros.lugar)?.departamentos || [])
      : opciones.flatMap((o) => o.departamentos);
    return [...new Set(lista)].sort((a, b) => a.localeCompare(b, "es", { numeric: true }));
  }, [opciones, esSuperAdmin, filtros.lugar]);

  const activasFiltradas = useMemo(() => conNombre(activas), [activas, conNombre]);
  const historialFiltrado = useMemo(() => conNombre(historial), [historial, conNombre]);
  const listaActual = tab === "activas" ? activasFiltradas : historialFiltrado;

  const stats = useMemo(() => ({
    altas: listaActual.filter((a) => a.nivel === "HIGH").length,
    medias: listaActual.filter((a) => a.nivel === "MEDIUM").length,
    enviadas: listaActual.filter((a) => a.enviado).length,
    fallidas: listaActual.filter((a) => !a.enviado).length,
  }), [listaActual]);

  const exportarCSV = () => {
    const cols = ["timestamp", "location_id", "residente", "vivienda", "nivel", "score", "fuego", "humo", "canal", "enviado", "telefono"];
    const valor = (a, c) => {
      if (c === "canal") return (a.canal || []).join("|");
      if (c === "vivienda") return TIPO_VIVIENDA[getTipoVivienda(a)]?.label || "";
      return a[c];
    };
    const filas = listaActual.map((a) => cols.map((c) => csvCelda(valor(a, c))).join(","));
    const blob = new Blob([[cols.join(","), ...filas].join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    Object.assign(document.createElement("a"), { href: url, download: `alertas_${tab}_${Date.now()}.csv` }).click();
    URL.revokeObjectURL(url);
  };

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
    lugares, departamentos,
    activasFiltradas, cargandoActivas, pageActivas, setPageActivas, rowsActivas, setRowsActivas, pagesActivas, totalActivas,
    historialFiltrado, cargandoHistorial, pageHist, setPageHist, rowsHist, setRowsHist, pagesHist, totalHist,
    stats, exportarCSV,
    notaAbierta, resolviendo, resueltaOk, setResueltaOk, errorResolver, setErrorResolver,
    abrirResolver, cerrarNota, confirmarResolver,
  };
}

function AlertasAdmin({ token, rolKey }) {
  const rol = ROLES[rolKey];
  const esSuperAdmin = rolKey === "superadmin";
  const p = useAlertasPanel(token, rol.notaDefault, esSuperAdmin);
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
    <div className={`al-page al-rol--${rolKey}`}>
      <BannerAlertas rol={rol} conteo={p.conteo} />
      <StatsRow stats={p.stats} />
      <Tabs tab={p.tab} setTab={p.setTab} conteoTotal={p.conteo.total} rol={rol} acciones={acciones} />
      <PanelFiltros
        filtros={p.filtros}
        setFiltros={p.setFiltros}
        mostrarEstado={p.tab === "historial"}
        mostrarLugar={esSuperAdmin}
        lugares={p.lugares}
        departamentos={p.departamentos}
      />
      {p.tab === "activas" ? (
        p.cargandoActivas ? <div className="al-spinner-wrap"><div className="al-spinner" /></div>
          : p.activasFiltradas.length === 0 ? <div className="al-vacio">{rol.vacioActivas}</div>
            : (
              <>
                <TablaAlertas alertas={p.activasFiltradas} onVer={p.setDetalle} mostrarResidencia={esSuperAdmin} />
                <Paginador page={p.pageActivas} pages={p.pagesActivas} rowsPerPage={p.rowsActivas}
                  onPageChange={p.setPageActivas}
                  onRowsPerPageChange={(n) => { p.setRowsActivas(n); p.setPageActivas(1); }} />
              </>
            )
      ) : (
        p.cargandoHistorial ? <div className="al-spinner-wrap"><div className="al-spinner" /></div>
          : p.historialFiltrado.length === 0 ? <div className="al-vacio">{rol.vacioHistorial}</div>
            : (
              <>
                <TablaAlertas alertas={p.historialFiltrado} onVer={p.setDetalle} historial mostrarResidencia={esSuperAdmin} />
                <Paginador page={p.pageHist} pages={p.pagesHist} rowsPerPage={p.rowsHist}
                  onPageChange={p.setPageHist}
                  onRowsPerPageChange={(n) => { p.setRowsHist(n); p.setPageHist(1); }} />
              </>
            )
      )}

      {p.detalle && (
        <ModalDetalle
          detalle={p.detalle}
          onClose={() => p.setDetalle(null)}
          onResolver={p.abrirResolver}
          token={token}
          conResidencia={esSuperAdmin}
        />
      )}

      {p.notaAbierta && (
        <ModalNota
          rolKey={rolKey}
          notaInicial={rol.notaDefault}
          loading={p.resolviendo}
          onConfirm={p.confirmarResolver}
          onClose={p.cerrarNota}
        />
      )}

      <ModalMessage
        isOpen={p.resueltaOk}
        onClose={() => p.setResueltaOk(false)}
        title="¡Alerta resuelta!"
        description="La alerta se marcó como resuelta correctamente."
        buttonText="Aceptar"
      />

      <ModalMessage
        isOpen={p.errorResolver}
        onClose={() => p.setErrorResolver(false)}
        title="No se pudo resolver"
        description="Ocurrió un problema al marcar la alerta como resuelta. Inténtalo nuevamente."
        icon={<img src={humoIcon} alt="Error" className="al-modal-error-icono" />}
        buttonText="Aceptar"
      />
    </div>
  );
}

function AlertaCardResidente({ a, info, onVer, onOcultar }) {
  const esCritica = a.nivel === "CRITICAL";
  return (
    <div
      className={`res-hcard${esCritica ? " res-hcard--critica" : ""}`}
      onClick={() => onVer(a)}
    >
      <div className="res-hcard-media">
        <div className="res-hcard-icono">{info.icono}</div>
      </div>

      <div className="res-hcard-body">
        <div className="res-hcard-fila">
          <InsigniaNivel nivel={a.nivel} />
          <span className="res-hcard-tiempo">{timeAgo(a.timestamp)}</span>
        </div>
        <p className="res-hcard-titulo">{info.titulo}</p>
        <p className="res-hcard-desc">{info.desc}</p>
      </div>

      <div className="res-hcard-actions">
        <button
          className="al-btn-morado res-btn-detalles"
          onClick={(e) => { e.stopPropagation(); onVer(a); }}
        >
          <FiEye size={16} /> Ver detalles
        </button>

        <button
          className="res-btn-ocultar"
          onClick={(e) => { e.stopPropagation(); onOcultar(a._id); }}
          title="Ocultar alerta"
          aria-label="Ocultar alerta"
        >
          ✕
        </button>
      </div>
    </div>
  );
}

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
    const circulo = (src) => <img src={src} alt="" className="res-icono-circulo" />;
    const suelto = (src) => <img src={src} alt="" className="res-icono-suelto" />;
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
            <div className="res-critical-icon"><RiFireFill size={29} className="res-critical-fuego" /></div>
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

export default function AlertaPanel() {
  const role = localStorage.getItem("role") || "user";
  const token = localStorage.getItem("access_token");

  useEffect(() => {
    marcarAlertasVistas();
    return () => marcarAlertasVistas();
  }, []);

  let contenido;
  if (role === "user") contenido = <AlertasResidente token={token} />;
  else if (role === "superadmin") contenido = <AlertasAdmin token={token} rolKey="superadmin" />;
  else contenido = <AlertasAdmin token={token} rolKey="adminlocal" />;

  return <div className="al-root">{contenido}</div>;
}