import { useState, useEffect } from "react";
import { BsActivity, BsCloudHaze2 } from "react-icons/bs";
import { FaBan, FaShieldAlt, FaFire, FaWind, FaThermometerHalf, FaTint, FaCrosshairs, FaClock } from "react-icons/fa";
import { getRole } from "../utils/auth";
import ModalAgregarSensor from "../components/modal/ModalAgregarSensor";
import "../styles/sensores.css";

const SENSORES_PRUEBA = [
    { _id: "1", user_id: "69c43b0ef9417e60d4665346", location_id: "TORRES-LIMA-01", score: 0, nivel: "LOW", detecciones: 0, sensores: { humo: 100, gas: 80, temperatura: 35, aire: 0, humedad: 0, co: 0, nivel_esp32: "NORMAL" }, timestamp: "2026-06-05T20:23:40.905+00:00" },
    { _id: "2", user_id: "69c43b0ef9417e60d4665347", location_id: "TORRES-LIMA-01", score: 85, nivel: "HIGH", detecciones: 5, sensores: { humo: 320, gas: 290, temperatura: 68, aire: 2, humedad: 15, co: 45, nivel_esp32: "CRITICO" }, timestamp: "2026-06-05T20:20:00.000+00:00" },
    { _id: "3", user_id: "69c43b0ef9417e60d4665348", location_id: "HOTA-LUNA-2022", score: 45, nivel: "MEDIUM", detecciones: 2, sensores: { humo: 180, gas: 150, temperatura: 42, aire: 1, humedad: 30, co: 12, nivel_esp32: "ALERTA" }, timestamp: "2026-06-05T20:15:00.000+00:00" },
    { _id: "4", user_id: "69c43b0ef9417e60d4665349", location_id: "HOTA-LUNA-2022", score: 5, nivel: "LOW", detecciones: 0, sensores: { humo: 20, gas: 18, temperatura: 22, aire: 0, humedad: 55, co: 0, nivel_esp32: "NORMAL" }, timestamp: "2026-06-05T20:10:00.000+00:00" },
    { _id: "5", user_id: "69c43b0ef9417e60d4665350", location_id: "TORRES-LIMA-02", score: 60, nivel: "MEDIUM", detecciones: 3, sensores: { humo: 210, gas: 180, temperatura: 51, aire: 1, humedad: 20, co: 22, nivel_esp32: "ADVERTENCIA" }, timestamp: "2026-06-05T20:05:00.000+00:00" },
    { _id: "6", user_id: "69c43b0ef9417e60d4665351", location_id: "TORRES-LIMA-02", score: 2, nivel: "LOW", detecciones: 0, sensores: { humo: 10, gas: 8, temperatura: 21, aire: 0, humedad: 60, co: 0, nivel_esp32: "NORMAL" }, timestamp: "2026-06-05T20:00:00.000+00:00" },
];

const NIVEL_CONFIG = {
    "LOW":    { color: "#22c55e", bg: "rgba(34,197,94,0.12)",  border: "rgba(34,197,94,0.3)",  label: "Low Risk" },
    "MEDIUM": { color: "#f59e0b", bg: "rgba(245,158,11,0.12)", border: "rgba(245,158,11,0.3)", label: "Medium Risk" },
    "HIGH":   { color: "#ef4444", bg: "rgba(239,68,68,0.12)",  border: "rgba(239,68,68,0.3)",  label: "High Risk" },
};

const ESP32_CONFIG = {
    "NORMAL":      { clase: "badge-normal",      label: "Normal" },
    "ALERTA":      { clase: "badge-alerta",      label: "Alerta" },
    "CRITICO":     { clase: "badge-alerta",      label: "Crítico" },
    "ADVERTENCIA": { clase: "badge-advertencia", label: "Advertencia" },
};

const Barra = ({ valor, max, color }) => {
    const pct = Math.min(100, Math.round((valor / max) * 100));
    return (
        <div className="sen-barra-bg">
            <div className="sen-barra-fill" style={{ width: `${pct}%`, background: color }}></div>
        </div>
    );
};

const formatearFecha = (ts) => {
    if (!ts) return "—";
    return new Date(ts).toLocaleString('es-PE', {
        day: '2-digit', month: '2-digit', year: 'numeric',
        hour: '2-digit', minute: '2-digit'
    });
};

export default function SensoresPanel() {
    const role = getRole();
    const [filtroNivel, setFiltroNivel] = useState("todos");
    const [mostrarFiltros, setMostrarFiltros] = useState(false);
    const [ultimaActualizacion, setUltimaActualizacion] = useState(new Date());
    const [pulsando, setPulsando] = useState(false);
    const [mostrarAgregar, setMostrarAgregar] = useState(false);

    useEffect(() => {
        const interval = setInterval(() => {
            setUltimaActualizacion(new Date());
            setPulsando(true);
            setTimeout(() => setPulsando(false), 600);
        }, 30000);
        return () => clearInterval(interval);
    }, []);

    const sensoresFiltrados = SENSORES_PRUEBA.filter(s =>
        filtroNivel === "todos" || s.nivel === filtroNivel
    );

    const bajos = SENSORES_PRUEBA.filter(s => s.nivel === "LOW").length;
    const medios = SENSORES_PRUEBA.filter(s => s.nivel === "MEDIUM").length;
    const altos = SENSORES_PRUEBA.filter(s => s.nivel === "HIGH").length;

    return (
        <div className="sen-page">
            {mostrarAgregar && <ModalAgregarSensor onCerrar={() => setMostrarAgregar(false)} />}

            {/* ── Header ── */}
            <div className="sen-header">
                <h1 className="sen-titulo">Sensores</h1>
                <div className="sen-header-divider"></div>

                <div className="sen-header-actions">
                    <div className="sen-stats">
                        <div className="sen-stat online">
                            <BsActivity className="sen-stat-icon" />
                            <span className="sen-stat-num">{bajos}</span>
                            <span className="sen-stat-label">Low Risk</span>
                        </div>
                        <div className="sen-stat advertencia">
                            <FaShieldAlt className="sen-stat-icon" />
                            <span className="sen-stat-num">{medios}</span>
                            <span className="sen-stat-label">Medium Risk</span>
                        </div>
                        <div className="sen-stat alerta">
                            <FaBan className="sen-stat-icon" />
                            <span className="sen-stat-num">{altos}</span>
                            <span className="sen-stat-label">High Risk</span>
                        </div>
                    </div>

                    <div className="sen-header-right">
                        {/* Botón agregar sensor — solo user */}
                        {role === 'user' && (
                            <button className="sen-btn-agregar" onClick={() => setMostrarAgregar(true)}>
                                <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24"
                                    fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                    <line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>
                                </svg>
                                Agregar sensores
                            </button>
                        )}

                        <div className={`sen-refresh ${pulsando ? 'pulsando' : ''}`}>
                            <span className="sen-refresh-dot"></span>
                            <span className="sen-refresh-texto">
                                Actualizado: {ultimaActualizacion.toLocaleTimeString('es-PE', { hour: '2-digit', minute: '2-digit' })}
                            </span>
                        </div>

                        <div className="sen-filtros-wrapper">
                            <button
                                className={`sen-btn-filtros ${mostrarFiltros ? 'activo' : ''}`}
                                onClick={() => setMostrarFiltros(!mostrarFiltros)}
                            >
                                <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24"
                                    fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                    <polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3"/>
                                </svg>
                                Filtros
                                {filtroNivel !== "todos" && <span className="sen-filtro-badge">!</span>}
                            </button>

                            {mostrarFiltros && (
                                <div className="sen-filtros-dropdown">
                                    <p className="sen-filtro-grupo-titulo">Por Nivel de Riesgo</p>
                                    {["todos", "LOW", "MEDIUM", "HIGH"].map(n => (
                                        <button
                                            key={n}
                                            className={`sen-filtro-opcion ${filtroNivel === n ? 'activo' : ''}`}
                                            onClick={() => { setFiltroNivel(n); setMostrarFiltros(false); }}
                                        >
                                            {n === "todos" ? "Todos" : n}
                                        </button>
                                    ))}
                                    <div className="sen-filtro-divider"></div>
                                    <button className="sen-filtro-reset" onClick={() => { setFiltroNivel("todos"); setMostrarFiltros(false); }}>
                                        Limpiar filtros
                                    </button>
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            </div>

            {/* ── Cards grid ── */}
            <div className="sen-cards-grid">
                {sensoresFiltrados.length > 0 ? sensoresFiltrados.map(s => {
                    const conf = NIVEL_CONFIG[s.nivel] || NIVEL_CONFIG["LOW"];
                    const esp32Conf = ESP32_CONFIG[s.sensores?.nivel_esp32] || { clase: "badge-offline", label: s.sensores?.nivel_esp32 };
                    const esAlto = s.nivel === "HIGH";

                    return (
                        <div
                            key={s._id}
                            className={`sen-card ${esAlto ? 'sen-card-alto' : ''}`}
                            style={{ borderColor: conf.border, background: conf.bg }}
                        >
                            <div className="sen-card-header">
                                <div className="sen-card-titulo">
                                    <span className="sen-card-dot" style={{ background: conf.color }}></span>
                                    <strong>{s.location_id}</strong>
                                    {esAlto && <FaFire style={{ color: '#ef4444', fontSize: '0.9rem' }} />}
                                </div>
                                <span className={`sen-estado-badge ${esp32Conf.clase}`}>
                                    {esp32Conf.label}
                                </span>
                            </div>

                            <div className="sen-card-score">
                                <div className="sen-score-ring" style={{ '--score-color': conf.color }}>
                                    <span className="sen-score-valor">{s.score}</span>
                                    <span className="sen-score-label">score</span>
                                </div>
                                <div className="sen-card-meta">
                                    <p className="sen-card-nivel" style={{ color: conf.color }}>{conf.label}</p>
                                    <p className="sen-card-detec"><FaCrosshairs style={{fontSize: '0.7rem', marginRight: '4px'}} />{s.detecciones} detección{s.detecciones !== 1 ? 'es' : ''}</p>
                                    <p className="sen-card-ts"><FaClock style={{fontSize: '0.7rem', marginRight: '4px'}} />{formatearFecha(s.timestamp)}</p>
                                </div>
                            </div>

                            <div className="sen-card-metricas">
                                <div className="sen-metrica">
                                    <div className="sen-metrica-label">
                                        <BsCloudHaze2 /> Humo
                                        <span className={s.sensores.humo > 100 ? 'valor-alto' : ''}>{s.sensores.humo}</span>
                                    </div>
                                    <Barra valor={s.sensores.humo} max={400} color={s.sensores.humo > 100 ? '#ef4444' : '#22c55e'} />
                                </div>
                                <div className="sen-metrica">
                                    <div className="sen-metrica-label">
                                        <FaWind /> Gas
                                        <span className={s.sensores.gas > 100 ? 'valor-alto' : ''}>{s.sensores.gas}</span>
                                    </div>
                                    <Barra valor={s.sensores.gas} max={400} color={s.sensores.gas > 100 ? '#ef4444' : '#3b82f6'} />
                                </div>
                                <div className="sen-metrica">
                                    <div className="sen-metrica-label">
                                        <FaThermometerHalf /> Temp
                                        <span className={s.sensores.temperatura > 40 ? 'valor-alto' : ''}>{s.sensores.temperatura}°C</span>
                                    </div>
                                    <Barra valor={s.sensores.temperatura} max={100} color={s.sensores.temperatura > 40 ? '#f59e0b' : '#22c55e'} />
                                </div>
                                <div className="sen-metrica">
                                    <div className="sen-metrica-label">
                                        <FaTint /> Humedad
                                        <span>{s.sensores.humedad}%</span>
                                    </div>
                                    <Barra valor={s.sensores.humedad} max={100} color="#818cf8" />
                                </div>
                                <div className="sen-metrica">
                                    <div className="sen-metrica-label">
                                        <FaFire /> CO
                                        <span className={s.sensores.co > 20 ? 'valor-alto' : ''}>{s.sensores.co}</span>
                                    </div>
                                    <Barra valor={s.sensores.co} max={100} color={s.sensores.co > 20 ? '#ef4444' : '#22c55e'} />
                                </div>
                            </div>
                        </div>
                    );
                }) : (
                    <div className="sen-vacio">
                        <p>No hay sensores con el filtro seleccionado.</p>
                    </div>
                )}
            </div>
        </div>
    );
}