import { useState, useEffect, useRef } from "react";
import { GoogleMap, useJsApiLoader, Marker, DirectionsRenderer } from "@react-google-maps/api";
import { FaFire } from "react-icons/fa";
import { BsShieldFill } from "react-icons/bs";
import {
    TbAlarmSmoke,
    TbGasStation,
} from "react-icons/tb";
import { WiThermometer } from "react-icons/wi";
import { BsCloudFog2 } from "react-icons/bs";
import { MdVideocam, MdOutlineWifiTethering, MdOutlineWifiOff, MdSensors } from "react-icons/md";
import { IoSpeedometerOutline } from "react-icons/io5";
import "../styles/mapa.css";

const GOOGLE_API_KEY = "AIzaSyAaUXCh90Zmcc-S5qpdMI0ooJTqdv7V4g8";

const mapStyles = [
    { elementType: "geometry", stylers: [{ color: "#0d0d14" }] },
    { elementType: "labels.text.fill", stylers: [{ color: "#8ec3b9" }] },
    { elementType: "labels.text.stroke", stylers: [{ color: "#1d1e1f" }] },
    { featureType: "administrative.country", elementType: "geometry.stroke", stylers: [{ color: "#4b6878" }] },
    { featureType: "administrative.province", elementType: "geometry.stroke", stylers: [{ color: "#4b6878" }] },
    { featureType: "road", elementType: "geometry", stylers: [{ color: "#4a0672" }] },
    { featureType: "road", elementType: "geometry.stroke", stylers: [{ color: "#5d078f" }] },
    { featureType: "road", elementType: "labels.text.fill", stylers: [{ color: "#98a5be" }] },
    { featureType: "road", elementType: "labels.text.stroke", stylers: [{ color: "#1d2c4d" }] },
    { featureType: "road.highway", elementType: "geometry", stylers: [{ color: "#6d6d6d" }] },
    { featureType: "road.highway", elementType: "geometry.stroke", stylers: [{ color: "#610497" }] },
    { featureType: "road.highway", elementType: "labels.text.fill", stylers: [{ color: "#57067c" }] },
    { featureType: "road.highway", elementType: "labels.text.stroke", stylers: [{ color: "#4e0258" }] },
    { featureType: "water", elementType: "geometry", stylers: [{ color: "#0e1626" }] },
    { featureType: "water", elementType: "labels.text.fill", stylers: [{ color: "#4e6d70" }] },
    { featureType: "poi", elementType: "geometry", stylers: [{ color: "#0c1a2e" }] },
    { featureType: "poi", elementType: "labels.text.fill", stylers: [{ color: "#6f9ba5" }] },
    { featureType: "poi.park", elementType: "geometry.fill", stylers: [{ color: "#023e58" }] },
    { featureType: "transit", elementType: "geometry", stylers: [{ color: "#2f3948" }] },
    { featureType: "transit.station", elementType: "labels.text.fill", stylers: [{ color: "#7d0988" }] },
    { featureType: "administrative.locality", elementType: "labels.text.fill", stylers: [{ color: "#b700ff" }] },
    { featureType: "administrative", elementType: "geometry", stylers: [{ color: "#2a3f54" }] },
    { featureType: "poi", stylers: [{ visibility: "off" }] },
    { featureType: "poi.business", stylers: [{ visibility: "off" }] },
    { featureType: "poi.medical", stylers: [{ visibility: "off" }] },
    { featureType: "poi.school", stylers: [{ visibility: "off" }] },
    { featureType: "transit", stylers: [{ visibility: "off" }] },
    { featureType: "transit.station", stylers: [{ visibility: "off" }] },
    { featureType: "administrative.locality", stylers: [{ visibility: "off" }] },
    { featureType: "road", elementType: "labels", stylers: [{ visibility: "off" }] },
];

const nivelColor = {
    LOW: { hex: "#07861c", cls: "nivel-low" },
    MEDIUM: { hex: "#fbbf24", cls: "nivel-medium" },
    HIGH: { hex: "#f97316", cls: "nivel-high" },
    CRITICAL: { hex: "#ef4444", cls: "nivel-critical" },
};

const crearIcono = (nivel) => {
    const color = nivelColor[nivel]?.hex ?? "#a855f7";
    const esAlerta = ["CRITICAL", "HIGH"].includes(nivel);
    return {
        path: esAlerta
            ? "M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 15h-2v-2h2v2zm0-4h-2V7h2v6z"
            : "M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5s1.12-2.5 2.5-2.5 2.5 1.12 2.5 2.5-1.12 2.5-2.5 2.5z",
        fillColor: color,
        fillOpacity: 1,
        strokeColor: "#fff",
        strokeWeight: esAlerta ? 1.5 : 1,
        scale: esAlerta ? 1.4 : 1.2,
        anchor: esAlerta
            ? new window.google.maps.Point(12, 12)
            : new window.google.maps.Point(12, 22),
    };
};

function CapaCalorGoogle({ map, puntos, activo }) {
    const heatmapRef = useRef(null);

    useEffect(() => {
        if (!map || !window.google?.maps?.visualization) return;

        if (!activo) {
            if (heatmapRef.current) {
                heatmapRef.current.setMap(null);
                heatmapRef.current = null;
            }
            return;
        }

        const data = puntos
            .filter(p => p.weight > 0)
            .map(p => ({
                location: new window.google.maps.LatLng(p.lat, p.lng),
                weight: Math.max(p.weight, 0.05),
            }));

        if (data.length === 0) {
            if (heatmapRef.current) {
                heatmapRef.current.setMap(null);
                heatmapRef.current = null;
            }
            return;
        }

        if (!heatmapRef.current) {
            heatmapRef.current = new window.google.maps.visualization.HeatmapLayer({
                data,
                map,
                radius: 50,
                opacity: 0.8,
                maxIntensity: 1.0,
                gradient: [
                    "rgba(34, 197, 94, 0)",
                    "rgba(34, 197, 94, 0.8)",
                    "rgba(251, 191, 36, 0.9)",
                    "rgba(249, 115, 22, 1)",
                    "rgba(239, 68, 68, 1)",
                    "rgba(127, 29, 29, 1)",
                ],
            });
        } else {
            heatmapRef.current.setData(data);
            heatmapRef.current.set("maxIntensity", 1.0);
            heatmapRef.current.setMap(map);
        }

        return () => {
            if (heatmapRef.current) {
                heatmapRef.current.setMap(null);
                heatmapRef.current = null;
            }
        };
    }, [activo, puntos, map]);

    return null;
}

export default function Mapa() {
    const [ubicaciones, setUbicaciones] = useState([]);
    const [seleccionado, setSeleccionado] = useState(null);
    const [filtro, setFiltro] = useState("todos");
    const [mostrarFiltros, setMostrarFiltros] = useState(false);
    const [vistaCalor, setVistaCalor] = useState(false);
    const [darkMode, setDarkMode] = useState(true);
    const mapRef = useRef(null);
    const [direcciones, setDirecciones] = useState(null);

    const LIBRARIES = ["visualization"];

    const { isLoaded } = useJsApiLoader({
        googleMapsApiKey: GOOGLE_API_KEY,
        libraries: LIBRARIES,
        version: "3.64",
    });

    useEffect(() => {
        document.documentElement.setAttribute("data-mapa-theme", darkMode ? "dark" : "light");
    }, [darkMode]);

    useEffect(() => {
        const cargar = async () => {
            try {
                const token = localStorage.getItem("access_token");
                const res = await fetch(`${import.meta.env.VITE_API_URL}/monitoreo/monitor/live`, {
                    headers: { Authorization: `Bearer ${token}`, "ngrok-skip-browser-warning": "true" },
                });
                const data = await res.json();
                setUbicaciones(data.filter(u => u.lat && u.lng));
            } catch (e) {
                console.error("Error cargando mapa:", e);
            }
        };
        cargar();
        const iv = setInterval(cargar, 15000);
        return () => clearInterval(iv);
    }, []);

    const totalResidencias = ubicaciones.length;
    const enAlerta = ubicaciones.filter(u => ["CRITICAL", "HIGH"].includes(u.nivel)).length;
    const enAdvertencia = ubicaciones.filter(u => u.nivel === "MEDIUM").length;
    const enNormal = ubicaciones.filter(u => u.nivel === "LOW").length;
    const filtradas = ubicaciones.filter(u => filtro === "todos" || u.nivel === filtro);

    const puntosCalor = ubicaciones.map(u => ({
        lat: u.lat,
        lng: u.lng,
        weight: Math.min(Math.max((u.score || 0) / 100, 0), 1),
    }));

    if (!isLoaded) return (
        <div className="mp-page" style={{ display: "flex", alignItems: "center", justifyContent: "center" }}>
            <div className="al-spinner" />
        </div>
    );

    return (
        <div className="mp-page">
            {/* ── Header ── */}
            <div className="mp-header">
                <div className="mp-header-left">
                    <h1 className="mp-title">Mapa de Ubicación </h1>
                    <span className="mp-badge-mode">{vistaCalor ? "Mapa de calor" : "RESIDENCIAS"}</span>
                </div>
                <button className="mp-theme-toggle" onClick={() => setDarkMode(d => !d)}>
                    {darkMode
                        ? <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="5" /><line x1="12" y1="1" x2="12" y2="3" /><line x1="12" y1="21" x2="12" y2="23" /><line x1="4.22" y1="4.22" x2="5.64" y2="5.64" /><line x1="18.36" y1="18.36" x2="19.78" y2="19.78" /><line x1="1" y1="12" x2="3" y2="12" /><line x1="21" y1="12" x2="23" y2="12" /></svg>
                        : <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" /></svg>
                    }
                    {darkMode ? "Modo claro" : "Modo oscuro"}
                </button>
            </div>

            <div className="mp-divider" />

            <div className="mp-wrapper">
                <div className="mp-statsbar">
                    <div className="mp-stat">
                        <span className="mp-stat-label">Total residencias</span>
                        <span className="mp-stat-num mp-stat-num--purple">{totalResidencias}</span>
                    </div>
                    <div className="mp-stat-sep" />
                    <div className="mp-stat">
                        <span className="mp-stat-label">En alerta</span>
                        <span className="mp-stat-num mp-stat-num--red">{enAlerta}</span>
                    </div>
                    <div className="mp-stat-sep" />
                    <div className="mp-stat">
                        <span className="mp-stat-label">Advertencias</span>
                        <span className="mp-stat-num mp-stat-num--amber">{enAdvertencia}</span>
                    </div>
                    <div className="mp-stat-sep" />
                    <div className="mp-stat">
                        <span className="mp-stat-label">Sin incidencias</span>
                        <span className="mp-stat-num mp-stat-num--green">{enNormal}</span>
                    </div>

                    <div className="mp-statsbar-actions">
                        <button
                            className={`mp-ctrl-btn ${vistaCalor ? "mp-ctrl-btn--active" : ""}`}
                            onClick={() => setVistaCalor(v => !v)}
                        >
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                <rect x="3" y="3" width="7" height="7" /><rect x="14" y="3" width="7" height="7" />
                                <rect x="3" y="14" width="7" height="7" /><rect x="14" y="14" width="7" height="7" />
                            </svg>
                            {vistaCalor ? "Mapa base" : "Mapa de calor"}
                        </button>

                        {!vistaCalor && (
                            <div className="mp-filtro-wrap">
                                <button
                                    className={`mp-ctrl-btn ${filtro !== "todos" ? "mp-ctrl-btn--active" : ""}`}
                                    onClick={() => setMostrarFiltros(f => !f)}
                                >
                                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                        <polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3" />
                                    </svg>
                                    {filtro === "todos" ? "Filtrar" : filtro}
                                </button>
                                {mostrarFiltros && (
                                    <div className="mp-dropdown">
                                        {["todos", "LOW", "MEDIUM", "HIGH", "CRITICAL"].map(f => (
                                            <button
                                                key={f}
                                                className={`mp-dropdown-item ${filtro === f ? "active" : ""}`}
                                                onClick={() => { setFiltro(f); setMostrarFiltros(false); }}
                                            >
                                                {f === "todos" ? "Todas" : f}
                                            </button>
                                        ))}
                                    </div>
                                )}
                            </div>
                        )}
                    </div>
                </div>

                <div className="mp-map-wrap">
                    <GoogleMap
                        mapContainerStyle={{ width: "100%", height: "100%" }}
                        center={{ lat: -12.0464, lng: -77.0428 }}
                        zoom={14}
                        onLoad={map => { mapRef.current = map; }}
                        options={{
                            styles: darkMode ? mapStyles : [],
                            disableDefaultUI: true,
                            zoomControl: false,
                            streetViewControl: false,
                            mapTypeControl: false,
                            fullscreenControl: false,
                            clickableIcons: false,
                        }}
                    >
                        {!vistaCalor && filtradas.map(u => (
                            <Marker
                                key={u.user_id}
                                position={{ lat: u.lat, lng: u.lng }}
                                icon={crearIcono(u.nivel)}
                                onClick={() => setSeleccionado(u)}
                            />
                        ))}

                        {vistaCalor && puntosCalor.length > 0 && (
                            <CapaCalorGoogle
                                map={mapRef.current}
                                puntos={puntosCalor}
                                activo={vistaCalor}
                            />
                        )}
                    </GoogleMap>

                    <div className="mp-leyenda">
                        {!vistaCalor ? (
                            <>
                                <p className="mp-leyenda-titulo">Estado por residencia</p>
                                <div className="mp-leyenda-divider" />
                                {[
                                    { nivel: "CRITICAL", label: "Crítico" },
                                    { nivel: "HIGH", label: "Alto" },
                                    { nivel: "MEDIUM", label: "Medio" },
                                    { nivel: "LOW", label: "Normal" },
                                ].map(({ nivel, label }) => (
                                    <div key={nivel} className="mp-leyenda-row">
                                        <span className="mp-leyenda-dot" style={{ background: nivelColor[nivel].hex }} />
                                        <span className="mp-leyenda-label">{label}</span>
                                        <span className="mp-leyenda-count">
                                            {ubicaciones.filter(u => u.nivel === nivel).length}
                                        </span>
                                    </div>
                                ))}
                            </>
                        ) : (
                            <>
                                <p className="mp-leyenda-titulo">Intensidad de riesgo</p>
                                <div className="mp-leyenda-divider" />
                                <div className="mp-heat-bar" />
                                <div className="mp-heat-labels">
                                    <span>Normal</span><span>Crítico</span>
                                </div>
                                <p className="mp-heat-desc">Score de riesgo por residencia (modelo IoT + CV)</p>
                            </>
                        )}
                    </div>

                    {!vistaCalor && seleccionado && (
                        <div className="mp-panel">
                            <div className="mp-panel-header">
                                <span className="mp-panel-titulo">Residencia</span>
                                <button className="mp-panel-close" onClick={() => setSeleccionado(null)}>
                                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                        <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
                                    </svg>
                                </button>
                            </div>

                            <div className="mp-panel-id">
                                <BsShieldFill className="mp-panel-id-icon" />
                                <div>
                                    <p className="mp-panel-nombre">{seleccionado.residente || "—"}</p>
                                    <span className={`mp-nivel-badge ${nivelColor[seleccionado.nivel]?.cls}`}>
                                        {seleccionado.nivel}
                                    </span>
                                </div>
                            </div>

                            <div className="mp-panel-ubicacion">
                                <p className="mp-panel-dir">{seleccionado.direccion || "—"}</p>
                                {seleccionado.numero_residencia && (
                                    <p className="mp-panel-dir-sub">N° {seleccionado.numero_residencia}</p>
                                )}
                                {seleccionado.referencia && (
                                    <p className="mp-panel-dir-ref">📍 {seleccionado.referencia}</p>
                                )}
                                {seleccionado.lat && seleccionado.lng && (
                                    <button
                                        className="mp-panel-nav-btn"
                                        onClick={() => {
                                            if (mapRef.current) {
                                                mapRef.current.panTo({ lat: seleccionado.lat, lng: seleccionado.lng });
                                                mapRef.current.setZoom(18);
                                                setDirecciones(null);
                                            }
                                        }}
                                    >
                                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                            <polygon points="3 11 22 2 13 21 11 13 3 11" />
                                        </svg>
                                        Ir a ubicación
                                    </button>
                                )}
                            </div>

                            {["HIGH", "CRITICAL"].includes(seleccionado.nivel) ? (
                                seleccionado.frame_b64 ? (
                                    <div className="mp-panel-frame">
                                        <img src={`data:image/jpeg;base64,${seleccionado.frame_b64}`} alt="Cámara" />
                                        <div className="mp-panel-frame-overlay">
                                            <FaFire className="mp-fire-icon" />
                                            <div>
                                                <p className="mp-frame-label">Vista previa</p>
                                                <p className="mp-frame-val">INCENDIO</p>
                                            </div>
                                            <span className="mp-conf">{seleccionado.confianza}%</span>
                                        </div>
                                    </div>
                                ) : (
                                    <div className="mp-panel-no-frame">
                                        <BsShieldFill style={{ fontSize: 24, color: "#99aac2" }} />
                                        <span>Sin imagen reciente</span>
                                    </div>
                                )
                            ) : (
                                <div className="mp-panel-frame--locked">
                                    <div className="mp-panel-lock-overlay">
                                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#9f86b6" strokeWidth="2">
                                            <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                                            <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                                        </svg>
                                        <span style={{ fontSize: 11 }}>Sin incidentes activos</span>
                                        <p style={{ fontSize: 10, color: "#8c929e", margin: 0 }}>
                                            Vista previa disponible ante alertas HIGH o CRITICAL
                                        </p>
                                    </div>
                                </div>
                            )}

                            <div className="mp-panel-metricas">
                                <div className="mp-metrica">
                                    <span className="mp-metrica-icon-circle" style={{ background: "rgb(43, 30, 37)" }}>
                                        <WiThermometer style={{ fontSize: 20, color: "#ff0195" }} />
                                    </span>
                                    <span className="mp-metrica-text">
                                        <span className="mp-metrica-label">Temp</span>
                                        <span className="mp-metrica-val ">{seleccionado.sensores?.temperatura ?? "—"}°C</span>
                                    </span>
                                </div>
                                <div className="mp-metrica">
                                    <span className="mp-metrica-icon-circle" style={{ background: "rgba(27, 27, 29, 0.84)" }}>
                                        <TbAlarmSmoke style={{ fontSize: 16, color: "#c1c2c1" }} />
                                    </span>
                                    <span className="mp-metrica-text">
                                        <span className="mp-metrica-label">Humo</span>
                                        <span className="mp-metrica-val ">{seleccionado.sensores?.humo ?? "—"}</span>
                                    </span>
                                </div>
                                <div className="mp-metrica">
                                    <span className="mp-metrica-icon-circle" style={{ background: "rgba(25, 36, 41, 0.77)" }}>
                                        <FaFire style={{ fontSize: 17, color: "#00adfd" }} />
                                    </span>
                                    <span className="mp-metrica-text">
                                        <span className="mp-metrica-label">Gas</span>
                                        <span className="mp-metrica-val ">{seleccionado.sensores?.gas ?? "—"}</span>
                                    </span>
                                </div>
                                <div className="mp-metrica">
                                    <span className="mp-metrica-icon-circle" style={{ background: "rgba(33, 21, 48, 0.73)" }}>
                                        <BsCloudFog2 style={{ fontSize: 17, color: "#ac65fd" }} />
                                    </span>
                                    <span className="mp-metrica-text">
                                        <span className="mp-metrica-label">CO</span>
                                        <span className="mp-metrica-val ">{seleccionado.sensores?.co ?? "—"}</span>
                                    </span>
                                </div>
                                <div className="mp-metrica">
                                    <span className="mp-metrica-icon-circle" style={{ background: "#2b1b23b9" }}>
                                        <MdVideocam style={{ fontSize: 17, color: "#f80088" }} />
                                    </span>
                                    <span className="mp-metrica-text">
                                        <span className="mp-metrica-label">Cámaras</span>
                                        <span className="mp-metrica-val val-purple">
                                            {seleccionado.camaras?.filter(c => c.activa).length || 0}/
                                            {seleccionado.camaras?.length || 0}
                                        </span>
                                    </span>
                                </div>
                                <div className="mp-metrica">
                                    <span className="mp-metrica-icon-circle" style={{ background: "#1b2b1db9" }}>
                                        <IoSpeedometerOutline style={{ fontSize: 17, color: "#43fa0b" }} />
                                    </span>
                                    <span className="mp-metrica-text">
                                        <span className="mp-metrica-label">Score</span>
                                        <span className={`mp-metrica-val ${seleccionado.score > 45 ? "val-red" : "val-green"}`}>
                                            {seleccionado.score}
                                        </span>
                                    </span>
                                </div>
                                <div className="mp-metrica mp-metrica--full">
                                    <span className="mp-metrica-label">Última conexión</span>
                                    <span className="mp-metrica-val val-muted">{seleccionado.ultima_conexion || "—"}</span>
                                </div>
                            </div>
                        </div>
                    )}


                    <div className="mp-zoom">
                        <button aria-label="Acercar" onClick={() => mapRef.current?.setZoom((mapRef.current.getZoom() || 12) + 1)}>+</button>
                        <button aria-label="Alejar" onClick={() => mapRef.current?.setZoom((mapRef.current.getZoom() || 12) - 1)}>−</button>
                    </div>
                </div>
            </div>
        </div>
    );
}