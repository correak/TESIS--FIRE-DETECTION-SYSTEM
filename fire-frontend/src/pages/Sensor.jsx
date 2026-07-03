import { useState, useEffect, useMemo } from "react";
import {
    LineChart, Line, XAxis, YAxis, Tooltip,
    ResponsiveContainer, CartesianGrid, Legend,
} from "recharts";
import ModalAddSensor from "../components/modal/ModalAddSensor";
import "../styles/sensor.css";
import humoIcon from "../assets/images/smoke_icon.png";
import gasIcon from "../assets/images/gas_icon.png";
import co2Icon from "../assets/images/co2_icon.png";
import temperatureIcon from "../assets/images/temperature_icon.png";
import riskIcon from "../assets/images/risk_icon.png";
import deviceIcon from "../assets/images/device_iot_icon.png";
import onlineIcon from "../assets/images/online_icon.png";
import offlineIcon from "../assets/images/offline_icon.png";
import sensorActiveIcon from "../assets/images/sensor_actve_icon.png";
import humedadIcon from "../assets/images/humedad_icon.png";
import coIcon from "../assets/images/co_icon.png";
import { FaCircle } from "react-icons/fa";
import { RiFileExcel2Fill } from "react-icons/ri";
import { IoAddOutline } from "react-icons/io5";
import { MdOutlineCleaningServices } from "react-icons/md";

const NIVEL_COLOR = {

    CRITICAL: "#f5a8a8", HIGH: "#fde1ca", MEDIUM: "#feffd9", LOW: "#eef8ec",

};
const NIVEL_BG = {

    CRITICAL: "rgba(15, 15, 15, 0.83)", HIGH: "rgba(15, 15, 15, 0.83)", MEDIUM: "rgba(15, 15, 15, 0.83)", LOW: "rgba(15, 15, 15, 0.83)",

};
const SENSOR_LINES = [
    { key: "humo", label: "Humo", color: "#f97316" },
    { key: "gas", label: "Gas", color: "#fbbf24" },
    { key: "temperatura", label: "Temperatura", color: "#ef4444" },
    { key: "aire", label: "Aire (CO₂)", color: "#818cf8" },
    { key: "co", label: "CO", color: "#a78bfa" },
    { key: "humedad", label: "Humedad", color: "#148baf" },
];

const CARDS_CONFIG = [
    { key: "humo", label: "Humo", color: "#f97316", unidad: "ppm", umbral: { medium: 300, high: 600, critical: 900 } },
    { key: "gas", label: "Gas", color: "#fbbf24", unidad: "ppm", umbral: { medium: 200, high: 500, critical: 800 } },
    { key: "temperatura", label: "Temperatura", color: "#ef4444", unidad: "°C", umbral: { medium: 45, high: 65, critical: 85 } },
    { key: "aire", label: "Aire (CO₂)", color: "#818cf8", unidad: "ppm", umbral: { medium: 800, high: 1200, critical: 1500 } },
    { key: "co", label: "CO", icono: <img src={humedadIcon} style={{ width: 70, height: 70, objectFit: "contain" }} />, color: "#a78bfa", unidad: "ppm", umbral: { medium: 50, high: 100, critical: 200 } },
    { key: "humedad", label: "Humedad", color: "#148baf", unidad: "%", umbral: { medium: 80, high: 90, critical: 100 } },
];


const CARDS_USER = [
    { key: "humo", label: "Humo", icono: <img src={humoIcon} style={{ width: 70, height: 70, objectFit: "contain" }} />, color: "#f97316", unidad: "ppm", umbral: { medium: 300, high: 600, critical: 900 } },
    { key: "gas", label: "Gas", icono: <img src={gasIcon} style={{ width: 70, height: 70, objectFit: "contain" }} />, color: "#fbbf24", unidad: "ppm", umbral: { medium: 200, high: 500, critical: 800 } },
    { key: "temperatura", label: "Temperatura", icono: <img src={temperatureIcon} style={{ width: 70, height: 70, objectFit: "contain" }} />, color: "#ef4444", unidad: "°C", umbral: { medium: 45, high: 65, critical: 85 } },
    { key: "aire", label: "Aire (CO₂)", icono: <img src={co2Icon} style={{ width: 70, height: 70, objectFit: "contain" }} />, color: "#818cf8", unidad: "ppm", umbral: { medium: 800, high: 1200, critical: 1500 } },
];

const CARDS_FULL = [
    ...CARDS_USER,
    { key: "co", label: "CO", icono: <img src={coIcon} style={{ width: 70, height: 70, objectFit: "contain" }} />, color: "#b29cf5", unidad: "ppm", umbral: { medium: 50, high: 100, critical: 200 } },
    { key: "humedad", label: "Humedad", icono: <img src={humedadIcon} style={{ width: 70, height: 70, objectFit: "contain" }} />, color: "#467e8f", unidad: "%", umbral: { medium: 80, high: 90, critical: 100 } },
];

const SENSOR_GRAFICAS = [
    { key: "humo", label: "Humo", color: "#f97316" },
    { key: "gas", label: "Gas", color: "#fbbf24" },
    { key: "temperatura", label: "Temperatura", color: "#ef4444" },
    { key: "aire", label: "Aire (CO₂)", color: "#818cf8" },
    { key: "co", label: "CO", color: "#a78bfa" },
    { key: "humedad", label: "Humedad", color: "#148baf" },
];

const SENSOR_KEYS_MAP = {
    "MQ-2": [{ key: "humo", label: "Humo", color: "#f97316" }, { key: "gas", label: "Gas", color: "#fbbf24" }],
    "MQ-7": [{ key: "co", label: "CO", color: "#a78bfa" }],
    "MQ-135": [{ key: "aire", label: "Aire (CO₂)", color: "#818cf8" }],
    "DS18B20": [{ key: "temperatura", label: "Temperatura", color: "#ef4444" }],
    "DHT22": [{ key: "temperatura", label: "Temperatura", color: "#ef4444" }, { key: "humedad", label: "Humedad", color: "#148baf" }],
    "DHT11": [{ key: "temperatura", label: "Temperatura", color: "#ef4444" }, { key: "humedad", label: "Humedad", color: "#148baf" }],
};

const DEVICE_INFO_MOCK = {
    señal: "Excelente", firmware: "v1.2.0", latencia: "80 ms", ultimoEnvio: "Hace 5 seg.",
};
function calcularNivel(valor, umbral) {
    if (valor >= umbral.critical) return "CRITICAL";
    if (valor >= umbral.high) return "HIGH";
    if (valor >= umbral.medium) return "MEDIUM";
    return "LOW";
}

const NIVEL_CIRCLE_COLOR = {
    CRITICAL: "#ef4444",
    HIGH: "#f97316",
    MEDIUM: "#fbbf24",
    LOW: "#019e3b",
};


function nivelLabel(n) {
    console.log("nivelLabel recibe:", n);
    const labels = {
        CRITICAL: "Crítico",
        HIGH: "Alto",
        MEDIUM: "Medio",
        LOW: "Bajo",
    };
    return (
        <span style={{ display: "inline-flex", alignItems: "center", gap: 5 }}>
            <FaCircle style={{ fontSize: 10, color: NIVEL_CIRCLE_COLOR[n] }} />
            <span>{labels[n] || "—"}</span>
        </span>
    );
}

function SensorSuperAdmin({ token }) {
    const [liveData, setLiveData] = useState([]);
    const [historialMap, setHistorialMap] = useState({});
    const [dispositivos, setDispositivos] = useState([]);
    const [cargando, setCargando] = useState(true);
    const [modalAbierto, setModalAbierto] = useState(false);
    const [graficaKey, setGraficaKey] = useState("humo");
    const [graficaLoc, setGraficaLoc] = useState("");
    const [drawerDisp, setDrawerDisp] = useState(null);
    const [historialEventos, setHistorialEventos] = useState([]);
    const [pagina, setPagina] = useState(1);
    const POR_PAGINA = 20;
    const [tab, setTab] = useState("historial");

    const [filtros, setFiltros] = useState({
        residente: "",
        locationId: "",
        nivel: "",
        fechaDesde: "",
        fechaHasta: "",
    });

    useEffect(() => {
        const fetchAll = async () => {
            try {
                setCargando(true);

                const liveRes = await fetch(`${import.meta.env.VITE_API_URL}/monitoreo/monitor/live`, {
                    headers: { Authorization: `Bearer ${token}`, "ngrok-skip-browser-warning": "true" },
                });
                const live = await liveRes.json();
                setLiveData(live);
                if (live.length > 0 && !graficaLoc) setGraficaLoc(live[0].location_id);

                const dispRes = await fetch(`${import.meta.env.VITE_API_URL}/device_iot/`, {
                    headers: { Authorization: `Bearer ${token}`, "ngrok-skip-browser-warning": "true" },
                });
                const disps = await dispRes.json();
                setDispositivos(Array.isArray(disps) ? disps : []);

                const histEventosRes = await fetch(`${import.meta.env.VITE_API_URL}/monitoreo/historial/tabla`, {
                    headers: { Authorization: `Bearer ${token}`, "ngrok-skip-browser-warning": "true" },
                });
                const histEventos = await histEventosRes.json();
                setHistorialEventos(histEventos.data || []);

                const histEntries = await Promise.all(
                    live.map(async (d) => {
                        const r = await fetch(`${import.meta.env.VITE_API_URL}/sensores/historial/${d.location_id}?limite=60`, {
                            headers: { Authorization: `Bearer ${token}`, "ngrok-skip-browser-warning": "true" },
                        });
                        const hist = await r.json();
                        return [
                            d.location_id,
                            hist.map(h => ({
                                ...h,
                                hora: h.timestamp
                                    ? new Date(h.timestamp).toLocaleTimeString("es-PE", { hour: "2-digit", minute: "2-digit", second: "2-digit" })
                                    : "—",
                                fecha: h.timestamp
                                    ? new Date(h.timestamp).toLocaleDateString("es-PE", { day: "2-digit", month: "2-digit", year: "2-digit" })
                                    : "—",
                                fechaISO: h.timestamp ? h.timestamp.slice(0, 10) : "",
                            })),
                        ];
                    })
                );
                setHistorialMap(Object.fromEntries(histEntries));
            } catch (e) { console.error(e); }
            finally { setCargando(false); }
        };
        fetchAll();
        const iv = setInterval(fetchAll, 15000);
        return () => clearInterval(iv);
    }, []);

    // ── Stats ──
    const stats = useMemo(() => {
        const totalDisp = dispositivos.length;
        const dispOnline = liveData.filter(d => d.esp32_activo).length;   // 🔧 antes: esOnline(d.ultima_conexion)
        const dispOffline = totalDisp - dispOnline;
        const criticos = liveData.filter(d => d.nivel === "CRITICAL").length;
        const totalSensors = dispositivos.reduce((acc, d) => acc + (d.sensores?.length || 0), 0);
        return { totalDisp, dispOnline, dispOffline, criticos, totalSensors };
    }, [liveData, dispositivos]);

    // ── Tabla filtrada ──
    const tablaFiltrada = useMemo(() => {
        const rows = [];
        liveData.forEach((loc) => {
            const hist = historialMap[loc.location_id] || [];
            hist.forEach(d => {
                rows.push({ ...d, location_id: loc.location_id, residente: loc.residente || "—" });
            });
        });

        return rows
            .filter(r => {
                if (filtros.residente && !r.residente.toLowerCase().includes(filtros.residente.toLowerCase())) return false;
                if (filtros.locationId && r.location_id !== filtros.locationId) return false;
                if (filtros.nivel && (r.nivel || "LOW") !== filtros.nivel) return false;
                if (filtros.fechaDesde && r.fechaISO < filtros.fechaDesde) return false;
                if (filtros.fechaHasta && r.fechaISO > filtros.fechaHasta) return false;
                return true;
            })
            .sort((a, b) => (b.timestamp || "").localeCompare(a.timestamp || ""));
    }, [liveData, historialMap, filtros]);

    const totalPaginas = Math.ceil(tablaFiltrada.length / POR_PAGINA);
    const tablaPaginada = tablaFiltrada.slice((pagina - 1) * POR_PAGINA, pagina * POR_PAGINA);

    const histGraficaDetalle = historialMap[graficaLoc] || [];
    const dispGraficaSeleccionado = dispositivos.find(d => d.location_id === graficaLoc);
    const graficaOpciones = dispGraficaSeleccionado?.sensores || [];
    const lineasActivas = SENSOR_KEYS_MAP[graficaKey] || [];

    useEffect(() => {
        if (graficaOpciones.length) setGraficaKey(graficaOpciones[0]);
    }, [graficaLoc, dispositivos]);

    const exportarCSV = () => {
        const cols = ["fecha", "hora", "residente", "location_id", "humo", "gas", "temperatura", "co", "humedad", "aire", "nivel"];
        const blob = new Blob(
            [[cols.join(","), ...tablaFiltrada.map(d => cols.map(c => d[c] ?? "").join(","))].join("\n")],
            { type: "text/csv;charset=utf-8;" }
        );
        const a = Object.assign(document.createElement("a"), {
            href: URL.createObjectURL(blob),
            download: `sensores_superadmin_${Date.now()}.csv`,
        });
        a.click();
    };

    const locations = [...new Set(liveData.map(d => d.location_id).filter(Boolean))];

    return (
        <div className="sen-page">
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 10 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                    <h1 className="sen-titulo" style={{ letterSpacing: "0.04em", margin: 0 }}>
                        Sensores IoT
                    </h1>
                </div>
                <div style={{ display: "flex", gap: 8 }}>
                    <button className="sen-btn-export" onClick={exportarCSV}><RiFileExcel2Fill /> Exportar</button>
                    <button className="sen-btn-agregar" onClick={() => setModalAbierto(true)}>
                        <IoAddOutline /> Registrar Dispositivo
                    </button>
                </div>
            </div>

            <div style={{ height: 1, borderBottom: "1px solid #344053", margin: "0 10px 15px" }} />

            {cargando ? (
                <div className="sen-spinner-wrap"><div className="sen-spinner" /></div>
            ) : (
                <>
                    {/* cards resumen */}

                    <div style={{ display: "grid", gridTemplateColumns: "repeat(5, 1fr)", gap: 10, marginBottom: "1.25rem" }}>
                        {[
                            { label: "Dispositivos totales", valor: stats.totalDisp, icono: deviceIcon },
                            { label: "En línea", valor: stats.dispOnline, icono: onlineIcon },
                            { label: "Sin conexión", valor: stats.dispOffline, icono: offlineIcon },
                            { label: "Alertas críticas", valor: stats.criticos, icono: riskIcon },
                            { label: "Nº de Sensores", valor: stats.totalSensors, icono: sensorActiveIcon },
                        ].map(({ label, valor, icono }) => (  // ← asegurate que esté icono acá
                            <div key={label} style={{
                                background: "#2188a1", borderRadius: 6, padding: "10px 14px",
                                display: "flex", alignItems: "center", gap: 12
                            }}>
                                <div style={{
                                    width: 42, height: 42, borderRadius: "50%",
                                    background: "rgba(92, 76, 76, 0.23)",
                                    display: "flex", alignItems: "center", justifyContent: "center",
                                    flexShrink: 0
                                }}>
                                    <img src={icono} style={{ width: 30, height: 30, objectFit: "contain" }} />
                                </div>
                                <div>
                                    <span style={{ fontSize: 12, color: "#ffffff", display: "block", marginBottom: 2, fontWidth: "1000" }}>{label}</span>
                                    <span style={{ fontSize: 20, fontWeight: 700, color: "#ffffff" }}>{valor}</span>
                                </div>
                            </div>
                        ))}
                    </div>

                    {/* grafica historial */}
                    <div className="sen-grafica-card">
                        <div className="sen-grafica-header">
                            <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                                <p className="sen-grafica-titulo">Historial de lecturas</p>
                                <select
                                    className="sen-filtro-select"
                                    style={{ width: "auto", fontSize: 12 }}
                                    value={graficaLoc}
                                    onChange={e => setGraficaLoc(e.target.value)}
                                >
                                    {liveData.map(d => (
                                        <option key={d.location_id} value={d.location_id}>
                                            {d.location_id}
                                        </option>
                                    ))}
                                </select>
                            </div>
                            <select
                                className="sen-grafica-select"
                                value={graficaKey}
                                onChange={e => setGraficaKey(e.target.value)}
                            >
                                {graficaOpciones.length > 0
                                    ? graficaOpciones.map(s => <option key={s} value={s}>{s}</option>)
                                    : <option value="">Sin sensores</option>
                                }
                            </select>
                        </div>
                        <ResponsiveContainer width="100%" height={180}>
                            <LineChart data={histGraficaDetalle} margin={{ top: 5, right: 10, left: -20, bottom: 0 }}>
                                <CartesianGrid strokeDasharray="3 3" stroke="#2f3c50" />
                                <XAxis
                                    dataKey="hora"
                                    tickFormatter={(val) => {
                                        if (!val || val === "—") return "";
                                        const partes = val.split(":");
                                        return `${partes[0]}:${partes[1]}`;
                                    }}
                                    tick={{ fontSize: 10, fill: "#a2a9b4" }}
                                    interval="preserveStartEnd"
                                    axisLine={{ stroke: "#8a90a7" }}
                                    tickLine={false}
                                />
                                <YAxis tick={{ fontSize: 10, fill: "#a2a9b4" }} domain={['auto', 'auto']} />
                                <Tooltip contentStyle={{ background: "#0f172a", border: "1px solid #1e293b", borderRadius: 8, fontSize: 12 }} labelStyle={{ color: "#94a3b8" }} />
                                <Legend />
                                {lineasActivas.map(({ key, label, color }) => (
                                    <Line key={key} type="monotone" dataKey={key} name={label}
                                        stroke={color} strokeWidth={2} dot={false} isAnimationActive={false} />
                                ))}
                            </LineChart>
                        </ResponsiveContainer>
                    </div>
                    {/* Tabs */}
                    <div style={{ display: "flex", gap: 0, borderBottom: "1px solid #1e293b", marginBottom: "1.25rem" }}>
                        {[
                            { key: "historial", label: "Historial" },
                            { key: "dispositivos", label: "Dispositivos registrados" },
                        ].map(({ key, label }) => (
                            <button
                                key={key}
                                onClick={() => setTab(key)}
                                onMouseEnter={e => { if (tab !== key) e.currentTarget.style.color = "#e2e8f0"; }}
                                onMouseLeave={e => { if (tab !== key) e.currentTarget.style.color = "#4b5563"; }}
                                style={{
                                    background: "transparent",
                                    border: "none",
                                    borderBottom: `2px solid ${tab === key ? "#a305ff" : "transparent"}`,
                                    color: tab === key ? "#ffffff" : "#4b5563",
                                    padding: "10px 20px",
                                    fontSize: 13, fontWeight: tab === key ? 500 : 500,
                                    cursor: "pointer",
                                    letterSpacing: "0.05em",
                                    marginBottom: -1,
                                    transition: "color 0.15s",
                                }}>
                                {label}
                            </button>
                        ))}
                    </div>

                    {/* Tab: Historial */}
                    {tab === "historial" && (
                        <>
                            {/* filtros */}
                            <div className="sen-filtros-grid" style={{ marginBottom: "1.25rem" }}>
                                <div className="sen-filtro-field">
                                    <label className="sen-filtro-label">Residente</label>
                                    <input className="sen-filtro-input" placeholder="Buscar por nombre..."
                                        value={filtros.residente}
                                        onChange={e => setFiltros(f => ({ ...f, residente: e.target.value }))} />
                                </div>
                                <div className="sen-filtro-field">
                                    <label className="sen-filtro-label">Residencia</label>
                                    <select className="sen-filtro-select" value={filtros.locationId}
                                        onChange={e => setFiltros(f => ({ ...f, locationId: e.target.value }))}>
                                        <option value="">Todas</option>
                                        {locations.map(l => <option key={l} value={l}>{l}</option>)}
                                    </select>
                                </div>
                                <div className="sen-filtro-field">
                                    <label className="sen-filtro-label">Nivel de riesgo</label>
                                    <select className="sen-filtro-select" value={filtros.nivel}
                                        onChange={e => setFiltros(f => ({ ...f, nivel: e.target.value }))}>
                                        <option value="">Todos</option>
                                        <option value="CRITICAL">Crítico</option>
                                        <option value="HIGH">Alto</option>
                                        <option value="MEDIUM">Medio</option>
                                        <option value="LOW">Bajo</option>
                                    </select>
                                </div>
                                <div className="sen-filtro-field">
                                    <label className="sen-filtro-label">Desde</label>
                                    <input type="date" className="sen-filtro-input" value={filtros.fechaDesde}
                                        onChange={e => setFiltros(f => ({ ...f, fechaDesde: e.target.value }))} />
                                </div>
                                <div className="sen-filtro-field">
                                    <label className="sen-filtro-label">Hasta</label>
                                    <input type="date" className="sen-filtro-input" value={filtros.fechaHasta}
                                        onChange={e => setFiltros(f => ({ ...f, fechaHasta: e.target.value }))} />
                                </div>
                                <div className="sen-filtro-field" style={{ alignSelf: "flex-end" }}>
                                    <button className="sen-btn-limpiar"
                                        onClick={() => setFiltros({ residente: "", locationId: "", nivel: "", fechaDesde: "", fechaHasta: "" })}>
                                        <MdOutlineCleaningServices /> Limpiar
                                    </button>
                                </div>
                            </div>

                            <div className="sen-tabla-card">
                                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "0.75rem 1.25rem", borderBottom: "1px solid #1e293b" }}>
                                    <p className="sen-section-label" style={{ margin: 0 }}>
                                        Historial de registros de datos de sensores
                                    </p>
                                </div>
                                <div className="sen-tabla-wrap">
                                    <table className="sen-tabla">
                                        <thead>
                                            <tr>
                                                <th>Fecha</th><th>Hora</th><th>Residente</th><th>Residencia</th>
                                                <th>Dispositivo</th><th>Humo</th><th>Gas</th><th>Temp</th>
                                                <th>CO</th><th>Humedad</th><th>Aire CO₂</th><th>Riesgo</th><th>Estado</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {tablaPaginada.map((d, i) => {
                                                const niv = d.nivel || "LOW";
                                                const disp = dispositivos.find(x => x.location_id === d.location_id);
                                                return (
                                                    <tr key={i}>
                                                        <td>{d.fecha}</td>
                                                        <td>{d.hora}</td>
                                                        <td style={{ color: "#e2e8f0" }}>{d.residente}</td>
                                                        <td style={{ color: "#818cf8" }}>{d.location_id}</td>
                                                        <td style={{ color: "#818cf8" }}>{disp?.nombre || "—"}</td>
                                                        <td style={{ color: d.humo > 300 ? "#f97316" : "#94a3b8" }}>{d.humo}</td>
                                                        <td style={{ color: d.gas > 200 ? "#fbbf24" : "#94a3b8" }}>{d.gas}</td>
                                                        <td style={{ color: d.temperatura > 45 ? "#ef4444" : "#94a3b8" }}>{d.temperatura}°C</td>
                                                        <td style={{ color: d.co > 50 ? "#6749be" : "#94a3b8" }}>{d.co}</td>
                                                        <td style={{ color: "#94a3b8" }}>{d.humedad}%</td>
                                                        <td style={{ color: d.aire > 800 ? "#818cf8" : "#94a3b8" }}>{d.aire}</td>
                                                        <td>
                                                            <span className="sen-tabla-nivel" style={{ color: NIVEL_COLOR[niv], background: NIVEL_BG[niv] }}>
                                                                {nivelLabel(niv)}
                                                            </span>
                                                        </td>
                                                        <td>
                                                            <span className="sen-estado-pill"><span className="sen-estado-dot" />Activo</span>
                                                        </td>
                                                    </tr>
                                                );
                                            })}
                                        </tbody>
                                    </table>

                                    {totalPaginas > 1 && (
                                        <div className="sen-paginador">
                                            <button className="sen-pag-btn" onClick={() => setPagina(1)} disabled={pagina === 1}>«</button>
                                            <button className="sen-pag-btn" onClick={() => setPagina(p => p - 1)} disabled={pagina === 1}>‹</button>
                                            {Array.from({ length: totalPaginas }, (_, i) => i + 1)
                                                .filter(n => n === 1 || n === totalPaginas || Math.abs(n - pagina) <= 1)
                                                .reduce((acc, n, i, arr) => {
                                                    if (i > 0 && n - arr[i - 1] > 1) acc.push("...");
                                                    acc.push(n);
                                                    return acc;
                                                }, [])
                                                .map((n, i) =>
                                                    n === "..." ? (
                                                        <span key={`dots-${i}`} className="sen-pag-dots">…</span>
                                                    ) : (
                                                        <button key={n} className={`sen-pag-btn ${pagina === n ? "activo" : ""}`}
                                                            onClick={() => setPagina(n)}>{n}</button>
                                                    )
                                                )}
                                            <button className="sen-pag-btn" onClick={() => setPagina(p => p + 1)} disabled={pagina === totalPaginas}>›</button>
                                            <button className="sen-pag-btn" onClick={() => setPagina(totalPaginas)} disabled={pagina === totalPaginas}>»</button>
                                            <span className="sen-pag-info">{tablaFiltrada.length} registros — pág. {pagina} de {totalPaginas}</span>
                                        </div>
                                    )}
                                </div>
                            </div>
                        </>
                    )}

                    {/* Tab: Dispositivos */}
                    {tab === "dispositivos" && (
                        <>
                            {/* filtro simple por nombre */}
                            <div className="sen-filtros-grid" style={{ marginBottom: "1.25rem" }}>
                                <div className="sen-filtro-field">
                                    <label className="sen-filtro-label">Nombre dispositivo</label>
                                    <input className="sen-filtro-input" placeholder="Buscar dispositivo..."
                                        value={filtros.residente}
                                        onChange={e => setFiltros(f => ({ ...f, residente: e.target.value }))} />
                                </div>
                                <div className="sen-filtro-field">
                                    <label className="sen-filtro-label">Residencia</label>
                                    <select className="sen-filtro-select" value={filtros.locationId}
                                        onChange={e => setFiltros(f => ({ ...f, locationId: e.target.value }))}>
                                        <option value="">Todas</option>
                                        {locations.map(l => <option key={l} value={l}>{l}</option>)}
                                    </select>
                                </div>
                                <div className="sen-filtro-field">
                                    <label className="sen-filtro-label">Estado</label>
                                    <select className="sen-filtro-select" value={filtros.nivel}
                                        onChange={e => setFiltros(f => ({ ...f, nivel: e.target.value }))}>
                                        <option value="">Todos</option>
                                        <option value="online">En línea</option>
                                        <option value="offline">Offline</option>
                                    </select>
                                </div>
                                <div className="sen-filtro-field" style={{ alignSelf: "flex-end" }}>
                                    <button className="sen-btn-limpiar"
                                        onClick={() => setFiltros({ residente: "", locationId: "", nivel: "", fechaDesde: "", fechaHasta: "" })}>
                                        <MdOutlineCleaningServices /> Limpiar
                                    </button>
                                </div>
                            </div>

                            <div className="sen-tabla-card">
                                <div style={{ padding: "0.75rem 1.25rem", borderBottom: "1px solid #1e293b" }}>
                                    <p className="sen-section-label" style={{ margin: 0 }}>Dispositivos registrados</p>
                                </div>
                                <div className="sen-tabla-wrap">
                                    <table className="sen-tabla">
                                        <thead>
                                            <tr>
                                                <th>Nombre</th><th>Residencia</th><th>Ubicación</th>
                                                <th>MAC</th><th>Sensores</th><th>Estado</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {dispositivos
                                                .filter(d => {
                                                    if (filtros.residente && !d.nombre?.toLowerCase().includes(filtros.residente.toLowerCase())) return false;
                                                    if (filtros.locationId && d.location_id !== filtros.locationId) return false;
                                                    if (filtros.nivel) {
                                                        const loc = liveData.find(l => l.location_id === d.location_id);
                                                        const online = loc?.esp32_activo ?? false;
                                                        if (filtros.nivel === "online" && !online) return false;
                                                        if (filtros.nivel === "offline" && online) return false;
                                                    }
                                                    return true;
                                                })
                                                .map((d, i) => {
                                                    const loc = liveData.find(l => l.location_id === d.location_id);
                                                    const online = loc?.esp32_activo ?? false;
                                                    return (
                                                        <tr key={i} className="sen-fila-clickeable" onClick={() => setDrawerDisp(d)}>
                                                            <td style={{ color: "#e2e8f0", fontWeight: 500 }}>{d.nombre}</td>
                                                            <td style={{ color: "#818cf8" }}>{d.location_id}</td>
                                                            <td style={{ color: "#94a3b8" }}>{d.ubicacion_fisica || "—"}</td>
                                                            <td style={{ color: "#64748b", fontFamily: "monospace", fontSize: 11 }}>{d.mac_address || "—"}</td>
                                                            <td>
                                                                <div style={{ display: "flex", flexWrap: "wrap", gap: 4 }}>
                                                                    {(d.sensores || []).map(s => (
                                                                        <span key={s} style={{ fontSize: 10, padding: "1px 6px", borderRadius: 999, background: "rgba(129,140,248,0.15)", color: "#818cf8", fontWeight: 600 }}>
                                                                            {s}
                                                                        </span>
                                                                    ))}
                                                                </div>
                                                            </td>
                                                            <td>
                                                                <span className="sen-estado-pill" style={!online ? { background: "rgba(148,163,184,0.1)", color: "#94a3b8" } : {}}>
                                                                    <span className="sen-estado-dot" style={!online ? { background: "#94a3b8" } : {}} />
                                                                    {online ? "En línea" : "Offline"}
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

                </>
            )}

            {/* Modal */}
            {modalAbierto && (
                <ModalAddSensor modo="dispositivo"
                    onCerrar={() => setModalAbierto(false)}
                    onSuccess={() => setModalAbierto(false)} />
            )}

            {/* Drawer dispositivo */}
            {drawerDisp && (
                <>
                    <div className="sen-drawer-overlay" onClick={() => setDrawerDisp(null)} />
                    <div className="sen-drawer">
                        <div className="sen-drawer-header">
                            <div>
                                <p className="sen-drawer-titulo">{drawerDisp.nombre}</p>
                                <p className="sen-drawer-sub">{drawerDisp.location_id}</p>
                            </div>
                            <button className="sen-drawer-close" onClick={() => setDrawerDisp(null)}>✕</button>
                        </div>
                        <div className="sen-divider" />

                        <div className="sen-drawer-section">
                            {(() => {
                                const loc = liveData.find(l => l.location_id === drawerDisp.location_id);
                                const niv = loc?.nivel || "LOW";
                                const ult = historialMap[drawerDisp.location_id]?.slice(-1)[0];
                                return (
                                    <>
                                        <p className="sen-section-label">Estado actual</p>
                                        <div style={{ display: "flex", gap: 10, alignItems: "center", marginBottom: "1rem" }}>
                                            {ult && <span style={{ color: "#aab0b9", fontSize: 12 }}>Últ. lectura: {ult.hora}</span>}
                                        </div>
                                        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
                                            {CARDS_FULL.map((card) => {
                                                const valor = ult?.[card.key] ?? 0;
                                                const nivel = calcularNivel(valor, card.umbral);
                                                return (
                                                    <div key={card.key} className={`sen-card sen-card-${card.key}`}
                                                        style={{ padding: "0.75rem", minHeight: "unset" }}>
                                                        <div style={{ position: "absolute", top: "0.5rem", right: "0.5rem", opacity: 0.75 }}>
                                                            {card.icono && <img src={card.icono.props?.src} style={{ width: 45, height: 45, objectFit: "contain" }} />}
                                                        </div>
                                                        <div className="sen-card-label">{card.label}</div>
                                                        <p className="sen-card-valor" style={{ color: NIVEL_COLOR[nivel], fontSize: 22 }}>
                                                            {valor}<span className="sen-card-unidad">{card.unidad}</span>
                                                        </p>
                                                        <span className="sen-card-badge" style={{ color: NIVEL_COLOR[nivel], background: NIVEL_BG[nivel] }}>
                                                            {nivelLabel(nivel)}
                                                        </span>
                                                        <div className="sen-card-barra-track">
                                                            <div className="sen-card-barra-fill"
                                                                style={{ width: `${Math.min((valor / card.umbral.critical) * 100, 100)}%`, background: card.color }} />
                                                        </div>
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    </>
                                );
                            })()}
                        </div>

                        <div className="sen-drawer-section">
                            <p className="sen-section-label">Sensores asociados</p>
                            <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                                {(drawerDisp.sensores || []).map(s => (
                                    <span key={s} style={{ fontSize: 12, padding: "4px 10px", borderRadius: 999, background: "rgba(129,140,248,0.15)", color: "#818cf8", fontWeight: 600 }}>
                                        {s}
                                    </span>
                                ))}
                            </div>
                        </div>

                        <div className="sen-drawer-section">
                            <p className="sen-section-label">Información</p>
                            <div className="sen-drawer-info-grid">
                                {[
                                    { label: "MAC", valor: drawerDisp.mac_address || "—" },
                                    { label: "Tipo", valor: drawerDisp.tipo?.toUpperCase() || "ESP32" },
                                    { label: "Firmware", valor: "v1.2.0" },
                                    { label: "Latencia", valor: "80 ms" },
                                    { label: "Señal", valor: "Excelente" },
                                    {
                                        label: "Últ. envío", valor: (() => {
                                            const loc = liveData.find(l => l.location_id === drawerDisp.location_id);
                                            if (!loc?.ultima_conexion_esp32) return "—";
                                            return loc.ultima_conexion_esp32;
                                        })()
                                    },
                                ].map(({ label, valor }) => (
                                    <div key={label} className="sen-drawer-info-item">
                                        <span className="sen-drawer-info-label">{label}</span>
                                        <span className="sen-drawer-info-val">{valor}</span>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </div>
                </>
            )}
        </div>
    );
}

function SensorAdminLocal({ token }) {
    const userData = JSON.parse(localStorage.getItem("userData") || "{}");
    const [liveData, setLiveData] = useState([]);
    const [historialMap, setHistorialMap] = useState({});
    const [dispositivos, setDispositivos] = useState([]);
    const [cargando, setCargando] = useState(true);
    const [graficaKey, setGraficaKey] = useState("MQ-2");
    const [graficaLoc, setGraficaLoc] = useState("");
    const [drawerDisp, setDrawerDisp] = useState(null);
    const [tab, setTab] = useState("dispositivos");
    const [historialEventos, setHistorialEventos] = useState([]);


    useEffect(() => {
        const fetchAll = async () => {
            try {
                setCargando(true);

                const liveRes = await fetch(`${import.meta.env.VITE_API_URL}/monitoreo/monitor/live`, {
                    headers: { Authorization: `Bearer ${token}`, "ngrok-skip-browser-warning": "true" },
                });
                const live = await liveRes.json();
                const locId = userData?.vivienda?.location_id || "";
                const liveFiltrado = Array.isArray(live)
                    ? live.filter(d => d.location_id?.startsWith(locId))
                    : [];
                setLiveData(liveFiltrado);
                if (liveFiltrado.length > 0 && !graficaLoc) {
                    setGraficaLoc(liveFiltrado[0].location_id);
                }

                const dispRes = await fetch(`${import.meta.env.VITE_API_URL}/device_iot/complejo`, {
                    headers: { Authorization: `Bearer ${token}`, "ngrok-skip-browser-warning": "true" },
                });
                const disps = await dispRes.json();
                setDispositivos(Array.isArray(disps) ? disps : []);

                const histEntries = await Promise.all(
                    liveFiltrado.map(async (d) => {
                        const r = await fetch(`${import.meta.env.VITE_API_URL}/sensores/historial/${d.location_id}?limite=60`, {
                            headers: { Authorization: `Bearer ${token}`, "ngrok-skip-browser-warning": "true" },
                        });
                        const hist = await r.json();
                        return [
                            d.location_id,
                            hist.map(h => ({
                                ...h,
                                hora: h.timestamp
                                    ? new Date(h.timestamp).toLocaleTimeString("es-PE", { hour: "2-digit", minute: "2-digit", second: "2-digit" })
                                    : "—",
                                fecha: h.timestamp
                                    ? new Date(h.timestamp).toLocaleDateString("es-PE", { day: "2-digit", month: "2-digit", year: "2-digit" })
                                    : "—",
                                fechaISO: h.timestamp ? h.timestamp.slice(0, 10) : "",
                            })),
                        ];
                    })
                );
                setHistorialMap(Object.fromEntries(histEntries));

            } catch (e) { console.error(e); }
            finally { setCargando(false); }
        };
        fetchAll();
        const iv = setInterval(fetchAll, 15000);
        return () => clearInterval(iv);
    }, []);

    const dispSeleccionado = dispositivos.find(d => d.location_id === graficaLoc);
    const sensoresDisp = dispSeleccionado?.sensores || [];
    const graficaOpciones = sensoresDisp;
    const lineasActivas = SENSOR_KEYS_MAP[graficaKey] || [];

    useEffect(() => {
        if (graficaOpciones.length) setGraficaKey(graficaOpciones[0]);
    }, [graficaLoc, dispositivos]);

    const stats = useMemo(() => {
        const totalDisp = dispositivos.length;
        const dispOnline = liveData.filter(d => d.esp32_activo).length;
        const dispOffline = totalDisp - dispOnline;
        const criticos = liveData.filter(d => d.nivel === "CRITICAL").length;
        const totalSensors = dispositivos.reduce((acc, d) => acc + (d.sensores?.length || 0), 0);
        return { totalDisp, dispOnline, dispOffline, criticos, totalSensors };
    }, [liveData, dispositivos]);

    const histGraficaDetalle = historialMap[graficaLoc] || [];
    const locations = [...new Set(liveData.map(d => d.location_id).filter(Boolean))];

    return (
        <div className="sen-page">
            <h1 className="sen-titulo">Sensores IoT — {userData?.vivienda?.nombre_lugar || "Mi Complejo"}</h1>
            <div className="sen-divider" />

            {cargando ? (
                <div className="sen-spinner-wrap"><div className="sen-spinner" /></div>
            ) : (
                <>

                    <p className="sen-section-label">Resumen</p>
                    <div className="sen-stats-grid">
                        {[
                            { label: "Dispositivos", valor: stats.totalDisp, bg: "rgb(48,60,82)", icono: deviceIcon },
                            { label: "En línea", valor: stats.dispOnline, bg: "rgb(89,55,133)", icono: onlineIcon },
                            { label: "Sin conexión", valor: stats.dispOffline, bg: "rgb(138,25,87)", icono: offlineIcon },
                            { label: "Alertas críticas", valor: stats.criticos, bg: "rgba(190,137,39,0.75)", icono: riskIcon },
                            { label: "Número de Sensores", valor: stats.totalSensors, bg: "rgb(70,128,155)", icono: sensorActiveIcon },
                        ].map(({ label, valor, bg, icono }) => (
                            <div key={label} className="sen-stat-card" style={{ background: bg }}>
                                <span className="sen-stat-icono">
                                    <img src={icono} style={{ width: 45, height: 45, objectFit: "contain" }} />
                                </span>
                                <div className="sen-stat-info">
                                    <span className="sen-stat-valor">{valor}</span>
                                    <span className="sen-stat-label">{label}</span>
                                </div>
                            </div>
                        ))}
                    </div>

                    <div className="sen-grafica-card">
                        <div className="sen-grafica-header">
                            <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                                <p className="sen-grafica-titulo">Detalle por residencia</p>
                                <select className="sen-filtro-select" style={{ width: "auto", fontSize: 12 }}
                                    value={graficaLoc}
                                    onChange={e => setGraficaLoc(e.target.value)}>
                                    {locations.map(l => <option key={l} value={l}>{l}</option>)}
                                </select>
                            </div>

                            <select className="sen-grafica-select" value={graficaKey}
                                onChange={e => setGraficaKey(e.target.value)}>
                                {graficaOpciones.length > 0
                                    ? graficaOpciones.map(s => <option key={s} value={s}>{s}</option>)
                                    : <option value="">Sin sensores</option>
                                }
                            </select>
                        </div>
                        <ResponsiveContainer width="100%" height={180}>
                            <LineChart data={histGraficaDetalle} margin={{ top: 5, right: 10, left: -20, bottom: 0 }}>
                                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                                <XAxis dataKey="hora" tick={{ fontSize: 10, fill: "#475569" }} interval="preserveStartEnd" />
                                <YAxis tick={{ fontSize: 10, fill: "#475569" }} />
                                <Tooltip />
                                <Legend />
                                {lineasActivas.map(({ key, label, color }) => (
                                    <Line key={key} type="monotone" dataKey={key} name={label}
                                        stroke={color} strokeWidth={2} dot={false} isAnimationActive={false} />
                                ))}
                            </LineChart>
                        </ResponsiveContainer>
                    </div>

                    <div style={{ display: "flex", gap: 8, marginBottom: "1.25rem" }}>
                        <button
                            className={`sen-grafica-tab ${tab === "dispositivos" ? "activo" : ""}`}
                            onClick={() => setTab("dispositivos")}
                            style={tab === "dispositivos" ? { color: "#a78bfa", borderColor: "#a78bfa" } : {}}
                        >
                            Dispositivos del complejo
                        </button>
                        <button
                            className={`sen-grafica-tab ${tab === "historial" ? "activo" : ""}`}
                            onClick={() => setTab("historial")}
                            style={tab === "historial" ? { color: "#a78bfa", borderColor: "#a78bfa" } : {}}
                        >
                            Historial de eventos
                        </button>
                    </div>

                    {tab === "dispositivos" && (
                        <div className="sen-tabla-card">
                            <div style={{ padding: "0.75rem 1.25rem", borderBottom: "1px solid #1e293b" }}>
                                <p className="sen-section-label" style={{ margin: 0 }}>Dispositivos del complejo</p>
                            </div>
                            <div className="sen-tabla-wrap">
                                <table className="sen-tabla">
                                    <thead>
                                        <tr>
                                            <th>Nombre</th><th>Residencia</th><th>Ubicación</th>
                                            <th>Sensores</th><th>Estado</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {dispositivos.map((d, i) => {
                                            const loc = liveData.find(l => l.location_id === d.location_id);
                                            const online = loc?.esp32_activo ?? false;
                                            return (
                                                <tr key={i} className="sen-fila-clickeable" onClick={() => setDrawerDisp(d)}>
                                                    <td style={{ color: "#e2e8f0", fontWeight: 500 }}>{d.nombre}</td>
                                                    <td style={{ color: "#818cf8" }}>{d.location_id}</td>
                                                    <td style={{ color: "#94a3b8" }}>{d.ubicacion_fisica || "—"}</td>
                                                    <td>
                                                        <div style={{ display: "flex", flexWrap: "wrap", gap: 4 }}>
                                                            {(d.sensores || []).map(s => (
                                                                <span key={s} style={{ fontSize: 10, padding: "1px 6px", borderRadius: 999, background: "rgba(129,140,248,0.15)", color: "#818cf8", fontWeight: 600 }}>
                                                                    {s}
                                                                </span>
                                                            ))}
                                                        </div>
                                                    </td>
                                                    <td>
                                                        <span className="sen-estado-pill" style={!online ? { background: "rgba(148,163,184,0.1)", color: "#94a3b8" } : {}}>
                                                            <span className="sen-estado-dot" />{online ? "En línea" : "Offline"}
                                                        </span>
                                                    </td>
                                                </tr>
                                            );
                                        })}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    )}

                    {tab === "historial" && (() => {
                        const rows = [];
                        liveData.forEach(loc => {
                            const hist = historialMap[loc.location_id] || [];
                            hist.forEach(d => rows.push({
                                ...d,
                                residente: loc.residente || "—",
                                location_id: loc.location_id,
                            }));
                        });
                        const sorted = rows.sort((a, b) => (b.timestamp || "").localeCompare(a.timestamp || ""));

                        return (
                            <div className="sen-tabla-card">
                                <div style={{ padding: "0.75rem 1.25rem", borderBottom: "1px solid #1e293b" }}>
                                    <p className="sen-section-label" style={{ margin: 0 }}>
                                        Historial de eventos — {sorted.length} registros
                                    </p>
                                </div>
                                <div className="sen-tabla-wrap">
                                    <table className="sen-tabla">
                                        <thead>
                                            <tr>
                                                <th>Fecha</th><th>Hora</th><th>Residente</th><th>Residencia</th>
                                                <th>Humo</th><th>Gas</th><th>Temp</th><th>CO</th><th>Humedad</th>
                                                <th>Nivel</th><th>Estado</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {sorted.slice(0, 50).map((h, i) => {
                                                const niv = h.nivel || "LOW";
                                                return (
                                                    <tr key={i}>
                                                        <td style={{ color: "#64748b" }}>{h.fecha}</td>
                                                        <td style={{ color: "#64748b" }}>{h.hora}</td>
                                                        <td style={{ color: "#e2e8f0" }}>{h.residente}</td>
                                                        <td style={{ color: "#818cf8" }}>{h.location_id}</td>
                                                        <td style={{ color: h.humo > 300 ? "#f97316" : "#94a3b8" }}>{h.humo}</td>
                                                        <td style={{ color: h.gas > 200 ? "#fbbf24" : "#94a3b8" }}>{h.gas}</td>
                                                        <td style={{ color: h.temperatura > 45 ? "#ef4444" : "#94a3b8" }}>{h.temperatura}°C</td>
                                                        <td style={{ color: h.co > 50 ? "#a78bfa" : "#94a3b8" }}>{h.co}</td>
                                                        <td style={{ color: "#94a3b8" }}>{h.humedad}%</td>
                                                        <td>{nivelLabel(niv)}</td>
                                                        <td>
                                                            <span className="sen-estado-pill">
                                                                <span className="sen-estado-dot" />Activo
                                                            </span>
                                                        </td>
                                                    </tr>
                                                );
                                            })}
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        );
                    })()}
                </>
            )}

            {drawerDisp && (
                <>
                    <div className="sen-drawer-overlay" onClick={() => setDrawerDisp(null)} />
                    <div className="sen-drawer">
                        <div className="sen-drawer-header">
                            <div>

                                <p className="sen-drawer-titulo">{drawerDisp.nombre}</p>
                                <p className="sen-drawer-sub">{drawerDisp.location_id}</p>
                            </div>
                            <button className="sen-drawer-close" onClick={() => setDrawerDisp(null)}>✕</button>
                        </div>
                        <div className="sen-divider" />

                        <div className="sen-drawer-section">
                            {(() => {
                                const loc = liveData.find(l => l.location_id === drawerDisp.location_id);
                                const niv = loc?.nivel || "LOW";
                                const ult = historialMap[drawerDisp.location_id]?.slice(-1)[0];
                                return (
                                    <>
                                        <p className="sen-section-label">Estado actual</p>
                                        <div style={{ display: "flex", gap: 10, alignItems: "center", marginBottom: "1rem" }}>
                                            {ult && <span style={{ color: "#939ba7", fontSize: 12 }}>Últ. lectura: {ult.hora}</span>}
                                        </div>


                                        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
                                            {(drawerDisp.sensores || [])
                                                .flatMap(s => SENSOR_KEYS_MAP[s] || [])
                                                .filter(({ key }, i, arr) => arr.findIndex(x => x.key === key) === i)
                                                .map(({ key }) => {
                                                    const card = CARDS_FULL.find(c => c.key === key);
                                                    if (!card) return null;
                                                    const valor = ult?.[key] ?? 0;
                                                    const nivel = calcularNivel(valor, card.umbral);
                                                    return (
                                                        <div key={key} className={`sen-card sen-card-${key}`}
                                                            style={{ padding: "0.75rem", minHeight: "unset" }}>
                                                            <div style={{ position: "absolute", top: "0.5rem", right: "0.5rem", opacity: 0.75 }}>
                                                                {typeof card.icono === "string"
                                                                    ? <span style={{ fontSize: 28 }}>{card.icono}</span>
                                                                    : <img src={card.icono.props.src} style={{ width: 45, height: 45, objectFit: "contain" }} />
                                                                }
                                                            </div>
                                                            <div className="sen-card-label">{card.label}</div>
                                                            <p className="sen-card-valor" style={{ color: NIVEL_COLOR[nivel], fontSize: 22 }}>
                                                                {valor}<span className="sen-card-unidad">{card.unidad}</span>
                                                            </p>
                                                            <span className="sen-card-badge" style={{ color: NIVEL_COLOR[nivel], background: NIVEL_BG[nivel] }}>
                                                                {nivelLabel(nivel)}
                                                            </span>
                                                            <div className="sen-card-barra-track">
                                                                <div className="sen-card-barra-fill"
                                                                    style={{ width: `${Math.min((valor / card.umbral.critical) * 100, 100)}%`, background: card.color }} />
                                                            </div>
                                                        </div>
                                                    );
                                                })
                                            }
                                        </div>
                                    </>
                                );
                            })()}
                        </div>

                        {/* Sensores asociados */}
                        <div className="sen-drawer-section">
                            <p className="sen-section-label">Sensores asociados</p>
                            <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                                {(drawerDisp.sensores || []).map(s => (
                                    <span key={s} style={{ fontSize: 12, padding: "4px 10px", borderRadius: 999, background: "rgba(129,140,248,0.15)", color: "#818cf8", fontWeight: 600 }}>
                                        {s}
                                    </span>
                                ))}
                            </div>
                        </div>

                    </div>
                </>
            )}
        </div>
    );
}

export default function Sensor() {
    const role = localStorage.getItem("role") || "user";
    const token = localStorage.getItem("access_token");

    if (role === "superadmin") return <SensorSuperAdmin token={token} />;
    if (role === "adminlocal") return <SensorAdminLocal token={token} />;

    const [locationId, setLocationId] = useState("");
    const [locations, setLocations] = useState([]);
    const [ultimoDoc, setUltimoDoc] = useState(null);
    const [historial, setHistorial] = useState([]);
    const [grafica, setGrafica] = useState("humo");
    const [modalAbierto, setModalAbierto] = useState(false);
    const [cargando, setCargando] = useState(true);
    const [esp32Online, setEsp32Online] = useState(false);
    const [dispositivoResidente, setDispositivoResidente] = useState(null);
    const [historialEventos, setHistorialEventos] = useState([]);
    const [filtroNivel, setFiltroNivel] = useState("");
    const [filtroFecha, setFiltroFecha] = useState("");
    const [pagina, setPagina] = useState(1);
    const POR_PAGINA = 20;


    const historialFiltrado = useMemo(() => {
        return [...historial].reverse().filter(d => {
            if (filtroNivel && (d.nivel || "LOW") !== filtroNivel) return false;
            if (filtroFecha && d.fecha !== filtroFecha.split("-").reverse().join("/")) return false;
            return true;
        });
    }, [historial, filtroNivel, filtroFecha]);

    const totalPaginas = Math.ceil(historialFiltrado.length / POR_PAGINA);
    const historialPaginado = historialFiltrado.slice((pagina - 1) * POR_PAGINA, pagina * POR_PAGINA);

    useEffect(() => {
        if (role !== "superadmin") {
            const loc = JSON.parse(localStorage.getItem("userData") || "{}")?.vivienda?.location_id || "";
            setLocationId(loc);
            return;
        }
        (async () => {
            try {
                const histRes = await fetch(`${import.meta.env.VITE_API_URL}/monitoreo/historial`, {
                    headers: { Authorization: `Bearer ${token}`, "ngrok-skip-browser-warning": "true" },
                });
                const histData = await histRes.json();
                const arr = Array.isArray(histData) ? histData : (histData.data ?? []);
                setHistorialEventos(arr.filter(d => d.location_id?.startsWith(locationId)));
            } catch (e) { console.error("historial eventos:", e); }
        })();
    }, []);


    useEffect(() => {
        if (!locationId) return;
        const fetchData = async () => {
            try {
                setCargando(true);

                const dispRes = await fetch(`${import.meta.env.VITE_API_URL}/device_iot/mi-dispositivo`, {
                    headers: { Authorization: `Bearer ${token}`, "ngrok-skip-browser-warning": "true" },
                });
                const miDispositivo = await dispRes.json();
                const disp = Array.isArray(miDispositivo) ? miDispositivo[0] : miDispositivo;
                setDispositivoResidente(disp?._id ? disp : null);


                const locId = disp?.location_id || locationId;

                const [ultRes, histRes] = await Promise.all([
                    fetch(`${import.meta.env.VITE_API_URL}/sensores/ultimos/${locId}`, { headers: { Authorization: `Bearer ${token}`, "ngrok-skip-browser-warning": "true" } }),
                    fetch(`${import.meta.env.VITE_API_URL}/sensores/historial/${locId}?limite=60`, { headers: { Authorization: `Bearer ${token}`, "ngrok-skip-browser-warning": "true" } }),]);
                const ult = await ultRes.json();
                const hist = await histRes.json();
                setUltimoDoc(ult);
                if (ult?.timestamp) {
                    const tsString = ult.timestamp.endsWith("Z") ? ult.timestamp : ult.timestamp + "Z";
                    setEsp32Online((Date.now() - new Date(tsString).getTime()) / 1000 < 45);
                }
                setHistorial(hist.map(d => ({
                    ...d,
                    hora: d.timestamp
                        ? new Date(d.timestamp).toLocaleTimeString("es-PE", { hour: "2-digit", minute: "2-digit", second: "2-digit" })
                        : "—",
                    fecha: d.timestamp
                        ? new Date(d.timestamp).toLocaleDateString("es-PE", { day: "2-digit", month: "2-digit", year: "2-digit" })
                        : "—",
                })));
            } catch (e) { console.error(e); }
            finally { setCargando(false); }
        };
        fetchData();
        const iv = setInterval(fetchData, 10000);
        return () => clearInterval(iv);
    }, [locationId]);

    const exportarCSV = () => {
        const cols = ["fecha", "hora", "humo", "gas", "temperatura", "co", "humedad", "aire", "nivel"];
        const blob = new Blob(
            [[cols.join(","), ...[...historial].reverse().map(d => cols.map(c => d[c] ?? "").join(","))].join("\n")],
            { type: "text/csv;charset=utf-8;" }
        );
        const a = Object.assign(document.createElement("a"), {
            href: URL.createObjectURL(blob), download: `sensores_${locationId}_${Date.now()}.csv`,
        });
        a.click();
    };

    const nivelGeneral = ultimoDoc?.nivel || "LOW";
    const cards = useMemo(() => {
        if (!dispositivoResidente?.sensores?.length) {
            console.warn("Sin sensores en dispositivo, usando fallback CARDS_FULL");
            return CARDS_FULL;
        }
        const seen = new Set();
        return dispositivoResidente.sensores
            .flatMap(s => SENSOR_KEYS_MAP[s] || [])
            .filter(({ key }) => seen.has(key) ? false : seen.add(key))
            .map(({ key }) => CARDS_FULL.find(c => c.key === key))
            .filter(Boolean);
    }, [dispositivoResidente]);

    const graficaOpciones = useMemo(() => {
        if (!dispositivoResidente?.sensores?.length) return [];
        return dispositivoResidente.sensores;
    }, [dispositivoResidente]);

    const lineasActivas = useMemo(() => {
        return SENSOR_KEYS_MAP[grafica] || [];
    }, [grafica]);


    useEffect(() => {
        if (graficaOpciones.length) setGrafica(graficaOpciones[0]);
    }, [graficaOpciones]);

    return (
        <div className="sen-page">

            {/* Header */}
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 6 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                    <span style={{ width: 10, height: 10, borderRadius: "50%", background: "#b108ff", boxShadow: "0 0 8px #dba3ec42", flexShrink: 0 }} />
                    <h1 className="sen-titulo" style={{ letterSpacing: "0.04em", margin: 0 }}>Sensores IoT</h1>
                </div>
                <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                    <div className={`sen-esp32-badge ${esp32Online ? "online" : "offline"}`}>
                        <span className="sen-esp32-dot" />
                        ESP32 {esp32Online ? "En línea" : "Sin conexión"}
                    </div>
                    <button className="sen-btn-export" onClick={exportarCSV}><RiFileExcel2Fill /> Exportar</button>
                    {role === "user" && (
                        <button className="sen-btn-agregar" onClick={() => setModalAbierto(true)}>
                            <IoAddOutline /> Registrar Dispositivo
                        </button>
                    )}
                </div>
            </div>

            <div style={{ height: 1, background: "linear-gradient(90deg, #b91cf796, #3b01da20, transparent)", margin: "0 10px 24px" }} />

            {cargando ? (
                <div className="sen-spinner-wrap"><div className="sen-spinner" /></div>
            ) : (
                <>
                    {role !== "user" && (
                        <>
                            <p className="sen-section-label">Info del dispositivo</p>
                            <div className="sen-device-grid">
                                {[
                                    { label: "Señal WiFi", valor: DEVICE_INFO_MOCK.señal, color: "#4ade80" },
                                    { label: "Último envío", valor: DEVICE_INFO_MOCK.ultimoEnvio, color: "#4ade80" },
                                    { label: "Firmware", valor: DEVICE_INFO_MOCK.firmware, color: "#e2e8f0" },
                                    { label: "Latencia", valor: DEVICE_INFO_MOCK.latencia, color: "#e2e8f0" },
                                ].map(({ label, valor, color }) => (
                                    <div key={label} className="sen-device-card">
                                        <div className="sen-device-label">{label}</div>
                                        <div className="sen-device-val" style={{ color }}>{valor}</div>
                                    </div>
                                ))}
                            </div>
                        </>
                    )}

                    <div className="sen-cards-grid">
                        {cards.map(({ key, label, icono, color, unidad, umbral }) => {
                            const valor = ultimoDoc?.[key] ?? 0;
                            const nivel = calcularNivel(valor, umbral);
                            return (
                                <div key={key} className={`sen-card sen-card-${key}`} style={{ padding: "10px 14px", minHeight: "unset" }}>

                                    <div style={{ position: "absolute", right: "0.75rem", top: "50%", transform: "translateY(-50%)" }}>
                                        <div style={{
                                            width: 58, height: 58, borderRadius: "50%",
                                            background: "rgba(255, 255, 255, 0.19)",
                                            display: "flex", alignItems: "center", justifyContent: "center",
                                        }}>
                                            <img src={icono.props?.src} style={{ width: 50, height: 50, objectFit: "contain", opacity: 0.85 }} />
                                        </div>
                                    </div>

                                    <div className="sen-card-label" style={{ fontSize: 13 }}>{label}</div>
                                    <p className="sen-card-valor" style={{ color: NIVEL_COLOR[nivel], fontSize: 20, margin: "2px 0" }}>
                                        {valor}<span className="sen-card-unidad" style={{ fontSize: 11 }}>{unidad}</span>
                                    </p>
                                    <span className="sen-card-badge" style={{ color: NIVEL_COLOR[nivel], background: NIVEL_BG[nivel], fontSize: 10 }}>
                                        {nivelLabel(nivel)}
                                    </span>
                                    <div className="sen-card-barra-track" style={{ marginTop: 6 }}>
                                        <div className="sen-card-barra-fill"
                                            style={{ width: `${Math.min((valor / umbral.critical) * 100, 100)}%`, background: color }} />
                                    </div>
                                </div>
                            );
                        })}
                    </div>

                    <div className="sen-grafica-card">
                        <div className="sen-grafica-header">
                            <p className="sen-grafica-titulo">Historial de lecturas</p>
                            <select
                                className="sen-grafica-select"
                                value={grafica}
                                onChange={e => setGrafica(e.target.value)}
                            >
                                {graficaOpciones.map(s => (
                                    <option key={s} value={s}>{s}</option>
                                ))}
                            </select>
                        </div>
                        <ResponsiveContainer width="100%" height={180}>
                            <LineChart data={historial} margin={{ top: 5, right: 10, left: -20, bottom: 0 }}>
                                <CartesianGrid strokeDasharray="3 3" stroke="#2f3c50" vertical={false} />
                                <XAxis
                                    dataKey="hora"
                                    tickFormatter={val => {
                                        if (!val || val === "—") return "";
                                        const p = val.split(":");
                                        return `${p[0]}:${p[1]}`;
                                    }}
                                    tick={{ fontSize: 10, fill: "#a2a9b4" }}
                                    interval="preserveStartEnd"
                                    axisLine={{ stroke: "#22242c" }}
                                    tickLine={false}
                                />
                                <YAxis tick={{ fontSize: 10, fill: "#a2a9b4" }} domain={['auto', 'auto']} axisLine={false} tickLine={false} />
                                <Tooltip
                                    contentStyle={{ background: "#0f172a", border: "1px solid #1e293b", borderRadius: 8, fontSize: 12 }}
                                    labelStyle={{ color: "#94a3b8" }}
                                    cursor={{ stroke: "#22242c", strokeWidth: 1 }}
                                />
                                <Legend wrapperStyle={{ fontSize: 11 }} />
                                {lineasActivas.map(({ key, label, color }) => (
                                    <Line key={key} type="monotone" dataKey={key} name={label}
                                        stroke={color} strokeWidth={2} dot={false} isAnimationActive={false}
                                        activeDot={{ r: 4, fill: color, stroke: "#111216", strokeWidth: 2 }} />
                                ))}
                            </LineChart>
                        </ResponsiveContainer>
                    </div>

                    {/* Filtros */}
                    <div className="sen-filtros-grid" style={{ marginBottom: "1.25rem" }}>
                        <div className="sen-filtro-field">
                            <label className="sen-filtro-label">Nivel de riesgo</label>
                            <select className="sen-filtro-select" value={filtroNivel}
                                onChange={e => { setFiltroNivel(e.target.value); setPagina(1); }}>
                                <option value="">Todos</option>
                                <option value="CRITICAL">Crítico</option>
                                <option value="HIGH">Alto</option>
                                <option value="MEDIUM">Medio</option>
                                <option value="LOW">Bajo</option>
                            </select>
                        </div>
                        <div className="sen-filtro-field">
                            <label className="sen-filtro-label">Fecha</label>
                            <input type="date" className="sen-filtro-input" value={filtroFecha}
                                onChange={e => { setFiltroFecha(e.target.value); setPagina(1); }} />
                        </div>
                        <div className="sen-filtro-field" style={{ alignSelf: "flex-end" }}>
                            <button className="sen-btn-limpiar"
                                onClick={() => { setFiltroNivel(""); setFiltroFecha(""); setPagina(1); }}>
                                <MdOutlineCleaningServices /> Limpiar
                            </button>
                        </div>
                    </div>

                    {/* Tabla */}
                    <div className="sen-tabla-card">
                        <div style={{ padding: "0.75rem 1.25rem", borderBottom: "1px solid #1e293b" }}>
                            <p className="sen-section-label" style={{ margin: 0 }}>
                                Últimos registros — {historialFiltrado.length} registros
                            </p>
                        </div>
                        <div className="sen-tabla-wrap">
                            <table className="sen-tabla">
                                <thead>
                                    <tr>
                                        <th>Hora</th>
                                        {(() => {
                                            const seen = new Set();
                                            return (dispositivoResidente?.sensores || [])
                                                .flatMap(s => SENSOR_KEYS_MAP[s] || [])
                                                .filter(({ key }) => seen.has(key) ? false : seen.add(key))
                                                .map(({ key, label }) => <th key={key}>{label}</th>);
                                        })()}
                                        <th>Riesgo</th>
                                        <th>Estado</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {historialPaginado.map((d, i) => {
                                        const niv = d.nivel || "LOW";
                                        const seen = new Set();
                                        const colsUnicas = (dispositivoResidente?.sensores?.flatMap(s => SENSOR_KEYS_MAP[s] || []) ?? [])
                                            .filter(({ key }) => seen.has(key) ? false : seen.add(key));
                                        return (
                                            <tr key={i}>
                                                <td style={{ color: "#64748b", fontFamily: "monospace", fontSize: 11 }}>{d.hora}</td>
                                                {colsUnicas.map(({ key }) => {
                                                    const cfg = CARDS_FULL.find(c => c.key === key);
                                                    const color = d[key] > cfg?.umbral?.medium ? cfg?.color : "#94a3b8";
                                                    return (
                                                        <td key={key} style={{ color }}>
                                                            {d[key]}{cfg?.unidad}
                                                        </td>
                                                    );
                                                })}
                                                <td>
                                                    <span className="sen-tabla-nivel"
                                                        style={{ color: NIVEL_COLOR[niv], background: NIVEL_BG[niv] }}>
                                                        {nivelLabel(niv)}
                                                    </span>
                                                </td>
                                                <td>
                                                    <span className="sen-estado-pill">
                                                        <span className="sen-estado-dot" />Activo
                                                    </span>
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                            {totalPaginas > 1 && (
                                <div className="sen-paginador">
                                    <button className="sen-pag-btn" onClick={() => setPagina(1)} disabled={pagina === 1}>«</button>
                                    <button className="sen-pag-btn" onClick={() => setPagina(p => p - 1)} disabled={pagina === 1}>‹</button>
                                    {Array.from({ length: totalPaginas }, (_, i) => i + 1)
                                        .filter(n => n === 1 || n === totalPaginas || Math.abs(n - pagina) <= 1)
                                        .reduce((acc, n, i, arr) => {
                                            if (i > 0 && n - arr[i - 1] > 1) acc.push("...");
                                            acc.push(n);
                                            return acc;
                                        }, [])
                                        .map((n, i) =>
                                            n === "..." ? (
                                                <span key={`dots-${i}`} className="sen-pag-dots">…</span>
                                            ) : (
                                                <button key={n} className={`sen-pag-btn ${pagina === n ? "activo" : ""}`}
                                                    onClick={() => setPagina(n)}>{n}</button>
                                            )
                                        )}
                                    <button className="sen-pag-btn" onClick={() => setPagina(p => p + 1)} disabled={pagina === totalPaginas}>›</button>
                                    <button className="sen-pag-btn" onClick={() => setPagina(totalPaginas)} disabled={pagina === totalPaginas}>»</button>
                                    <span className="sen-pag-info">{historialFiltrado.length} registros — pág. {pagina} de {totalPaginas}</span>
                                </div>
                            )}
                        </div>
                    </div>
                </>
            )}

            {modalAbierto && (
                <ModalAddSensor modo="sensor" onCerrar={() => setModalAbierto(false)} onSuccess={() => setModalAbierto(false)} />
            )}

        </div>
    );
}