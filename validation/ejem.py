import { useEffect, useState, useMemo } from "react";
import {
    AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip,
    ResponsiveContainer, BarChart, Bar, PieChart, Pie, Cell
} from "recharts";
import "../styles/dashboard.css";
import { RiFireFill } from "react-icons/ri";
import { TbAlarmSmoke } from "react-icons/tb";
import { MdShield } from "react-icons/md";
import homeIcon from "../assets/images/home_icon.png";
import humoIcon from "../assets/images/smoke_white_icon.png";
import gasIcon from "../assets/images/gas_icon.png";
import temperatureIcon from "../assets/images/temperature_icon.png";
import deviceIcon from "../assets/images/device_iot_icon.png";
import sensorActiveIcon from "../assets/images/sensor_actve_icon.png";
import humedadIcon from "../assets/images/humedad_icon.png";
import coIcon from "../assets/images/co_icon_white.png";
import totalIcon from "../assets/images/camera_icon.png";
import fireIcon from "../assets/images/flint_ver4.png";
import alertIcon from "../assets/images/risk_icon.png";
import residenteIcon from "../assets/images/residente_dash.png";
import alertLOGIcon from "../assets/images/alerta_logg.png";
import adminLocalIcon from "../assets/images/admin_local_dash.png";
import superAdminIcon from "../assets/images/super_admin_dash.png";
import { TbWind } from "react-icons/tb";
import { FaFire } from "react-icons/fa";
import { WiThermometer } from "react-icons/wi";
import { BsCloudFog2 } from "react-icons/bs";
import { IoWaterOutline } from "react-icons/io5";
import { useNavigate } from "react-router-dom";
import { GrNext } from "react-icons/gr";

const token = localStorage.getItem("access_token");


const NIVEL_COLOR = {
    CRITICAL: "#ef4444", HIGH: "#f97316", MEDIUM: "#fbbf24",
    LOW: "#16c706", NORMAL: "#08dd08",
};
const NIVEL_BG = {
    CRITICAL: "rgba(239,68,68,0.12)", HIGH: "rgba(249,115,22,0.12)",
    MEDIUM: "rgba(251,191,36,0.12)", LOW: "rgba(13, 65, 32, 0.45)",
    NORMAL: "rgba(74,222,128,0.12)",
};

const apiFetch = (url) =>
    fetch(`${import.meta.env.VITE_API_URL}${url}`, {
        headers: {
            Authorization: `Bearer ${token}`,
            "ngrok-skip-browser-warning": "true"
        }
    }).then(r => r.json());


function IconImg({ src, size = 16, alt = "" }) {
    return <img src={src} alt={alt} style={{ width: size, height: size, objectFit: "contain", display: "inline-block", verticalAlign: "middle" }} />;
}

// ── HERO BANNER reutilizable ──
function HeroBanner({ icon, nombre, subtitulo, badge, metricas, nivelGeneral }) {
    return (
        <div style={{
            position: "relative", borderRadius: 3, overflow: "hidden",
            marginBottom: 20, padding: "22px 32px",
            display: "flex", alignItems: "center", justifyContent: "space-between",
            gap: 20, minHeight: 100,
            border: `1px solid ${NIVEL_COLOR[nivelGeneral] || "#7c3aed"}22`,
        }}>
            {/* fondo blur */}
            <div style={{
                position: "absolute", inset: 0,
                backgroundImage: `url(${icon})`,
                backgroundSize: "cover", backgroundPosition: "center center",
                filter: "blur(18px) brightness(0.28) saturate(1.4)",
                transform: "scale(1.6)", zIndex: 0,
            }} />
            {/* overlay */}
            <div style={{
                position: "absolute", inset: 0,
                background: "linear-gradient(90deg, rgba(165,85,211,0.51) 0%, rgba(29,26,46,0.2) 50%, rgba(41,38,63,0.6) 100%)",
                zIndex: 1,
            }} />
            {/* glow */}
            <div style={{
                position: "absolute", inset: 0, pointerEvents: "none",
                background: `radial-gradient(ellipse at 15% 50%, ${NIVEL_COLOR[nivelGeneral] || "#7c3aed"}22 0%, transparent 55%)`,
                zIndex: 1,
            }} />

            {/* izquierda */}
            <div style={{ display: "flex", alignItems: "center", gap: 19, position: "relative", zIndex: 2 }}>
                <div style={{ width: 102, height: 92, flexShrink: 0 }}>
                    <img src={icon} alt="avatar" style={{ width: "100%", height: "100%", objectFit: "contain" }} />
                </div>
                <div>
                    <p style={{ margin: 0, fontSize: 18, fontWeight: 700, color: "#f1f5f9", lineHeight: 1.2 }}>{nombre}</p>
                    <p style={{ margin: "3px 0 0", fontSize: 14, color: "#9ba5b3", fontWeight: 600 }}>{subtitulo}</p>
                    <span style={{
                        display: "inline-block", marginTop: 6, fontSize: 10, fontWeight: 700,
                        letterSpacing: "0.08em", padding: "2px 10px", borderRadius: 99,
                        background: NIVEL_BG[nivelGeneral] || "rgba(124,58,237,0.15)",
                        color: NIVEL_COLOR[nivelGeneral] || "#a78bfa",
                        border: `1px solid ${NIVEL_COLOR[nivelGeneral] || "#7c3aed"}55`,
                        textTransform: "uppercase",
                    }}>{badge}</span>
                </div>
            </div>

            {/* métricas derecha */}
            <div style={{ display: "flex", alignItems: "center", gap: 28, position: "relative", zIndex: 2 }}>
                {metricas.map((m, i) => (
                    <div key={m.label} style={{ display: "flex", alignItems: "center", gap: 28 }}>
                        <div style={{ textAlign: "center" }}>
                            <div style={{ display: "flex", alignItems: "flex-end", gap: 3, justifyContent: "center" }}>
                                {m.icon && m.icon}
                                <span style={{ fontSize: 28, fontWeight: 800, color: m.color, lineHeight: 1 }}>{m.val}</span>
                                {m.sub && <span style={{ fontSize: 11, color: "#8f9399", marginBottom: 4 }}>{m.sub}</span>}
                            </div>
                            <p style={{ margin: "4px 0 0", fontSize: 12, color: "#bcb9cf", letterSpacing: "0.03em", fontWeight: 900 }}>{m.label}</p>
                        </div>
                        {i < metricas.length - 1 && <div style={{ width: 1, height: 38, background: "#ffffff15" }} />}
                    </div>
                ))}
            </div>
        </div>
    );
}

function ActivityHeatmap({ datos, titulo = "Actividad de eventos" }) {
    const anioActual = new Date().getFullYear();
    const [anio, setAnio] = useState(anioActual);
    const anosDisponibles = useMemo(() => { const arr = []; for (let a = anioActual; a >= anioActual - 4; a--) arr.push(a); return arr; }, [anioActual]);
    const mapaFechas = useMemo(() => { const m = {}; datos.forEach(d => { m[d.fecha] = { total: d.total, nivel: d.nivel }; }); return m; }, [datos]);
    const { columnas, labelMeses } = useMemo(() => {
        const inicioAnio = new Date(anio, 0, 1); const finAnio = new Date(anio, 11, 31);
        const inicio = new Date(inicioAnio); inicio.setDate(inicio.getDate() - inicio.getDay());
        const fin = new Date(finAnio); fin.setDate(fin.getDate() + (6 - fin.getDay()));
        const totalSemanas = Math.ceil((Math.round((fin - inicio) / 86400000) + 1) / 7);
        const cols = [];
        for (let s = 0; s < totalSemanas; s++) {
            const col = [];
            for (let d = 0; d < 7; d++) {
                const fecha = new Date(inicio); fecha.setDate(inicio.getDate() + s * 7 + d);
                const key = fecha.toISOString().split("T")[0];
                col.push({ key, fecha, fueraDeAnio: fecha.getFullYear() !== anio, data: mapaFechas[key] || null });
            }
            cols.push(col);
        }
        const meses = ["Ene", "Feb", "Mar", "Abr", "May", "Jun", "Jul", "Ago", "Sep", "Oct", "Nov", "Dic"];
        const labels = cols.map((col, ci) => {
            const p = col.find(d => !d.fueraDeAnio); if (!p) return "";
            const mes = p.fecha.getMonth();
            const prev = ci > 0 ? cols[ci - 1].find(d => !d.fueraDeAnio) : null;
            return mes !== (prev ? prev.fecha.getMonth() : -1) ? meses[mes] : "";
        });
        return { columnas: cols, labelMeses: labels };
    }, [anio, mapaFechas]);
    const getColor = (data, fueraDeAnio) => {
        if (fueraDeAnio) return "transparent";
        if (!data) return "rgba(255,255,255,0.06)";
        if (data.nivel === "CRITICAL") return "#ef4444";
        if (data.nivel === "HIGH") return "#f97316";
        return "#a78bfa";
    };
    return (
        <div>
            <div className="db-heatmap-header">
                <p className="db-card-titulo" style={{ margin: 0 }}>{titulo} — {anio}</p>
                <select className="db-heatmap-anio-select" value={anio} onChange={e => setAnio(Number(e.target.value))}>
                    {anosDisponibles.map(a => <option key={a} value={a}>{a}</option>)}
                </select>
            </div>
            <div className="db-heatmap">
                <div className="db-heatmap-meses">
                    <div className="db-heatmap-dias-col" />
                    {labelMeses.map((mes, i) => <div key={i} className="db-heatmap-mes-label">{mes}</div>)}
                </div>
                <div className="db-heatmap-body">
                    <div className="db-heatmap-dias-col">
                        {["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"].map((d, i) => <div key={i} className="db-heatmap-dia-label">{d}</div>)}
                    </div>
                    <div className="db-heatmap-grid">
                        {columnas.map((col, ci) => (
                            <div key={ci} className="db-heatmap-col">
                                {col.map((d, di) => <div key={di} className="db-heatmap-cell" style={{ background: getColor(d.data, d.fueraDeAnio) }} title={d.fueraDeAnio ? "" : (d.data ? `${d.key}: ${d.data.total} alertas` : d.key)} />)}
                            </div>
                        ))}
                    </div>
                </div>
                <div className="db-heatmap-legend">
                    <span>Sin eventos</span>
                    <div className="db-heatmap-legend-dots">
                        <span style={{ background: "rgba(255,255,255,0.06)" }} />
                        <span style={{ background: "#a78bfa" }} />
                        <span style={{ background: "#f97316" }} />
                        <span style={{ background: "#ef4444" }} />
                    </div>
                    <span>Crítico</span>
                </div>
            </div>
        </div>
    );
}

function DonutChart({ data, total, label, colors }) {
    return (
        <div className="db-donut-wrap">
            <ResponsiveContainer width="100%" height={160}>
                <PieChart>
                    <Pie data={data} cx="50%" cy="50%" innerRadius={45} outerRadius={65} paddingAngle={2} dataKey="value">
                        {data.map((entry, i) => <Cell key={i} fill={colors[i % colors.length]} />)}
                    </Pie>
                </PieChart>
            </ResponsiveContainer>
            <div className="db-donut-center">
                <span className="db-donut-num">{total}</span>
                <span className="db-donut-label">{label}</span>
            </div>
            <div className="db-donut-leyenda">
                {data.map((d, i) => (
                    <div key={i} className="db-donut-leyenda-item">
                        <span className="db-dot" style={{ background: colors[i] }} />
                        <span>{d.name} {d.value}</span>
                    </div>
                ))}
            </div>
        </div>
    );
}

/* ── RESUMEN DEL RIESGO (dashboard del usuario) ──
   Dona con score/nivel + fase del incendio, tendencia, tiempo estimado
   a flashover y recomendación, con banner de mensaje contextual.
   NOTA: fase / tendencia / t_flashover_min NO vienen hoy de
   /auth/dashboard/stats (ese endpoint solo expone sensores, historial,
   probabilidad_ia y estado_sistema). Esos campos viven en
   detecciones_fusion, que hoy solo se sirve vía /monitoreo/historial/analisis
   y ese endpoint está restringido a superadmin/adminlocal. Mientras no
   se agregue ese campo al backend para el rol "user", se usa un fallback
   razonable derivado de nivelGeneral en vez de mostrar datos rotos. */
const FASE_LABEL = {
    SIN_FUEGO: "Sin fuego", IGNICION: "Ignición", CRECIMIENTO: "Crecimiento",
    ESTABLE: "Desarrollo", DECAY: "Decayendo", FLASHOVER: "Crítico",
};

function GaugeRiesgo({ score, color }) {
    const data = [{ value: score }, { value: 100 - score }];
    return (
        <div style={{ position: "relative", width: 118, height: 118, flexShrink: 0 }}>
            <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                    <Pie data={data} startAngle={90} endAngle={-270} innerRadius={42} outerRadius={56} dataKey="value" stroke="none">
                        <Cell fill={color} />
                        <Cell fill="rgba(255,255,255,0.08)" />
                    </Pie>
                </PieChart>
            </ResponsiveContainer>
            <div style={{
                position: "absolute", inset: 0, display: "flex", flexDirection: "column",
                alignItems: "center", justifyContent: "center",
            }}>
                <span style={{ fontSize: 24, fontWeight: 800, color }}>{score}%</span>
                <span style={{ fontSize: 10, color: "#8f96a3", textAlign: "center" }}>Nivel de<br />riesgo</span>
            </div>
        </div>
    );
}

function ResumenRiesgoCard({ stats, nivelGeneral }) {
    const score = Math.round(stats?.probabilidad_ia ?? 0);
    const color = NIVEL_COLOR[nivelGeneral] || "#22c55e";

    const fase = stats?.fase || (nivelGeneral === "LOW" || nivelGeneral === "NORMAL" ? "SIN_FUEGO" : null);
    const faseLabel = fase ? (FASE_LABEL[fase] || fase) : "Sin datos";

    const tendenciaRaw = stats?.tendencia;
    const haySubida = typeof tendenciaRaw === "number" ? tendenciaRaw > 0 : tendenciaRaw === "up";
    const hayTendencia = tendenciaRaw != null;

    const tiempoFlashover = stats?.t_flashover_min;

    const recomendacion = stats?.recomendacion
        || (nivelGeneral === "CRITICAL" ? "Evacuar ahora"
            : nivelGeneral === "HIGH" ? "Preparar evacuación"
                : nivelGeneral === "MEDIUM" ? "Monitorear de cerca"
                    : "Ninguna, todo en orden");

    const mensaje = nivelGeneral === "CRITICAL"
        ? "El incendio está en fase crítica. Evacúa de inmediato siguiendo el protocolo de tu edificio."
        : nivelGeneral === "HIGH"
            ? `El incendio se encuentra en fase de ${faseLabel.toLowerCase()}. La propagación es acelerada, se recomienda monitoreo constante y preparación de evacuación.`
            : nivelGeneral === "MEDIUM"
                ? "Se detectó actividad inusual en los sensores. Mantente atento a nuevas alertas."
                : "No hay señales de fuego activo. Tu hogar está en condiciones normales.";

    return (
        <div className="db-card" style={{ background: "#202335", borderRadius: 3, padding: "18px 20px" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 14 }}>
                <MdShield size={16} color="#a78bfa" />
                <p style={{ margin: 0, fontSize: 13, fontWeight: 700, color: "#e2e8f0" }}>Resumen del riesgo</p>
            </div>

            <div style={{ display: "flex", gap: 20, alignItems: "center" }}>
                <GaugeRiesgo score={score} color={color} />

                <div style={{ display: "flex", flexDirection: "column", gap: 10, flex: 1, minWidth: 0 }}>
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                        <span style={{ fontSize: 12, color: "#8f96a3", display: "flex", alignItems: "center", gap: 6 }}>
                            <RiFireFill size={13} color="#8f96a3" /> Fase del incendio
                        </span>
                        <span style={{ fontSize: 12, fontWeight: 700, color }}>{faseLabel}</span>
                    </div>

                    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                        <span style={{ fontSize: 12, color: "#8f96a3" }}>Tendencia</span>
                        <span style={{
                            fontSize: 12, fontWeight: 700,
                            color: !hayTendencia ? "#6b7786" : haySubida ? "#ef4444" : "#22c55e",
                        }}>
                            {!hayTendencia ? "Sin datos" : haySubida ? "↑ En aumento" : "↓ Estable / bajando"}
                        </span>
                    </div>

                    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                        <span style={{ fontSize: 12, color: "#8f96a3" }}>Tiempo estimado a flashover</span>
                        <span style={{ fontSize: 12, fontWeight: 700, color: "#e2e8f0" }}>
                            {tiempoFlashover != null ? `~ ${tiempoFlashover} min` : "—"}
                        </span>
                    </div>

                    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                        <span style={{ fontSize: 12, color: "#8f96a3" }}>Recomendación</span>
                        <span style={{
                            fontSize: 12, fontWeight: 700,
                            color: nivelGeneral === "LOW" || nivelGeneral === "NORMAL" ? "#22c55e" : "#fbbf24",
                        }}>
                            {recomendacion}
                        </span>
                    </div>
                </div>
            </div>

            <div style={{
                marginTop: 16, padding: "10px 14px", borderRadius: 8,
                background: "rgba(124,58,237,0.15)", border: "1px solid rgba(124,58,237,0.3)",
                display: "flex", gap: 8, alignItems: "flex-start",
            }}>
                <span style={{ color: "#a78bfa", fontSize: 14, lineHeight: 1 }}>⬇</span>
                <span style={{ fontSize: 12, color: "#d8d3f0", lineHeight: 1.5 }}>{mensaje}</span>
            </div>
        </div>
    );
}

export default function Dashboard() {
    const role = localStorage.getItem("role") || "user";
    const [stats, setStats] = useState(null);
    const [residencias, setResidencias] = useState([]);
    const [alertas, setAlertas] = useState([]);
    const [graficas, setGraficas] = useState(null);
    const [porHora, setPorHora] = useState([]);
    const [dispositivosStats, setDispositivosStats] = useState(null);
    const [heatmapData, setHeatmapData] = useState([]);
    const [cargando, setCargando] = useState(true);
    const navigate = useNavigate();

    useEffect(() => {
        const fetchData = async () => {
            try {
                const promises = [apiFetch("/auth/dashboard/stats")];
                if (role === "superadmin" || role === "adminlocal") {
                    promises.push(apiFetch("/monitoreo/monitor/live"));
                    promises.push(apiFetch("/auth/dashboard/graficas"));
                    promises.push(apiFetch("/monitoreo/alertas/por-hora"));
                    promises.push(apiFetch("/monitoreo/dispositivos/stats"));
                    promises.push(apiFetch("/monitoreo/actividad/heatmap"));
                }
                if (role === "user") {
                    promises.push(apiFetch("/alertas/historial?page=1&limit=5"));
                    promises.push(apiFetch("/monitoreo/actividad/heatmap"));
                }
                const results = await Promise.all(promises);
                setStats(results[0]);
                if (role === "superadmin" || role === "adminlocal") {
                    setResidencias(results[1] || []);
                    setGraficas(results[2] || null);
                    setPorHora(results[3] || []);
                    setDispositivosStats(results[4] || null);
                    setHeatmapData(results[5] || []);
                }
                if (role === "user") {
                    setAlertas(results[1]?.data || []);
                    setHeatmapData(results[2] || []);
                }
            } catch (e) {
                console.error("Error dashboard:", e);
            } finally {
                setCargando(false);
            }
        };
        fetchData();
    }, []);

    const nombre = localStorage.getItem("userName") || "Usuario";
    const userData = JSON.parse(localStorage.getItem("userData") || "{}");
    const vivienda = userData?.vivienda || {};

    if (cargando) return <div className="db-page"><div className="db-spinner-wrap"><div className="db-spinner" /></div></div>;

    const alertasActivas = residencias.filter(r => ["CRITICAL", "HIGH"].includes(r.nivel)).length;
    const totalResidencias = residencias.length || stats?.total_residencias || 0;
    const totalCamaras = residencias.reduce((a, r) => a + (r.camaras?.length || 0), 0) || stats?.total_camaras || 0;
    const camarasOnline = residencias.filter(r => r.camaras?.some(c => c.activa)).length;
    const sensores = stats?.sensores || {};
    const nivelGeneral = stats?.estado_sistema || "NORMAL";
    const fuenteEstado = stats?.fuente_estado || null;
    const nivelCounts = {
        LOW: residencias.filter(r => r.nivel === "LOW").length,
        HIGH: residencias.filter(r => r.nivel === "HIGH").length,
        CRITICAL: residencias.filter(r => r.nivel === "CRITICAL").length,
    };
    const donutRiesgoData = [
        { name: `LOW · ${nivelCounts.LOW}`, value: nivelCounts.LOW || 0 },
        { name: `HIGH · ${nivelCounts.HIGH}`, value: nivelCounts.HIGH || 0 },
        { name: `CRITICAL · ${nivelCounts.CRITICAL}`, value: nivelCounts.CRITICAL || 0 },
    ].filter(d => d.value > 0);
    const totalFuego = residencias.reduce((a, r) => a + (r.fuego || 0), 0);
    const totalHumo = residencias.reduce((a, r) => a + (r.humo || 0), 0);
    const ultimasAlertas = residencias.filter(r => ["CRITICAL", "HIGH", "MEDIUM"].includes(r.nivel)).slice(0, 3);
    const donutDispositivosData = dispositivosStats?.camaras || [];
    const donutDispositivosColors = ["#818cf8", "#f97316", "#02e455", "#fbbf24"];
    const totalEventosUser = alertas.length;
    const fuegoUser = alertas.filter(a => a.tipo === "FIRE").length;
    const humoUser = alertas.filter(a => a.tipo === "SMOKE").length;
    const tooltipStyle = { background: "#0f172a", border: "1px solid #1e293b", borderRadius: 8, fontSize: 11 };

    return (
        <div className="db-page">

            {role === "superadmin" && (
                <>
                    <HeroBanner
                        icon={superAdminIcon}
                        nombre={nombre}
                        subtitulo="Panel de administración global"
                        badge="Super Admin"
                        nivelGeneral={nivelGeneral}
                        metricas={[
                            { label: "Residencias", val: totalResidencias, color: "#c084fc" },
                            { label: "Cámaras online", val: `${camarasOnline}/${totalCamaras}`, color: "#38bdf8" },
                            { label: "Alertas activas", val: alertasActivas, color: alertasActivas > 0 ? "#ef4444" : "#22c55e", icon: alertasActivas > 0 ? <RiFireFill size={15} color="#ef4444" /> : null },
                            { label: "Nivel global", val: nivelGeneral, color: NIVEL_COLOR[nivelGeneral] || "#22c55e" },
                        ]}
                    />

                    {fuenteEstado && (
                        <div style={{
                            display: "flex", alignItems: "center", gap: 6,
                            fontSize: 11, color: fuenteEstado === "fusion_camara_sensor" ? "#4ade80" : "#fbbf24",
                            marginTop: -12, marginBottom: 16, paddingLeft: 4,
                        }}>
                            <span style={{
                                width: 6, height: 6, borderRadius: "50%",
                                background: fuenteEstado === "fusion_camara_sensor" ? "#4ade80" : "#fbbf24",
                            }} />
                            {fuenteEstado === "fusion_camara_sensor"
                                ? "Clasificación: Fusión cámara + sensores"
                                : "Clasificación: Solo sensores (modo respaldo — cámara sin datos recientes)"}
                        </div>
                    )}
                    
                    <div style={{ display: "grid", gridTemplateColumns: "1fr 300px", gap: 16, alignItems: "start" }}>

                        {/* columna principal */}
                        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>

                            {/* Alertas por hora */}
                            <div className="db-card">
                                <p className="db-card-titulo">Alertas por hora - hoy</p>
                                <ResponsiveContainer width="100%" height={180}>
                                    <AreaChart data={porHora} margin={{ top: 5, right: 10, left: -25, bottom: 0 }}>
                                        <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                                        <XAxis dataKey="hora" tick={{ fontSize: 9, fill: "#475569" }} />
                                        <YAxis tick={{ fontSize: 9, fill: "#475569" }} />
                                        <Tooltip contentStyle={tooltipStyle} />
                                        <Area type="monotone" dataKey="alertas" stroke="#818cf8" fill="rgba(129,140,248,0.2)" strokeWidth={2} dot={false} />
                                    </AreaChart>
                                </ResponsiveContainer>
                            </div>

                            {/* Sensores globales */}
                            <div className="db-card">
                                <p className="db-card-titulo">Sensores — último registro global</p>
                                <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                                    {[
                                        { label: "Humo", val: sensores.humo || 0, max: 900, color: "#c1c2c1", icon: <TbWind size={26} color="#c1c2c1" />, iconBg: "rgba(193,194,193,0.1)" },
                                        { label: "Gas", val: sensores.gas || 0, max: 800, color: "#05a3ec", icon: <FaFire size={24} color="#05a3ec" />, iconBg: "rgba(5,163,236,0.1)" },
                                        { label: "Temp.", val: sensores.temperatura || 0, max: 100, color: "#ff0195", icon: <WiThermometer size={32} color="#ff0195" />, iconBg: "rgba(255,1,149,0.1)", unidad: "°C" },
                                        { label: "CO", val: sensores.co || 0, max: 200, color: "#ab61ff", icon: <BsCloudFog2 size={24} color="#ab61ff" />, iconBg: "rgba(171,97,255,0.1)" },
                                    ].map(s => (
                                        <div key={s.label} style={{
                                            flex: "1 1 100px", minWidth: 90, background: "#3f4668",
                                            borderRadius: 3, padding: "16px 12px",
                                            display: "flex", flexDirection: "column", alignItems: "center", gap: 8,
                                        }}>
                                            <div style={{ width: 52, height: 52, borderRadius: "50%", background: s.iconBg, display: "flex", alignItems: "center", justifyContent: "center" }}>
                                                {s.icon}
                                            </div>
                                            <span style={{ fontSize: 11, fontWeight: 600, color: "#6b7786", textTransform: "uppercase", letterSpacing: "0.08em" }}>{s.label}</span>
                                            <div style={{ width: "100%", height: 3, background: "rgba(216,186,186,0.19)", borderRadius: 2, overflow: "hidden" }}>
                                                <div style={{ height: "100%", width: `${Math.min((s.val / s.max) * 100, 100)}%`, background: s.color, borderRadius: 2, transition: "width 0.4s" }} />
                                            </div>
                                            <span style={{ fontSize: 20, fontWeight: 700, color: s.color }}>{s.val}{s.unidad || ""}</span>
                                        </div>
                                    ))}
                                </div>
                            </div>

                            {/* Gráficas */}
                            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
                                <div className="db-card">
                                    <p className="db-card-titulo">Incendios vs falsos positivos</p>
                                    <ResponsiveContainer width="100%" height={150}>
                                        <AreaChart data={graficas?.incendios_vs_falsos || []} margin={{ top: 5, right: 10, left: -20, bottom: 0 }}>
                                            <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                                            <XAxis dataKey="mes" tick={{ fontSize: 10, fill: "#475569" }} />
                                            <YAxis tick={{ fontSize: 10, fill: "#475569" }} />
                                            <Tooltip contentStyle={tooltipStyle} />
                                            <Area type="monotone" dataKey="incendios" stroke="#ef4444" fill="rgba(239,68,68,0.15)" strokeWidth={2} />
                                            <Area type="monotone" dataKey="falsos_positivos" stroke="#a78bfa" fill="rgba(167,139,250,0.15)" strokeWidth={2} />
                                        </AreaChart>
                                    </ResponsiveContainer>
                                    <div className="db-grafica-leyenda">
                                        <span><span className="db-dot" style={{ background: "#ef4444" }} /> Incendios</span>
                                        <span><span className="db-dot" style={{ background: "#a78bfa" }} /> Falsos positivos</span>
                                    </div>
                                </div>
                                <div className="db-card">
                                    <p className="db-card-titulo">Frecuencia semanal</p>
                                    <ResponsiveContainer width="100%" height={150}>
                                        <BarChart data={graficas?.alertas_semanales || []} margin={{ top: 5, right: 10, left: -20, bottom: 0 }}>
                                            <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                                            <XAxis dataKey="dia" tick={{ fontSize: 10, fill: "#475569" }} />
                                            <YAxis tick={{ fontSize: 10, fill: "#475569" }} />
                                            <Tooltip contentStyle={tooltipStyle} />
                                            <Bar dataKey="total" fill="#818cf8" radius={[4, 4, 0, 0]} />
                                        </BarChart>
                                    </ResponsiveContainer>
                                </div>
                            </div>

                            {/* Heatmap */}
                            <div className="db-card">
                                <ActivityHeatmap datos={heatmapData} titulo="Actividad de eventos" />
                            </div>

                            {/* Estado de residencias */}
                            <div className="db-card">
                                <p className="db-card-titulo">Estado de residencias</p>
                                <div className="db-residencias-grid">
                                    {residencias.map(r => (
                                        <div key={r.user_id} className="db-residencia-card" style={{ borderColor: `${NIVEL_COLOR[r.nivel]}44` }}>
                                            <div className="db-res-top">
                                                <span className="db-res-nombre">{r.location_id}</span>
                                                <span className="db-res-dot" style={{ background: NIVEL_COLOR[r.nivel] }} />
                                            </div>
                                            <p className="db-res-residente">{r.residente}</p>
                                            <p className="db-res-sub">Score: {r.score?.toFixed(1)} · {r.nivel}</p>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        </div>

                        {/* sidebar */}
                        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>

                            {/* Riesgo global donut */}
                            <div className="db-card" style={{ background: "#202335", borderRadius: 3, padding: "16px 18px" }}>
                                <p style={{ margin: "0 0 12px", fontSize: 12, fontWeight: 600, color: "#ced4dd" }}>Riesgo global</p>
                                <DonutChart
                                    data={donutRiesgoData.length > 0 ? donutRiesgoData : [{ name: "Sin datos", value: 1 }]}
                                    total={totalResidencias} label="residencias"
                                    colors={["#08b4ca", "#f36a07", "#f71c1c"]}
                                />
                            </div>

                            {/* Tipo de eventos */}
                            <div className="db-card" style={{ background: "#202335", borderRadius: 3, padding: "16px 18px" }}>
                                <p style={{ margin: "0 0 12px", fontSize: 12, fontWeight: 600, color: "#ced4dd" }}>Tipo de eventos</p>
                                <div className="db-eventos-lista">
                                    {[
                                        { label: "Fuego", val: totalFuego, total: totalFuego + totalHumo, color: "#ef4444", icon: <RiFireFill size={14} color="#ef4444" /> },
                                        { label: "Humo", val: totalHumo, total: totalFuego + totalHumo, color: "#8d8d8d", icon: <TbAlarmSmoke size={14} color="#8d8d8d" /> },
                                    ].map(e => (
                                        <div key={e.label} className="db-evento-row">
                                            <span className="db-evento-label" style={{ display: "inline-flex", alignItems: "center", gap: 5 }}>{e.icon} {e.label}</span>
                                            <div className="db-barra-track db-barra-track--sm">
                                                <div className="db-barra-fill" style={{ width: `${Math.min((e.val / Math.max(e.total, 1)) * 100, 100)}%`, background: e.color }} />
                                            </div>
                                            <span className="db-evento-val" style={{ color: e.color }}>{e.val}</span>
                                        </div>
                                    ))}
                                </div>
                            </div>

                            {/* Alertas activas ahora */}
                            <div className="db-card" style={{ background: "#202335", borderRadius: 3, padding: "16px 18px" }}>
                                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 12 }}>
                                    <p style={{ margin: 0, fontSize: 12, fontWeight: 600, color: "#ced4dd" }}>Alertas activas ahora</p>
                                    <button onClick={() => navigate("/monitoreo")}
                                        onMouseEnter={e => e.currentTarget.style.color = "#a855f7"}
                                        onMouseLeave={e => e.currentTarget.style.color = "#4b5563"}
                                        style={{ background: "transparent", border: "none", color: "#768294", cursor: "pointer", fontSize: 11, display: "flex", alignItems: "center", gap: 4, padding: 0 }}>
                                        Ver todas <GrNext />
                                    </button>
                                </div>
                                <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                                    {residencias.filter(r => ["CRITICAL", "HIGH"].includes(r.nivel)).slice(0, 5).map((r, i) => (
                                        <div key={i} onClick={() => navigate("/monitoreo")}
                                            style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "8px 10px", borderRadius: 6, background: "rgba(255,255,255,0.03)", border: "1px solid #1e293b", cursor: "pointer" }}
                                            onMouseEnter={e => e.currentTarget.style.background = "rgba(255,255,255,0.06)"}
                                            onMouseLeave={e => e.currentTarget.style.background = "rgba(255,255,255,0.03)"}>
                                            <div>
                                                <p style={{ margin: 0, fontSize: 12, fontWeight: 600, color: "#e2e8f0" }}>{r.residente || r.location_id}</p>
                                                <p style={{ margin: "2px 0 0", fontSize: 10, color: "#475569" }}>{r.ultima_conexion || "—"} · Score {r.score}</p>
                                            </div>
                                            <span style={{ fontSize: 9, fontWeight: 700, padding: "2px 7px", borderRadius: 99, color: NIVEL_COLOR[r.nivel], background: NIVEL_BG[r.nivel], border: `1px solid ${NIVEL_COLOR[r.nivel]}33` }}>{r.nivel}</span>
                                        </div>
                                    ))}
                                    {residencias.filter(r => ["CRITICAL", "HIGH"].includes(r.nivel)).length === 0 && (
                                        <p style={{ fontSize: 12, color: "#334155", textAlign: "center", padding: "16px 0" }}>Sin alertas activas</p>
                                    )}
                                </div>
                            </div>
                        </div>
                    </div>
                </>
            )}

            {role === "adminlocal" && (
                <>
                    <HeroBanner
                        icon={adminLocalIcon}
                        nombre={nombre}
                        subtitulo={`Edificio · ${vivienda.location_id || "—"}`}
                        badge="Admin Local"
                        nivelGeneral={nivelGeneral}
                        metricas={[
                            { label: "Residentes", val: stats?.total_residencias ?? totalResidencias, color: "#c084fc" },
                            { label: "Cámaras", val: `${camarasOnline}/${totalCamaras}`, color: "#38bdf8" },
                            { label: "Alertas activas", val: alertasActivas, color: alertasActivas > 0 ? "#ef4444" : "#22c55e" },
                            { label: "Nivel zona", val: nivelGeneral, color: NIVEL_COLOR[nivelGeneral] || "#22c55e" },
                        ]}
                    />

                    <div style={{ display: "grid", gridTemplateColumns: "1fr 300px", gap: 16, alignItems: "start" }}>

                        {/* columna principal */}
                        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>

                            {/* Sensores promedio del complejo */}
                            <div className="db-card">
                                <p className="db-card-titulo">Sensores — promedio del complejo</p>
                                <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                                    {[
                                        { label: "Humo", val: sensores.humo || 0, max: 900, color: "#c1c2c1", icon: <TbWind size={26} color="#c1c2c1" />, iconBg: "rgba(193,194,193,0.1)" },
                                        { label: "Gas", val: sensores.gas || 0, max: 800, color: "#05a3ec", icon: <FaFire size={24} color="#05a3ec" />, iconBg: "rgba(5,163,236,0.1)" },
                                        { label: "Temp.", val: sensores.temperatura || 0, max: 100, color: "#ff0195", icon: <WiThermometer size={32} color="#ff0195" />, iconBg: "rgba(255,1,149,0.1)", unidad: "°C" },
                                        { label: "CO", val: sensores.co || 0, max: 200, color: "#ab61ff", icon: <BsCloudFog2 size={24} color="#ab61ff" />, iconBg: "rgba(171,97,255,0.1)" },
                                    ].map(s => (
                                        <div key={s.label} style={{
                                            flex: "1 1 100px", minWidth: 90, background: "#24283d",
                                            borderRadius: 3, padding: "16px 12px",
                                            display: "flex", flexDirection: "column", alignItems: "center", gap: 8,
                                        }}>
                                            <div style={{ width: 52, height: 52, borderRadius: "50%", background: s.iconBg, display: "flex", alignItems: "center", justifyContent: "center" }}>
                                                {s.icon}
                                            </div>
                                            <span style={{ fontSize: 11, fontWeight: 600, color: "#6b7786", textTransform: "uppercase", letterSpacing: "0.08em" }}>{s.label}</span>
                                            <div style={{ width: "100%", height: 3, background: "rgba(216,186,186,0.19)", borderRadius: 2, overflow: "hidden" }}>
                                                <div style={{ height: "100%", width: `${Math.min((s.val / s.max) * 100, 100)}%`, background: s.color, borderRadius: 2, transition: "width 0.4s" }} />
                                            </div>
                                            <span style={{ fontSize: 20, fontWeight: 700, color: s.color }}>{s.val}{s.unidad || ""}</span>
                                        </div>
                                    ))}
                                </div>
                            </div>

                            {/* Historial sensores */}
                            <div className="db-card">
                                <p className="db-card-titulo">Historial de sensores — mi zona</p>
                                <ResponsiveContainer width="100%" height={210}>
                                    <AreaChart data={stats?.historial || []} margin={{ top: 5, right: 10, left: -20, bottom: 0 }}>
                                        <CartesianGrid strokeDasharray="3 3" stroke="#283242" />
                                        <XAxis dataKey="fecha"
                                            tickFormatter={val => { if (!val) return ""; const p = val.split(":"); return `${p[0]}:${p[1]}`; }}
                                            interval={Math.floor((stats?.historial?.length || 1) / 6)}
                                            tick={{ fontSize: 10, fill: "#505968" }} axisLine={{ stroke: "#929292" }} tickLine={false} />
                                        <YAxis tick={{ fontSize: 10, fill: "#5f7088" }} axisLine={false} tickLine={false} />
                                        <Tooltip contentStyle={tooltipStyle} />
                                        <Area type="monotone" dataKey="humo" stroke="#929191" fill="rgba(143,137,132,0.15)" strokeWidth={2} />
                                        <Area type="monotone" dataKey="gas" stroke="#3587ca" fill="rgba(36,172,251,0.1)" strokeWidth={2} />
                                        <Area type="monotone" dataKey="temperatura" stroke="#a61ab3" fill="rgba(225,68,239,0.1)" strokeWidth={2} />
                                    </AreaChart>
                                </ResponsiveContainer>
                                <div className="db-grafica-leyenda">
                                    <span><span style={{ width: 20, height: 2, background: "#c1c2c1", borderRadius: 1, display: "inline-block", marginRight: 5 }} />Humo</span>
                                    <span><span style={{ width: 20, height: 2, background: "#05a3ec", borderRadius: 1, display: "inline-block", marginRight: 5 }} />Gas</span>
                                    <span><span style={{ width: 20, height: 2, background: "#ff0195", borderRadius: 1, display: "inline-block", marginRight: 5 }} />Temperatura</span>
                                </div>
                            </div>

                            {/* Heatmap */}
                            <div className="db-card">
                                <ActivityHeatmap datos={heatmapData} titulo="Actividad de eventos — mi zona" />
                            </div>

                            {/* Estado de departamentos */}
                            <div className="db-card">
                                <p className="db-card-titulo">Estado de residencias — mi edificio</p>
                                <div className="db-residencias-grid">
                                    {residencias.map(r => (
                                        <div key={r.user_id} className="db-residencia-card" style={{ borderColor: `${NIVEL_COLOR[r.nivel]}44` }}>
                                            <div className="db-res-top">
                                                <span className="db-res-nombre">Dpto. {r.location_id?.split("-").at(-1)}</span>
                                                <span className="db-res-dot" style={{ background: NIVEL_COLOR[r.nivel] }} />
                                            </div>
                                            <p className="db-res-residente">{r.residente}</p>
                                            <p className="db-res-sub">Score: {r.score?.toFixed(1)} · {r.nivel}</p>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        </div>

                        {/* sidebar */}
                        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>

                            {/* Semáforo zona */}
                            <div className="db-card" style={{ display: "flex", alignItems: "center", gap: 16, background: NIVEL_BG[nivelGeneral], border: `3px solid ${NIVEL_COLOR[nivelGeneral]}33`, borderRadius: 3, padding: "16px 18px" }}>
                                <div style={{ width: 48, height: 48, borderRadius: "50%", background: "#585d6357", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                                    {alertasActivas > 0 ? <RiFireFill size={22} color={NIVEL_COLOR[nivelGeneral]} /> : <MdShield size={22} color={NIVEL_COLOR[nivelGeneral]} />}
                                </div>
                                <div>
                                    <p style={{ margin: 0, fontSize: 14, fontWeight: 700, color: NIVEL_COLOR[nivelGeneral] }}>
                                        {alertasActivas > 0 ? `${alertasActivas} alerta${alertasActivas > 1 ? "s" : ""} activa${alertasActivas > 1 ? "s" : ""}` : "Edificio seguro"}
                                    </p>
                                    <p style={{ margin: "4px 0 0", fontSize: 11, color: "#94a3b8" }}>
                                        {alertasActivas > 0 ? "Revisa las residencias en alerta." : "No se detectaron amenazas."}
                                    </p>
                                </div>
                            </div>

                            {/* Alertas activas */}
                            <div className="db-card" style={{ background: "#202335", borderRadius: 3, padding: "16px 18px" }}>
                                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 12 }}>
                                    <p style={{ margin: 0, fontSize: 12, fontWeight: 600, color: "#ced4dd" }}>Alertas activas</p>
                                    <button onClick={() => navigate("/monitoreo")}
                                        onMouseEnter={e => e.currentTarget.style.color = "#a855f7"}
                                        onMouseLeave={e => e.currentTarget.style.color = "#4b5563"}
                                        style={{ background: "transparent", border: "none", color: "#768294", cursor: "pointer", fontSize: 11, display: "flex", alignItems: "center", gap: 4, padding: 0 }}>
                                        Ver <GrNext />
                                    </button>
                                </div>
                                <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                                    {residencias.filter(r => ["CRITICAL", "HIGH", "MEDIUM"].includes(r.nivel)).slice(0, 5).map((r, i) => (
                                        <div key={i} onClick={() => navigate("/monitoreo")}
                                            style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "8px 10px", borderRadius: 6, background: "rgba(255,255,255,0.03)", border: "1px solid #1e293b", cursor: "pointer" }}
                                            onMouseEnter={e => e.currentTarget.style.background = "rgba(255,255,255,0.06)"}
                                            onMouseLeave={e => e.currentTarget.style.background = "rgba(255,255,255,0.03)"}>
                                            <div>
                                                <p style={{ margin: 0, fontSize: 12, fontWeight: 600, color: "#e2e8f0" }}>{r.residente || r.location_id}</p>
                                                <p style={{ margin: "2px 0 0", fontSize: 10, color: "#475569" }}>{r.ultima_conexion || "—"} · Score {r.score}</p>
                                            </div>
                                            <span style={{ fontSize: 9, fontWeight: 700, padding: "2px 7px", borderRadius: 99, color: NIVEL_COLOR[r.nivel], background: NIVEL_BG[r.nivel], border: `1px solid ${NIVEL_COLOR[r.nivel]}33` }}>{r.nivel}</span>
                                        </div>
                                    ))}
                                    {residencias.filter(r => ["CRITICAL", "HIGH", "MEDIUM"].includes(r.nivel)).length === 0 && (
                                        <p style={{ fontSize: 12, color: "#334155", textAlign: "center", padding: "16px 0" }}>Sin alertas activas</p>
                                    )}
                                </div>
                            </div>

                            {/* Gráfica semanal */}
                            <div className="db-card" style={{ background: "#202335", borderRadius: 3, padding: "16px 18px" }}>
                                <p style={{ margin: "0 0 12px", fontSize: 12, fontWeight: 600, color: "#ced4dd" }}>Actividad semanal</p>
                                <ResponsiveContainer width="100%" height={110}>
                                    <BarChart data={graficas?.alertas_semanales || []} margin={{ top: 5, right: 5, left: -25, bottom: 0 }}>
                                        <XAxis dataKey="dia" tick={{ fontSize: 9, fill: "#475569" }} />
                                        <Tooltip contentStyle={tooltipStyle} />
                                        <Bar dataKey="total" fill="#9400f7" radius={[4, 4, 0, 0]} />
                                    </BarChart>
                                </ResponsiveContainer>
                            </div>
                        </div>
                    </div>
                </>
            )}

            {role === "user" && (
                <>
                    <HeroBanner
                        icon={residenteIcon}
                        nombre={nombre}
                        subtitulo={`${vivienda.direccion || "—"}${vivienda.numero_residencia ? ` · ${vivienda.numero_residencia}` : ""}`}
                        badge={nivelGeneral === "NORMAL" || nivelGeneral === "LOW" ? "Sin riesgo" : nivelGeneral}
                        nivelGeneral={nivelGeneral}
                        metricas={[
                            { label: "Score riesgo", val: stats?.probabilidad_ia?.toFixed(0) || 0, sub: "/100", color: NIVEL_COLOR[nivelGeneral] || "#22c55e" },
                            { label: "Fuego", val: fuegoUser, icon: <RiFireFill size={19} color="#ef4444" />, color: "#c55f5f" },
                            { label: "Humo", val: humoUser, icon: <TbAlarmSmoke size={19} color="#94a3b8" />, color: "#94a3b8" },
                            { label: "Total alertas", val: totalEventosUser, color: "#c084fc" },
                        ]}
                    />

                    <div style={{ display: "grid", gridTemplateColumns: "1fr 280px", gap: 16, alignItems: "start" }}>

                        {/* columna principal */}
                        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>

                            {/* semáforo */}
                            <div className="db-card" style={{ display: "flex", alignItems: "center", gap: 20, background: NIVEL_BG[nivelGeneral], border: `2px solid ${NIVEL_COLOR[nivelGeneral]}33` }}>
                                <div style={{ width: 56, height: 56, borderRadius: "50%", background: "#585d6357", border: `none`, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                                    {nivelGeneral === "CRITICAL" || nivelGeneral === "HIGH"
                                        ? <RiFireFill size={26} color={NIVEL_COLOR[nivelGeneral]} />
                                        : <MdShield size={26} color={NIVEL_COLOR[nivelGeneral]} />}
                                </div>
                                <div>
                                    <p style={{ margin: 0, fontSize: 16, fontWeight: 700, color: NIVEL_COLOR[nivelGeneral] }}>
                                        {nivelGeneral === "CRITICAL" ? "¡Alerta crítica activa!" : nivelGeneral === "HIGH" ? "Alerta de alto riesgo" : nivelGeneral === "MEDIUM" ? "Riesgo moderado" : "Tu hogar está seguro"}
                                    </p>
                                    <p style={{ margin: "4px 0 0", fontSize: 12, color: "#94a3b8" }}>
                                        {nivelGeneral === "CRITICAL" || nivelGeneral === "HIGH" ? "Se detectó actividad peligrosa. Revisa tus cámaras." : "No se detectaron amenazas en este momento."}
                                    </p>
                                </div>

                            </div>

                            {/* sensores */}
                            <div className="db-card">
                                <p className="db-card-titulo">Mis sensores ahora</p>
                                <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                                    {[
                                        { label: "Humo", val: sensores.humo || 0, max: 900, color: "#c1c2c1", icon: <TbWind size={26} color="#c1c2c1" />, iconBg: "rgba(193,194,193,0.1)" },
                                        { label: "Gas", val: sensores.gas || 0, max: 800, color: "#05a3ec", icon: <FaFire size={24} color="#05a3ec" />, iconBg: "rgba(5,163,236,0.1)" },
                                        { label: "Temp.", val: sensores.temperatura || 0, max: 100, color: "#ff0195", icon: <WiThermometer size={32} color="#ff0195" />, iconBg: "rgba(255,1,149,0.1)", unidad: "°C" },
                                        { label: "CO", val: sensores.co || 0, max: 200, color: "#ab61ff", icon: <BsCloudFog2 size={24} color="#ab61ff" />, iconBg: "rgba(171,97,255,0.1)" },
                                        { label: "Humedad", val: sensores.humedad || 0, max: 100, color: "#aef838", icon: <IoWaterOutline size={26} color="#aef838" />, iconBg: "rgba(174,248,56,0.15)", unidad: "%" },
                                    ].map(s => (
                                        <div key={s.label} style={{
                                            flex: "1 1 100px", minWidth: 90,
                                            background: "#1d2133",
                                            borderRadius: 3,
                                            padding: "16px 12px",
                                            display: "flex", flexDirection: "column", alignItems: "center", gap: 8,
                                            border: "1px solid rgba(255, 255, 255, 0)"
                                        }}>
                                            {/* ícono con fondo circular del color del sensor */}
                                            <div style={{
                                                width: 52, height: 52, borderRadius: "50%",
                                                background: s.iconBg,
                                                display: "flex", alignItems: "center", justifyContent: "center"
                                            }}>
                                                {s.icon}
                                            </div>

                                            {/* label */}
                                            <span style={{
                                                fontSize: 11, fontWeight: 600, color: "#6b7786",
                                                textTransform: "uppercase", letterSpacing: "0.08em"
                                            }}>{s.label}</span>

                                            {/* barra */}
                                            <div style={{
                                                width: "100%", height: 3,
                                                background: "rgba(216, 186, 186, 0.19)",
                                                borderRadius: 2, overflow: "hidden"
                                            }}>
                                                <div style={{
                                                    height: "100%",
                                                    width: `${Math.min((s.val / s.max) * 100, 100)}%`,
                                                    background: s.color, borderRadius: 2,
                                                    transition: "width 0.4s"
                                                }} />
                                            </div>

                                            {/* valor */}
                                            <span style={{
                                                fontSize: 20, fontWeight: 700, color: s.color,
                                                letterSpacing: "-0.02em"
                                            }}>
                                                {s.val}{s.unidad || ""}
                                            </span>
                                        </div>
                                    ))}
                                </div>
                            </div>

                            {/* historial */}
                            <div className="db-card">
                                <p className="db-card-titulo">Historial de sensores</p>
                                <ResponsiveContainer width="100%" height={210}>
                                    <AreaChart data={stats?.historial || []} margin={{ top: 5, right: 10, left: -20, bottom: 0 }}>
                                        <CartesianGrid strokeDasharray="3 3" stroke="#283242" />
                                        <XAxis
                                            dataKey="fecha"
                                            tickFormatter={(val) => {
                                                if (!val) return "";
                                                const partes = val.split(":");
                                                return `${partes[0]}:${partes[1]}`; // "09:16:25" → "09:16"
                                            }}
                                            interval={Math.floor((stats?.historial?.length || 1) / 6)}
                                            tick={{ fontSize: 10, fill: "#505968" }}
                                            axisLine={{ stroke: "#929292" }}
                                            tickLine={false}
                                        />
                                        <YAxis
                                            tick={{ fontSize: 10, fill: "#5f7088" }}
                                            axisLine={false}
                                            tickLine={false}
                                            label={{
                                                value: "ppm / °C",
                                                angle: -90,
                                                position: "insideLeft",
                                                offset: 10,
                                                style: { fontSize: 10, fill: "#596272", fontFamily: "'IBM Plex Mono', monospace" }
                                            }}
                                        />
                                        <Tooltip contentStyle={tooltipStyle} />
                                        <Area type="monotone" dataKey="humo" stroke="#929191" fill="rgba(143,137,132,0.15)" strokeWidth={2} />
                                        <Area type="monotone" dataKey="gas" stroke="#3587ca" fill="rgba(36,172,251,0.1)" strokeWidth={2} />
                                        <Area type="monotone" dataKey="temperatura" stroke="#a61ab3" fill="rgba(225,68,239,0.1)" strokeWidth={2} />
                                    </AreaChart>
                                </ResponsiveContainer>
                                <div className="db-grafica-leyenda">
                                    {[
                                        { label: "Humo", color: "#c1c2c1", key: "humo" },
                                        { label: "Gas", color: "#05a3ec", key: "gas" },
                                        { label: "Temperatura", color: "#ff0195", key: "temperatura" },
                                        { label: "CO", color: "#ab61ff", key: "co" },
                                        { label: "Humedad", color: "#aef838", key: "humedad" },
                                    ]
                                        .filter(s => stats?.historial?.[0]?.[s.key] !== undefined)
                                        .map(({ label, color }) => (
                                            <span key={label}>
                                                <span style={{ width: 20, height: 2, background: color, borderRadius: 1, display: "inline-block", marginRight: 5 }} />
                                                {label}
                                            </span>
                                        ))}
                                </div>
                            </div>

                            <ResumenRiesgoCard stats={stats} nivelGeneral={nivelGeneral} />
                        </div>

                        {/* sidebar */}
                        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>

                            <div className="db-card" style={{
                                background: "#202335",
                                border: "1px solid #22242c00",
                                borderRadius: 3,
                                padding: "16px 18px",
                            }}>
                                <p style={{
                                    margin: "0 0 12px", fontSize: 12, fontWeight: 1000,
                                    color: "#b3bcc7", letterSpacing: "0.02em"
                                }}>
                                    Racha sin alertas
                                </p>

                                <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                                    <div style={{
                                        width: 42, height: 42, borderRadius: "50%",
                                        background: "rgba(51, 49, 82, 0.99)",
                                        border: "1px solid rgba(249, 116, 22, 0)",
                                        display: "flex", alignItems: "center", justifyContent: "center",
                                        flexShrink: 0
                                    }}>
                                        <img src={fireIcon} style={{ width: 30, height: 30, objectFit: "contain" }} />
                                    </div>
                                    <div>
                                        <span style={{
                                            fontSize: 28, fontWeight: 800, color: "#f1f5f9", letterSpacing: "0.02em"
                                        }}>
                                            {stats?.racha_semanas ?? 0}
                                            <span style={{ fontSize: 18, fontWeight: 1000, color: "#ffffff", marginLeft: 6 }}>
                                                semanas
                                            </span>
                                        </span>
                                    </div>
                                </div>

                                <div style={{
                                    marginTop: 12, paddingTop: 10,
                                    borderTop: "1px solid #22242c",
                                    display: "flex", alignItems: "center", gap: 6
                                }}>
                                    <span style={{ fontSize: 11, color: "#c2c4c7" }}>↗</span>
                                    <span style={{ fontSize: 11, color: "#6c788a" }}>
                                        Mejor racha: <span style={{ color: "#8c9ab4" }}>{stats?.mejor_racha ?? 0} semanas</span>
                                    </span>
                                </div>
                            </div>

                            <div className="db-card" style={{
                                gap: "10px 8px", background: "#202335",
                                border: "1px solid #22242c00", borderRadius: 3, padding: "16px 18px",
                            }}>
                                <p style={{ margin: "0 0 12px", fontSize: 12, fontWeight: 600, color: "#c0c6cf", letterSpacing: "0.02em" }}>Mi vivienda</p>
                                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr" }}>
                                    {[
                                        { label: "Registrado", val: userData?.fecha_registro ? new Date(userData.fecha_registro).toLocaleDateString("es-PE", { month: "short", year: "numeric" }) : "—" },
                                        { label: "Torre / Bloque", val: vivienda.location_id?.split("-")[2] || "—" },
                                        { label: "Cámaras", val: stats?.total_camaras ?? 0 },
                                        { label: "Sensores", val: stats?.total_sensores ?? 0 },
                                    ].map(({ label, val }) => (
                                        <div key={label}>
                                            <p style={{ margin: 0, fontSize: 11, color: "#707c8f", letterSpacing: "0.02em", fontWidth: "1000" }}>{label}</p>
                                            <p style={{ margin: "2px 0 0", fontSize: 14, fontWeight: 700, color: "#e2e8f0" }}>{val}</p>
                                        </div>
                                    ))}
                                </div>
                            </div>

                            <div className="db-card" style={{
                                background: "#202335", borderRadius: 3, padding: "18px 20px",
                            }}>
                                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 14 }}>
                                    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                                        <img src={alertLOGIcon} alt="" style={{ width: 16, height: 16, objectFit: "contain" }} />
                                        <p style={{ margin: 0, fontSize: 13, fontWeight: 700, color: "#e2e8f0" }}>Últimas alertas</p>
                                    </div>
                                    <button
                                        onClick={() => navigate("/alertas")}
                                        onMouseEnter={e => { e.currentTarget.style.color = "#a855f7"; }}
                                        onMouseLeave={e => { e.currentTarget.style.color = "#4b5563"; }}
                                        style={{
                                            background: "transparent", border: "none",
                                            color: "#768294", cursor: "pointer",
                                            fontSize: 11, display: "flex", alignItems: "center", gap: 4,
                                            transition: "color 0.15s", padding: 0
                                        }}
                                    >
                                        Ver todas <GrNext />
                                    </button>
                                </div>
                                <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                                    {alertas.slice(0, 5).map((a, i) => {
                                        const esFuego = a.fuego > 0;
                                        const esHumo = !esFuego && a.humo > 0;
                                        const tipoTexto = esFuego
                                            ? "Incendio detectado por cámara"
                                            : esHumo
                                                ? "Humo detectado por sensor"
                                                : "Actividad inusual detectada";
                                        const horaCorta = a.timestamp ? a.timestamp.split(" ")[1] : (a.timestamp || "—");
                                        const colorNivel = NIVEL_COLOR[a.nivel] || "#6b7786";
                                        return (
                                            <div key={i}
                                                onClick={() => navigate("/alertas")}
                                                style={{
                                                    display: "flex", alignItems: "center", gap: 10,
                                                    padding: "8px 10px", borderRadius: 6,
                                                    background: "rgba(255,255,255,0.03)", border: "1px solid #1e293b",
                                                    cursor: "pointer", transition: "background 0.15s"
                                                }}
                                                onMouseEnter={e => e.currentTarget.style.background = "rgba(255,255,255,0.06)"}
                                                onMouseLeave={e => e.currentTarget.style.background = "rgba(255,255,255,0.03)"}
                                            >
                                                <div style={{
                                                    width: 30, height: 30, borderRadius: "50%", flexShrink: 0,
                                                    background: NIVEL_BG[a.nivel] || "rgba(107,119,134,0.15)",
                                                    border: `1px solid ${colorNivel}44`,
                                                    display: "flex", alignItems: "center", justifyContent: "center",
                                                }}>
                                                    {esFuego
                                                        ? <RiFireFill size={14} color={colorNivel} />
                                                        : esHumo
                                                            ? <TbAlarmSmoke size={14} color={colorNivel} />
                                                            : <MdShield size={14} color={colorNivel} />}
                                                </div>
                                                <div style={{ flex: 1, minWidth: 0 }}>
                                                    <p style={{ margin: 0, fontSize: 12, fontWeight: 600, color: "#e2e8f0", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                                                        {tipoTexto}
                                                    </p>
                                                    <p style={{ margin: "2px 0 0", fontSize: 10, color: "#475569" }}>
                                                        {horaCorta}
                                                    </p>
                                                </div>
                                                <span style={{ fontSize: 9, fontWeight: 700, padding: "2px 7px", borderRadius: 99, color: colorNivel, background: NIVEL_BG[a.nivel], border: `1px solid ${colorNivel}33`, flexShrink: 0 }}>
                                                    {a.nivel}
                                                </span>
                                            </div>
                                        );
                                    })}
                                    {alertas.length === 0 && <p style={{ fontSize: 12, color: "#334155", textAlign: "center", padding: "16px 0" }}>Sin alertas recientes</p>}
                                </div>
                            </div>

                        </div>
                    </div>
                </>
            )}
        </div>
    );
}