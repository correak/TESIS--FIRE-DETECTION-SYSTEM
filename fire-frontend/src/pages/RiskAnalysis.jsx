import { useState, useEffect, useMemo, useRef } from "react";
import {
    LineChart, Line, BarChart, Bar, PieChart, Pie, Cell,
    XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid,
    Legend, RadarChart, Radar, PolarGrid, PolarAngleAxis,
} from "recharts";
import "../styles/riskanalysis.css";
import homeIcon from "../assets/images/home_icon.png";
import RiskIcon from "../assets/images/riesgo_rsik.png";
import React from "react";

import { FiInfo } from "react-icons/fi";
import { FaChevronDown } from "react-icons/fa6";
import { FiAlertOctagon, FiAlertTriangle, FiEye, FiCheckCircle } from "react-icons/fi";

const NIVEL_COLOR = { CRITICAL: "#ef4444", HIGH: "#f97316", MEDIUM: "#fbbf24", LOW: "#17bd41", NORMAL: "#27f070" };
const NIVEL_BG = { CRITICAL: "rgba(0, 0, 0, 0.49)", HIGH: "rgba(0, 0, 0, 0.49)", MEDIUM: "rgba(0, 0, 0, 0.49)", LOW: "rgba(0, 0, 0, 0.49)", NORMAL: "rgba(7, 7, 7, 0.81)" };
const NIVEL_LABEL = { CRITICAL: "Crítico", HIGH: "Alto", MEDIUM: "Medio", LOW: "Normal", NORMAL: "Normal" };
const FASE_COLOR = { SIN_FUEGO: "#58c23d", IGNICION: "#f1b10e", CRECIMIENTO: "#f36b0a", FLASHOVER: "#fd1d1d", DECAY: "#94a3b8" };
const FASE_LABEL = { SIN_FUEGO: "Sin fuego", IGNICION: "Ignición", CRECIMIENTO: "Crecimiento", FLASHOVER: "Flashover", DECAY: "Decaimiento" };
const PALETTE = ["#6366f1", "#f97316", "#ef4444", "#4ade80", "#fbbf24", "#818cf8", "#148baf"];
const URGENCIA_COLOR = { INMEDIATA: "#ef4444", CRITICA: "#f97316", ALTA: "#fbbf24", MODERADA: "#4ade80" };

const sonarAlarma = () => {
    const ctx = new AudioContext();

    const beep = (freq, start, duration) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.frequency.value = freq;
        osc.type = "square";
        gain.gain.setValueAtTime(0.3, ctx.currentTime + start);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + start + duration);
        osc.start(ctx.currentTime + start);
        osc.stop(ctx.currentTime + start + duration);
    };

    beep(880, 0.0, 0.3);
    beep(880, 0.4, 0.3);
    beep(880, 0.8, 0.3);
};

/* Tabs  */
function RaTabs({ tabs, activo, onChange }) {
    return (
        <div className="ra-tabs">
            {tabs.map(([k, l], i) => (
                <span key={k} className="ra-tabs-item-wrap">
                    {i > 0 && <span className="ra-tabs-sep"></span>}
                    <button
                        className={`ra-tab ${activo === k ? "activo" : ""}`}
                        onClick={() => onChange(k)}
                    >
                        {l}
                    </button>
                </span>
            ))}
        </div>
    );
}

function NivelBadge({ nivel }) {
    const n = nivel || "NORMAL";
    return (
        <span className="ra-nivel-badge" style={{ background: NIVEL_BG[n] }}>
            <span className="ra-dot" style={{ background: NIVEL_COLOR[n] }} />
            <span style={{ color: "#ffffff" }}>{NIVEL_LABEL[n] || n}</span>
        </span>
    );
}

function MiniBar({ valor, max, color }) {
    const pct = Math.min((valor / max) * 100, 100);
    return (
        <div className="ra-barra-track">
            <div className="ra-barra-fill" style={{ width: `${pct}%`, background: color }} />
        </div>
    );
}

const CustomTooltip = ({ active, payload, label }) => {
    if (!active || !payload?.length) return null;
    return (
        <div className="ra-tooltip">
            <p style={{ color: "#64748b", marginBottom: 4 }}>{label}</p>
            {payload.map((p, i) => (
                <p key={i} style={{ color: p.color, margin: "2px 0" }}>{p.name}: <b>{p.value}</b></p>
            ))}
        </div>
    );
};

function GaugeScore({ score, nivel }) {
    const color = NIVEL_COLOR[nivel] || "#a78bfa";
    const pct = Math.min(score, 100);
    const dash = (pct / 100) * 173;
    const angle = -135 + (pct / 100) * 270;
    return (
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
            <svg viewBox="0 0 140 95" width="150" height="150">
                <path d="M15,78 A55,55 0 1,1 105,78" fill="none" stroke="#b6b6b634" strokeWidth="9" strokeLinecap="round" />
                <path d="M15,78 A55,55 0 1,1 105,78" fill="none" stroke={color} strokeWidth="9"
                    strokeLinecap="round" strokeDasharray={`${dash} 173`} />
                <g transform={`rotate(${angle},60,78)`}>
                    <line x1="60" y1="78" x2="60" y2="32" stroke={color} strokeWidth="2" strokeLinecap="round" />
                    <circle cx="60" cy="78" r="4" fill={color} />
                </g>
                <text x="60" y="68" textAnchor="middle" fill={color} fontSize="14" fontWeight="600">
                    {score.toFixed(1)}
                </text>
            </svg>
            <span className="ra-nivel-badge" style={{ color, background: NIVEL_BG[nivel] }}>{nivel}</span>
        </div>
    );
}

const FASE_ORDEN = ["SIN_FUEGO", "IGNICION", "CRECIMIENTO", "FLASHOVER", "DECAY"];

function FaseStepper({ fase }) {
    const idx = FASE_ORDEN.indexOf(fase);
    return (
        <div>
            <p className="ra-section-label">Fase del incendio</p>
            <div style={{ display: "flex", alignItems: "center", gap: 0 }}>
                {FASE_ORDEN.map((f, i) => (
                    <div key={f} style={{ display: "flex", alignItems: "center", flex: i < FASE_ORDEN.length - 1 ? 1 : "none" }}>
                        <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
                            <div style={{
                                width: 10, height: 10, borderRadius: "50%",
                                background: i === idx ? FASE_COLOR[f] : "#2c3d58",
                                boxShadow: i === idx ? `0 0 8px ${FASE_COLOR[f]}` : "none",
                            }} />
                            <span style={{
                                fontSize: 11,
                                color: i === idx ? FASE_COLOR[f] : "#475569",
                                marginTop: 4,
                                fontWeight: i === idx ? 700 : 400
                            }}>
                                {FASE_LABEL[f]}
                            </span>
                        </div>
                        {i < FASE_ORDEN.length - 1 && (
                            <div style={{ height: 2, flex: 1, background: i < idx ? "#6366f1" : "#293547", marginBottom: 14 }} />
                        )}
                    </div>
                ))}
            </div>
        </div>
    );
}

function RiskSuperAdmin({ token }) {
    const [liveData, setLiveData] = useState([]);
    const [historial, setHistorial] = useState([]);
    const [stats, setStats] = useState(null);
    const [cargando, setCargando] = useState(true);
    const [tab, setTab] = useState("resumen");
    const [selLoc, setSelLoc] = useState(null);
    const [filtros, setFiltros] = useState({ nivel: "", fecha: "" });
    const [tooltipActivo, setTooltipActivo] = useState(null);
    const alarmaActivaRef = useRef(false);
    const [selectAbierto, setSelectAbierto] = useState(false);

    useEffect(() => {
        const tieneCritico = liveData.some(d => d.nivel === "CRITICAL");

        if (tieneCritico && !alarmaActivaRef.current) {
            alarmaActivaRef.current = true;
            sonarAlarma();
        }

        if (!tieneCritico) {
            alarmaActivaRef.current = false;
        }
    }, [liveData]);


    const opcionesNivel = [
        { value: "", label: "Todos los niveles", color: "#64748b" },
        { value: "CRITICAL", label: "Crítico", color: "#ef4444" },
        { value: "HIGH", label: "Alto", color: "#f97316" },
        { value: "MEDIUM", label: "Medio", color: "#fbbf24" },
        { value: "LOW", label: "Normal", color: "#4ade80" },
    ];

    useEffect(() => {
        const fetchAll = async () => {
            try {
                setCargando(true);
                const [liveRes, statsRes, histRes] = await Promise.all([
                    fetch(`${import.meta.env.VITE_API_URL}/monitoreo/monitor/live`, { headers: { Authorization: `Bearer ${token}`, "ngrok-skip-browser-warning": "true" } }),
                    fetch(`${import.meta.env.VITE_API_URL}/monitoreo/historial/analisis/stats`, { headers: { Authorization: `Bearer ${token}`, "ngrok-skip-browser-warning": "true" } }),
                    fetch(`${import.meta.env.VITE_API_URL}/monitoreo/historial/analisis?limit=100`, { headers: { Authorization: `Bearer ${token}`, "ngrok-skip-browser-warning": "true" } }),
                ]);
                const live = await liveRes.json();
                const st = await statsRes.json();
                const hist = await histRes.json();
                setLiveData(Array.isArray(live) ? live : []);
                setStats(st);
                setHistorial(hist.data || []);
                if (!selLoc && live.length > 0) setSelLoc(live[0]);
            } catch (e) { console.error(e); }
            finally { setCargando(false); }
        };
        fetchAll();
        const iv = setInterval(fetchAll, 5000);
        return () => clearInterval(iv);
    }, [token]);

    const donaData = useMemo(() => {
        if (!stats?.niveles) return [];
        return Object.entries(stats.niveles)
            .filter(([, v]) => v > 0)
            .map(([k, v]) => ({ name: NIVEL_LABEL[k] || k, value: v, color: NIVEL_COLOR[k] }));
    }, [stats]);

    const hrrData = useMemo(() =>
        (stats?.hrr_serie || []).map((v, i) => ({ t: i + 1, hrr: v })),
        [stats]);

    const radarData = useMemo(() => {
        if (!selLoc) return [];
        return [
            { factor: "Tendencia", val: ((selLoc.factores?.tendencia || 1) / 2) * 100 },
            { factor: "Área", val: ((selLoc.factores?.area || 1) / 2) * 100 },
            { factor: "Velocidad", val: ((selLoc.factores?.velocidad || 1) / 2) * 100 },
            { factor: "Físico", val: ((selLoc.factores?.fisico || 1) / 2) * 100 },
            { factor: "Score", val: selLoc.score || 0 },
        ];
    }, [selLoc]);

    const histFiltrado = useMemo(() => historial.filter(h => {
        if (filtros.nivel && h.nivel !== filtros.nivel) return false;
        if (filtros.fecha && !h.timestamp?.includes(filtros.fecha)) return false;
        return true;
    }), [historial, filtros]);

    const criticos = liveData.filter(d => d.nivel === "CRITICAL").length;
    const altos = liveData.filter(d => d.nivel === "HIGH").length;

    useEffect(() => {
        const handler = () => setSelectAbierto(false);
        document.addEventListener("click", handler);
        return () => document.removeEventListener("click", handler);
    }, []);

    return (
        <div className="ra-page">

            {criticos > 0 && (
                <div className="ra-alerta-banner">
                    <b>{criticos} residencia{criticos > 1 ? "s" : ""} en estado CRÍTICO</b> — requiere atención inmediata
                </div>
            )}

            <div style={{
                position: "relative", borderRadius: 3, overflow: "hidden",
                marginBottom: 10, padding: "22px 32px",
                display: "flex", alignItems: "center", justifyContent: "space-between",
                gap: 20, minHeight: 100,
            }}>
                {/* fondo blur */}
                <div style={{
                    position: "absolute", inset: 0,
                    backgroundImage: `url(${RiskIcon})`,
                    backgroundSize: "cover", backgroundPosition: "center",
                    filter: "blur(18px) brightness(0.28) saturate(1.4)",
                    transform: "scale(1.6)", zIndex: 0,
                }} />
                {/* overlay */}
                <div style={{
                    position: "absolute", inset: 0,
                    background: "linear-gradient(90deg, rgba(165,85,211,0.51) 0%, rgba(29,26,46,0.2) 50%, rgba(67, 60, 119, 0.6) 100%)",
                    zIndex: 1,
                }} />

                {/* izquierda — ícono + título */}
                <div style={{ display: "flex", alignItems: "center", gap: 19, position: "relative", zIndex: 2 }}>
                    <div style={{ width: 90, height: 80, flexShrink: 0 }}>
                        <img src={RiskIcon} alt="residencias" style={{ width: "100%", height: "100%", objectFit: "contain" }} />
                    </div>
                    <div>
                        <p style={{ margin: 0, fontSize: 18, fontWeight: 700, color: "#f1f5f9", lineHeight: 1.2 }}>
                            Análisis de Residencias
                        </p>
                        <p style={{ margin: "9px 0 0", fontSize: 13, color: "#afb9c7", fontWeight: 500 }}>
                            Análisis de riesgo en tiempo real · IA de detección activa
                        </p>
                        <span style={{
                            display: "inline-block", marginTop: 6, fontSize: 10, fontWeight: 700,
                            letterSpacing: "0.08em", padding: "5px 10px", borderRadius: 99,
                            background: "rgba(19, 43, 28, 0.38)", color: "#00b341",
                            border: "1px solid rgba(74,222,128,0.3)", textTransform: "uppercase",
                        }}>
                            Sistema activo
                        </span>
                    </div>
                </div>

                {/* derecha — stats */}
                <div style={{ display: "flex", alignItems: "center", gap: 28, position: "relative", zIndex: 2 }}>
                    {[
                        { val: liveData.length, label: "Residencias", color: "#a78bfa" },
                        { val: criticos, label: "Estado crítico", color: "#ef4444" },
                        { val: altos, label: "Estado alto", color: "#f97316" },
                        { val: stats?.score_promedio ?? 0, label: "Score promedio", color: "#eab308" },
                        { val: stats?.total_eventos ?? 0, label: "Total eventos", color: "#22c55e" },
                        { val: `${stats?.hrr_max ?? 0} kW`, label: "HRR máximo", color: "#a081fc" },
                    ].map(({ val, label, color }, i) => (
                        <div key={label} style={{ display: "flex", alignItems: "center", gap: 28 }}>
                            {i > 0 && (
                                <div style={{ width: 1, height: 32, background: "rgba(255,255,255,0.15)" }} />
                            )}
                            <div style={{ textAlign: "center", minWidth: 70 }}>
                                <p style={{ margin: 0, fontSize: 22, fontWeight: 800, color, lineHeight: 1 }}>{val}</p>
                                <p style={{ margin: "4px 0 0", fontSize: 12, color: "rgba(255, 255, 255, 0.74)", whiteSpace: "nowrap" }}>{label}</p>
                            </div>
                        </div>
                    ))}
                </div>
            </div>

            <div className="ra-divider" />

            <RaTabs
                tabs={[["resumen", "Resumen global"], ["modelos", "Modelos físicos"], ["historial", "Historial de eventos"]]}
                activo={tab}
                onChange={setTab}
            />
            <div className="ra-divider" />

            {tab === "resumen" && (
                <>
                    <div className="ra-graficas-grid">

                        <div className="ra-grafica-card">
                            <p className="ra-grafica-titulo">Distribución de niveles de riesgo</p>
                            <ResponsiveContainer width="100%" height={200}>
                                <PieChart>
                                    <Pie data={donaData} cx="50%" cy="50%" innerRadius={55} outerRadius={80} dataKey="value" paddingAngle={3}>
                                        {donaData.map((d, i) => <Cell key={i} fill={d.color} />)}
                                    </Pie>
                                    <Tooltip content={<CustomTooltip />} />
                                    <Legend iconType="circle" iconSize={8} formatter={(v) => <span style={{ fontSize: 11, color: "#a5bfe2" }}>{v}</span>} />
                                </PieChart>
                            </ResponsiveContainer>
                        </div>


                        <div className="ra-grafica-card">
                            <p className="ra-grafica-titulo">Calor liberado (HRR) últimos 20 eventos</p>
                            <p> <span style={{ color: "#8493a7", fontSize: 11 }}>Modelo Heskestad x Q = 1.9 x D²·⁵</span></p>

                            <ResponsiveContainer width="100%" height={200}>
                                <LineChart data={hrrData} margin={{ top: 15, right: 10, left: -20, bottom: 0 }}>
                                    <CartesianGrid strokeDasharray="3 3" stroke="#2f353f" />
                                    <XAxis dataKey="t" tick={{ fontSize: 10, fill: "#929394" }} />
                                    <YAxis tick={{ fontSize: 10, fill: "#929394" }} unit=" kW" />
                                    <Tooltip content={<CustomTooltip />} />
                                    <Line type="monotone" dataKey="hrr" stroke="#fa6d08" strokeWidth={2} dot={false} name="HRR (kW)" />
                                </LineChart>
                            </ResponsiveContainer>
                        </div>


                        <div className="ra-grafica-card">
                            <p className="ra-grafica-titulo" style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                                Factores de Riesgo
                                <select style={{
                                    background: "#17223a",
                                    border: "1px solid #ae04fd",
                                    color: "#e2e8f0",
                                    borderRadius: 8,
                                    fontSize: 10,
                                    padding: "6px 10px",
                                    cursor: "pointer"
                                }}
                                    value={selLoc?.location_id || ""}
                                    onChange={e => setSelLoc(liveData.find(d => d.location_id === e.target.value))}>
                                    {liveData.map(d => <option key={d.location_id} value={d.location_id}>{d.location_id}</option>)}
                                </select>
                            </p>
                            <div className="ra-radar-wrap">
                                <ResponsiveContainer width="100%" height={200}>
                                    <RadarChart data={radarData}>
                                        <PolarGrid stroke="#1e293b" />
                                        <PolarAngleAxis dataKey="factor" tick={{ fontSize: 11, fill: "#64748b" }} />
                                        <Radar dataKey="val" stroke="#6366f1" fill="#6366f1" fillOpacity={0.25} />
                                        <Tooltip content={<CustomTooltip />} />
                                    </RadarChart>
                                </ResponsiveContainer>
                            </div>
                        </div>
                    </div>


                    {selLoc && (
                        <div className="ra-grafica-card" style={{ marginBottom: "1.5rem", padding: "1.5rem" }}>
                            <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: "1rem" }}>
                                <p className="ra-grafica-titulo" style={{ margin: 0 }}>Detalle de riesgo </p>
                                <select style={{ background: "#0f172a", border: "1px solid #0a9faa", color: "#94a3b8", borderRadius: 4, fontSize: 11, padding: "2px 6px" }}
                                    value={selLoc?.location_id || ""}
                                    onChange={e => setSelLoc(liveData.find(d => d.location_id === e.target.value))}>
                                    {liveData.map(d => <option key={d.location_id} value={d.location_id}>{d.location_id}</option>)}
                                </select>
                            </div>
                            <div style={{ display: "flex", gap: "2rem", flexWrap: "wrap", alignItems: "flex-start" }}>
                                <GaugeScore score={selLoc.score || 0} nivel={selLoc.nivel} />
                                <div style={{ flex: 1, minWidth: 280 }}>
                                    <FaseStepper fase={selLoc.fase || "SIN_FUEGO"} />
                                    <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: "1rem" }}>
                                        {[
                                            { label: "ASET", val: selLoc.evacuacion?.ASET_min != null ? `${Number(selLoc.evacuacion.ASET_min).toFixed(1)} min` : "—", color: (selLoc.evacuacion?.ASET_min ?? 99) < 2 ? "#f02d2d" : "#14e460" },
                                            { label: "Urgencia", val: selLoc.evacuacion?.urgencia || "—", color: URGENCIA_COLOR[selLoc.evacuacion?.urgencia] || "#d2ddeb" },
                                            { label: "Evacuación segura", val: selLoc.evacuacion?.evacuacion_segura == null ? "—" : selLoc.evacuacion.evacuacion_segura ? "SÍ" : "NO", color: selLoc.evacuacion?.evacuacion_segura ? "#f02d2d" : "#14e460" },
                                            { label: "RSET típico", val: selLoc.evacuacion?.RSET_seg != null ? `${selLoc.evacuacion.RSET_seg}s` : "120s", color: "#bfccdf" },
                                        ].map(({ label, val, color }) => (
                                            <div key={label} style={{
                                                background: "#060b14",
                                                border: "none",
                                                borderRadius: 8,
                                                padding: "0.85rem 1.25rem",
                                                minWidth: 130,
                                                flex: 1,
                                            }}>
                                                <p style={{ fontSize: 11, color: "#69788d", margin: "0 0 6px", textTransform: "uppercase", letterSpacing: ".06em" }}>{label}</p>
                                                <p style={{ fontSize: 18, fontWeight: 700, color, margin: 0 }}>{val}</p>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            </div>
                        </div>
                    )}


                    <p className="ra-section-label">Estado actual por residencia</p>
                    <div className="ra-tabla-card">
                        <div className="ra-tabla-wrap">
                            <table className="ra-tabla">
                                <thead>
                                    <tr>
                                        <th>Residencia</th><th>Residente</th><th>Nivel</th>
                                        <th>Score</th><th>Fase</th><th>HRR</th><th>% Flashover</th><th>ASET</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {liveData.map((d, i) => (
                                        <tr key={i}>
                                            <td style={{ color: "#979bbe" }}>{d.location_id}</td>
                                            <td style={{ color: "#a7abb1" }}>{d.residente || "—"}</td>
                                            <td><NivelBadge nivel={d.nivel} /></td>
                                            <td style={{ color: NIVEL_COLOR[d.nivel] }}>{(d.score || 0).toFixed(1)}</td>
                                            <td><span style={{ color: FASE_COLOR[d.fase] || "#94a3b8", fontSize: 11 }}>{FASE_LABEL[d.fase] || "Sin fuego"}</span></td>
                                            <td style={{ color: "#bb69f1" }}>{d.modelo_fisico?.Q_kW ?? 0} kW</td>
                                            <td>
                                                <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                                                    <span style={{ color: (d.modelo_fisico?.pct_flashover ?? 0) > 50 ? "#47cff8" : "#818ea0", fontSize: 11 }}>
                                                        {d.modelo_fisico?.pct_flashover ?? 0}%
                                                    </span>
                                                    <MiniBar valor={d.modelo_fisico?.pct_flashover ?? 0} max={100}
                                                        color={(d.modelo_fisico?.pct_flashover ?? 0) > 70 ? "#ef4444" : (d.modelo_fisico?.pct_flashover ?? 0) > 30 ? "#f97316" : "#4ade80"} />
                                                </div>
                                            </td>
                                            <td style={{ color: (d.evacuacion?.ASET_min ?? 99) < 2 ? "#ef4444" : "#7cfaaa" }}>
                                                {d.evacuacion?.ASET_min != null ? `${Number(d.evacuacion.ASET_min).toFixed(1)} min` : "—"}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </>
            )}

            {/* modelos */}
            {tab === "modelos" && selLoc && (
                <>
                    <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: "1rem" }}>

                        <select className="ra-filtro-input"
                            value={selLoc?.location_id || ""}
                            onChange={e => setSelLoc(liveData.find(d => d.location_id === e.target.value))}>
                            {liveData.map(d => <option key={d.location_id} value={d.location_id}>{d.location_id} — {d.residente}</option>)}
                        </select>
                        <NivelBadge nivel={selLoc.nivel} />
                    </div>

                    <div className="ra-modelos-grid">
                        {[
                            { nombre: "Heskestad (HRR)", desc: "Tasa de liberación de calor estimada. Valores > 500 kW indican incendio en crecimiento.", val: `${selLoc.modelo_fisico?.Q_kW ?? 0} kW`, max: 2000, color: "#f97316", formula: "Q = 1.9 · D²·⁵" },
                            { nombre: "McCaffrey (Altura de llama)", desc: "Altura estimada de la llama. > 2m indica fuego establecido.", val: `${selLoc.modelo_fisico?.H_llama_m ?? 0} m`, max: 5, color: "#ef4444", formula: "H = 0.166 · Q⁰·⁴" },
                            { nombre: "Babrauskas (ΔT gases)", desc: "Aumento de temperatura de los gases. > 200°C es zona de peligro inmediato.", val: `${selLoc.modelo_fisico?.delta_T_C ?? 0}°C`, max: 600, color: "#fbbf24", formula: "ΔT = 6.85·(Q²/A·hk)¹/³" },
                            { nombre: "Thomas 1981 (% Flashover)", desc: "Probabilidad de flashover (ignición total). > 70% = evacuación inmediata.", val: `${selLoc.modelo_fisico?.pct_flashover ?? 0}%`, max: 100, color: (selLoc.modelo_fisico?.pct_flashover ?? 0) > 70 ? "#ef4444" : "#fbbf24", formula: "Q_fo = 7.8·At + 378·Av·√Hv" },
                            { nombre: "NFPA 72 (Tiempo al flashover)", desc: "Tiempo estimado antes del flashover. < 2 min = evacuación urgente.", val: `${selLoc.modelo_fisico?.t_flashover_min ?? 0} min`, max: 30, color: "#818cf8", formula: "t² growth model · α = 0.047 kW/s²" },
                            { nombre: "NFPA 72 (Q flashover)", desc: "Energía necesaria para flashover según geometría del espacio.", val: `${selLoc.modelo_fisico?.Q_flashover_kW ?? 0} kW`, max: 5000, color: "#a78bfa", formula: "Q_fo = 7.8·At + 378·Av·√Hv" },
                            { nombre: "SFPE (Score de riesgo)", desc: "Score compuesto integrando todos los modelos anteriores + sensores IoT.", val: `${(selLoc.score || 0).toFixed(1)} / 100`, max: 100, color: NIVEL_COLOR[selLoc.nivel], formula: "Score = Σ(wi·fi) × f_tend × f_área × f_vel × f_fís" },
                        ].map(({ nombre, desc, val, max, color, formula }) => {
                            const numVal = parseFloat(val) || 0;
                            return (
                                <div key={nombre} className="ra-modelo-card">
                                    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 4 }}>
                                        <p className="ra-modelo-nombre" style={{ margin: 0 }}>{nombre}</p>
                                        <div style={{ position: "relative" }}
                                            onMouseEnter={() => setTooltipActivo(nombre)}
                                            onMouseLeave={() => setTooltipActivo(null)}>
                                            <span style={{
                                                fontSize: 16, color: "#ae00ff", cursor: "help",
                                                width: 18, height: 18, borderRadius: "50%",
                                                display: "inline-flex", alignItems: "center", justifyContent: "center",
                                                fontWeight: 700, fontFamily: "monospace"
                                            }}><FiInfo /></span>
                                            {tooltipActivo === nombre && (
                                                <div style={{
                                                    position: "absolute", right: 0, top: 24, zIndex: 50,
                                                    background: "#1a233a", border: "none",
                                                    borderRadius: 1, padding: "8px 12px",
                                                    width: 220, fontSize: 11, color: "#94a3b8",
                                                    lineHeight: 1.6, boxShadow: "0 4px 20px rgba(0,0,0,0.4)"
                                                }}>
                                                    {desc}
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                    <p className="ra-modelo-val" style={{ color, margin: "4px 0" }}>{val}</p>
                                    <MiniBar valor={parseFloat(val) || 0} max={max} color={color} />
                                    <p className="ra-modelo-formula" style={{ margin: "4px 0 0" }}>{formula}</p>
                                </div>
                            );
                        })}
                    </div>

                    {/* Factores dinámicos */}
                    <p className="ra-section-label">Factores multiplicadores del score</p>
                    <div className="ra-graficas-grid">
                        <div className="ra-grafica-card">
                            <p className="ra-grafica-titulo">Factores activos {selLoc.location_id}</p>
                            <ResponsiveContainer width="100%" height={200}>
                                <BarChart data={[
                                    { name: "Tendencia", val: selLoc.factores?.tendencia ?? 1, desc: "Velocidad de crecimiento" },
                                    { name: "Área", val: selLoc.factores?.area ?? 1, desc: "Fracción del frame" },
                                    { name: "Velocidad", val: selLoc.factores?.velocidad ?? 1, desc: "Tasa de cambio" },
                                    { name: "Físico", val: selLoc.factores?.fisico ?? 1, desc: "Proximidad flashover" },
                                ]} margin={{ top: 20, right: 10, left: -20, bottom: 0 }}>
                                    <CartesianGrid strokeDasharray="3 " stroke="#1e293b" />
                                    <XAxis dataKey="name" tick={{ fontSize: 10, fill: "#9197a0" }} />
                                    <YAxis domain={[0, 2]} tick={{ fontSize: 9, fill: "#9197a0" }} />
                                    <Tooltip content={<CustomTooltip />} />
                                    <Bar dataKey="val" name="Factor ×" radius={[4, 4, 0, 0]}>
                                        {[
                                            selLoc.factores?.tendencia ?? 1,
                                            selLoc.factores?.area ?? 1,
                                            selLoc.factores?.velocidad ?? 1,
                                            selLoc.factores?.fisico ?? 1,
                                        ].map((v, i) => (
                                            <Cell key={i} fill={v > 1.3 ? "#f12e2e" : v > 1.0 ? "#f8b711" : "#44c44e"} />
                                        ))}
                                    </Bar>
                                </BarChart>
                            </ResponsiveContainer>
                            <p style={{ fontSize: 10, color: "#acb2bd", marginTop: 8, display: "flex", alignItems: "center", gap: 8 }}>
                                <span style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
                                    <span style={{ width: 10, height: 10, borderRadius: "50%", background: "#3fcf3f", display: "inline-block" }} />
                                    Normal
                                </span>
                                <span style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
                                    <span style={{ width: 10, height: 10, borderRadius: "50%", background: "#f3b10b", display: "inline-block" }} />
                                    Elevado
                                </span>
                                <span style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
                                    <span style={{ width: 10, height: 10, borderRadius: "50%", background: "#f71919", display: "inline-block" }} />
                                    Crítico
                                </span>
                            </p>
                        </div>

                        <div className="ra-grafica-card">
                            <p className="ra-grafica-titulo">Radar de factores de riesgo</p>
                            <ResponsiveContainer width="100%" height={200}>
                                <RadarChart data={radarData}>
                                    <PolarGrid stroke="#1e293b" />
                                    <PolarAngleAxis dataKey="factor" tick={{ fontSize: 10, fill: "#64748b" }} />
                                    <Radar dataKey="val" stroke="#6366f1" fill="#6366f1" fillOpacity={0.25} name="Nivel %" />
                                    <Tooltip content={<CustomTooltip />} />
                                </RadarChart>
                            </ResponsiveContainer>
                        </div>
                    </div>
                </>
            )}

            {/*histrial*/}
            {tab === "historial" && (
                <>
                    <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 16 }}>
                        {/* select personalizado */}
                        <div style={{ position: "relative" }}>
                            <div onClick={(e) => { e.stopPropagation(); setSelectAbierto(p => !p); }}
                                style={{
                                    background: "#17223a", border: "1px solid #ae04fd",
                                    borderRadius: 8, padding: "6px 10px", cursor: "pointer",
                                    display: "flex", alignItems: "center", gap: 8, minWidth: 160,
                                    justifyContent: "space-between", fontSize: 11, color: "#e2e8f0"
                                }}>
                                <span style={{ display: "flex", alignItems: "center", gap: 6 }}>
                                    <span style={{ width: 8, height: 8, borderRadius: "50%", background: opcionesNivel.find(o => o.value === filtros.nivel)?.color || "#64748b" }} />
                                    {opcionesNivel.find(o => o.value === filtros.nivel)?.label || "Todos los niveles"}
                                </span>
                                <span style={{ color: "#475569", fontSize: 10 }}><FaChevronDown /></span>
                            </div>

                            {selectAbierto && (
                                <div style={{
                                    position: "absolute", top: "110%", left: 0, zIndex: 100,
                                    background: "#171e2e", border: "none",
                                    borderRadius: 3, overflow: "hidden", minWidth: 160,
                                    boxShadow: "0 4px 20px rgba(0, 0, 0, 0.25)"
                                }}>
                                    {opcionesNivel.map(op => (
                                        <div key={op.value}
                                            onClick={(e) => { e.stopPropagation(); setFiltros(f => ({ ...f, nivel: op.value })); setSelectAbierto(false); }}
                                            style={{
                                                padding: "8px 12px", cursor: "pointer", fontSize: 11,
                                                display: "flex", alignItems: "center", gap: 8,
                                                background: filtros.nivel === op.value ? "#1e293b" : "transparent",
                                                color: filtros.nivel === op.value ? "#e2e8f0" : "#94a3b8",
                                            }}
                                            onMouseEnter={e => e.currentTarget.style.background = "#1e293b"}
                                            onMouseLeave={e => e.currentTarget.style.background = filtros.nivel === op.value ? "#1e293b" : "transparent"}
                                        >
                                            <span style={{ width: 8, height: 8, borderRadius: "50%", background: op.color, flexShrink: 0 }} />
                                            {op.label}
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>

                        {/* filtro fecha */}
                        <input type="date" className="ra-filtro-input1"
                            value={filtros.fecha}
                            onChange={e => setFiltros(f => ({ ...f, fecha: e.target.value }))} />

                        <button className="ra-filtro-input" style={{ cursor: "pointer", color: "#b2bfd1" }}
                            onClick={() => setFiltros({ nivel: "", fecha: "" })}>
                            Limpiar
                        </button>

                        <span style={{ fontSize: 11, color: "#475569" }}>{histFiltrado.length} eventos</span>
                    </div>

                    <div className="ra-tabla-card">
                        <div className="ra-tabla-wrap">
                            <table className="ra-tabla">
                                <thead>
                                    <tr>
                                        <th>Fecha/Hora</th><th>Residencia</th><th>Residente</th>
                                        <th>Nivel</th><th>Score</th><th>Fase</th>
                                        <th>HRR</th><th>% Flashover</th><th>T. Flashover</th><th>Evacuación</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {histFiltrado.slice(0, 50).map((h, i) => (
                                        <tr key={i}>
                                            <td style={{ color: "#64748b" }}>{h.timestamp?.replace("T", " ").slice(0, 19) || "—"}</td>
                                            <td style={{ color: "#818cf8" }}>{h.location_id}</td>
                                            <td style={{ color: "#e2e8f0" }}>{h.residente || "—"}</td>
                                            <td><NivelBadge nivel={h.nivel} /></td>
                                            <td style={{ color: NIVEL_COLOR[h.nivel] }}>{h.score}</td>
                                            <td><span style={{ color: FASE_COLOR[h.fase] || "#94a3b8", fontSize: 11 }}>{FASE_LABEL[h.fase] || h.fase || "—"}</span></td>
                                            <td style={{ color: "#f97316" }}>{h.Q_kW ?? 0} kW</td>
                                            <td style={{ color: (h.pct_flashover ?? 0) > 50 ? "#ef4444" : "#94a3b8" }}>{h.pct_flashover ?? 0}%</td>
                                            <td style={{ color: "#a78bfa" }}>{h.t_flashover_min ?? 0} min</td>
                                            <td style={{ color: h.evacuacion_segura ? "#4ade80" : "#ef4444", fontSize: 11 }}>
                                                {h.evacuacion_segura == null ? "—" : h.evacuacion_segura ? "✓ Segura" : "✗ Riesgo"}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </>
            )}
        </div>
    );
}


function RiskAdminLocal({ token }) {
    const userData = JSON.parse(localStorage.getItem("userData") || "{}");
    const locationId = userData?.vivienda?.location_id || "";
    const complejo = userData?.vivienda?.nombre_lugar || "Mi complejo";
    const [liveData, setLiveData] = useState([]);
    const [historial, setHistorial] = useState([]);
    const [grafSemanal, setGrafSemanal] = useState([]);
    const [cargando, setCargando] = useState(true);
    const [tab, setTab] = useState("resumen");
    const [filtros, setFiltros] = useState({ nivel: "", dpto: "", fecha: "" });
    const [selectNivelAbierto, setSelectNivelAbierto] = useState(false);
    const [selectDptoAbierto, setSelectDptoAbierto] = useState(false);
    const dptos = [...new Set(liveData.map(d => d.location_id))];
    const alarmaActivaRef = useRef(false);

    const opcionesNivel = [
        { value: "", label: "Todos los niveles", color: "#64748b" },
        { value: "CRITICAL", label: "Crítico", color: "#ef4444" },
        { value: "HIGH", label: "Alto", color: "#f97316" },
        { value: "MEDIUM", label: "Medio", color: "#fbbf24" },
    ];

    const opcionesDpto = [
        { value: "", label: "Todos los dptos", color: "#64748b" },
        ...dptos.map(d => ({ value: d, label: d, color: "#818cf8" })),
    ];

    useEffect(() => {
        const tieneCritico = liveData.some(d => d.nivel === "CRITICAL");
        if (tieneCritico && !alarmaActivaRef.current) {
            alarmaActivaRef.current = true;
            sonarAlarma();
        }
        if (!tieneCritico) alarmaActivaRef.current = false;
    }, [liveData]);

    useEffect(() => {
        const fetchAll = async () => {
            try {
                setCargando(true);
                const [liveRes, histRes, grafRes] = await Promise.all([
                    fetch(`${import.meta.env.VITE_API_URL}/monitoreo/monitor/live`, { headers: { Authorization: `Bearer ${token}`, "ngrok-skip-browser-warning": "true" } }),
                    fetch(`${import.meta.env.VITE_API_URL}/monitoreo/historial/analisis?limit=100`, { headers: { Authorization: `Bearer ${token}`, "ngrok-skip-browser-warning": "true" } }),
                    fetch(`${import.meta.env.VITE_API_URL}/auth/dashboard/graficas`, { headers: { Authorization: `Bearer ${token}`, "ngrok-skip-browser-warning": "true" } }),
                ]);
                const live = await liveRes.json();
                const hist = await histRes.json();
                const graf = await grafRes.json();

                setLiveData(Array.isArray(live) ? live.filter(d => d.location_id?.startsWith(locationId)) : []);
                setHistorial((hist.data || []).filter(h => h.location_id?.startsWith(locationId)));
                setGrafSemanal(graf.alertas_semanales || []);
            } catch (e) { console.error(e); }
            finally { setCargando(false); }
        };
        fetchAll();
        const iv = setInterval(fetchAll, 5000);
        return () => clearInterval(iv);
    }, [token, locationId]);

    const criticos = liveData.filter(d => d.nivel === "CRITICAL").length;
    const altos = liveData.filter(d => d.nivel === "HIGH").length;
    const hoyAlertas = historial.filter(h => h.timestamp?.startsWith(new Date().toISOString().slice(0, 10))).length;

    const donaData = useMemo(() => {
        const counts = { CRITICAL: 0, HIGH: 0, MEDIUM: 0, LOW: 0 };
        liveData.forEach(d => { counts[d.nivel] = (counts[d.nivel] || 0) + 1; });
        return Object.entries(counts).filter(([, v]) => v > 0)
            .map(([k, v]) => ({ name: NIVEL_LABEL[k], value: v, color: NIVEL_COLOR[k] }));
    }, [liveData]);

    const histFiltrado = useMemo(() => historial.filter(h => {
        if (filtros.nivel && h.nivel !== filtros.nivel) return false;
        if (filtros.dpto && !h.location_id?.includes(filtros.dpto)) return false;
        if (filtros.fecha && !h.timestamp?.includes(filtros.fecha)) return false;
        return true;
    }), [historial, filtros]);


    return (
        <div className="ra-page">

            <div style={{
                position: "relative", borderRadius: 3, overflow: "hidden",
                marginBottom: 10, padding: "22px 32px",
                display: "flex", alignItems: "center", justifyContent: "space-between",
                gap: 20, minHeight: 100,
            }}>
                {/* fondo blur */}
                <div style={{
                    position: "absolute", inset: 0,
                    backgroundImage: `url(${RiskIcon})`,
                    backgroundSize: "cover", backgroundPosition: "center",
                    filter: "blur(18px) brightness(0.28) saturate(1.4)",
                    transform: "scale(1.6)", zIndex: 0,
                }} />
                {/* overlay */}
                <div style={{
                    position: "absolute", inset: 0,
                    background: "linear-gradient(90deg, rgba(165,85,211,0.51) 0%, rgba(29,26,46,0.2) 50%, rgba(67, 60, 119, 0.6) 100%)",
                    zIndex: 1,
                }} />

                {/* izquierda — ícono + título */}
                <div style={{ display: "flex", alignItems: "center", gap: 19, position: "relative", zIndex: 2 }}>
                    <div style={{ width: 90, height: 80, flexShrink: 0 }}>
                        <img src={RiskIcon} alt="departamentos" style={{ width: "100%", height: "100%", objectFit: "contain" }} />
                    </div>
                    <div>
                        <p style={{ margin: 0, fontSize: 18, fontWeight: 700, color: "#f1f5f9", lineHeight: 1.2 }}>
                            Análisis de Departamentos
                        </p>
                        <p style={{ margin: "9px 0 0", fontSize: 13, color: "#afb9c7", fontWeight: 500 }}>
                            Análisis de riesgo en tiempo real · IA de detección activa
                        </p>
                        <span style={{
                            display: "inline-block", marginTop: 6, fontSize: 10, fontWeight: 700,
                            letterSpacing: "0.08em", padding: "5px 10px", borderRadius: 99,
                            background: "rgba(19, 43, 28, 0.38)", color: "#00b341",
                            border: "1px solid rgba(74,222,128,0.3)", textTransform: "uppercase",
                        }}>
                            Sistema activo
                        </span>
                    </div>
                </div>

                {/* derecha — stats */}
                <div style={{ display: "flex", alignItems: "center", gap: 28, position: "relative", zIndex: 2 }}>
                    {[
                        { val: dptos.length, label: "Departamentos", color: "#a78bfa" },
                        { val: criticos, label: "Alertas críticas hoy", color: "#ef4444" },
                        { val: altos, label: "Alertas altas", color: "#f97316" },
                        { val: hoyAlertas, label: "Eventos registrados hoy", color: "#eab308" },
                    ].map(({ val, label, color }, i) => (
                        <div key={label} style={{ display: "flex", alignItems: "center", gap: 28 }}>
                            {i > 0 && (
                                <div style={{ width: 1, height: 32, background: "rgba(255,255,255,0.15)" }} />
                            )}
                            <div style={{ textAlign: "center", minWidth: 70 }}>
                                <p style={{ margin: 0, fontSize: 22, fontWeight: 800, color, lineHeight: 1 }}>{val}</p>
                                <p style={{ margin: "4px 0 0", fontSize: 12, color: "rgba(255, 255, 255, 0.74)", whiteSpace: "nowrap" }}>{label}</p>
                            </div>
                        </div>
                    ))}
                </div>
            </div>

            <div className="ra-divider" />

            {criticos > 0 && (
                <div className="ra-alerta-banner">
                    <b>{criticos} departamento{criticos > 1 ? "s" : ""} en estado CRÍTICO</b> — revisar de inmediato
                </div>
            )}

            <RaTabs
                tabs={[["resumen", "Resumen"], ["historial", "Historial de eventos"]]}
                activo={tab}
                onChange={setTab}
            />



            {/* ── RESUMEN */}
            {tab === "resumen" && (
                <>

                    <div className="ra-graficas-grid">

                        <div className="ra-grafica-card">
                            <p className="ra-grafica-titulo">Estado actual del complejo</p>
                            {donaData.length > 0 ? (
                                <ResponsiveContainer width="100%" height={200}>
                                    <PieChart>
                                        <Pie data={donaData} cx="50%" cy="50%" innerRadius={55} outerRadius={80} dataKey="value" paddingAngle={3}>
                                            {donaData.map((d, i) => <Cell key={i} fill={d.color} />)}
                                        </Pie>
                                        <Tooltip content={<CustomTooltip />} />
                                        <Legend iconType="circle" iconSize={8} formatter={(v) => <span style={{ fontSize: 11, color: "#94a3b8" }}>{v}</span>} />
                                    </PieChart>
                                </ResponsiveContainer>
                            ) : <p style={{ color: "#475569", fontSize: 12, textAlign: "center", paddingTop: 60 }}>Sin datos</p>}
                        </div>


                        <div className="ra-grafica-card">
                            <p className="ra-grafica-titulo">Alertas por día (última semana)</p>
                            <ResponsiveContainer width="100%" height={200}>
                                <BarChart data={grafSemanal} margin={{ top: 20, right: 10, left: -20, bottom: 0 }}>
                                    <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                                    <XAxis dataKey="dia" tick={{ fontSize: 9, fill: "#9299a3" }} />
                                    <YAxis tick={{ fontSize: 9, fill: "#9299a3" }} />
                                    <Tooltip content={<CustomTooltip />} />
                                    <Bar dataKey="total" name="Alertas" fill="#6366f1" radius={[4, 4, 0, 0]} />
                                </BarChart>
                            </ResponsiveContainer>
                        </div>
                    </div>


                    <p className="ra-section-label">Estado por departamento</p>
                    <div className="ra-tabla-card">
                        <div className="ra-tabla-wrap">
                            <table className="ra-tabla">
                                <thead>
                                    <tr>
                                        <th>Departamento</th><th>Residente</th><th>Nivel de riesgo</th>
                                        <th>Score</th><th>Último evento</th><th>ESP32</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {liveData.map((d, i) => {
                                        const online = d.ultima_conexion != null;
                                        return (
                                            <tr key={i}>
                                                <td style={{ color: "#818cf8" }}>{d.location_id}</td>
                                                <td style={{ color: "#e2e8f0" }}>{d.residente || "—"}</td>
                                                <td><NivelBadge nivel={d.nivel} /></td>
                                                <td style={{ color: NIVEL_COLOR[d.nivel] }}>{(d.score || 0).toFixed(1)}</td>
                                                <td style={{ color: "#64748b" }}>{d.ultima_conexion || "Sin registros"}</td>
                                                <td>
                                                    <span style={{ color: online ? "#4ade80" : "#64748b", fontSize: 11 }}>
                                                        {online ? "● En línea" : "● Offline"}
                                                    </span>
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </>
            )}

            {tab === "historial" && (
                <>
                    <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 16, flexWrap: "wrap" }}
                        onClick={() => { setSelectNivelAbierto(false); setSelectDptoAbierto(false); }}>

                        <div style={{ position: "relative" }}>
                            <div onClick={e => { e.stopPropagation(); setSelectNivelAbierto(p => !p); setSelectDptoAbierto(false); }}
                                style={{ background: "#17223a", border: "1px solid #ae04fd", borderRadius: 8, padding: "6px 10px", cursor: "pointer", display: "flex", alignItems: "center", gap: 8, minWidth: 160, justifyContent: "space-between", fontSize: 11, color: "#e2e8f0" }}>
                                <span style={{ display: "flex", alignItems: "center", gap: 6 }}>
                                    <span style={{ width: 8, height: 8, borderRadius: "50%", background: opcionesNivel.find(o => o.value === filtros.nivel)?.color || "#64748b" }} />
                                    {opcionesNivel.find(o => o.value === filtros.nivel)?.label || "Todos los niveles"}
                                </span>
                                <span style={{ color: "#475569", fontSize: 10 }}>▾</span>
                            </div>
                            {selectNivelAbierto && (
                                <div style={{ position: "absolute", top: "110%", left: 0, zIndex: 100, background: "#171e2e", borderRadius: 3, overflow: "hidden", minWidth: 160, boxShadow: "0 4px 20px rgba(0,0,0,0.25)" }}>
                                    {opcionesNivel.map(op => (
                                        <div key={op.value}
                                            onClick={e => { e.stopPropagation(); setFiltros(f => ({ ...f, nivel: op.value })); setSelectNivelAbierto(false); }}
                                            style={{ padding: "8px 12px", cursor: "pointer", fontSize: 11, display: "flex", alignItems: "center", gap: 8, background: filtros.nivel === op.value ? "#1e293b" : "transparent", color: filtros.nivel === op.value ? "#e2e8f0" : "#94a3b8" }}
                                            onMouseEnter={e => e.currentTarget.style.background = "#1e293b"}
                                            onMouseLeave={e => e.currentTarget.style.background = filtros.nivel === op.value ? "#1e293b" : "transparent"}>
                                            <span style={{ width: 8, height: 8, borderRadius: "50%", background: op.color, flexShrink: 0 }} />
                                            {op.label}
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>

                        <div style={{ position: "relative" }}>
                            <div onClick={e => { e.stopPropagation(); setSelectDptoAbierto(p => !p); setSelectNivelAbierto(false); }}
                                style={{ background: "#17223a", border: "1px solid #ae04fd", borderRadius: 8, padding: "6px 10px", cursor: "pointer", display: "flex", alignItems: "center", gap: 8, minWidth: 160, justifyContent: "space-between", fontSize: 11, color: "#e2e8f0" }}>
                                <span style={{ display: "flex", alignItems: "center", gap: 6 }}>
                                    <span style={{ width: 8, height: 8, borderRadius: "50%", background: opcionesDpto.find(o => o.value === filtros.dpto)?.color || "#64748b" }} />
                                    {opcionesDpto.find(o => o.value === filtros.dpto)?.label || "Todos los dptos"}
                                </span>
                                <span style={{ color: "#475569", fontSize: 10 }}>▾</span>
                            </div>
                            {selectDptoAbierto && (
                                <div style={{ position: "absolute", top: "110%", left: 0, zIndex: 100, background: "#171e2e", borderRadius: 3, overflow: "hidden", minWidth: 160, boxShadow: "0 4px 20px rgba(0,0,0,0.25)" }}>
                                    {opcionesDpto.map(op => (
                                        <div key={op.value}
                                            onClick={e => { e.stopPropagation(); setFiltros(f => ({ ...f, dpto: op.value })); setSelectDptoAbierto(false); }}
                                            style={{ padding: "8px 12px", cursor: "pointer", fontSize: 11, display: "flex", alignItems: "center", gap: 8, background: filtros.dpto === op.value ? "#1e293b" : "transparent", color: filtros.dpto === op.value ? "#e2e8f0" : "#94a3b8" }}
                                            onMouseEnter={e => e.currentTarget.style.background = "#1e293b"}
                                            onMouseLeave={e => e.currentTarget.style.background = filtros.dpto === op.value ? "#1e293b" : "transparent"}>
                                            <span style={{ width: 8, height: 8, borderRadius: "50%", background: op.color, flexShrink: 0 }} />
                                            {op.label}
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>

                        <input type="date" className="ra-filtro-input"
                            value={filtros.fecha}
                            onChange={e => setFiltros(f => ({ ...f, fecha: e.target.value }))} />

                        <button className="ra-filtro-input" style={{ cursor: "pointer", color: "#b2bfd1" }}
                            onClick={() => setFiltros({ nivel: "", dpto: "", fecha: "" })}>
                            Limpiar
                        </button>

                        <span style={{ fontSize: 11, color: "#475569", alignSelf: "center" }}>{histFiltrado.length} eventos</span>
                    </div>

                    <div className="ra-tabla-card">
                        <div className="ra-tabla-wrap">
                            <table className="ra-tabla">
                                <thead>
                                    <tr>
                                        <th>Fecha/Hora</th><th>Departamento</th><th>Residente</th>
                                        <th>Nivel</th><th>Score</th><th>¿Qué pasó?</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {histFiltrado.slice(0, 50).map((h, i) => {
                                        const descripcion = h.nivel === "CRITICAL"
                                            ? { icono: <FiAlertOctagon style={{ color: "#fa2222", flexShrink: 0 }} />, texto: "Alerta crítica detectada — revisar inmediatamente", color: "#fae1e1" }
                                            : h.nivel === "HIGH"
                                                ? { icono: <FiAlertTriangle style={{ color: "#fc720f", flexShrink: 0 }} />, texto: "Nivel alto de riesgo detectado", color: "#faf9f9" }
                                                : h.nivel === "MEDIUM"
                                                    ? { icono: <FiEye style={{ color: "#ecac08", flexShrink: 0 }} />, texto: "Nivel medio — monitorear", color: "#faf7f1" }
                                                    : { icono: <FiCheckCircle style={{ color: "#4ff54f", flexShrink: 0 }} />, texto: "Nivel normal", color: "#cde6d6" };

                                        return (
                                            <tr key={i}>
                                                <td style={{ color: "#64748b" }}>{h.timestamp?.replace("T", " ").slice(0, 19) || "—"}</td>
                                                <td style={{ color: "#818cf8" }} title={h.location_id}>
                                                    {h.location_id?.split("-").pop() || "—"}
                                                </td>
                                                <td style={{ color: "#e2e8f0" }}>{h.residente || "—"}</td>
                                                <td><NivelBadge nivel={h.nivel} /></td>
                                                <td style={{ color: NIVEL_COLOR[h.nivel] }}>{h.score}</td>
                                                <td>
                                                    <span style={{ display: "flex", alignItems: "center", gap: 6, color: descripcion.color, fontSize: 11 }}>
                                                        {descripcion.icono}
                                                        {descripcion.texto}
                                                    </span>
                                                </td>
                                            </tr>
                                        );
                                    })}
                                    {histFiltrado.length === 0 && (
                                        <tr><td colSpan={6} style={{ textAlign: "center", color: "#334155", padding: "2rem" }}>Sin eventos registrados</td></tr>
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </>
            )}
        </div>
    );
}


export default function RiskAnalysis() {
    const role = localStorage.getItem("role") || "user";
    const token = localStorage.getItem("access_token");

    if (role === "superadmin") return <RiskSuperAdmin token={token} />;
    if (role === "adminlocal") return <RiskAdminLocal token={token} />;
    return <div style={{ padding: "2rem", color: "#475569" }}>Sin acceso</div>;
}