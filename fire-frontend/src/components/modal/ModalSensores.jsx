import { useState } from "react";
import { FaTimes, FaShieldAlt, FaBan, FaCalendarAlt } from "react-icons/fa";
import "../../styles/modalSensores.css";

const SENSORES_PRUEBA = [
    { _id: "1", location_id: "TORRES-LIMA-01", score: 0, nivel: "LOW", detecciones: 0, sensores: { humo: 100, gas: 80, temperatura: 35, aire: 0, humedad: 0, co: 0, nivel_esp32: "NORMAL" }, timestamp: "2026-06-05T20:23:40.905+00:00" },
    { _id: "2", location_id: "TORRES-LIMA-01", score: 85, nivel: "HIGH", detecciones: 5, sensores: { humo: 320, gas: 290, temperatura: 68, aire: 2, humedad: 15, co: 45, nivel_esp32: "CRITICO" }, timestamp: "2026-06-05T20:20:00.000+00:00" },
    { _id: "3", location_id: "HOTA-LUNA-2022", score: 45, nivel: "MEDIUM", detecciones: 2, sensores: { humo: 180, gas: 150, temperatura: 42, aire: 1, humedad: 30, co: 12, nivel_esp32: "ALERTA" }, timestamp: "2026-06-05T20:15:00.000+00:00" },
    { _id: "4", location_id: "HOTA-LUNA-2022", score: 5, nivel: "LOW", detecciones: 0, sensores: { humo: 20, gas: 18, temperatura: 22, aire: 0, humedad: 55, co: 0, nivel_esp32: "NORMAL" }, timestamp: "2026-06-05T20:10:00.000+00:00" },
    { _id: "5", location_id: "TORRES-LIMA-02", score: 60, nivel: "MEDIUM", detecciones: 3, sensores: { humo: 210, gas: 180, temperatura: 51, aire: 1, humedad: 20, co: 22, nivel_esp32: "ADVERTENCIA" }, timestamp: "2026-06-05T20:05:00.000+00:00" },
    { _id: "6", location_id: "TORRES-LIMA-02", score: 2, nivel: "LOW", detecciones: 0, sensores: { humo: 10, gas: 8, temperatura: 21, aire: 0, humedad: 60, co: 0, nivel_esp32: "NORMAL" }, timestamp: "2026-06-05T20:00:00.000+00:00" },
];

const ITEMS_POR_PAGINA = 4;

const NIVEL_CONFIG = {
    "LOW":    { clase: "badge-normal",      color: "#22c55e", label: "Low" },
    "MEDIUM": { clase: "badge-advertencia", color: "#f59e0b", label: "Medium" },
    "HIGH":   { clase: "badge-alerta",      color: "#ef4444", label: "High" },
};

const ESP32_CONFIG = {
    "NORMAL":      { clase: "badge-normal",      label: "Normal" },
    "ALERTA":      { clase: "badge-alerta",      label: "Alerta" },
    "CRITICO":     { clase: "badge-alerta",      label: "Crítico" },
    "ADVERTENCIA": { clase: "badge-advertencia", label: "Advertencia" },
};

const formatearFecha = (ts) => {
    if (!ts) return "—";
    return new Date(ts).toLocaleString('es-PE', {
        day: '2-digit', month: '2-digit', year: 'numeric',
        hour: '2-digit', minute: '2-digit'
    });
};

const avg = (arr) => arr.length === 0 ? 0 : (arr.reduce((a, b) => a + b, 0) / arr.length).toFixed(1);

export default function ModalSensores({ isOpen, onClose }) {
    const [pagina, setPagina] = useState(1);
    const [filtroNivel, setFiltroNivel] = useState("todos");
    const [fechaDesde, setFechaDesde] = useState("");
    const [fechaHasta, setFechaHasta] = useState("");

    if (!isOpen) return null;

    const sensoresFiltrados = SENSORES_PRUEBA.filter(s => {
        const matchNivel = filtroNivel === "todos" || s.nivel === filtroNivel;
        const fecha = new Date(s.timestamp);
        const matchDesde = !fechaDesde || fecha >= new Date(fechaDesde);
        const matchHasta = !fechaHasta || fecha <= new Date(fechaHasta + "T23:59:59");
        return matchNivel && matchDesde && matchHasta;
    });

    const totalPaginas = Math.max(1, Math.ceil(sensoresFiltrados.length / ITEMS_POR_PAGINA));
    const inicio = (pagina - 1) * ITEMS_POR_PAGINA;
    const sensoresPagina = sensoresFiltrados.slice(inicio, inicio + ITEMS_POR_PAGINA);

    const bajos = SENSORES_PRUEBA.filter(s => s.nivel === "LOW").length;
    const medios = SENSORES_PRUEBA.filter(s => s.nivel === "MEDIUM").length;
    const altos = SENSORES_PRUEBA.filter(s => s.nivel === "HIGH").length;

    const totalDetecciones = sensoresFiltrados.reduce((a, s) => a + s.detecciones, 0);
    const promedioScore = avg(sensoresFiltrados.map(s => s.score));
    const promedioHumo = avg(sensoresFiltrados.map(s => s.sensores.humo));
    const promedioGas = avg(sensoresFiltrados.map(s => s.sensores.gas));
    const promedioTemp = avg(sensoresFiltrados.map(s => s.sensores.temperatura));
    const promedioCO = avg(sensoresFiltrados.map(s => s.sensores.co));

    return (
        <div className="sen-overlay" onClick={onClose}>
            <div className="sen-modal" onClick={e => e.stopPropagation()}>

                <div className="sen-header">
                    <h2 className="sen-titulo">Reporte de sensores</h2>
                    <button className="sen-close" onClick={onClose}><FaTimes /></button>
                </div>
                <div className="sen-divider"></div>

                <div className="sen-modal-stats">
                    <div className="sen-modal-stat online"><FaShieldAlt /><span>{bajos} Low</span></div>
                    <div className="sen-modal-stat advertencia"><FaShieldAlt /><span>{medios} Medium</span></div>
                    <div className="sen-modal-stat alerta"><FaBan /><span>{altos} High</span></div>
                    <div className="sen-modal-filtros">
                        {["todos", "LOW", "MEDIUM", "HIGH"].map(n => (
                            <button
                                key={n}
                                className={`sen-modal-filtro-btn ${filtroNivel === n ? 'activo' : ''}`}
                                onClick={() => { setFiltroNivel(n); setPagina(1); }}
                            >
                                {n === "todos" ? "Todos" : n}
                            </button>
                        ))}
                    </div>
                </div>

                <div className="sen-fecha-filtros">
                    <FaCalendarAlt className="sen-fecha-icon" />
                    <span className="sen-fecha-label">Desde:</span>
                    <input
                        type="date"
                        className="sen-fecha-input"
                        value={fechaDesde}
                        onChange={e => { setFechaDesde(e.target.value); setPagina(1); }}
                    />
                    <span className="sen-fecha-label">Hasta:</span>
                    <input
                        type="date"
                        className="sen-fecha-input"
                        value={fechaHasta}
                        onChange={e => { setFechaHasta(e.target.value); setPagina(1); }}
                    />
                    {(fechaDesde || fechaHasta) && (
                        <button className="sen-fecha-clear" onClick={() => { setFechaDesde(""); setFechaHasta(""); setPagina(1); }}>
                            Limpiar
                        </button>
                    )}
                    <span className="sen-fecha-total">{sensoresFiltrados.length} resultado{sensoresFiltrados.length !== 1 ? 's' : ''}</span>
                </div>

                <div className="sen-contenido">
                    <table className="sen-tabla">
                        <thead>
                            <tr>
                                <th>UBICACIÓN</th>
                                <th>HUMO</th>
                                <th>GAS</th>
                                <th>TEMP °C</th>
                                <th>HUMEDAD</th>
                                <th>CO</th>
                                <th>SCORE</th>
                                <th>DETEC.</th>
                                <th>ESP32</th>
                                <th>NIVEL</th>
                                <th>TIMESTAMP</th>
                            </tr>
                        </thead>
                        <tbody>
                            {sensoresPagina.length > 0 ? sensoresPagina.map(s => {
                                const nivelConf = NIVEL_CONFIG[s.nivel] || { clase: "badge-offline", color: "#64748b", label: s.nivel };
                                const esp32Conf = ESP32_CONFIG[s.sensores?.nivel_esp32] || { clase: "badge-offline", label: s.sensores?.nivel_esp32 };
                                return (
                                    <tr key={s._id}>
                                        <td>
                                            <div className="sen-id-wrapper">
                                                <span className="sen-dot" style={{ background: nivelConf.color }}></span>
                                                <strong className="sen-id">{s.location_id}</strong>
                                            </div>
                                        </td>
                                        <td><span className={s.sensores.humo > 100 ? 'valor-alto' : 'sen-valor'}>{s.sensores.humo}</span></td>
                                        <td><span className={s.sensores.gas > 100 ? 'valor-alto' : 'sen-valor'}>{s.sensores.gas}</span></td>
                                        <td><span className={s.sensores.temperatura > 40 ? 'valor-alto' : 'sen-valor'}>{s.sensores.temperatura}</span></td>
                                        <td><span className="sen-valor">{s.sensores.humedad}%</span></td>
                                        <td><span className={s.sensores.co > 20 ? 'valor-alto' : 'sen-valor'}>{s.sensores.co}</span></td>
                                        <td>
                                            <div className="sen-score-bar">
                                                <div className="sen-score-fill" style={{
                                                    width: `${s.score}%`,
                                                    background: s.score > 70 ? '#ef4444' : s.score > 40 ? '#f59e0b' : '#22c55e'
                                                }}></div>
                                                <span className="sen-score-num">{s.score}</span>
                                            </div>
                                        </td>
                                        <td className="sen-proto">{s.detecciones}</td>
                                        <td><span className={`sen-estado-badge ${esp32Conf.clase}`}>{esp32Conf.label}</span></td>
                                        <td><span className={`sen-estado-badge ${nivelConf.clase}`}>{nivelConf.label}</span></td>
                                        <td className="sen-umbral">{formatearFecha(s.timestamp)}</td>
                                    </tr>
                                );
                            }) : (
                                <tr>
                                    <td colSpan="11" style={{ textAlign: 'center', padding: '2rem', color: '#64748b' }}>
                                        No hay registros con los filtros seleccionados.
                                    </td>
                                </tr>
                            )}
                        </tbody>
                        {sensoresFiltrados.length > 0 && (
                            <tfoot>
                                <tr className="sen-tfoot-row">
                                    <td className="sen-tfoot-label">PROMEDIO</td>
                                    <td><span className={parseFloat(promedioHumo) > 100 ? 'valor-alto' : 'sen-valor'}>{promedioHumo}</span></td>
                                    <td><span className={parseFloat(promedioGas) > 100 ? 'valor-alto' : 'sen-valor'}>{promedioGas}</span></td>
                                    <td><span className={parseFloat(promedioTemp) > 40 ? 'valor-alto' : 'sen-valor'}>{promedioTemp}</span></td>
                                    <td><span className="sen-valor">—</span></td>
                                    <td><span className={parseFloat(promedioCO) > 20 ? 'valor-alto' : 'sen-valor'}>{promedioCO}</span></td>
                                    <td><span className="sen-valor">{promedioScore}</span></td>
                                    <td><span className="sen-valor">{totalDetecciones} total</span></td>
                                    <td>—</td>
                                    <td><span className="sen-valor">{sensoresFiltrados.length} reg.</span></td>
                                    <td>—</td>
                                </tr>
                            </tfoot>
                        )}
                    </table>
                </div>

                <div className="sen-paginacion">
                    <button className="pag-btn" onClick={() => setPagina(p => Math.max(1, p - 1))} disabled={pagina === 1}>
                        <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24"
                            fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <polyline points="15 18 9 12 15 6"/>
                        </svg>
                    </button>
                    <span className="pag-info">{pagina} / {totalPaginas}</span>
                    <button className="pag-btn" onClick={() => setPagina(p => Math.min(totalPaginas, p + 1))} disabled={pagina === totalPaginas}>
                        <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24"
                            fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <polyline points="9 18 15 12 9 6"/>
                        </svg>
                    </button>
                </div>
            </div>
        </div>
    );
}