import { useEffect, useState, useMemo, useRef, Fragment } from "react";
import {
    AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip,
    ResponsiveContainer, BarChart, Bar, PieChart, Pie, Cell
} from "recharts";
import "../styles/dashboard.css";
import { RiFireFill } from "react-icons/ri";
import { TbAlarmSmoke, TbWind } from "react-icons/tb";
import {
    MdShield, MdPeople, MdVideocam, MdNotificationsActive, MdCheckCircle,
    MdWarning, MdApartment, MdHome, MdWifiOff, MdSpeed, MdSensors,
} from "react-icons/md";
import { FaFire } from "react-icons/fa";
import { WiThermometer } from "react-icons/wi";
import { BsCloudFog2 } from "react-icons/bs";
import { IoWaterOutline } from "react-icons/io5";
import { GrNext } from "react-icons/gr";
import { useNavigate } from "react-router-dom";
import fireIcon from "../assets/images/flint_ver4.png";
import iconSuperAdmin from "../assets/images/icon_sadmin.png";
import iconAdminLocal from "../assets/images/icon_locadm.png";
import iconResidente from "../assets/images/icon_residnt.png";
import bannerSuperAdmin from "../assets/images/ban_supadnm.png";
import bannerAdminLocal from "../assets/images/ban_admiloc.png";
import bannerResidente from "../assets/images/ban_residnt.png";
import escVerde from "../assets/images/esc_verd.png";
import escAmarillo from "../assets/images/esc_amar.png";
import escNaranja from "../assets/images/esc_naranj.png";
import escRojo from "../assets/images/esc_red.png";
import banner2 from "../assets/images/baner_2.png";
import { useToastGlobal } from "../components/ui/ToastContext";
import WelcomeBanner from "../components/ui/WelcomeBanner";
import { obtenerHistorial } from "../services/monitoreoService";
import { AXIS, CURSOR_LINE, DOT, areaGrad, CustomTooltip, Vacio } from "../components/chartStyle";
import { MdKeyboardArrowDown } from "react-icons/md";

const NIVEL_COLOR = {
    CRITICAL: "#f32424", HIGH: "#fd6b02", MEDIUM: "#f5b411",
    LOW: "#33d303", NORMAL: "#33d303",
};
const NIVEL_BG = {
    CRITICAL: "rgba(53,10,10,0.47)", HIGH: "rgba(54,28,9,0.64)",
    MEDIUM: "rgba(41,32,8,0.45)", LOW: "rgba(14,39,6,0.62)",
    NORMAL: "rgba(14,39,6,0.62)",
};
const NIVEL_LABEL = {
    CRITICAL: "Crítico", HIGH: "Alto", MEDIUM: "Medio", LOW: "Bajo", NORMAL: "Normal",
};
const ESCUDO_NIVEL = {
    CRITICAL: escRojo, HIGH: escNaranja, MEDIUM: escAmarillo,
    LOW: escVerde, NORMAL: escVerde,
};
const PESO_NIVEL = { CRITICAL: 4, HIGH: 3, MEDIUM: 2, LOW: 1, NORMAL: 0 };
const FASE_LABEL = {
    SIN_FUEGO: "Sin fuego", IGNICION: "Ignición", CRECIMIENTO: "Crecimiento",
    ESTABLE: "Desarrollo", DECAY: "Decayendo", FLASHOVER: "Crítico",
};
const ACENTO_ROL = { superadmin: "#9436f1", adminlocal: "#38bdf8", user: "#9436f1" };

const UMBRAL_AGRUPAR_PISOS = 15;
const UMBRAL_OFFLINE_SEG = 45;
const INTERVALO_REFRESCO_MS = 10000;
const COLOR_SIN_DATO = "#64748b";
const COLOR_GRID = "#232b40";
const BG_INNER = "var(--bg-inner)";
const BG_HOVER = "#1b2238";
const TOOLTIP_STYLE = { background: "#0f1422", border: "none", borderRadius: 8, fontSize: 11 };

const ZONAS_CERCADO_LIMA = [
    {
        id: 1,
        nombre: "Zona 1",
        d: "m 111.75818,515.39088 6.39321,24.46631 3.56544,11.18812 0.73768,31.47425 1.47536,3.56544 2.58187,2.45893 3.31955,1.47535 5.40963,0.49179 6.885,-1.96714 12.41757,-3.56545 109.54516,-4.18017 2.09009,-1.35241 2.95071,-2.82776 2.58187,-3.31955 1.96714,-3.81134 1.8442,-7.37678 10.57338,-35.28558 10.0816,-37.99041 2.21303,-10.0816 0.36884,-5.04079 -92.08679,20.16319 z"
    },
    {
        id: 2,
        nombre: "Zona 2",
        d: "m 37.375675,440.76248 -2.827765,41.30995 -2.704819,26.92524 0.614732,11.18812 3.196604,5.28669 7.62267,2.70481 16.105965,-1.5983 20.777925,-4.18017 31.843093,-6.88499 186.75543,-42.17058 14.73229,-20.05811 7.65038,-13.90978 2.78196,-7.91119 4.086,-8.25894 2.26034,-8.08506 0.9563,-15.73544 -85.37131,10.25846 -125.01421,16.17013 -38.773524,4.86842 -19.821445,4.34681 -18.77821,4.69455 z"
    },
    {
        id: 3,
        nombre: "Zona 3",
        d: "m 77.210275,302.93968 2.770993,25.85288 -7.476509,1.73873 13.909785,99.62884 244.812236,-30.7754 -1.04324,16.69174 5.0423,-0.34775 66.94084,14.95302 24.86374,0.52162 -0.52161,-7.82425 h 1.56485 l -1.04324,-13.2143 -2.43421,-0.17387 -0.17387,-16.17013 1.47791,-0.9563 1.30405,-0.99976 0.65202,-1.52139 0.1304,-1.99953 -0.73896,-1.47791 -1.17363,-0.91283 -1.69526,-0.69549 -2.08647,-0.17387 -0.43468,0.0869 -0.1304,-17.6915 2.08647,-0.0869 1.2171,-0.78243 0.9563,-1.34751 0.69549,-1.82566 0.1304,-2.12993 -0.34774,-1.56485 -1.34751,-1.47792 -1.13017,-0.69549 -0.99977,0.0435 -3.60785,0.0435 -3.52091,-39.9037 -8.51975,-2.30381 -10.86702,-7.73731 -15.90931,-12.82309 -6.9549,-1.95606 -10.08459,0.17387 -14.04019,4.39028 -7.95466,2.30381 -6.17247,0.86936 -8.69361,0.0435 -17.47417,-2.60808 -9.43257,-1.26057 -10.78009,-1.26058 -33.16614,-4.12947 -69.24466,-9.2587 -13.04043,1.56485 -22.08178,3.99907 -33.73123,6.78102 -22.255655,5.04229 z"
    },
    {
        id: 4,
        nombre: "Zona 4",
        d: "m 428.24753,460.58778 53.03106,-4.86842 4.17293,-13.73592 0.86936,-5.39004 9.21524,5.73779 3.1297,-3.65132 30.07991,19.4737 5.21617,45.2068 -44.16357,5.91166 62.94178,167.09131 -72.8525,11.12783 -18.60434,-109.3657 5.0423,-27.6457 -70.93991,10.08459 -1.73872,-4.17293 37.55642,-47.81489 z"
    },
    {
        id: 5,
        nombre: "Zona 5",
        d: "m 426.43924,423.30411 1.84419,37.49862 52.80543,-5.10228 4.48754,-13.64703 0.86063,-5.34817 9.28244,5.717 2.82777,-3.50397 30.18331,19.2411 50.7859,-95.11397 -43.46808,-3.65132 -80.32901,-37.20867 -39.99064,-4.17294 3.52092,39.64289 4.95536,0.0435 1.86913,1.65178 0.39121,0.73896 0.30428,1.30404 v 1.52139 l -0.58682,1.82566 -0.67376,1.1519 -0.49988,0.71722 -1.21711,0.7607 -2.2386,0.10867 0.2608,17.75671 h 1.26058 l 1.54312,0.1304 1.26057,0.56509 1.39098,0.97803 0.58682,1.45618 -0.0217,2.26034 -0.80416,1.41271 -1.36924,0.97803 -1.23884,0.80416 0.15214,16.14839 2.34727,0.17388 1.13017,13.19256 z"
    },
    {
        id: 6,
        nombre: "Zona 6",
        d: "m 578.95411,363.18337 -50.53092,95.28338 5.40963,44.50655 59.01423,-8.11445 49.05558,-6.88499 14.26177,33.81023 74.6284,-5.53259 6.88499,7.74562 11.18811,6.51615 14.38472,6.14732 7.00794,2.21303 6.27026,-14.50766 -1.5983,-7.99151 -16.59775,-7.86856 h -24.71221 l -1.3524,-8.85214 -7.37678,-10.08159 -37.74452,-38.97398 6.885,-12.04873 3.44249,-13.2782 4.42607,-59.26012 7.37678,-1.84419 8.85214,-3.68839 3.81134,-1.35241 -0.36884,5.40964 -8.85214,24.46631 -0.24589,14.63061 18.93373,18.44194 37.99041,-28.03175 -24.83516,-86.5542 -43.15415,-53.11279 -13.40114,9.95865 -15.86007,43.76888 26.18756,17.08953 -46.84254,40.20344 -7.37678,1.84419 -19.54847,0.36884 -11.43401,-2.82776 -10.20454,-1.5983 -24.9581,-0.86063 z"
    },
];

const TICK_STYLE = { fontSize: 11, fill: "#9aa8c7" };
const AXIS_LINE = { stroke: "rgba(255,255,255,0.12)" };

const apiFetch = (url) =>
    fetch(`${import.meta.env.VITE_API_URL}${url}`, {
        headers: {
            Authorization: `Bearer ${localStorage.getItem("access_token")}`,
            "ngrok-skip-browser-warning": "true"
        }
    }).then(r => r.json());

function sensorOffline(obj) {
    if (!obj) return false;
    if (obj.esp32_activo === false) return true;
    const seg = obj.segundos_desde_ultimo_envio;
    return typeof seg === "number" && seg > UMBRAL_OFFLINE_SEG;
}

function residenciaSinDatos(r) {
    const camaras = r.camaras || [];
    const camarasOff = camaras.length === 0 || camaras.every(c => !c.activa);
    return sensorOffline(r) && camarasOff;
}

function contarOffline(residencias) {
    let count = 0;
    (residencias || []).forEach(r => {
        (r.camaras || []).forEach(c => { if (!c.activa) count++; });
        if (sensorOffline(r)) count++;
    });
    return count;
}

function extraerEdificio(location_id) {
    if (!location_id) return "—";
    return location_id.split("-")[0] || location_id;
}

function extraerPiso(location_id) {
    if (!location_id) return "—";
    const ultimo = location_id.split("-").at(-1) || "";
    const m = ultimo.match(/^[A-Za-z]*(\d{3,4})$/);
    if (!m) return "—";
    return String(parseInt(m[1].slice(0, -2), 10));
}

function etiquetaConEdificio(r) {
    const depto = r.location_id?.split("-").at(-1) || r.residente || "—";
    const edificio = extraerEdificio(r.location_id);
    return edificio && edificio !== depto ? `${edificio} · ${depto}` : depto;
}

function zonaDeResidencia(location_id) {
    const edificio = extraerEdificio(location_id) || "";
    let hash = 0;
    for (let i = 0; i < edificio.length; i++) hash = (hash * 31 + edificio.charCodeAt(i)) >>> 0;
    return (hash % ZONAS_CERCADO_LIMA.length) + 1;
}

function fechaDeteccion(d) {
    const raw = d.timestamp || (d.fecha && d.hora ? `${d.fecha} ${d.hora}` : null);
    if (!raw) return null;
    const m = /^(\d{2})\/(\d{2})\/(\d{4})[ T](\d{2}:\d{2}(?::\d{2})?)/.exec(raw);
    const date = m ? new Date(`${m[3]}-${m[2]}-${m[1]}T${m[4]}`) : new Date(String(raw).replace(" ", "T"));
    return isNaN(date) ? null : date;
}

function formatTiempoAlerta(ts) {
    if (!ts) return "—";
    const [fecha, hora] = ts.split(" ");
    const [dia, mes, anio] = fecha.split("/");
    const date = new Date(`${anio}-${mes}-${dia}T${hora}`);
    const ahora = new Date();
    const diffSeg = Math.floor((ahora - date) / 1000);

    if (date.toDateString() === ahora.toDateString()) {
        if (diffSeg < 60) return `hace ${diffSeg}s`;
        if (diffSeg < 3600) return `hace ${Math.floor(diffSeg / 60)} min`;
        return `hace ${Math.floor(diffSeg / 3600)} h`;
    }

    const ayer = new Date(ahora);
    ayer.setDate(ahora.getDate() - 1);
    if (date.toDateString() === ayer.toDateString()) return `Ayer, ${hora.slice(0, 5)}`;
    return `${dia}/${mes}/${anio}`;
}

function alertasPorDia(detecciones) {
    const nombres = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"];
    const fechas = (detecciones || []).map(fechaDeteccion).filter(Boolean);

    const hoy = new Date();
    const limite = new Date(hoy);
    limite.setDate(hoy.getDate() - 6);
    limite.setHours(0, 0, 0, 0);

    const hayReciente = fechas.some(f => f >= limite);
    const fin = hayReciente || fechas.length === 0
        ? hoy
        : new Date(Math.max(...fechas.map(f => f.getTime())));

    const dias = [];
    for (let i = 6; i >= 0; i--) {
        const f = new Date(fin);
        f.setDate(fin.getDate() - i);
        dias.push({ clave: f.toDateString(), dia: `${nombres[f.getDay()]} ${f.getDate()}`, fuego: 0, humo: 0 });
    }

    (detecciones || []).forEach(d => {
        const f = fechaDeteccion(d);
        const dia = f && dias.find(x => x.clave === f.toDateString());
        if (!dia) return;
        if (d.fuego > 0) dia.fuego++;
        else dia.humo++;
    });
    return dias;
}

function alertasPorHora(detecciones) {
    const horas = Array.from({ length: 24 }, (_, h) => ({
        hora: `${String(h).padStart(2, "0")}h`,
        alertas: 0,
    }));
    const hoy = new Date().toDateString();

    (detecciones || []).forEach(d => {
        const f = fechaDeteccion(d);
        if (!f || f.toDateString() !== hoy) return;
        horas[f.getHours()].alertas++;
    });
    return horas;
}

function Panel({ title, right, children, footer, bodyStyle, style }) {
    return (
        <div className="db-panel" style={style}>
            {title && (
                <div className="db-panel-head">
                    <span>{title}</span>
                    {right}
                </div>
            )}
            <div className="db-panel-body" style={bodyStyle}>{children}</div>
            {footer && <div className="db-panel-foot">{footer}</div>}
        </div>
    );
}

function DatoCard({ label, valor, color, icono }) {
    return (
        <div style={{
            background: BG_INNER, borderRadius: "var(--radius-sm)",
            padding: "10px 12px", display: "flex", flexDirection: "column", gap: 4,
        }}>
            <span style={{ fontSize: 11, color: "#8f96a3", display: "flex", alignItems: "center", gap: 6 }}>
                {icono}{label}
            </span>
            <span style={{ fontSize: 13, fontWeight: 700, color }}>{valor}</span>
        </div>
    );
}

function VerTodasBtn({ onClick, label = "Ver todas" }) {
    return (
        <button
            onClick={onClick}
            onMouseEnter={e => { e.currentTarget.style.color = "#b16bf7"; }}
            onMouseLeave={e => { e.currentTarget.style.color = "#768294"; }}
            style={{
                background: "transparent", border: "none", color: "#768294",
                cursor: "pointer", fontSize: 11, display: "flex", alignItems: "center",
                gap: 4, padding: 0, transition: "color 0.15s",
            }}
        >
            {label} <GrNext />
        </button>
    );
}

/* Igual que .al-nivel de Alertas: rectángulo 4px, sin borde, mayúsculas */
function NivelChip({ nivel, size = 10 }) {
    return (
        <span style={{
            fontSize: size, fontWeight: 800, letterSpacing: "0.08em", textTransform: "uppercase",
            padding: "4px 10px", borderRadius: 4, flexShrink: 0,
            color: NIVEL_COLOR[nivel], background: NIVEL_BG[nivel],
        }}>
            {NIVEL_LABEL[nivel] || nivel}
        </span>
    );
}

function HeroBanner({ fondo, icon, nombre, subtitulo, badge, accion, metricas = [], acento = "#9436f1" }) {
    return (
        <>
            <div className="db-hero">
                <div className="db-hero-bg" style={{ backgroundImage: `url(${fondo})` }} />
                <div className="db-hero-glow" style={{ background: `radial-gradient(ellipse at 50% 35%, ${acento}26 0%, transparent 60%)` }} />

                {accion && (
                    <button className="db-hero-action" onClick={accion.onClick}>
                        {accion.label} <GrNext size={10} />
                    </button>
                )}

                <div className="db-hero-content">
                    <img src={icon} alt="" className="db-hero-icon" />

                    <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 8, flexWrap: "wrap" }}>
                        <span style={{
                            fontSize: 10, fontWeight: 800, letterSpacing: "0.06em", textTransform: "uppercase",
                            padding: "4px 11px", borderRadius: 99, color: "#fff",
                            background: "rgba(10,13,20,0.6)",
                            border: `1px solid ${acento}`,
                            backdropFilter: "blur(4px)",
                        }}>{badge}</span>
                        <span style={{
                            fontSize: 13, fontWeight: 700, color: "#fff",
                            textShadow: "0 1px 10px rgba(0,0,0,0.7)",
                        }}>{subtitulo}</span>
                    </div>

                    {metricas.length > 0 && (
                        <div style={{
                            display: "flex", alignItems: "center", justifyContent: "center",
                            flexWrap: "wrap", rowGap: 12, marginTop: 6, maxWidth: "100%",
                        }}>
                            {metricas.map((m, i) => (
                                <div key={m.label} style={{
                                    display: "flex", alignItems: "center", gap: 7, padding: "0 16px",
                                    borderLeft: i > 0 ? "1px solid rgba(255,255,255,0.15)" : "none",
                                }}>
                                    {m.Icon && <m.Icon size={17} color="#8593b3" />}
                                    <span style={{ fontSize: 16, fontWeight: 800, color: "#fff" }}>{m.val}</span>
                                    {m.sub && <span style={{ fontSize: 11, color: "#8f9399", marginLeft: -3 }}>{m.sub}</span>}
                                    <span style={{ fontSize: 12, color: "#9aa8c7", fontWeight: 500 }}>{m.label}</span>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            </div>
            <div className="db-divider" />
        </>
    );
}

function EstadoCard({ nivel, etiqueta, titulo, descripcion, tituloSize = 24, sinDatos = false }) {
    const escudo = sinDatos ? ESCUDO_NIVEL.MEDIUM : (ESCUDO_NIVEL[nivel] || ESCUDO_NIVEL.NORMAL);
    const colorBorde = sinDatos ? COLOR_SIN_DATO : (NIVEL_COLOR[nivel] || NIVEL_COLOR.NORMAL);
    const critico = !sinDatos && nivel === "CRITICAL";

    return (
        <div
            style={{
                display: "flex", alignItems: "center", gap: 18, padding: "18px 22px",
                background: "var(--bg-panel)", borderRadius: 11,
                border: `3px solid ${colorBorde}${critico ? "88" : "55"}`,
                boxShadow: critico ? `0 0 18px ${colorBorde}33` : "none",
                boxSizing: "border-box",
            }}
        >
            <img
                src={escudo}
                alt=""
                style={{
                    width: 64, height: 64, objectFit: "contain", flexShrink: 0,
                    filter: sinDatos ? "grayscale(1) opacity(0.7)" : "none",
                }}
            />
            <div style={{ minWidth: 0 }}>
                {etiqueta && <span style={{ fontSize: 12, fontWeight: 600, color: "#e2e8f0" }}>{etiqueta}</span>}
                <p style={{ margin: "2px 0 0", fontSize: tituloSize, fontWeight: 700, color: "#fff", lineHeight: 1.15 }}>{titulo}</p>
                <p style={{ margin: "6px 0 0", fontSize: 12, color: "#94a3b8" }}>{descripcion}</p>
            </div>
        </div>
    );
}

function GaugeRiesgo({ score, color, label = <>Nivel de<br />riesgo</>, sinDatos = false }) {
    const valor = sinDatos ? 0 : score;
    const colorFinal = sinDatos ? COLOR_SIN_DATO : color;
    const data = [{ value: valor }, { value: 100 - valor }];
    return (
        <div style={{ position: "relative", width: 118, height: 118, flexShrink: 0 }}>
            <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                    <Pie data={data} startAngle={90} endAngle={-270} innerRadius={42} outerRadius={56} dataKey="value" stroke="none">
                        <Cell fill={colorFinal} />
                        <Cell fill="rgba(255,255,255,0.08)" />
                    </Pie>
                </PieChart>
            </ResponsiveContainer>
            <div style={{
                position: "absolute", inset: 0, display: "flex", flexDirection: "column",
                alignItems: "center", justifyContent: "center",
            }}>
                <span style={{ fontSize: 24, fontWeight: 800, color: colorFinal }}>{sinDatos ? "—" : `${score}%`}</span>
                <span style={{ fontSize: 10, color: "#8f96a3", textAlign: "center" }}>{label}</span>
            </div>
        </div>
    );
}

function HistogramaRiesgo({ residencias }) {
    const lista = residencias || [];
    const total = lista.length || 1;
    const countMedio = lista.filter(r => r.nivel === "MEDIUM").length;
    const countAlto = lista.filter(r => r.nivel === "HIGH").length;
    const countCritico = lista.filter(r => r.nivel === "CRITICAL").length;

    const scoreRiesgo = Math.round((((countMedio * 0.4) + (countAlto * 0.7) + (countCritico * 1.0)) / total) * 100);
    const colorRiesgo = scoreRiesgo > 50 ? "#f32424" : scoreRiesgo > 20 ? "#fd6b02" : "#22c55e";

    const radio = 42;
    const circunferencia = 2 * Math.PI * radio;
    const offset = circunferencia - (scoreRiesgo / 100) * circunferencia;
    const tendencia = scoreRiesgo > 40 ? "En aumento" : scoreRiesgo > 10 ? "Moderada" : "Estable";
    const colorTendencia = scoreRiesgo > 40 ? "#f32424" : scoreRiesgo > 10 ? "#f5b411" : "#22c55e";

    const monitoreoActivo = lista.filter(r => !residenciaSinDatos(r)).length;
    const colorMonitoreo = monitoreoActivo === lista.length ? "#22c55e" : monitoreoActivo === 0 ? "#f32424" : "#f5b411";

    return (
        <div style={{ width: "100%" }}>
            <div style={{
                position: "relative", height: 150, borderRadius: 10, overflow: "hidden",
                display: "flex", alignItems: "center", justifyContent: "center",
            }}>
                <div style={{
                    position: "absolute", inset: 0,
                    backgroundImage: `url(${banner2})`, backgroundSize: "cover", backgroundPosition: "center",
                    filter: "brightness(0.45) saturate(0.9)",
                }} />
                <div style={{
                    position: "absolute", inset: 0,
                    background: "linear-gradient(to bottom, rgba(10,14,28,0.35), rgba(10,14,28,0.65)), radial-gradient(ellipse at center, transparent 30%, rgba(10,14,28,0.85) 100%)",
                }} />
                <div style={{
                    position: "absolute", inset: 0,
                    background: `radial-gradient(circle at 50% 50%, ${colorRiesgo}22 0%, transparent 55%)`,
                }} />

                <div style={{
                    position: "relative", width: 124, height: 124, borderRadius: "50%",
                    background: "rgba(15,23,42,0.88)",
                    boxShadow: `0 0 28px ${colorRiesgo}33, inset 0 0 12px rgba(0,0,0,0.5)`,
                    display: "flex", alignItems: "center", justifyContent: "center",
                    backdropFilter: "blur(4px)",
                }}>
                    <svg width="104" height="104" viewBox="0 0 100 100" style={{ transform: "rotate(-90deg)" }}>
                        <circle cx="50" cy="50" r={radio} fill="transparent" stroke="rgba(255,255,255,0.08)" strokeWidth="8" />
                        <circle
                            cx="50" cy="50" r={radio} fill="transparent" stroke={colorRiesgo} strokeWidth="8"
                            strokeDasharray={circunferencia} strokeDashoffset={offset} strokeLinecap="round"
                            style={{ transition: "stroke-dashoffset 0.6s ease" }}
                        />
                    </svg>
                    <div style={{
                        position: "absolute", inset: 0, display: "flex", flexDirection: "column",
                        alignItems: "center", justifyContent: "center", pointerEvents: "none",
                    }}>
                        <span style={{ fontSize: 24, fontWeight: 800, color: colorRiesgo, lineHeight: 1 }}>{scoreRiesgo}%</span>
                        <span style={{ fontSize: 10, color: "#8f96a3", marginTop: 3, textTransform: "uppercase", letterSpacing: "0.06em", fontWeight: 600 }}>Riesgo</span>
                    </div>
                </div>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(120px, 1fr))", gap: 10, marginTop: 14 }}>
                <DatoCard label="Estado crítico" valor={`${countCritico} residencias`} color={countCritico > 0 ? "#f32424" : "#e2e8f0"} />
                <DatoCard label="Tendencia" valor={tendencia} color={colorTendencia} />
                <DatoCard label="Monitoreo activo" valor={`${monitoreoActivo} / ${lista.length}`} color={colorMonitoreo} />
            </div>
        </div>
    );
}

function RankingEdificios({ data }) {
    if (!data || data.length === 0) {
        return <p className="db-empty">Sin datos de edificios aún</p>;
    }
    const maxScore = Math.max(...data.map(e => e.score), 1);
    return (
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            {data.map((e, i) => (
                <div key={e.edificio} style={{ display: "flex", alignItems: "center", gap: 12 }}>
                    <span style={{ width: 20, fontSize: 11, color: "#6b7786", fontWeight: 700 }}>{i + 1}</span>
                    <div style={{ flex: "0 0 90px", fontSize: 12, fontWeight: 700, color: "#e2e8f0", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                        {e.edificio}
                    </div>
                    <div style={{ flex: 1, height: 8, background: "rgba(255,255,255,0.06)", borderRadius: 4, overflow: "hidden" }}>
                        <div style={{
                            height: "100%", width: `${Math.min((e.score / maxScore) * 100, 100)}%`,
                            background: NIVEL_COLOR[e.nivel] || "#22c55e", borderRadius: 4, transition: "width 0.4s",
                        }} />
                    </div>
                    <span style={{ width: 46, textAlign: "right", fontSize: 12, fontWeight: 700, color: NIVEL_COLOR[e.nivel] || "#22c55e" }}>{e.score}</span>
                    <NivelChip nivel={e.nivel} />
                </div>
            ))}
        </div>
    );
}

const GRUPOS_SENSORES = [
    { chip: "MQ-2", span: 2, sub: [{ key: "humo", label: "Humo", max: 900 }, { key: "gas", label: "Gas", max: 800 }] },
    { chip: "MQ-135", span: 1, sub: [{ key: "aire", label: "Aire", max: 1000 }] },
    { chip: "DHT22", span: 2, sub: [{ key: "temperatura_dht", label: "Temp", max: 50 }, { key: "humedad", label: "Humedad", max: 100 }] },
    { chip: "MQ-7", span: 1, sub: [{ key: "co", label: "CO", max: 200 }] },
];
const SENSORES_FLAT = GRUPOS_SENSORES.flatMap(g => g.sub.map(s => ({ ...s, chip: g.chip })));

function valorSensor(r, key) {
    return r.sensores?.[key] ?? (key === "temperatura_dht" ? r.sensores?.temperatura : 0) ?? 0;
}

function estiloSensor(val, max) {
    const pct = Math.min(val / max, 1);
    if (pct > 0.65) return { color: "#fff", bg: "#dc2626" };
    if (pct > 0.3) return { color: "#fff", bg: "#d97706" };
    return { color: "#dfedf3", bg: "#0f1422" };
}

function SensorHeatGrid({ residencias, limite = 12, mostrarEdificio = false }) {
    const filas = useMemo(() => {
        return [...(residencias || [])]
            .map(r => {
                const offline = sensorOffline(r);
                const calor = offline
                    ? -1
                    : Math.max(...SENSORES_FLAT.map(s => (valorSensor(r, s.key) || 0) / s.max), 0);
                return { ...r, calor, offline };
            })
            .sort((a, b) => b.calor - a.calor)
            .slice(0, limite);
    }, [residencias, limite]);

    if (filas.length === 0) {
        return <p className="db-empty" style={{ fontFamily: "monospace" }}>[ NO_DATA_AVAILABLE ]</p>;
    }

    const anchoLabel = mostrarEdificio ? 140 : 110;
    const columnasGrid = `${anchoLabel}px repeat(${SENSORES_FLAT.length}, 1fr) 70px`;
    const filaBase = { display: "grid", gridTemplateColumns: columnasGrid, gap: 4, minWidth: 720 };

    return (
        <div style={{ display: "flex", flexDirection: "column", gap: 4, width: "100%", overflowX: "auto" }}>
            <div style={{ ...filaBase, paddingBottom: 4, borderBottom: "1px solid var(--line)" }}>
                <span />
                {GRUPOS_SENSORES.map((g, idx) => (
                    <span key={idx} style={{
                        gridColumn: `span ${g.span}`, fontSize: 9, color: "#c4d3e7", textAlign: "center",
                        fontWeight: 700, letterSpacing: "0.08em", fontFamily: "monospace",
                        background: BG_INNER, borderRadius: 2, padding: "5px 0",
                    }}>
                        [{g.chip}]
                    </span>
                ))}
                <span />
            </div>

            <div style={{ ...filaBase, alignItems: "center", marginBottom: 4, paddingBottom: 4, borderBottom: "1px solid var(--line)" }}>
                <span style={{ fontSize: 9.5, color: "#94a3b8", fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.06em", paddingLeft: 4 }}>
                    Residencia
                </span>
                {SENSORES_FLAT.map((s, idx) => (
                    <span key={idx} style={{ fontSize: 9, color: "#cbd5e1", textAlign: "center", fontWeight: 700 }}>{s.label}</span>
                ))}
                <span style={{ fontSize: 9, color: "#94a3b8", textAlign: "center", fontWeight: 600, letterSpacing: "0.06em" }}>STATUS</span>
            </div>

            {filas.map(r => {
                const nivelEsp32 = r.offline ? "OFFLINE" : (r.sensores?.nivel_esp32 || r.nivel || "NORMAL");
                return (
                    <div key={r.user_id || r.location_id} style={{ ...filaBase, alignItems: "center", padding: "3px 0" }}>
                        <span style={{ fontSize: 11, color: "var(--text)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", fontWeight: 600, paddingLeft: 4 }} title={r.residente}>
                            {mostrarEdificio ? etiquetaConEdificio(r) : (r.location_id?.split("-").at(-1) || r.residente || "—")}
                        </span>

                        {SENSORES_FLAT.map((s, idx) => {
                            const val = r.offline ? null : valorSensor(r, s.key);
                            const st = val === null
                                ? { color: COLOR_SIN_DATO, bg: "rgba(15,20,34,0.5)" }
                                : estiloSensor(val, s.max);
                            return (
                                <div
                                    key={idx}
                                    title={val === null ? "Sensor sin conexión" : `${s.chip} — ${s.label}: ${val}`}
                                    style={{
                                        height: 25, background: st.bg, borderRadius: 3,
                                        display: "flex", alignItems: "center", justifyContent: "center",
                                        fontSize: 11, fontWeight: 700, color: st.color, fontFamily: "monospace",
                                    }}
                                >
                                    {val === null ? "—" : val}
                                </div>
                            );
                        })}

                        <span title={r.offline ? "ESP32 sin conexión" : "Estado ESP32"} style={{
                            fontSize: 8.5, fontWeight: 700, padding: "8px 6px", borderRadius: 3, color: "#fff",
                            background: r.offline
                                ? "rgba(100,116,139,0.35)"
                                : `${NIVEL_COLOR[nivelEsp32] || COLOR_SIN_DATO}99`,
                            fontFamily: "monospace", letterSpacing: "0.06em", textAlign: "center",
                        }}>
                            {nivelEsp32}
                        </span>
                    </div>
                );
            })}
        </div>
    );
}

function DispositivosOffline({ residencias }) {
    const navigate = useNavigate();
    const porVivienda = localStorage.getItem("role") === "adminlocal";

    const offline = useMemo(() => {
        const lista = [];
        (residencias || []).forEach(r => {
            (r.camaras || []).forEach(c => {
                if (!c.activa) lista.push({ tipo: "camara", depto: r.location_id });
            });
            if (sensorOffline(r)) lista.push({ tipo: "sensor", depto: r.location_id });
        });
        return lista;
    }, [residencias]);

    if (offline.length === 0) {
        return (
            <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "4px 0" }}>
                <span className="db-status-dot" style={{ width: 8, height: 8 }} />
                <span style={{ fontSize: 12, color: "#94a3b8" }}>Todos los dispositivos en línea</span>
            </div>
        );
    }

    const nSensores = offline.filter(d => d.tipo === "sensor").length;
    const nCamaras = offline.length - nSensores;

    const claveDe = (loc) => (porVivienda ? (loc?.split("-").at(-1) || loc || "—") : extraerEdificio(loc));
    const grupos = {};
    offline.forEach(d => {
        const k = claveDe(d.depto);
        grupos[k] = (grupos[k] || 0) + 1;
    });
    const filas = Object.entries(grupos).sort((a, b) =>
        b[1] - a[1] || a[0].localeCompare(b[0], "es", { numeric: true })
    );

    const tarjeta = { flex: 1, background: BG_INNER, borderRadius: "var(--radius-sm)", padding: "10px 12px" };

    return (
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            <div style={{ display: "flex", alignItems: "baseline", gap: 8 }}>
                <span style={{ fontSize: 28, fontWeight: 800, color: "#f32424", lineHeight: 1 }}>{offline.length}</span>
                <span style={{ fontSize: 12, color: "#94a3b8" }}>sin conexión</span>
            </div>

            <div style={{ display: "flex", gap: 8 }}>
                <div style={tarjeta}>
                    <span style={{ fontSize: 11, color: "#8f96a3", display: "flex", alignItems: "center", gap: 6 }}>
                        Sensores
                    </span>
                    <span style={{ fontSize: 16, fontWeight: 700, color: nSensores ? "#f87171" : "#e2e8f0" }}>{nSensores}</span>
                </div>
                <div style={tarjeta}>
                    <span style={{ fontSize: 11, color: "#8f96a3", display: "flex", alignItems: "center", gap: 6 }}>
                        Cámaras
                    </span>
                    <span style={{ fontSize: 16, fontWeight: 700, color: nCamaras ? "#f87171" : "#e2e8f0" }}>{nCamaras}</span>
                </div>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: 8, maxHeight: 320, overflowY: "auto" }}>
                {filas.map(([nombre, total]) => (
                    <button
                        key={nombre}
                        onClick={() => navigate("/reportes")}
                        onMouseEnter={e => { e.currentTarget.style.background = BG_HOVER; }}
                        onMouseLeave={e => { e.currentTarget.style.background = BG_INNER; }}
                        style={{
                            width: "100%", display: "flex", alignItems: "center", justifyContent: "space-between",
                            gap: 8, padding: "12px", background: BG_INNER, border: "none",
                            borderRadius: "var(--radius-sm)", cursor: "pointer", color: "#e2e8f0",
                            transition: "background 0.15s",
                        }}
                    >
                        <span style={{ fontSize: 12, fontWeight: 700 }}>
                            {porVivienda ? `Dpto. ${nombre.replace(/^DPTO[-_]?/i, "")}` : nombre}
                        </span>
                        <span style={{ fontSize: 11, color: "#f87171", fontWeight: 700 }}>{total} offline</span>
                    </button>
                ))}
            </div>
        </div>
    );
}

function ResidenciaCardStatus({ nivel, score, sinDatos = false }) {
    const labels = {
        CRITICAL: { text: "Crítico", color: "#f87171" },
        HIGH: { text: "Riesgo alto", color: "#fb923c" },
        MEDIUM: { text: "Atención", color: "#facc15" },
        LOW: { text: "Estable", color: "#4ade80" },
        NORMAL: { text: "Estable", color: "#4ade80" },
    };
    const current = sinDatos
        ? { text: "Sin datos", color: COLOR_SIN_DATO }
        : (labels[nivel] || labels.NORMAL);

    return (
        <div style={{
            display: "flex", justifyContent: "space-between", alignItems: "center",
            marginTop: 12, paddingTop: 8, borderTop: "1px solid var(--line)", fontSize: 11,
        }}>
            <span style={{ color: current.color, fontWeight: 500 }}>{current.text}</span>
            <span style={{ color: "var(--text-dim)", fontFamily: "monospace" }}>
                {sinDatos || score == null ? "—" : `${score.toFixed(0)} pts`}
            </span>
        </div>
    );
}

function ResidenciaCard({ r, compacto = false }) {
    const sinDatos = residenciaSinDatos(r);
    return (
        <div
            style={{
                background: BG_INNER, border: "none",
                borderRadius: "var(--radius-sm)", padding: "12px 14px",
                display: "flex", flexDirection: "column", justifyContent: "space-between",
                transition: "background 0.2s ease",
            }}
            onMouseEnter={e => { e.currentTarget.style.background = BG_HOVER; }}
            onMouseLeave={e => { e.currentTarget.style.background = "#0f1422"; }}
        >
            <div>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 4 }}>
                    <span style={{ fontSize: compacto ? 12 : 13, fontWeight: 600, color: "#f8fafc" }}>
                        Dpto. {r.location_id?.split("-").at(-1)}
                    </span>
                    {!compacto && (
                        <span style={{ fontSize: 10, color: "var(--text-dim)" }}>
                            {sinDatos ? "Sin conexión" : (r.ultima_conexion || "Activo")}
                        </span>
                    )}
                </div>
                <p style={{ margin: 0, fontSize: compacto ? 11 : 12, color: compacto ? "var(--text-dim)" : "#94a3b8", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                    {r.residente || (compacto ? "Sin residente" : "Sin residente asignado")}
                </p>
            </div>
            <ResidenciaCardStatus nivel={r.nivel || "NORMAL"} score={r.score} sinDatos={sinDatos} />
        </div>
    );
}

function GridResidencias({ residencias }) {
    const lista = residencias || [];
    const compacto = lista.length > UMBRAL_AGRUPAR_PISOS;
    const total = lista.length;

    const conDatos = lista.filter(r => !residenciaSinDatos(r));
    const sinDatosCount = total - conDatos.length;

    const seguras = conDatos.filter(r => !r.nivel || ["NORMAL", "LOW"].includes(r.nivel)).length;
    const atencion = conDatos.filter(r => r.nivel === "MEDIUM").length;
    const criticas = conDatos.filter(r => ["HIGH", "CRITICAL"].includes(r.nivel)).length;

    const RANGOS = 10;
    const buckets = Array.from({ length: RANGOS }, () => 0);
    conDatos.forEach(r => {
        const s = Math.max(0, Math.min(100, Number(r.score) || 0));
        buckets[Math.min(Math.floor(s / RANGOS), RANGOS - 1)]++;
    });
    const maxBucket = Math.max(...buckets, 1);
    const colorBarra = (i) => `hsl(${95 - i * (95 / (RANGOS - 1))}, 85%, 55%)`;
    const ALTO_MAX = 78;

    return (
        <div style={{ width: "100%" }}>
            <div style={{
                position: "relative", height: 150, borderRadius: 10, overflow: "hidden",
                display: "flex", alignItems: "center", justifyContent: "center",
            }}>
                <div style={{
                    position: "absolute", inset: 0,
                    backgroundImage: `url(${banner2})`, backgroundSize: "cover", backgroundPosition: "center",
                    filter: "brightness(0.45) saturate(0.9)",
                }} />
                <div style={{
                    position: "absolute", inset: 0,
                    background: "linear-gradient(to bottom, rgba(10,14,28,0.35), rgba(10,14,28,0.65)), radial-gradient(ellipse at center, transparent 30%, rgba(10,14,28,0.85) 100%)",
                }} />

                <div style={{ position: "relative", display: "flex", flexDirection: "column", alignItems: "center", gap: 8 }}>
                    <div style={{ display: "flex", alignItems: "flex-end", gap: 14, height: ALTO_MAX }}>
                        {buckets.map((n, i) => {
                            const vacio = n === 0;
                            const alto = vacio ? 5 : Math.max(10, (n / maxBucket) * ALTO_MAX);
                            const c = colorBarra(i);
                            return (
                                <div
                                    key={i}
                                    title={`Score ${i * RANGOS}-${i === RANGOS - 1 ? 100 : i * RANGOS + RANGOS - 1}: ${n} residencia${n === 1 ? "" : "s"}`}
                                    style={{
                                        width: vacio ? 5 : 9, height: alto, borderRadius: 99,
                                        background: c, opacity: vacio ? 0.55 : 1,
                                        boxShadow: vacio ? "none" : `0 0 10px ${c}55`,
                                        transition: "height 0.5s ease",
                                    }}
                                />
                            );
                        })}
                    </div>
                    <div style={{ width: "100%", display: "flex", justifyContent: "space-between", fontSize: 9, color: "#8f96a3", fontWeight: 600, letterSpacing: "0.06em" }}>
                        <span>SEGURO</span>
                        <span>CRÍTICO</span>
                    </div>
                </div>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(120px, 1fr))", gap: 10, marginTop: 14 }}>
                <DatoCard label="Seguras" valor={`${seguras} de ${total}`} color="#22c55e" />
                <DatoCard label="En atención" valor={atencion} color={atencion > 0 ? "#f5b411" : "#e2e8f0"} />
                <DatoCard label="Críticas" valor={criticas} color={criticas > 0 ? "#f32424" : "#e2e8f0"} />
                {sinDatosCount > 0 && <DatoCard label="Sin datos" valor={sinDatosCount} color={COLOR_SIN_DATO} />}
            </div>

            <div style={{
                display: "grid",
                gridTemplateColumns: `repeat(auto-fill, minmax(${compacto ? 200 : 220}px, 1fr))`,
                gap: compacto ? 10 : 12,
                marginTop: 14,
            }}>
                {lista.map(r => (
                    <ResidenciaCard key={r.user_id || r.location_id} r={r} compacto={compacto} />
                ))}
            </div>
        </div>
    );
}

function tiempoRelativo(date, horaFallback) {
    if (!date) return horaFallback || "";
    const ahora = new Date();
    const seg = Math.floor((ahora - date) / 1000);
    const hh = date.toLocaleTimeString("es-PE", { hour: "2-digit", minute: "2-digit", hour12: false });
    if (date.toDateString() === ahora.toDateString()) {
        if (seg < 60) return "Ahora";
        if (seg < 3600) return `Hace ${Math.floor(seg / 60)} min`;
        return `Hace ${Math.floor(seg / 3600)} h`;
    }
    const ayer = new Date(ahora);
    ayer.setDate(ahora.getDate() - 1);
    if (date.toDateString() === ayer.toDateString()) return `Ayer ${hh}`;
    return `${date.toLocaleDateString("es-PE", { day: "numeric", month: "short" }).replace(".", "")} ${hh}`;
}

function separarUbicacion(loc) {
    const partes = (loc || "").split("-");
    let idx = -1;
    partes.forEach((p, i) => { if (/^\d+$/.test(p)) idx = i; });
    if (idx <= 0) return { edificio: "", depto: partes.at(-1) || "—" };
    const edificio = partes.slice(0, idx)
        .map(p => (/^\d+$/.test(p) ? p : p.charAt(0) + p.slice(1).toLowerCase()))
        .join(" ");
    return { edificio, depto: partes[idx] };
}

function ListaDeteccionesRecientes({ detecciones, onClick, mostrarEdificio = false }) {
    if (!detecciones || detecciones.length === 0) {
        return <p className="db-empty">Sin alertas recientes</p>;
    }

    const grupos = [];
    const indice = {};
    detecciones.forEach(d => {
        const tipo = d.fuego > 0 ? "fuego" : "humo";
        const { edificio, depto } = separarUbicacion(d.location_id);
        const key = `${edificio}|${depto}|${tipo}`;
        const fecha = fechaDeteccion(d);
        if (!indice[key]) {
            indice[key] = { ...d, tipo, edificio, depto, fecha, total: 1, confMax: Number(d.confianza) || 0 };
            grupos.push(indice[key]);
        } else {
            const g = indice[key];
            g.total++;
            g.confMax = Math.max(g.confMax, Number(d.confianza) || 0);
            if (fecha && (!g.fecha || fecha > g.fecha)) { g.fecha = fecha; g.hora = d.hora; }
        }
    });
    grupos.sort((a, b) => (b.fecha?.getTime() || 0) - (a.fecha?.getTime() || 0));

    return (
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {grupos.slice(0, 5).map(g => {
                const esFuego = g.tipo === "fuego";
                const color = esFuego ? "#ff2a2a" : "#94a3b8";
                const detalle = mostrarEdificio && g.edificio
                    ? g.edificio
                    : g.total > 1 ? `${g.total} detecciones` : g.nombre_camara || "";

                return (
                    <div
                        key={`${g.edificio}|${g.depto}|${g.tipo}`}
                        onClick={onClick}
                        className={`db-borde ${esFuego ? "db-borde--critica" : ""}`}
                        style={{
                            display: "flex", alignItems: "center", gap: 12,
                            padding: "7px 9px", borderRadius: 8, cursor: "pointer",
                            background: BG_INNER, transition: "background 0.15s",
                        }}
                        onMouseEnter={e => { e.currentTarget.style.background = BG_HOVER; }}
                        onMouseLeave={e => { e.currentTarget.style.background = "#0f1422"; }}
                    >
                        <div style={{
                            width: 34, height: 34, borderRadius: 99, flexShrink: 0,
                            background: esFuego ? "rgba(32, 11, 11, 0.56)" : "rgba(148,163,184,0.15)",
                            display: "flex", alignItems: "center", justifyContent: "center",
                        }}>
                            {esFuego
                                ? <RiFireFill size={19} color="#ff2a2a" />
                                : <TbAlarmSmoke size={17} color={color} />}
                        </div>

                        <div style={{ flex: 1, minWidth: 0 }}>
                            <p style={{ margin: 0, fontSize: 12.5, fontWeight: 700, color: "#f1f5f9", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                                {esFuego ? "Fuego" : "Humo"} en Dpto. {g.depto}
                            </p>
                            {detalle && (
                                <p style={{ margin: "2px 0 0", fontSize: 11, color: "#8f96a3", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                                    {detalle}
                                </p>
                            )}
                        </div>

                        <div style={{ textAlign: "right", flexShrink: 0 }}>
                            <span style={{
                                display: "inline-block", fontSize: 11, fontWeight: 700, fontFamily: "monospace",
                                padding: "2px 8px", borderRadius: 4,
                                background: esFuego ? "rgba(44, 15, 15, 0.58)" : "rgba(148,163,184,0.15)", color,
                            }}>
                                {g.confMax}%
                            </span>
                            <p style={{ margin: "4px 0 0", fontSize: 10, color: "#707479" }}>
                                {tiempoRelativo(g.fecha, g.hora)}
                            </p>
                        </div>
                    </div>
                );
            })}
        </div>
    );
}

function ResumenRiesgoCard({ stats, nivelGeneral, sinDatos = false, sensoresOffline = false }) {
    const score = Math.round(stats?.probabilidad_ia ?? 0);
    const color = sinDatos ? COLOR_SIN_DATO : (NIVEL_COLOR[nivelGeneral] || "#22c55e");
    const esSeguro = !sinDatos && (nivelGeneral === "LOW" || nivelGeneral === "NORMAL");

    const fase = sinDatos ? null : (stats?.fase || (esSeguro ? "SIN_FUEGO" : null));
    const faseLabel = fase ? (FASE_LABEL[fase] || fase) : "Sin datos";

    const tendenciaRaw = sinDatos ? null : stats?.tendencia;
    const haySubida = typeof tendenciaRaw === "number" ? tendenciaRaw > 0 : tendenciaRaw === "up";
    const hayTendencia = tendenciaRaw != null;
    const tiempoFlashover = sinDatos ? null : stats?.t_flashover_min;

    const recomendacion = sinDatos
        ? "Revisar tus dispositivos"
        : stats?.recomendacion
        || (nivelGeneral === "CRITICAL" ? "Evacuar ahora"
            : nivelGeneral === "HIGH" ? "Preparar evacuación"
                : nivelGeneral === "MEDIUM" ? "Monitorear de cerca"
                    : "Ninguna, todo en orden");

    const mensaje = sinDatos
        ? "Tus sensores y cámaras están sin conexión, por lo que no podemos confirmar el estado de tu hogar. Verifica que tus dispositivos estén encendidos."
        : nivelGeneral === "CRITICAL"
            ? "El incendio está en fase crítica. Evacúa de inmediato siguiendo el protocolo de tu edificio."
            : nivelGeneral === "HIGH"
                ? `El incendio se encuentra en fase de ${faseLabel.toLowerCase()}. La propagación es acelerada, se recomienda monitoreo constante y preparación de evacuación.`
                : nivelGeneral === "MEDIUM"
                    ? "Se detectó actividad inusual en los sensores. Mantente atento a nuevas alertas."
                    : sensoresOffline
                        ? "Tus sensores están sin conexión. El estado se calcula solo con las cámaras."
                        : "No hay señales de fuego activo. Tu hogar está en condiciones normales.";

    return (
        <Panel title="Resumen del riesgo">
            <div style={{
                position: "relative", height: 150, borderRadius: 10, overflow: "hidden",
                display: "flex", alignItems: "center", justifyContent: "center",
            }}>
                <div style={{
                    position: "absolute", inset: 0,
                    backgroundImage: `url(${banner2})`, backgroundSize: "cover", backgroundPosition: "center",
                }} />
                <div style={{
                    position: "absolute", inset: 0,
                    background: "radial-gradient(ellipse at center, transparent 40%, rgba(10,14,28,0.7) 100%)",
                }} />
                <div style={{
                    position: "absolute", inset: 0,
                    background: `radial-gradient(circle at 50% 50%, ${color}22 0%, transparent 55%)`,
                }} />

                <div style={{
                    position: "relative", width: 124, height: 124, borderRadius: "50%",
                    background: "rgba(15,23,42,0.88)",
                    boxShadow: `0 0 28px ${color}33, inset 0 0 12px rgba(0,0,0,0.5)`,
                    display: "flex", alignItems: "center", justifyContent: "center",
                    backdropFilter: "blur(4px)",
                }}>
                    <GaugeRiesgo score={score} color={color} sinDatos={sinDatos} />
                </div>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))", gap: 10, marginTop: 14 }}>
                <DatoCard label="Fase del incendio" valor={faseLabel} color={color} icono={<RiFireFill size={13} color="#8f96a3" />} />
                <DatoCard
                    label="Tendencia"
                    valor={!hayTendencia ? "Sin datos" : haySubida ? "↑ En aumento" : "↓ Estable / bajando"}
                    color={!hayTendencia ? "#6b7786" : haySubida ? "#f32424" : "#22c55e"}
                />
                <DatoCard label="Tiempo a flashover" valor={tiempoFlashover != null ? `~ ${tiempoFlashover} min` : "—"} color="#e2e8f0" />
                <DatoCard label="Recomendación" valor={recomendacion} color={sinDatos ? COLOR_SIN_DATO : esSeguro ? "#22c55e" : "#f5b411"} />
            </div>

            <div style={{
                marginTop: 12, padding: "10px 14px", borderRadius: 8,
                background: sinDatos ? "rgba(100,116,139,0.15)" : "rgba(148,54,241,0.15)",
            }}>
                <span style={{ fontSize: 12, color: "#d8d3f0", lineHeight: 1.5 }}>{mensaje}</span>
            </div>
        </Panel>
    );
}

function MapaZonasCercadoLima({ residencias }) {
    const [zonaActiva, setZonaActiva] = useState(null);

    const resumenPorZona = useMemo(() => {
        const m = {};
        ZONAS_CERCADO_LIMA.forEach(z => { m[z.id] = { count: 0, peor: "NORMAL" }; });
        (residencias || []).forEach(r => {
            const z = zonaDeResidencia(r.location_id);
            if (!m[z]) return;
            m[z].count++;
            if (PESO_NIVEL[r.nivel] > PESO_NIVEL[m[z].peor]) m[z].peor = r.nivel;
        });
        return m;
    }, [residencias]);

    const activa = zonaActiva != null ? ZONAS_CERCADO_LIMA.find(z => z.id === zonaActiva) : null;
    const resumenActivo = zonaActiva != null ? resumenPorZona[zonaActiva] : null;

    return (
        <Panel
            title="Zonas: Cercado de Lima"
            right={<span style={{ fontSize: 11, color: "var(--text-dim)", fontWeight: 500 }}>{activa ? activa.nombre : "Vista general"}</span>}
            footer={
                <button
                    className="db-btn db-btn--ghost"
                    style={{ width: "100%" }}
                    onClick={() => { window.location.href = `/mapa${activa ? `?location=${activa.id}` : ""}`; }}
                >
                    Ver mapa completo del distrito
                </button>
            }
            style={{ height: "100%", display: "flex", flexDirection: "column" }}
            bodyStyle={{ flex: 1 }}
        >
            <div style={{ display: "flex", gap: 12, alignItems: "stretch", width: "100%", flexWrap: "wrap" }}>
                <svg
                    viewBox={activa ? "-30 240 820 460" : "20 240 700 470"}
                    style={{
                        flex: activa ? "1 1 260px" : "1 1 100px", height: 220,
                        background: "var(--bg-inset)", borderRadius: 6,
                        transition: "flex 0.3s ease",
                    }}
                >
                    {ZONAS_CERCADO_LIMA.map(z => {
                        const esActiva = z.id === zonaActiva;
                        const colorZona = NIVEL_COLOR[resumenPorZona[z.id].peor] || "#22c55e";
                        return (
                            <path
                                key={z.id}
                                d={z.d}
                                onClick={() => setZonaActiva(esActiva ? null : z.id)}
                                style={{ cursor: "pointer", transition: "fill 0.2s, stroke 0.2s" }}
                                fill={esActiva ? `${colorZona}bb` : "rgba(255,255,255,0.03)"}
                                stroke={esActiva ? colorZona : COLOR_GRID}
                                strokeWidth={esActiva ? 2.5 : 1}
                            />
                        );
                    })}
                </svg>

                {activa && (
                    <div style={{
                        flex: "1 1 220px", background: BG_INNER,
                        borderRadius: 6,
                        padding: 14, display: "flex", flexDirection: "column", justifyContent: "space-between",
                    }}>
                        <div>
                            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 8 }}>
                                <span style={{ fontSize: 12, fontWeight: 700, color: "var(--text)" }}>{activa.nombre}</span>
                                <NivelChip nivel={resumenActivo.peor} />
                            </div>
                            <div style={{ fontSize: 11, color: "#94a3b8", display: "flex", flexDirection: "column", gap: 6, marginTop: 12 }}>
                                <span>Total residencias: <strong style={{ color: "#e2e8f0" }}>{resumenActivo.count}</strong></span>
                                <span>Estado operativo: <strong style={{ color: "#22c55e" }}>Estable</strong></span>
                            </div>
                        </div>
                        <button className="db-btn db-btn--ghost" style={{ marginTop: 12, fontSize: 10, padding: "6px 10px" }} onClick={() => setZonaActiva(null)}>
                            Cerrar detalle
                        </button>
                    </div>
                )}
            </div>
        </Panel>
    );
}

function BarraTooltip({ active, payload }) {
    if (!active || !payload?.length) return null;
    const { name, val, color } = payload[0].payload;
    return (
        <div style={{
            background: "#0f1422", border: "1px solid rgba(255,255,255,0.08)",
            borderRadius: 8, padding: "8px 12px", boxShadow: "0 8px 24px rgba(0,0,0,0.4)",
        }}>
            <div style={{ display: "flex", alignItems: "center", gap: 7 }}>
                <span style={{ width: 8, height: 8, borderRadius: 2, background: color }} />
                <span style={{ fontSize: 11, color: "#cbd5e1" }}>{name}</span>
            </div>
            <div style={{ fontSize: 18, fontWeight: 800, color: "#fff", marginTop: 2 }}>{val}</div>
        </div>
    );
}

function BarraSimple({ title, right, data, dataKey = "val" }) {
    const idBase = useMemo(() => `bar-${Math.random().toString(36).slice(2, 8)}`, []);

    return (
        <Panel title={title} right={right}>
            <ResponsiveContainer width="100%" height={180}>
                <BarChart data={data} margin={{ top: 22, right: 8, left: -24, bottom: 0 }} barCategoryGap="28%">
                    <defs>
                        {data.map((entry, i) => (
                            <linearGradient key={i} id={`${idBase}-${i}`} x1="0" y1="0" x2="0" y2="1">
                                <stop offset="0%" stopColor={entry.color} stopOpacity={1} />
                                <stop offset="100%" stopColor={entry.color} stopOpacity={0.35} />
                            </linearGradient>
                        ))}
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke={COLOR_GRID} vertical={false} />
                    <XAxis dataKey="name" tick={{ ...TICK_STYLE, fontSize: 10 }} axisLine={AXIS_LINE} tickLine={false} interval={0} />
                    <YAxis tick={TICK_STYLE} axisLine={false} tickLine={false} allowDecimals={false} />
                    <Tooltip content={<BarraTooltip />} cursor={{ fill: "rgba(255,255,255,0.04)", radius: 6 }} />
                    <Bar
                        dataKey={dataKey}
                        radius={[6, 6, 2, 2]}
                        maxBarSize={38}
                        background={{ fill: "rgba(255,255,255,0.03)", radius: 6 }}
                        label={{ position: "top", fill: "#e2e8f0", fontSize: 11, fontWeight: 700 }}
                        animationDuration={600}
                    >
                        {data.map((_, i) => <Cell key={i} fill={`url(#${idBase}-${i})`} />)}
                    </Bar>
                </BarChart>
            </ResponsiveContainer>
        </Panel>
    );
}

function EdificioAIMonitorChart({ residencias }) {
    const datosIA = useMemo(() => {
        let fuego = 0, humo = 0, seguros = 0, sinDatos = 0;
        (residencias || []).forEach(r => {
            if (residenciaSinDatos(r)) sinDatos++;
            else if (r.fuego > 0) fuego += r.fuego;
            else if (r.humo > 0) humo += r.humo;
            else seguros++;
        });
        return [
            { name: "Fuego (IA)", val: fuego, color: "#f32424" },
            { name: "Humo (Sensores)", val: humo, color: "#8e11f5" },
            { name: "Operación Normal", val: seguros, color: "#12e60b" },
            { name: "Sin datos", val: sinDatos, color: COLOR_SIN_DATO },
        ];
    }, [residencias]);

    return (
        <BarraSimple
            title="Estado del sistema de visión e IA"
            right={<span style={{ fontSize: 10, color: "#b16bf7", fontFamily: "monospace" }}></span>}
            data={datosIA}
        />
    );
}

function EdificioAlertsSeverityChart({ residencias }) {
    const data = useMemo(() => {
        let criticas = 0, altas = 0, medias = 0, normales = 0, sinDatos = 0;
        (residencias || []).forEach(r => {
            if (residenciaSinDatos(r)) sinDatos++;
            else if (r.nivel === "CRITICAL") criticas++;
            else if (r.nivel === "HIGH") altas++;
            else if (r.nivel === "MEDIUM") medias++;
            else normales++;
        });
        return [
            { name: "Críticas", val: criticas, color: "#f32424" },
            { name: "Altas", val: altas, color: "#fd6b02" },
            { name: "Medias", val: medias, color: "#f5b411" },
            { name: "Normales", val: normales, color: "#12e60b" },
            { name: "Sin datos", val: sinDatos, color: COLOR_SIN_DATO },
        ];
    }, [residencias]);

    return <BarraSimple title="Distribución de severidad de alertas" data={data} />;
}

function SemanaTooltip({ active, payload, label }) {
    if (!active || !payload?.length) return null;
    return (
        <div style={{
            background: "#0f1422", border: "1px solid rgba(255,255,255,0.08)",
            borderRadius: 8, padding: "8px 12px", boxShadow: "0 8px 24px rgba(0,0,0,0.4)",
            minWidth: 110,
        }}>
            <div style={{ fontSize: 11, color: "#9aa8c7", marginBottom: 6 }}>{label}</div>
            {payload.map(p => (
                <div key={p.dataKey} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 14, marginTop: 3 }}>
                    <span style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 11, color: "#cbd5e1" }}>
                        <span style={{ width: 8, height: 8, borderRadius: "50%", background: p.color }} />
                        {p.name}
                    </span>
                    <span style={{ fontSize: 13, fontWeight: 800, color: "#fff" }}>{p.value}</span>
                </div>
            ))}
        </div>
    );
}

function ActividadSemanal({ data }) {
    const totalFuego = data.reduce((a, d) => a + d.fuego, 0);
    const totalHumo = data.reduce((a, d) => a + d.humo, 0);
    const hayDatos = totalFuego + totalHumo > 0;

    const Leyenda = ({ color, label, total }) => (
        <span style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 11, color: "#cbd5e1" }}>
            <span style={{ width: 8, height: 8, borderRadius: "50%", background: color }} />
            {label}
            <strong style={{ color: "#fff", fontWeight: 800 }}>{total}</strong>
        </span>
    );

    return (
        <Panel
            title="Actividad semanal"
            right={
                <span style={{ display: "flex", gap: 14 }}>
                    <Leyenda color="#ff7a1a" label="Fuego" total={totalFuego} />
                    <Leyenda color="#a78bfa" label="Humo" total={totalHumo} />
                </span>
            }
        >
            <div style={{ position: "relative", width: "100%", height: 200 }}>
                <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={data} margin={{ top: 10, right: 14, left: -22, bottom: 0 }}>
                        <defs>
                            <linearGradient id="gFuegoArea" x1="0" y1="0" x2="0" y2="1">
                                <stop offset="0%" stopColor="#ff7a1a" stopOpacity={0.45} />
                                <stop offset="100%" stopColor="#ff7a1a" stopOpacity={0} />
                            </linearGradient>
                            <linearGradient id="gHumoArea" x1="0" y1="0" x2="0" y2="1">
                                <stop offset="0%" stopColor="#a78bfa" stopOpacity={0.45} />
                                <stop offset="100%" stopColor="#a78bfa" stopOpacity={0} />
                            </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" stroke={COLOR_GRID} vertical={false} />
                        <XAxis dataKey="dia" tick={TICK_STYLE} axisLine={AXIS_LINE} tickLine={false} padding={{ left: 12, right: 12 }} />
                        <YAxis
                            tick={TICK_STYLE} axisLine={false} tickLine={false} allowDecimals={false}
                            domain={[0, dataMax => Math.max(dataMax, 4)]}
                        />
                        <Tooltip
                            content={<SemanaTooltip />}
                            cursor={{ stroke: "rgba(255,255,255,0.15)", strokeWidth: 1, strokeDasharray: "4 4" }}
                        />
                        <Area
                            type="monotone" dataKey="humo" name="Humo"
                            stroke="#a78bfa" strokeWidth={2.5} fill="url(#gHumoArea)"
                            dot={{ r: 3.5, fill: "#141a29", stroke: "#a78bfa", strokeWidth: 2 }}
                            activeDot={{ r: 5.5, fill: "#a78bfa", stroke: "#fff", strokeWidth: 2 }}
                            animationDuration={700}
                        />
                        <Area
                            type="monotone" dataKey="fuego" name="Fuego"
                            stroke="#ff7a1a" strokeWidth={2.5} fill="url(#gFuegoArea)"
                            dot={{ r: 3.5, fill: "#141a29", stroke: "#ff7a1a", strokeWidth: 2 }}
                            activeDot={{ r: 5.5, fill: "#ff7a1a", stroke: "#fff", strokeWidth: 2 }}
                            animationDuration={700}
                        />
                    </AreaChart>
                </ResponsiveContainer>

                {!hayDatos && (
                    <span style={{
                        position: "absolute", inset: 0, display: "flex", alignItems: "center",
                        justifyContent: "center", fontSize: 12, color: "#9aa8c7", pointerEvents: "none",
                    }}>
                        Sin alertas esta semana
                    </span>
                )}
            </div>
        </Panel>
    );
}

function AlertasHoyChart({ data }) {
    const total = data.reduce((a, d) => a + d.alertas, 0);
    const horaActual = new Date().getHours();
    const datosHastaAhora = data.map((d, i) => ({ ...d, alertas: i <= horaActual ? d.alertas : null }));

    return (
        <Panel
            title="Alertas hoy"
            right={
                <span style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 11, color: "#cbd5e1" }}>
                    <span style={{ width: 8, height: 8, borderRadius: "50%", background: "#818cf8" }} />
                    Alertas
                    <strong style={{ color: "#fff", fontWeight: 800 }}>{total}</strong>
                </span>
            }
        >
            <div style={{ position: "relative", width: "100%", height: 200 }}>
                <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={datosHastaAhora} margin={{ top: 10, right: 14, left: -22, bottom: 0 }}>
                        <defs>
                            <linearGradient id="gAlertasHoyArea" x1="0" y1="0" x2="0" y2="1">
                                <stop offset="0%" stopColor="#818cf8" stopOpacity={0.45} />
                                <stop offset="100%" stopColor="#818cf8" stopOpacity={0} />
                            </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" stroke={COLOR_GRID} vertical={false} />
                        <XAxis
                            dataKey="hora" tick={TICK_STYLE} axisLine={AXIS_LINE} tickLine={false}
                            interval={2} padding={{ left: 8, right: 8 }}
                        />
                        <YAxis
                            tick={TICK_STYLE} axisLine={false} tickLine={false} allowDecimals={false}
                            domain={[0, dataMax => Math.max(dataMax, 4)]}
                        />
                        <Tooltip
                            content={<SemanaTooltip />}
                            cursor={{ stroke: "rgba(255,255,255,0.15)", strokeWidth: 1, strokeDasharray: "4 4" }}
                        />
                        <Area
                            type="monotone" dataKey="alertas" name="Alertas"
                            stroke="#818cf8" strokeWidth={2.5} fill="url(#gAlertasHoyArea)"
                            dot={false}
                            activeDot={{ r: 5.5, fill: "#818cf8", stroke: "#fff", strokeWidth: 2 }}
                            connectNulls={false}
                            animationDuration={700}
                        />
                    </AreaChart>
                </ResponsiveContainer>

                {total === 0 && (
                    <span style={{
                        position: "absolute", inset: 0, display: "flex", alignItems: "center",
                        justifyContent: "center", fontSize: 12, color: "#9aa8c7", pointerEvents: "none",
                    }}>
                        Sin alertas hoy
                    </span>
                )}
            </div>
        </Panel>
    );
}

function FuenteEstadoBadge({ sinDatos, fuenteEstado }) {
    const fusion = !sinDatos && fuenteEstado === "fusion_camara_sensor";

    const cfg = sinDatos
        ? { color: COLOR_SIN_DATO, titulo: "Sin datos", detalle: "Cámaras y sensores sin conexión", camara: false, sensor: false }
        : fusion
            ? { color: "#ee1481", titulo: "Fusión cámara + sensores", detalle: "Ambas fuentes activas y combinadas", camara: true, sensor: true }
            : { color: "#1161f5", titulo: "Solo sensores", detalle: "Modo respaldo: cámara sin datos recientes", camara: false, sensor: true };

    const Chip = ({ Icon, label, ok }) => (
        <span style={{
            display: "inline-flex", alignItems: "center", gap: 5,
            fontSize: 11, fontWeight: 600,
            padding: "4px 10px", borderRadius: 4,
            color: ok ? "#1ff70c" : COLOR_SIN_DATO,
            background: ok ? "rgba(74,222,128,0.1)" : "rgba(100,116,139,0.1)",
        }}>
            <Icon size={14} />
            {label}
        </span>
    );

    return (
        <div style={{
            display: "flex", alignItems: "center", justifyContent: "space-between",
            gap: 16, flexWrap: "wrap", marginBottom: 16, padding: "14px 18px",
            background: "#141a29", borderRadius: 8,
            border: "none"
        }}>
            <div style={{ minWidth: 0 }}>
                <span style={{ fontSize: 11, fontWeight: 700, color: "#94a3b8" }}>
                    Clasificación: {cfg.titulo}
                </span>
                <p style={{ margin: "3px 0 0", fontSize: 12.5, color: "#cbd5e1" }}>{cfg.detalle}</p>
            </div>

            <div style={{ display: "flex", gap: 8 }}>
                <Chip Icon={MdVideocam} label="Cámaras" ok={cfg.camara} />
                <Chip Icon={MdSensors} label="Sensores" ok={cfg.sensor} />
            </div>
        </div>
    );
}

export default function Dashboard() {
    const role = localStorage.getItem("role") || "user";
    const navigate = useNavigate();
    const { showToast } = useToastGlobal();
    const welcomeShown = useRef(false);

    const [stats, setStats] = useState(null);
    const [residencias, setResidencias] = useState([]);
    const [alertas, setAlertas] = useState([]);
    const [rankingEdificios, setRankingEdificios] = useState([]);
    const [alertasHoy, setAlertasHoy] = useState([]);
    const [deteccionesRecientes, setDeteccionesRecientes] = useState([]);
    const [cargando, setCargando] = useState(true);
    const [welcome, setWelcome] = useState(null);

    useEffect(() => {
        if (welcomeShown.current) return;
        welcomeShown.current = true;
        const raw = sessionStorage.getItem("firesy_welcome");
        if (raw) {
            sessionStorage.removeItem("firesy_welcome");
            try { setWelcome(JSON.parse(raw)); } catch { setWelcome(null); }
        }
    }, []);

    useEffect(() => {
        let vivo = true;

        const cargarDatos = async (primera) => {
            try {
                const tasks = { stats: apiFetch("/auth/dashboard/stats") };

                if (role === "superadmin" || role === "adminlocal") {
                    tasks.residencias = apiFetch("/monitoreo/monitor/live");
                    tasks.detecciones = obtenerHistorial()
                        .then(res => {
                            const arr = Array.isArray(res.data) ? res.data : (res.data?.data ?? []);
                            return arr.filter(d => d.fuego > 0 || d.humo > 0);
                        })
                        .catch(() => []);
                }
                if (role === "superadmin") {
                    tasks.ranking = apiFetch("/monitoreo/edificios/ranking").catch(() => []);
                    tasks.alertasHoy = apiFetch("/alertas/por-hora/hoy").catch(() => []);
                }
                if (role === "user") {
                    tasks.alertas = apiFetch("/alertas/historial?page=1&limit=5");
                }

                const keys = Object.keys(tasks);
                const values = await Promise.all(Object.values(tasks));
                if (!vivo) return;
                const results = Object.fromEntries(keys.map((k, i) => [k, values[i]]));

                setStats(results.stats);
                if (role === "superadmin" || role === "adminlocal") {
                    setResidencias(Array.isArray(results.residencias) ? results.residencias : []);
                    setDeteccionesRecientes(results.detecciones || []);
                }
                if (role === "superadmin") {
                    setRankingEdificios(Array.isArray(results.ranking) ? results.ranking : []);
                    setAlertasHoy(Array.isArray(results.alertasHoy) ? results.alertasHoy : []);
                }
                if (role === "user") {
                    setAlertas(results.alertas?.data || []);
                }
            } catch (e) {
                console.error("Error dashboard:", e);
            } finally {
                if (primera && vivo) setCargando(false);
            }
        };

        cargarDatos(true);
        const id = setInterval(() => cargarDatos(false), INTERVALO_REFRESCO_MS);
        return () => {
            vivo = false;
            clearInterval(id);
        };
    }, [role]);

    const handleCloseBanner = () => {
        const w = welcome;
        setWelcome(null);
        if (w) showToast(w.titulo, w.descripcion, "success");
    };

    const nombre = localStorage.getItem("userName") || "Usuario";
    const userData = JSON.parse(localStorage.getItem("userData") || "{}");
    const vivienda = userData?.vivienda || {};

    if (cargando) return (
        <div className="db-page">
            {welcome && <WelcomeBanner onClose={handleCloseBanner} />}
            <div className="db-spinner-wrap"><div className="db-spinner" /></div>
        </div>
    );

    const sensores = stats?.sensores || {};
    const nivelGeneral = stats?.estado_sistema || "NORMAL";
    const fuenteEstado = stats?.fuente_estado || null;
    const colorNivel = NIVEL_COLOR[nivelGeneral] || "#22c55e";

    const alertasActivas = residencias.filter(r => ["CRITICAL", "HIGH"].includes(r.nivel)).length;
    const totalResidencias = residencias.length || stats?.total_residencias || 0;
    const totalCamaras = residencias.reduce((a, r) => a + (r.camaras?.length || 0), 0) || stats?.total_camaras || 0;
    const camarasOnline = residencias.filter(r => r.camaras?.some(c => c.activa)).length;
    const criticasTotal = residencias.filter(r => r.nivel === "CRITICAL").length;
    const totalFuego = residencias.reduce((a, r) => a + (r.fuego || 0), 0);
    const totalHumo = residencias.reduce((a, r) => a + (r.humo || 0), 0);
    const totalEdificios = rankingEdificios.length || new Set(residencias.map(r => extraerEdificio(r.location_id))).size;
    const offlineCountGlobal = contarOffline(residencias);
    const segurasCount = residencias.filter(r => ["NORMAL", "LOW"].includes(r.nivel)).length;
    const atencionCount = residencias.filter(r => r.nivel === "MEDIUM").length;
    const criticasCount = residencias.filter(r => ["HIGH", "CRITICAL"].includes(r.nivel)).length;
    const scorePromedioEdificio = residencias.length > 0
        ? Math.round(residencias.reduce((a, r) => a + (r.score || 0), 0) / residencias.length)
        : 0;

    const totalEventosUser = alertas.length;
    const fuegoUser = alertas.filter(a => a.tipo === "FIRE").length;
    const humoUser = alertas.filter(a => a.tipo === "SMOKE").length;

    const sinDatosGlobal = residencias.length > 0 && residencias.every(residenciaSinDatos);
    const sensoresOffline = sensorOffline(stats);
    const camarasOffline = stats?.camaras_activas === 0;
    const sinDatosUser = sensoresOffline && camarasOffline;
    const lectura = (v) => (sensoresOffline || v == null ? null : v);

    const datosSemana = alertasPorDia(deteccionesRecientes);
    const datosHoy = alertasHoy.length === 24 ? alertasHoy : alertasPorHora([]);

    const tituloEstadoUser = sinDatosUser
        ? "Sin datos de tus dispositivos"
        : nivelGeneral === "CRITICAL" ? "¡Alerta crítica activa!"
            : nivelGeneral === "HIGH" ? "Alerta de alto riesgo"
                : nivelGeneral === "MEDIUM" ? "Riesgo moderado"
                    : sensoresOffline ? "Sin lecturas de sensores"
                        : "Tu hogar está seguro";

    const descripcionEstadoUser = sinDatosUser
        ? "Tus sensores y cámaras están sin conexión. No podemos confirmar el estado de tu hogar."
        : nivelGeneral === "CRITICAL" || nivelGeneral === "HIGH"
            ? "Se detectó actividad peligrosa. Revisa tus cámaras."
            : sensoresOffline
                ? "Tus sensores están sin conexión. El estado se basa solo en las cámaras."
                : "No se detectaron amenazas en este momento.";

    const badgeUser = sinDatosUser
        ? "Sin datos"
        : nivelGeneral === "NORMAL" || nivelGeneral === "LOW" ? "Sin riesgo" : nivelGeneral;

    const layoutDosColumnas = (ancho) => ({
        display: "grid", gridTemplateColumns: `1fr ${ancho}px`, gap: 16, alignItems: "start",
    });
    const columna = { display: "flex", flexDirection: "column", gap: 16 };

    const colorFuente = sinDatosGlobal ? COLOR_SIN_DATO : fuenteEstado === "fusion_camara_sensor" ? "#4ade80" : "#f5b411";
    const textoFuente = sinDatosGlobal
        ? "Clasificación: Sin datos (cámaras y sensores sin conexión)"
        : fuenteEstado === "fusion_camara_sensor"
            ? "Clasificación: Fusión cámara + sensores"
            : "Clasificación: Solo sensores (modo respaldo — cámara sin datos recientes)";

    const tarjetasSensores = [
        { label: "Humo", val: lectura(sensores.humo), max: 900, color: "#c1c2c1", icon: <TbWind size={26} color="#c1c2c1" />, iconBg: "rgba(193,194,193,0.1)" },
        { label: "Gas", val: lectura(sensores.gas), max: 800, color: "#05a3ec", icon: <FaFire size={24} color="#05a3ec" />, iconBg: "rgba(5,163,236,0.1)" },
        { label: "Temp.", val: lectura(sensores.temperatura), max: 100, color: "#ff0195", icon: <WiThermometer size={32} color="#ff0195" />, iconBg: "rgba(255,1,149,0.1)", unidad: "°C" },
        { label: "CO", val: lectura(sensores.co), max: 200, color: "#ab61ff", icon: <BsCloudFog2 size={24} color="#ab61ff" />, iconBg: "rgba(171,97,255,0.1)" },
        { label: "Humedad", val: lectura(sensores.humedad), max: 100, color: "#aef838", icon: <IoWaterOutline size={26} color="#aef838" />, iconBg: "rgba(174,248,56,0.15)", unidad: "%" },
    ];

    const historialOrdenado = [...(stats?.historial || [])]
        .sort((a, b) => String(a.fecha).localeCompare(String(b.fecha)))
        .map((h) => ({ ...h, full: String(h.fecha ?? "") }));

    const leyendaHistorial = [
        { label: "Humo", color: "#c1c2c1", key: "humo" },
        { label: "Gas", color: "#05a3ec", key: "gas" },
        { label: "Temperatura", color: "#ff0195", key: "temperatura" },
        { label: "CO", color: "#ab61ff", key: "co" },
        { label: "Humedad", color: "#aef838", key: "humedad" },
    ].filter(s => stats?.historial?.[0]?.[s.key] !== undefined);

    return (
        <div className="db-page">
            {welcome && <WelcomeBanner onClose={handleCloseBanner} />}

            {role === "superadmin" && (
                <>
                    <HeroBanner
                        fondo={bannerSuperAdmin}
                        icon={iconSuperAdmin}
                        nombre={nombre}
                        subtitulo="Panel de administración global"
                        badge="Super Admin"
                        acento={ACENTO_ROL.superadmin}
                        accion={{ label: "Ver monitoreo", onClick: () => navigate("/monitoreo_ai") }}
                        metricas={[
                            { label: "Cámaras online", val: `${camarasOnline}/${totalCamaras}`, Icon: MdVideocam },
                            { label: "Nivel global", val: sinDatosGlobal ? "—" : nivelGeneral, Icon: MdShield },
                            { label: "Residencias Totales", val: totalResidencias, Icon: MdHome },
                            { label: "Alertas críticas", val: criticasTotal, Icon: RiFireFill },
                            { label: "Dispositivos offline", val: offlineCountGlobal, Icon: MdWifiOff },
                        ]}
                    />

                    {(fuenteEstado || sinDatosGlobal) && (
                        <FuenteEstadoBadge sinDatos={sinDatosGlobal} fuenteEstado={fuenteEstado} />
                    )}

                    <div style={layoutDosColumnas(300)}>
                        <div style={columna}>

                            <AlertasHoyChart data={datosHoy} />

                            <div style={{ display: "grid", gridTemplateColumns: "1.5fr 1fr", gap: 16 }}>
                                <MapaZonasCercadoLima residencias={residencias} />
                                <Panel title="Distribución de riesgo por residencias" style={{ height: "100%" }}>
                                    <HistogramaRiesgo residencias={residencias} />
                                </Panel>
                            </div>

                            <Panel title="Edificios: ranking de riesgo (Tiempo real)">
                                <RankingEdificios data={rankingEdificios} />
                            </Panel>

                            <Panel title="Estado de sensores por departamento (en tiempo real)">
                                <SensorHeatGrid residencias={residencias} mostrarEdificio />
                            </Panel>
                        </div>

                        <div style={columna}>
                            <Panel title="Tipo de eventos">
                                <div className="db-eventos-lista" style={{ marginTop: 0 }}>
                                    {[
                                        { label: "Fuego", val: totalFuego, color: "#f32424", icon: <RiFireFill size={20} color="#f32424" /> },
                                        { label: "Humo", val: totalHumo, color: "#9489cf", icon: <TbAlarmSmoke size={20} color="#8598e9" /> },
                                    ].map(e => (
                                        <div key={e.label} className="db-evento-row">
                                            <span className="db-evento-label" style={{ display: "inline-flex", alignItems: "center", gap: 5 }}>{e.icon} {e.label}</span>
                                            <div className="db-barra-track db-barra-track--sm">
                                                <div className="db-barra-fill" style={{ width: `${Math.min((e.val / Math.max(totalFuego + totalHumo, 1)) * 100, 100)}%`, background: e.color }} />
                                            </div>
                                            <span className="db-evento-val" style={{ color: e.color }}>{e.val}</span>
                                        </div>
                                    ))}
                                </div>
                            </Panel>

                            <Panel title="Dispositivos offline">
                                <DispositivosOffline residencias={residencias} />
                            </Panel>

                            <Panel title="Alertas recientes" right={<VerTodasBtn onClick={() => navigate("/monitoreo_ai")} />}>
                                <ListaDeteccionesRecientes
                                    detecciones={deteccionesRecientes}
                                    mostrarEdificio
                                    onClick={() => navigate("/monitoreo_ai")}
                                />
                            </Panel>
                        </div>
                    </div>
                </>
            )}

            {role === "adminlocal" && (
                <>
                    <HeroBanner
                        fondo={bannerAdminLocal}
                        icon={iconAdminLocal}
                        nombre={nombre}
                        subtitulo={`Edificio · ${vivienda.location_id || "—"}`}
                        badge="Admin Local"
                        acento={ACENTO_ROL.adminlocal}
                        accion={{ label: "Ver monitoreo", onClick: () => navigate("/monitoreo_ai") }}
                        metricas={[
                            { label: "Residentes", val: stats?.total_residencias ?? totalResidencias, Icon: MdPeople },
                            { label: "Cámaras", val: `${camarasOnline}/${totalCamaras}`, Icon: MdVideocam },
                            { label: "Alertas activas", val: alertasActivas, Icon: MdNotificationsActive },
                            { label: "Nivel zona", val: sinDatosGlobal ? "—" : nivelGeneral, Icon: MdShield },
                            { label: "Críticas", val: criticasCount, Icon: RiFireFill },
                        ]}
                    />

                    <div style={layoutDosColumnas(300)}>
                        <div style={columna}>
                            <ActividadSemanal data={datosSemana} />

                            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
                                <EdificioAIMonitorChart residencias={residencias} />
                                <EdificioAlertsSeverityChart residencias={residencias} />
                            </div>

                            <Panel title="Estado de sensores por departamento">
                                <SensorHeatGrid residencias={residencias} />
                            </Panel>

                            <Panel title="Estado de residencias: mi edificio">
                                <GridResidencias residencias={residencias} />
                            </Panel>
                        </div>

                        <div style={columna}>
                            <EstadoCard
                                nivel={nivelGeneral}
                                sinDatos={sinDatosGlobal}
                                etiqueta=""
                                titulo={
                                    sinDatosGlobal ? "Sin datos del edificio"
                                        : alertasActivas > 0 ? `${alertasActivas} alerta${alertasActivas > 1 ? "s" : ""} activa${alertasActivas > 1 ? "s" : ""}`
                                            : "Edificio seguro"
                                }
                                descripcion={
                                    sinDatosGlobal ? "Todos los dispositivos están sin conexión. No se puede confirmar el estado."
                                        : alertasActivas > 0 ? "Revisa las residencias en alerta."
                                            : "No se detectaron amenazas."
                                }
                                tituloSize={20}
                            />

                            <Panel title="Riesgo promedio del edificio" bodyStyle={{ display: "flex", justifyContent: "center" }}>
                                <GaugeRiesgo
                                    score={scorePromedioEdificio}
                                    color={colorNivel}
                                    sinDatos={sinDatosGlobal}
                                    label={<>Riesgo<br />promedio</>}
                                />
                            </Panel>

                            <Panel title="Dispositivos offline">
                                <DispositivosOffline residencias={residencias} />
                            </Panel>

                            <Panel title="Alertas recientes" right={<VerTodasBtn onClick={() => navigate("/monitoreo_ai")} label="Ver" />}>
                                <ListaDeteccionesRecientes
                                    detecciones={deteccionesRecientes}
                                    onClick={() => navigate("/monitoreo_ai")}
                                />
                            </Panel>
                        </div>
                    </div>
                </>
            )}

            {role === "user" && (
                <>
                    <HeroBanner
                        fondo={bannerResidente}
                        icon={iconResidente}
                        nombre={nombre}
                        subtitulo={`${vivienda.direccion || "—"}${vivienda.numero_residencia ? ` · ${vivienda.numero_residencia}` : ""}`}
                        badge={badgeUser}
                        acento={ACENTO_ROL.user}
                        metricas={[
                            {
                                label: "Score riesgo",
                                val: sinDatosUser ? "—" : (stats?.probabilidad_ia?.toFixed(0) || 0),
                                sub: sinDatosUser ? undefined : "/100",
                                Icon: MdSpeed,
                            },
                            { label: "Fuego", val: fuegoUser, Icon: RiFireFill },
                            { label: "Humo", val: humoUser, Icon: TbAlarmSmoke },
                            { label: "Total alertas", val: totalEventosUser, Icon: MdNotificationsActive },
                        ]}
                    />

                    <div style={layoutDosColumnas(280)}>
                        <div style={columna}>
                            <EstadoCard
                                nivel={nivelGeneral}
                                sinDatos={sinDatosUser || (sensoresOffline && ["NORMAL", "LOW"].includes(nivelGeneral))}
                                etiqueta=""
                                titulo={tituloEstadoUser}
                                descripcion={descripcionEstadoUser}
                            />

                            <Panel
                                title="Mis sensores"
                                right={sensoresOffline && (
                                    <span style={{ fontSize: 11, color: COLOR_SIN_DATO, display: "flex", alignItems: "center", gap: 5 }}>
                                        <MdWifiOff size={14} /> Sin conexión
                                    </span>
                                )}
                            >
                                <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                                    {tarjetasSensores.map(s => {
                                        const sinLectura = s.val == null;
                                        const colorS = sinLectura ? COLOR_SIN_DATO : s.color;
                                        return (
                                            <div key={s.label} style={{
                                                flex: "1 1 100px", minWidth: 90, background: BG_INNER,
                                                borderRadius: "var(--radius-sm)", padding: "16px 12px",
                                                display: "flex", flexDirection: "column", alignItems: "center", gap: 8,
                                                opacity: sinLectura ? 0.7 : 1,
                                            }}>
                                                <div style={{
                                                    width: 52, height: 52, borderRadius: "50%",
                                                    background: sinLectura ? "rgba(100,116,139,0.12)" : s.iconBg,
                                                    display: "flex", alignItems: "center", justifyContent: "center",
                                                    filter: sinLectura ? "grayscale(1)" : "none",
                                                }}>
                                                    {s.icon}
                                                </div>
                                                <span style={{ fontSize: 11, fontWeight: 600, color: "#6b7786", textTransform: "uppercase", letterSpacing: "0.08em" }}>{s.label}</span>
                                                <div style={{ width: "100%", height: 3, background: "rgba(255,255,255,0.1)", borderRadius: 2, overflow: "hidden" }}>
                                                    <div style={{ height: "100%", width: `${sinLectura ? 0 : Math.min((s.val / s.max) * 100, 100)}%`, background: colorS, borderRadius: 2, transition: "width 0.4s" }} />
                                                </div>
                                                <span
                                                    title={sinLectura ? "Sensor sin conexión" : undefined}
                                                    style={{ fontSize: 20, fontWeight: 700, color: colorS, letterSpacing: "-0.02em" }}
                                                >
                                                    {sinLectura ? "—" : `${s.val}${s.unidad || ""}`}
                                                </span>
                                            </div>
                                        );
                                    })}
                                </div>
                            </Panel>

                            <Panel title="Historial de sensores">
                                {sensoresOffline && (
                                    <p style={{ margin: "0 0 10px", fontSize: 11, color: "#f1d48875" }}>
                                        Tus sensores están sin conexión. Se muestra el historial hasta su última conexión.
                                    </p>
                                )}

                                <div style={{
                                    position: "relative",
                                    opacity: sensoresOffline ? 0.35 : 1,
                                    filter: sensoresOffline ? "grayscale(1)" : "none",
                                    transition: "opacity 0.3s",
                                }}>
                                    {historialOrdenado.length < 2 ? (
                                        <Vacio alto={210} texto="Aún no hay lecturas para esta gráfica." />
                                    ) : (
                                        <ResponsiveContainer width="100%" height={210}>
                                            <AreaChart data={historialOrdenado} margin={{ top: 8, right: 12, left: -10, bottom: 0 }}>
                                                <defs>
                                                    {leyendaHistorial.map(({ key, color }) => (
                                                        <Fragment key={key}>{areaGrad(`gDb-${key}`, color, 0.28)}</Fragment>
                                                    ))}
                                                </defs>

                                                <CartesianGrid stroke="rgba(255,255,255,0.05)" strokeDasharray="3 6" vertical={false} />
                                                <XAxis
                                                    dataKey="fecha"
                                                    {...AXIS}
                                                    minTickGap={30}
                                                    tickFormatter={(v) => (v ? String(v).split(":").slice(0, 2).join(":") : "")}
                                                />
                                                <YAxis {...AXIS} />
                                                <Tooltip content={<CustomTooltip />} cursor={CURSOR_LINE} />

                                                {leyendaHistorial.map(({ key, label, color }) => (
                                                    <Area
                                                        key={key}
                                                        type="monotone"
                                                        dataKey={key}
                                                        name={label}
                                                        stroke={color}
                                                        strokeWidth={2.5}
                                                        fill={`url(#gDb-${key})`}
                                                        isAnimationActive={false}
                                                        activeDot={DOT(color)}
                                                    />
                                                ))}
                                            </AreaChart>
                                        </ResponsiveContainer>
                                    )}

                                    {sensoresOffline && historialOrdenado.length >= 2 && (
                                        <span style={{
                                            position: "absolute", inset: 0, display: "flex", alignItems: "center",
                                            justifyContent: "center", fontSize: 12, fontWeight: 600, color: "#cbd5e1",
                                        }}>
                                            Sin transmisión de sensores
                                        </span>
                                    )}
                                </div>

                                {historialOrdenado.length >= 2 && (
                                    <div style={{ display: "flex", justifyContent: "center", gap: 14, flexWrap: "wrap", fontSize: 11, color: "#cbd5e1", marginTop: 8 }}>
                                        {leyendaHistorial.map(({ label, color }) => (
                                            <span key={label} style={{ display: "inline-flex", alignItems: "center", gap: 5 }}>
                                                <i style={{ width: 8, height: 8, borderRadius: "50%", background: color, display: "inline-block" }} />
                                                {label}
                                            </span>
                                        ))}
                                    </div>
                                )}
                            </Panel>

                            <ResumenRiesgoCard
                                stats={stats}
                                nivelGeneral={nivelGeneral}
                                sinDatos={sinDatosUser}
                                sensoresOffline={sensoresOffline}
                            />
                        </div>

                        <div style={columna}>
                            <Panel title="Racha sin alertas">
                                <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                                    <div style={{ width: 42, height: 42, borderRadius: "50%", background: BG_INNER, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                                        <img src={fireIcon} alt="" style={{ width: 30, height: 30, objectFit: "contain" }} />
                                    </div>
                                    <span style={{ fontSize: 28, fontWeight: 800, color: "var(--text)" }}>
                                        {stats?.racha_semanas ?? 0}
                                        <span style={{ fontSize: 16, fontWeight: 700, marginLeft: 6 }}>semanas</span>
                                    </span>
                                </div>
                                <div style={{ marginTop: 12, paddingTop: 10, borderTop: "1px solid var(--line)", display: "flex", alignItems: "center", gap: 6 }}>
                                    <span style={{ fontSize: 12, color: "#e5e8ee" }}>↗</span>
                                    <span style={{ fontSize: 12, color: "#cdd6e4" }}>
                                        Mejor racha: <span style={{ color: "#8c9ab4" }}>{stats?.mejor_racha ?? 0} semanas</span>
                                    </span>
                                </div>
                            </Panel>

                            <Panel title="Mi vivienda">
                                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px 8px" }}>
                                    {[
                                        { label: "Registrado", val: userData?.fecha_registro ? new Date(userData.fecha_registro).toLocaleDateString("es-PE", { month: "short", year: "numeric" }) : "—" },
                                        { label: "Torre / Bloque", val: vivienda.location_id?.split("-")[2] || "—" },
                                        { label: "Cámaras", val: stats?.total_camaras ?? 0 },
                                        { label: "Sensores", val: stats?.total_sensores ?? 0 },
                                    ].map(({ label, val }) => (
                                        <div key={label}>
                                            <p style={{ margin: 0, fontSize: 11, color: "#707c8f" }}>{label}</p>
                                            <p style={{ margin: "2px 0 0", fontSize: 14, fontWeight: 700, color: "#e2e8f0" }}>{val}</p>
                                        </div>
                                    ))}
                                </div>
                            </Panel>

                            <Panel title="Últimas alertas" right={<VerTodasBtn onClick={() => navigate("/alertas")} />}>
                                <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                                    {alertas.slice(0, 5).map((a, i) => {
                                        const esFuego = a.fuego > 0;
                                        const esHumo = !esFuego && a.humo > 0;
                                        const tipoTexto = esFuego
                                            ? "Incendio detectado por cámara"
                                            : esHumo ? "Humo detectado por sensor" : "Actividad inusual detectada";
                                        return (
                                            <div
                                                key={i}
                                                onClick={() => navigate("/alertas")}
                                                className={`db-borde ${a.nivel === "CRITICAL" ? "db-borde--critica" : ""}`}
                                                style={{
                                                    display: "flex", alignItems: "center", gap: 10,
                                                    padding: "5px 7px", borderRadius: 8, cursor: "pointer",
                                                    background: BG_INNER, transition: "background 0.15s",
                                                }}
                                                onMouseEnter={e => { e.currentTarget.style.background = BG_HOVER; }}
                                                onMouseLeave={e => { e.currentTarget.style.background = "#0f1422"; }}
                                            >
                                                <div style={{ width: 30, height: 30, borderRadius: "50%", flexShrink: 0, background: "#1c2630", display: "flex", alignItems: "center", justifyContent: "center" }}>
                                                    {esFuego ? <RiFireFill size={14} color="#f11909" />
                                                        : esHumo ? <TbAlarmSmoke size={14} color="#51b1ff" />
                                                            : <MdShield size={14} color="#7614d1" />}
                                                </div>
                                                <div style={{ flex: 1, minWidth: 0 }}>
                                                    <p style={{ margin: 0, fontSize: 12, fontWeight: 600, color: "#e2e8f0", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{tipoTexto}</p>
                                                    <p style={{ margin: "2px 0 0", fontSize: 11, color: "#79899c", fontWeight: 500 }}>{formatTiempoAlerta(a.timestamp)}</p>
                                                </div>
                                                <NivelChip nivel={a.nivel} size={10} />
                                            </div>
                                        );
                                    })}
                                    {alertas.length === 0 && <p className="db-empty">Sin alertas recientes</p>}
                                </div>
                            </Panel>
                        </div>
                    </div>
                </>
            )}
        </div>
    );
}