import { useState } from "react";
import { MapContainer, TileLayer, Marker, Popup, useMap } from "react-leaflet";
import { FaFire, FaMapMarkerAlt } from "react-icons/fa";
import { BsShieldFill } from "react-icons/bs";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import "../styles/mapa.css";

delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
    iconRetinaUrl: "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon-2x.png",
    iconUrl: "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon.png",
    shadowUrl: "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-shadow.png",
});

const crearIcono = (tipo, nivel) => {
    const esAlerta = ["ALERTA", "CRITICO"].includes(nivel);
    if (esAlerta) {
        return L.divIcon({
            className: '',
            html: `<div class="mapa-pin alerta-pin">
                <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 15h-2v-2h2v2zm0-4h-2V7h2v6z"/></svg>
            </div>`,
            iconSize: [40, 40],
            iconAnchor: [20, 40],
        });
    }
    if (tipo === "camara") {
        return L.divIcon({
            className: '',
            html: `<div class="mapa-pin camara-pin">
                <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M23 7l-7 5 7 5V7z"/><rect x="1" y="5" width="15" height="14" rx="2"/></svg>
            </div>`,
            iconSize: [36, 36],
            iconAnchor: [18, 36],
        });
    }
    return L.divIcon({
        className: '',
        html: `<div class="mapa-pin sensor-pin">
            <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="12" r="8"/></svg>
        </div>`,
        iconSize: [30, 30],
        iconAnchor: [15, 30],
    });
};

const UBICACIONES = [
    { id: 1, nombre: "TORRES-LIMA-01", tipo: "sensor", nivel: "NORMAL", lat: -12.0464, lng: -77.0428, humo: 100, temperatura: 35, confianza: null },
    { id: 2, nombre: "TORRES-LIMA-01", tipo: "alerta", nivel: "CRITICO", lat: -12.0500, lng: -77.0350, humo: 320, temperatura: 68, confianza: 98.7 },
    { id: 3, nombre: "HOTA-LUNA-2022", tipo: "sensor", nivel: "ALERTA", lat: -12.0700, lng: -77.0600, humo: 180, temperatura: 42, confianza: 72.3 },
    { id: 4, nombre: "HOTA-LUNA-2022", tipo: "camara", nivel: "NORMAL", lat: -12.0600, lng: -77.0500, humo: 20, temperatura: 22, confianza: null },
    { id: 5, nombre: "TORRES-LIMA-02", tipo: "camara", nivel: "ADVERTENCIA", lat: -12.0800, lng: -77.0300, humo: 210, temperatura: 51, confianza: null },
    { id: 6, nombre: "TORRES-LIMA-02", tipo: "sensor", nivel: "NORMAL", lat: -12.0900, lng: -77.0450, humo: 10, temperatura: 21, confianza: null },
    { id: 7, nombre: "SAN-MARTIN-01", tipo: "camara", nivel: "NORMAL", lat: -12.0300, lng: -77.0700, humo: 15, temperatura: 23, confianza: null },
    { id: 8, nombre: "SURCO-LIMA-01", tipo: "sensor", nivel: "NORMAL", lat: -12.1100, lng: -77.0200, humo: 8, temperatura: 20, confianza: null },
    { id: 9, nombre: "CHORRILLOS-01", tipo: "camara", nivel: "NORMAL", lat: -12.1600, lng: -77.0200, humo: 12, temperatura: 22, confianza: null },
    { id: 10, nombre: "ATE-LIMA-01", tipo: "sensor", nivel: "ADVERTENCIA", lat: -12.0200, lng: -76.9500, humo: 150, temperatura: 38, confianza: null },
];

function ControlZoom() {
    const map = useMap();
    return (
        <div className="mapa-zoom-ctrl">
            <button onClick={() => map.zoomIn()}>+</button>
            <button onClick={() => map.zoomOut()}>−</button>
        </div>
    );
}

export default function MapaPanel() {
    const [seleccionado, setSeleccionado] = useState(null);
    const [filtro, setFiltro] = useState("todos");
    const [mostrarFiltros, setMostrarFiltros] = useState(false);

    const totalCamaras = UBICACIONES.filter(u => u.tipo === "camara").length;
    const alertasActivas = UBICACIONES.filter(u => ["ALERTA", "CRITICO"].includes(u.nivel)).length;
    const advertencias = UBICACIONES.filter(u => u.nivel === "ADVERTENCIA").length;

    const ubicacionesFiltradas = UBICACIONES.filter(u =>
        filtro === "todos" || u.nivel === filtro || u.tipo === filtro
    );

    return (
        <div className="mapa-page">
            <h1 className="mapa-titulo">Mapa</h1>
            <div className="mapa-divider"></div>

            <div className="mapa-wrapper">

                {/* ── Topbar ── */}
                <div className="mapa-topbar">
                    <div className="mapa-topbar-left">
                        <p className="mapa-resumen-label">RESUMEN DE MAPA: <span className="mapa-mode">MONITOREO</span></p>
                    </div>
                    <div className="mapa-topbar-stats">
                        <div className="mapa-topbar-stat">
                            <p className="mts-label">Total Cámaras Operativas</p>
                            <p className="mts-num morado">{totalCamaras}</p>
                        </div>
                        <div className="mapa-topbar-stat">
                            <p className="mts-label">Alertas Activas</p>
                            <p className="mts-num rojo">{alertasActivas}</p>
                        </div>
                        <div className="mapa-topbar-stat">
                            <p className="mts-label">Advertencias</p>
                            <p className="mts-num amarillo">{advertencias}</p>
                        </div>
                    </div>
                </div>

                {/* ── Mapa ── */}
                <div className="mapa-contenedor">
                    <MapContainer
                        center={[-12.0464, -77.0428]}
                        zoom={12}
                        zoomControl={false}
                        style={{ width: '100%', height: '100%' }}
                    >
                        <TileLayer
                            url="https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png"
                            attribution='&copy; <a href="https://carto.com/">CARTO</a>'
                        />
                        <ControlZoom />
                        {ubicacionesFiltradas.map(u => (
                            <Marker
                                key={u.id}
                                position={[u.lat, u.lng]}
                                icon={crearIcono(u.tipo, u.nivel)}
                                eventHandlers={{ click: () => setSeleccionado(u) }}
                            >
                                <Popup className="mapa-popup-custom">
                                    <div className="mapa-popup-inner">
                                        <strong>{u.nombre}</strong>
                                        <span className={`mapa-popup-nivel ${u.nivel.toLowerCase()}`}>{u.nivel}</span>
                                        <p>Humo: {u.humo} | Temp: {u.temperatura}°C</p>
                                    </div>
                                </Popup>
                            </Marker>
                        ))}
                    </MapContainer>

                    {/* ── Leyenda ── */}
                    <div className="mapa-leyenda-overlay">
                        <p className="mapa-leyenda-titulo">LEYENDA DE MONITOREO<br/>DE CÁMARAS</p>
                        <div className="mapa-leyenda-divider"></div>
                        <div className="mapa-leyenda-item">
                            <div className="mapa-leyenda-icono camara">
                                <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M23 7l-7 5 7 5V7z"/><rect x="1" y="5" width="15" height="14" rx="2"/></svg>
                            </div>
                            <div>
                                <p className="ml-nombre">CÁMARAS ACTIVAS</p>
                                <p className="ml-sub">(Vigilancia)</p>
                            </div>
                        </div>
                        <div className="mapa-leyenda-item">
                            <div className="mapa-leyenda-icono alerta">
                                <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>
                            </div>
                            <div>
                                <p className="ml-nombre">ALERTAS DE INCENDIO</p>
                                <p className="ml-sub">(V.C.)</p>
                            </div>
                        </div>
                        <div className="mapa-leyenda-item">
                            <div className="mapa-leyenda-icono sensor">
                                <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="3"/></svg>
                            </div>
                            <div>
                                <p className="ml-nombre">CONGREGACIÓN</p>
                                <p className="ml-sub">DE CÁMARAS</p>
                            </div>
                        </div>
                        <div className="mapa-leyenda-divider"></div>
                        <div className="mapa-leyenda-dots">
                            <span className="dot dot-morado"></span><span>Sistema IoT</span>
                            <span className="dot dot-morado2"></span><span>Status de riesgo</span>
                        </div>
                    </div>

                    {/* ── Panel derecho ── */}
                    <div className="mapa-panel-der">
                        <button className="mapa-btn-der">
                            <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/></svg>
                            Mapa Base
                        </button>

                        <div className="mapa-filtros-wrap">
                            <button className="mapa-btn-der" onClick={() => setMostrarFiltros(!mostrarFiltros)}>
                                <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3"/></svg>
                                Filtros de Alerta
                            </button>
                            {mostrarFiltros && (
                                <div className="mapa-filtros-dropdown">
                                    {["todos", "NORMAL", "ADVERTENCIA", "ALERTA", "CRITICO", "camara", "sensor"].map(f => (
                                        <button
                                            key={f}
                                            className={`mapa-filtro-op ${filtro === f ? 'activo' : ''}`}
                                            onClick={() => { setFiltro(f); setMostrarFiltros(false); }}
                                        >
                                            {f === "todos" ? "Todos" : f}
                                        </button>
                                    ))}
                                </div>
                            )}
                        </div>

                        {/* Vista rápida */}
                        {seleccionado && (
                            <div className="mapa-vista-rapida">
                                <div className="mvr-header">
                                    <span className="mvr-titulo">VISTA RÁPIDA DE CÁMARA</span>
                                    <button className="mvr-close" onClick={() => setSeleccionado(null)}>✕</button>
                                </div>
                                {seleccionado.confianza ? (
                                    <>
                                        <div className="mvr-imagen">
                                            <div className="mvr-imagen-placeholder">
                                                <FaFire style={{ fontSize: '2.5rem', color: '#f87171' }} />
                                                <p>Incendio Detectado</p>
                                            </div>
                                        </div>
                                        <div className="mvr-alerta-info">
                                            <div className="mvr-alerta-left">
                                                <FaFire style={{ color: '#f87171', fontSize: '1.1rem' }} />
                                                <div>
                                                    <p className="mvr-alerta-label">RUTEO CV:</p>
                                                    <p className="mvr-alerta-val">INCENDIO</p>
                                                </div>
                                            </div>
                                            <div className="mvr-alerta-right">
                                                <p className="mvr-conf-label">CONFIANZA</p>
                                                <p className="mvr-conf-val">{seleccionado.confianza}%</p>
                                            </div>
                                        </div>
                                    </>
                                ) : (
                                    <div className="mvr-normal">
                                        <div className="mvr-normal-header">
                                            <BsShieldFill style={{ color: '#818cf8', fontSize: '1rem' }} />
                                            <p className="mvr-nombre">{seleccionado.nombre}</p>
                                        </div>
                                        <p className="mvr-tipo">{seleccionado.tipo.toUpperCase()}</p>
                                        <div className="mvr-metricas">
                                            <div className="mvr-metrica">
                                                <span>Humo</span>
                                                <span className={seleccionado.humo > 100 ? 'rojo' : 'verde'}>{seleccionado.humo}</span>
                                            </div>
                                            <div className="mvr-metrica">
                                                <span>Temp</span>
                                                <span className={seleccionado.temperatura > 40 ? 'rojo' : 'verde'}>{seleccionado.temperatura}°C</span>
                                            </div>
                                            <div className="mvr-metrica">
                                                <span>Nivel</span>
                                                <span style={{ color: seleccionado.nivel === 'NORMAL' ? '#22c55e' : seleccionado.nivel === 'ADVERTENCIA' ? '#f59e0b' : '#ef4444' }}>
                                                    {seleccionado.nivel}
                                                </span>
                                            </div>
                                        </div>
                                    </div>
                                )}
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
}