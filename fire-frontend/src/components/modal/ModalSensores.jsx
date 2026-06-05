import { useState } from "react";
import { FaTimes, FaShieldAlt, FaBan } from "react-icons/fa";
import "../../styles/modalSensores.css";

const SENSORES_PRUEBA = [
    { id: "S-01", version: "LoRa · v2.4", zona: "Norte · Ext.", tipo: "Temp / CO₂", protocolo: "LoRa", lectura: "32°C · 420 ppm", umbral: "45°C / 400ppm", estado: "Normal" },
    { id: "S-02", version: "MQTT · v2.4", zona: "Norte · Int.", tipo: "Humo / Humd.", protocolo: "MQTT", lectura: "68°C · 91%", umbral: "50°C / 80%", estado: "Alerta" },
    { id: "S-03", version: "LoRa · v2.3", zona: "Este · Ext.", tipo: "Temp / CO₂", protocolo: "LoRa", lectura: "28°C · 380 ppm", umbral: "45°C / 400ppm", estado: "Normal" },
    { id: "S-04", version: "Zigbee · v2.4", zona: "Sur · Int.", tipo: "Humo / Humd.", protocolo: "Zigbee", lectura: "45°C · 480 ppm", umbral: "50°C / 400ppm", estado: "Advertencia" },
    { id: "S-07", version: "MQTT · v2.4", zona: "Oeste · Ext.", tipo: "Temp / CO₂", protocolo: "MQTT", lectura: "31°C · 395 ppm", umbral: "45°C / 400ppm", estado: "Normal" },
    { id: "S-05", version: "LoRa · v2.2", zona: "Oeste · Ext.", tipo: "Temp / CO₂", protocolo: "LoRa", lectura: "— sin datos —", umbral: "—", estado: "Offline" },
    { id: "S-06", version: "MQTT · v2.1", zona: "Central · Int.", tipo: "Humo / Humd.", protocolo: "MQTT", lectura: "— sin datos —", umbral: "—", estado: "Error FW" },
    { id: "S-08", version: "Zigbee · v2.0", zona: "Sur · Ext.", tipo: "Temp / CO₂", protocolo: "Zigbee", lectura: "— sin datos —", umbral: "—", estado: "Error HW" },
];

const ITEMS_POR_PAGINA = 5;

const estadoClass = (estado) => {
    switch (estado) {
        case "Normal": return "badge-normal";
        case "Alerta": return "badge-alerta";
        case "Advertencia": return "badge-advertencia";
        case "Offline": return "badge-offline";
        case "Error FW": return "badge-errorf";
        case "Error HW": return "badge-errorh";
        default: return "";
    }
};

const tipoClass = (tipo) => {
    return tipo.includes("Humo") ? "badge-tipo-humo" : "badge-tipo-temp";
};

const lecturaClass = (estado) => {
    if (estado === "Alerta") return "lectura-alerta";
    if (estado === "Advertencia") return "lectura-advertencia";
    return "";
};

export default function ModalSensores({ isOpen, onClose }) {
    const [pagina, setPagina] = useState(1);

    if (!isOpen) return null;

    const online = SENSORES_PRUEBA.filter(s => ["Normal", "Alerta", "Advertencia"].includes(s.estado));
    const offline = SENSORES_PRUEBA.filter(s => !["Normal", "Alerta", "Advertencia"].includes(s.estado));
    const todos = [...online, ...offline];
    const totalPaginas = Math.max(1, Math.ceil(todos.length / ITEMS_POR_PAGINA));
    const inicio = (pagina - 1) * ITEMS_POR_PAGINA;
    const sensorsPagina = todos.slice(inicio, inicio + ITEMS_POR_PAGINA);

    const renderTabla = (lista, esOnline) => {
        const visibles = lista.filter(s => sensorsPagina.find(p => p.id === s.id));
        if (visibles.length === 0) return null;
        return (
            <div className={`sen-seccion ${esOnline ? 'sen-seccion-online' : 'sen-seccion-offline'}`}>
                <div className="sen-seccion-titulo">
                    {esOnline ? <FaShieldAlt /> : <FaBan />}
                    <span>{esOnline ? 'Sensores Online' : 'Sensores Offline / Error'}</span>
                    <span className={`sen-badge ${esOnline ? 'sen-badge-purple' : 'sen-badge-red'}`}>
                        {lista.length}
                    </span>
                </div>
                <table className="sen-tabla">
                    <thead>
                        <tr>
                            <th>ID</th>
                            <th>ZONA</th>
                            <th>TIPO SENSOR</th>
                            <th>PROTO.</th>
                            <th>ÚLTIMA LECTURA</th>
                            <th>UMBRAL</th>
                            <th>ESTADO</th>
                            <th>ACC.</th>
                        </tr>
                    </thead>
                    <tbody>
                        {visibles.map(s => (
                            <tr key={s.id}>
                                <td>
                                    <strong className="sen-id">{s.id}</strong>
                                    <br />
                                    <small className="sen-version">{s.version}</small>
                                </td>
                                <td className="sen-zona">{s.zona}</td>
                                <td>
                                    <span className={`sen-tipo-badge ${tipoClass(s.tipo)}`}>
                                        {s.tipo}
                                    </span>
                                </td>
                                <td className="sen-proto">{s.protocolo}</td>
                                <td className={`sen-lectura ${lecturaClass(s.estado)}`}>
                                    <strong>{s.lectura}</strong>
                                </td>
                                <td className="sen-umbral">{s.umbral}</td>
                                <td>
                                    <span className={`sen-estado-badge ${estadoClass(s.estado)}`}>
                                        {s.estado}
                                    </span>
                                </td>
                                <td className="sen-acciones">
                                    <button className="sen-btn-edit" title="Editar">
                                        <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24"
                                            fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                            <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/>
                                            <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>
                                        </svg>
                                    </button>
                                    <button className="sen-btn-delete" title="Eliminar">
                                        <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24"
                                            fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                            <polyline points="3 6 5 6 21 6"/>
                                            <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/>
                                            <path d="M10 11v6M14 11v6"/>
                                            <path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/>
                                        </svg>
                                    </button>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        );
    };

    return (
        <div className="sen-overlay" onClick={onClose}>
            <div className="sen-modal" onClick={e => e.stopPropagation()}>
                <div className="sen-header">
                    <h2 className="sen-titulo">Reporte de sensores</h2>
                    <button className="sen-close" onClick={onClose}><FaTimes /></button>
                </div>
                <div className="sen-divider"></div>
                <div className="sen-contenido">
                    {renderTabla(online, true)}
                    {renderTabla(offline, false)}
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