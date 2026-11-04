import { useState, useEffect, useRef, useMemo, useCallback } from "react";
import { GoogleMap, useJsApiLoader, Marker, DirectionsRenderer } from "@react-google-maps/api";
import { FaFire } from "react-icons/fa";
import { BsShieldFill } from "react-icons/bs";
import {
    TbAlarmSmoke,
    TbGasStation,
} from "react-icons/tb";
import { WiThermometer } from "react-icons/wi";
import { BsCloudFog2 } from "react-icons/bs";
import { MdVideocam, MdOutlineWifiTethering, MdOutlineWifiOff, MdSensors, MdLightMode, MdDarkMode, MdHomeWork, MdWarningAmber, MdCheckCircleOutline } from "react-icons/md";
import { IoSpeedometerOutline } from "react-icons/io5";
import { BiLock, BiNavigation, BiX } from "react-icons/bi";
import CameraImage from "../components/common/CameraImage";
import { urlSnapshotProxy } from "../utils/camUrl";
import "../styles/mapa.css";
import mapaIcon from "../assets/images/map_icon.png";
import flameMarker from "../assets/images/flint_ver4.png";
import flameAlert from "../assets/images/fire.png";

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

// Constantes estables (fuera del componente): si se crean dentro, cada re-render genera un
// objeto nuevo y el mapa vuelve a centrarse solo (por ejemplo, con el refresco cada 15 s).
const CENTRO_DEFAULT = { lat: -12.0464, lng: -77.0428 };
const ZOOM_DEFAULT = 14;
const LIBRARIES = ["visualization", "routes", "geometry"];

// Estilo del mapa en modo claro: base de Google, ocultando POIs/transporte para que quede limpio
const mapStylesClaro = [
    { featureType: "poi", stylers: [{ visibility: "off" }] },
    { featureType: "transit", stylers: [{ visibility: "off" }] },
];

const nivelColor = {
    LOW: { hex: "#07861c", cls: "nivel-low" },
    MEDIUM: { hex: "#fbbf24", cls: "nivel-medium" },
    HIGH: { hex: "#f97316", cls: "nivel-high" },
    CRITICAL: { hex: "#ef4444", cls: "nivel-critical" },
};

const nivelLabel = {
    LOW: "Normal",
    MEDIUM: "Advertencia",
    HIGH: "Alerta alta",
    CRITICAL: "Crítico",
};

const crearIcono = (nivel) => {
    const esCritico = nivel === "CRITICAL";
    const esAlto = nivel === "HIGH";

    // Alta / Crítica (peligro): llama roja
    if (esCritico || esAlto) {
        return {
            url: flameAlert,
            scaledSize: new window.google.maps.Size(36, 45),
            anchor: new window.google.maps.Point(18, 43),
        };
    }

    // Nivel Normal: icono de llama (imagen) en lugar del pin verde
    if (nivel === "LOW") {
        return {
            url: flameMarker,
            scaledSize: new window.google.maps.Size(30, 38),
            anchor: new window.google.maps.Point(15, 36),
        };
    }

    return {
        path: "M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5s1.12-2.5 2.5-2.5 2.5 1.12 2.5 2.5-1.12 2.5-2.5 2.5z",
        fillColor: nivelColor[nivel]?.hex ?? "#a855f7",
        fillOpacity: 1,
        strokeColor: "#fff",
        strokeWeight: 1,
        scale: 1.2,
        anchor: new window.google.maps.Point(12, 22),
    };
};

function formatearRelativo(valor) {
    if (!valor) return null;
    const fecha = new Date(valor);
    if (isNaN(fecha.getTime())) return null;

    const diffMs = Date.now() - fecha.getTime();
    const diffMin = Math.floor(diffMs / 60000);
    if (diffMin < 1) return "hace instantes";
    if (diffMin < 60) return `hace ${diffMin}m`;
    const diffH = Math.floor(diffMin / 60);
    if (diffH < 24) return `hace ${diffH}h`;
    const diffD = Math.floor(diffH / 24);
    return `hace ${diffD}d`;
}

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

/* ── KPI del banner: número + icono, etiqueta debajo (igual que Alertas) ── */
function BannerKPI({ icon: Icon, valor, label, color }) {
    return (
        <div className="mp-banner-stat">
            <div className="mp-banner-kpi-row">
                <span className="mp-banner-num" style={{ color }}>{valor}</span>
                <Icon size={20} color={color} />
            </div>
            <p className="mp-banner-lbl">{label}</p>
        </div>
    );
}

/* ── Tarjeta de métrica del card de detalle ── */
function Metrica({ icon, bg, label, value, full }) {
    return (
        <div className={`mp-metrica ${full ? "mp-metrica--full" : ""}`}>
            <div className="mp-metrica-left">
                <span className="mp-metrica-ico" style={{ background: bg }}>{icon}</span>
                <div className="mp-metrica-text">
                    <span className="mp-metrica-label">{label}</span>
                    {!full && <span className="mp-metrica-val">{value}</span>}
                </div>
            </div>
            {full && <span className="mp-metrica-val">{value}</span>}
        </div>
    );
}

export default function Mapa() {
    const [ubicaciones, setUbicaciones] = useState([]);
    const [historial, setHistorial] = useState([]);
    const [seleccionado, setSeleccionado] = useState(null);
    const [filtro, setFiltro] = useState("todos");
    const [mostrarFiltros, setMostrarFiltros] = useState(false);
    const [vistaCalor, setVistaCalor] = useState(false);
    const [mapaOscuro, setMapaOscuro] = useState(true);
    const [lastActualizado, setLastActualizado] = useState(null);
    const [refrescando, setRefrescando] = useState(false);
    const [cargandoInicial, setCargandoInicial] = useState(true);
    const mapRef = useRef(null);
    const [direcciones, setDirecciones] = useState(null);
    const [pasosRuta, setPasosRuta] = useState([]);
    const [resumenRuta, setResumenRuta] = useState(null);
    const [calculandoRuta, setCalculandoRuta] = useState(false);

    const { isLoaded } = useJsApiLoader({
        googleMapsApiKey: GOOGLE_API_KEY,
        libraries: LIBRARIES,
        version: "3.64",
    });

    // El tema de la interfaz queda fijo en oscuro; el botón solo cambia el mapa.
    useEffect(() => {
        document.documentElement.setAttribute("data-mapa-theme", "dark");
    }, []);

    const cargar = useCallback(async () => {
        setRefrescando(true);
        const token = localStorage.getItem("access_token");
        const headers = { Authorization: `Bearer ${token}`, "ngrok-skip-browser-warning": "true" };
        const base = import.meta.env.VITE_API_URL;

        // Historial: en paralelo pero sin bloquear
        fetch(`${base}/monitoreo/historial/analisis?limit=200`, { headers })
            .then(r => r.json())
            .then(h => setHistorial(h.data || []))
            .catch(e => console.error("Error historial:", e));

        // Live: pinta apenas llegue
        try {
            const liveRes = await fetch(`${base}/monitoreo/monitor/live`, { headers });
            const data = await liveRes.json();
            setUbicaciones(Array.isArray(data) ? data.filter(u => u.lat && u.lng) : []);
            setLastActualizado(new Date());
        } catch (e) {
            console.error("Error cargando mapa:", e);
        } finally {
            setRefrescando(false);
            setCargandoInicial(false);
        }
    }, []);

    useEffect(() => {
        cargar();
        const iv = setInterval(cargar, 15000);
        return () => clearInterval(iv);
    }, [cargar]);

    // Calcula la ruta (Cómo llegar) desde la ubicación actual del navegador o el centro predeterminado
    const calcularRuta = (destinoLat, destinoLng) => {
        if (!window.google || !window.google.maps) return;
        setCalculandoRuta(true);

        const obtenerOrigen = () => {
            return new Promise((resolve) => {
                if (navigator.geolocation) {
                    navigator.geolocation.getCurrentPosition(
                        (pos) => resolve({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
                        () => resolve(CENTRO_DEFAULT),
                        { timeout: 5000 }
                    );
                } else {
                    resolve(CENTRO_DEFAULT);
                }
            });
        };

        obtenerOrigen().then((origen) => {
            const directionsService = new window.google.maps.DirectionsService();
            directionsService.route(
                {
                    origin: origen,
                    destination: { lat: destinoLat, lng: destinoLng },
                    travelMode: window.google.maps.TravelMode.DRIVING,
                },
                (result, status) => {
                    setCalculandoRuta(false);
                    if (status === window.google.maps.DirectionsStatus.OK) {
                        setDirecciones(result);
                        const leg = result.routes[0].legs[0];
                        setResumenRuta({ distancia: leg.distance.text, duracion: leg.duration.text });
                        setPasosRuta(leg.steps);
                    } else {
                        console.error("Error al calcular la ruta:", status);
                    }
                }
            );
        });
    };

    const totalResidencias = ubicaciones.length;
    const enAlerta = ubicaciones.filter(u => ["CRITICAL", "HIGH"].includes(u.nivel)).length;
    const enAdvertencia = ubicaciones.filter(u => u.nivel === "MEDIUM").length;
    const enNormal = ubicaciones.filter(u => u.nivel === "LOW").length;
    const filtradas = ubicaciones.filter(u => filtro === "todos" || u.nivel === filtro);

    const historialIncidentes = useMemo(
        () => historial.filter(h => (h.fuego > 0 || h.humo > 0)),
        [historial]
    );

    const statsHistoricoPorZona = useMemo(() => {
        const mapa = {};
        historialIncidentes.forEach(h => {
            const key = h.location_id;
            if (!key) return;
            if (!mapa[key]) mapa[key] = { count: 0, sumScore: 0 };
            mapa[key].count += 1;
            mapa[key].sumScore += h.score || 0;
        });
        return mapa;
    }, [historialIncidentes]);

    const maxFrecuencia = Math.max(1, ...Object.values(statsHistoricoPorZona).map(s => s.count));

    const puntosCalor = useMemo(() => {
        return ubicaciones
            .map(u => {
                const stats = statsHistoricoPorZona[u.location_id];
                const tieneCamaraActiva = u.camaras?.some(c => c.activa);

                // Sin incidentes y sin cámara activa: no hay nada que pintar
                if (!stats && !tieneCamaraActiva) return null;

                // Base verde (estado normal)
                let weight = 0.2;

                // Histórico: frecuencia × severidad
                if (stats) {
                    const freqNorm = stats.count / maxFrecuencia;
                    const sevNorm = Math.min((stats.sumScore / stats.count) / 100, 1);
                    weight = Math.max(weight, freqNorm * 0.5 + sevNorm * 0.5);
                }

                // Estado actual: nunca se pinta más verde de lo que indica el nivel
                const piso = { MEDIUM: 0.45, HIGH: 0.7, CRITICAL: 0.9 }[u.nivel] ?? 0;
                weight = Math.max(weight, piso);

                return { lat: u.lat, lng: u.lng, weight };
            })
            .filter(Boolean);
    }, [ubicaciones, statsHistoricoPorZona, maxFrecuencia]);

    // Opciones memoizadas: así el mapa no se reconfigura en cada render
    const mapOptions = useMemo(() => ({
        styles: mapaOscuro ? mapStyles : mapStylesClaro,
        disableDefaultUI: true,
        zoomControl: false,
        streetViewControl: false,
        mapTypeControl: false,
        fullscreenControl: false,
        clickableIcons: false,
        gestureHandling: "greedy",
        scaleControl: true,
        ...(isLoaded && window.google?.maps
            ? { scaleControlOptions: { style: window.google.maps.ScaleControlStyle.DEFAULT } }
            : {}),
    }), [mapaOscuro, isLoaded]);

    if (!isLoaded) return (
        <div className="mp-page" style={{ display: "flex", alignItems: "center", justifyContent: "center" }}>
            <div className="al-spinner" />
        </div>
    );

    return (
        <div className="mp-page">
            {/* ── Banner (mismo estilo que Alertas / Sensores, con iconos en los KPIs) ── */}
            <div className="mp-banner">
                <div className="mp-banner-bg" style={{ backgroundImage: `url(${mapaIcon})` }} />
                <div className="mp-banner-overlay" />

                <div className="mp-banner-main">
                    <div className="mp-banner-avatar">
                        <img src={mapaIcon} alt="mapa" />
                    </div>
                    <div>
                        <h2 className="mp-banner-title">Mapa de ubicación</h2>
                        <p className="mp-banner-sub">Geolocalización de residencias en riesgo</p>
                        <span className={`mp-banner-badge ${vistaCalor ? "calor" : ""}`}>
                            {vistaCalor ? "Mapa de calor" : "Residencias"}
                        </span>
                    </div>
                </div>

                <div className="mp-banner-stats">
                    <BannerKPI icon={MdHomeWork} valor={cargandoInicial ? "—" : totalResidencias} label="Total" color="#c084fc" />
                    <div className="mp-banner-sep" />
                    <BannerKPI icon={FaFire} valor={cargandoInicial ? "—" : enAlerta} label="En alerta" color="#ef4444" />
                    <div className="mp-banner-sep" />
                    <BannerKPI icon={MdWarningAmber} valor={cargandoInicial ? "—" : enAdvertencia} label="Advertencia" color="#fbbf24" />
                    <div className="mp-banner-sep" />
                    <BannerKPI icon={MdCheckCircleOutline} valor={cargandoInicial ? "—" : enNormal} label="Normal" color="#22c55e" />
                </div>
            </div>

            <div className="mp-wrapper">
                <div className="mp-statsbar">
                    <div className="mp-statsbar-actions">
                        {/* Botón claro / oscuro: afecta únicamente al mapa */}
                        <button
                            className="mp-ctrl-btn"
                            onClick={() => setMapaOscuro(v => !v)}
                            title={mapaOscuro ? "Cambiar mapa a modo claro" : "Cambiar mapa a modo oscuro"}
                        >
                            {mapaOscuro ? <MdLightMode size={14} /> : <MdDarkMode size={14} />}
                            {mapaOscuro ? "Claro" : "Oscuro"}
                        </button>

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
                        center={CENTRO_DEFAULT}
                        zoom={ZOOM_DEFAULT}
                        onLoad={map => { mapRef.current = map; }}
                        options={mapOptions}
                    >
                        {!vistaCalor && filtradas.map(u => (
                            <Marker
                                key={u.user_id}
                                position={{ lat: u.lat, lng: u.lng }}
                                icon={crearIcono(u.nivel)}
                                zIndex={["CRITICAL", "HIGH"].includes(u.nivel) ? 999 : 1}
                                onClick={() => {
                                    setSeleccionado(u);
                                    setDirecciones(null); // Limpiar ruta previa al cambiar de residencia
                                    setPasosRuta([]);
                                    setResumenRuta(null);
                                }}
                            />
                        ))}

                        {/* Renderizador de direcciones / ruta en el mapa */}
                        {direcciones && (
                            <DirectionsRenderer
                                directions={direcciones}
                                options={{
                                    polylineOptions: {
                                        strokeColor: "#a855f7",
                                        strokeWeight: 5,
                                        strokeOpacity: 0.85,
                                    },
                                    suppressMarkers: false,
                                }}
                            />
                        )}

                        {vistaCalor && puntosCalor.length > 0 && (
                            <CapaCalorGoogle
                                map={mapRef.current}
                                puntos={puntosCalor}
                                activo={vistaCalor}
                            />
                        )}
                    </GoogleMap>

                    {cargandoInicial && (
                        <div style={{
                            position: "absolute", inset: 0, zIndex: 5,
                            display: "flex", alignItems: "center", justifyContent: "center",
                            background: "rgba(13,13,20,0.55)", pointerEvents: "none",
                        }}>
                            <div className="al-spinner" />
                        </div>
                    )}

                    {/* ── Leyenda ── */}
                    <div className="mp-leyenda">
                        <div className="mp-leyenda-head">
                            <p className="mp-leyenda-titulo">
                                {vistaCalor ? "Intensidad de riesgo" : "Estado por residencia"}
                            </p>
                            <button
                                className="mp-refresh-btn"
                                onClick={cargar}
                                disabled={refrescando}
                                title="Refrescar datos"
                            >
                                <svg
                                    className={refrescando ? "mp-spin" : ""}
                                    width="13" height="13" viewBox="0 0 24 24" fill="none"
                                    stroke="currentColor" strokeWidth="2"
                                >
                                    <polyline points="23 4 23 10 17 10" />
                                    <polyline points="1 20 1 14 7 14" />
                                    <path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15" />
                                </svg>
                            </button>
                        </div>

                        <div className="mp-leyenda-divider" />

                        {!vistaCalor ? (
                            <>
                                {[
                                    { nivel: "CRITICAL", label: "Crítico" },
                                    { nivel: "HIGH", label: "Alto" },
                                    { nivel: "MEDIUM", label: "Medio" },
                                    { nivel: "LOW", label: "Normal" },
                                ].map(({ nivel, label }) => (
                                    <div key={nivel} className="mp-leyenda-row">
                                        {nivel === "LOW" ? (
                                            <img className="mp-leyenda-img" src={flameMarker} alt="" />
                                        ) : ["CRITICAL", "HIGH"].includes(nivel) ? (
                                            <img className="mp-leyenda-img" src={flameAlert} alt="" />
                                        ) : (
                                            <span className="mp-leyenda-dot" style={{ background: nivelColor[nivel].hex }} />
                                        )}
                                        <span className="mp-leyenda-label">{label}</span>
                                        <span className="mp-leyenda-count">
                                            {cargandoInicial ? "—" : ubicaciones.filter(u => u.nivel === nivel).length}
                                        </span>
                                    </div>
                                ))}
                            </>
                        ) : (
                            <>
                                <div className="mp-heat-bar" />
                                <div className="mp-heat-labels">
                                    <span>Normal</span><span>Crítico</span>
                                </div>
                                <p className="mp-heat-desc">Frecuencia × severidad de incidentes históricos</p>
                                {puntosCalor.length === 0 && (
                                    <p className="mp-heat-empty">
                                        No hay residencias con cámaras activas ni incidentes para mostrar.
                                    </p>
                                )}
                            </>
                        )}

                        <div className="mp-leyenda-foot">
                            Actualizado: {lastActualizado
                                ? lastActualizado.toLocaleTimeString("es-PE", { hour: "2-digit", minute: "2-digit" })
                                : "—"}
                        </div>
                    </div>

                    {/* ── Card de detalle de la residencia seleccionada ── */}
                    {!vistaCalor && seleccionado && (
                        <div className="mp-panel">
                            <div className="mp-panel-banner">
                                <div className="mp-panel-banner-bg" style={{ backgroundImage: `url(${mapaIcon})` }} />
                                <div className="mp-panel-banner-overlay" />

                                <div className="mp-panel-banner-main">
                                    <div className="mp-panel-avatar">
                                        <img src={mapaIcon} alt="" />
                                    </div>
                                    <div>
                                        <span className="mp-panel-kicker">Residencia monitoreada</span>
                                        <p className="mp-panel-nombre">{seleccionado.residente || "—"}</p>
                                    </div>
                                </div>

                                <button
                                    className="mp-panel-close"
                                    aria-label="Cerrar"
                                    onClick={() => {
                                        setSeleccionado(null);
                                        setDirecciones(null);
                                        setPasosRuta([]);
                                        setResumenRuta(null);
                                    }}
                                >
                                    <BiX />
                                </button>
                            </div>

                            <div className="mp-panel-top">
                                <div className="mp-panel-meta">
                                    <span className="mp-panel-time">
                                        <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                                            <circle cx="12" cy="12" r="10" /><polyline points="12 6 12 12 16 14" />
                                        </svg>
                                        {formatearRelativo(seleccionado.ultima_conexion) || (seleccionado.ultima_conexion ?? "Sin registro")}
                                    </span>
                                    <span className={`mp-nivel-badge ${nivelColor[seleccionado.nivel]?.cls || ""}`}>
                                        {nivelLabel[seleccionado.nivel] || seleccionado.nivel}
                                    </span>
                                </div>

                                <div className="mp-panel-dirbox">
                                    <div>
                                        <span className="mp-panel-dirlabel">Dirección</span>
                                        <strong className="mp-panel-dirval">{seleccionado.direccion || "—"}</strong>
                                    </div>
                                    {seleccionado.referencia && (
                                        <div>
                                            <span className="mp-panel-dirlabel">Referencia</span>
                                            <strong className="mp-panel-dirref">📍 {seleccionado.referencia}</strong>
                                        </div>
                                    )}
                                </div>
                            </div>

                            {/* Vista previa */}
                            {["HIGH", "CRITICAL"].includes(seleccionado.nivel) ? (
                                seleccionado.frame_b64 ? (
                                    <div className="mp-panel-preview">
                                        <img
                                            className="frame"
                                            src={`data:image/jpeg;base64,${seleccionado.frame_b64}`}
                                            alt="Cámara"
                                        />
                                        <div className="mp-panel-preview-alert">
                                            <FaFire size={18} color="#ef4444" />
                                            <div>
                                                <p className="mp-alert-kicker">Vista previa</p>
                                                <p className="mp-alert-title">INCENDIO</p>
                                            </div>
                                            <span className="mp-alert-conf">{seleccionado.confianza}%</span>
                                        </div>
                                    </div>
                                ) : (
                                    <div className="mp-panel-preview mp-panel-preview-empty">
                                        <BsShieldFill size={22} color="#64748b" />
                                        <span>Sin imagen reciente</span>
                                    </div>
                                )
                            ) : (() => {
                                const camPreview = seleccionado.camaras?.find(c => c.url_stream);

                                return (
                                    <div className="mp-panel-preview">
                                        {camPreview && (
                                            <CameraImage
                                                src={camPreview.snapshot_url || urlSnapshotProxy(camPreview.url_stream)}
                                                style={{
                                                    position: "absolute", inset: 0, width: "100%", height: "100%",
                                                    objectFit: "cover", filter: "blur(6px) brightness(0.35)",
                                                }}
                                                fallbackText=""
                                            />
                                        )}
                                        <div className="mp-preview-shade" />
                                        <div className="mp-preview-lock">
                                            <span className="mp-preview-lock-ico"><BiLock size={18} color="#94a3b8" /></span>
                                            <span className="mp-preview-lock-title">Sin incidentes activos</span>
                                            <p className="mp-preview-lock-text">
                                                Vista previa disponible ante alertas{" "}
                                                <strong className="hi">HIGH</strong> o{" "}
                                                <strong className="cr">CRITICAL</strong>
                                            </p>
                                        </div>
                                    </div>
                                );
                            })()}

                            {/* Métricas de sensores */}
                            <div className="mp-panel-metricas">
                                <Metrica
                                    bg="rgba(236, 72, 153, 0.15)"
                                    icon={<WiThermometer size={18} color="#ec4899" />}
                                    label="Temp"
                                    value={`${seleccionado.sensores?.temperatura ?? "—"}°C`}
                                />
                                <Metrica
                                    bg="rgba(148, 163, 184, 0.15)"
                                    icon={<TbAlarmSmoke size={15} color="#c7ced8" />}
                                    label="Humo"
                                    value={seleccionado.sensores?.humo ?? "—"}
                                />
                                <Metrica
                                    bg="rgba(14, 165, 233, 0.15)"
                                    icon={<FaFire size={14} color="#0ea5e9" />}
                                    label="Gas"
                                    value={seleccionado.sensores?.gas ?? "—"}
                                />
                                <Metrica
                                    bg="rgba(168, 85, 247, 0.15)"
                                    icon={<BsCloudFog2 size={15} color="#a855f7" />}
                                    label="CO"
                                    value={seleccionado.sensores?.co ?? "—"}
                                />
                                <Metrica
                                    full
                                    bg="rgba(236, 72, 153, 0.15)"
                                    icon={<MdVideocam size={16} color="#ec4899" />}
                                    label="Cámaras activas"
                                    value={`${seleccionado.camaras?.filter(c => c.activa).length || 0} / ${seleccionado.camaras?.length || 0}`}
                                />
                            </div>

                            {/* Panel de ruta / cómo llegar (si está activo) */}
                            {resumenRuta && (
                                <div className="mp-panel-ruta">
                                    <div className="mp-panel-ruta-head">
                                        <span className="mp-ruta-title">
                                            <BiNavigation size={14} /> Ruta óptima
                                        </span>
                                        <span className="mp-ruta-resumen">
                                            <strong>{resumenRuta.distancia}</strong> ({resumenRuta.duracion})
                                        </span>
                                    </div>
                                    <div className="mp-panel-ruta-pasos">
                                        {pasosRuta.map((paso, idx) => (
                                            <div key={idx} className="mp-ruta-paso">
                                                <span className="mp-ruta-num">{idx + 1}.</span>
                                                <span dangerouslySetInnerHTML={{ __html: paso.instructions }} />
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}

                            {/* Acciones */}
                            {seleccionado.lat && seleccionado.lng && (
                                <div className="mp-panel-actions">
                                    <button
                                        className="mp-btn-ghost"
                                        onClick={() => {
                                            if (mapRef.current) {
                                                mapRef.current.panTo({ lat: seleccionado.lat, lng: seleccionado.lng });
                                                mapRef.current.setZoom(18);
                                            }
                                        }}
                                    >
                                        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                            <polygon points="3 11 22 2 13 21 11 13 3 11" />
                                        </svg>
                                        Centrar en el mapa
                                    </button>
                                </div>
                            )}
                        </div>
                    )}

                    {/* ── Controles de zoom ── */}
                    <div className="mp-zoom" style={{
                        display: "flex", flexDirection: "column",
                        borderRadius: 8, overflow: "hidden",
                        boxShadow: "0 2px 10px rgba(0,0,0,0.35)",
                        background: "#1b1d2c", border: "1px solid rgba(255,255,255,0.08)",
                    }}>
                        <button
                            aria-label="Acercar"
                            onClick={() => mapRef.current?.setZoom((mapRef.current.getZoom() || 12) + 1)}
                            style={{
                                width: 32, height: 32, border: "none", background: "transparent",
                                color: "#e5e3ec", fontSize: 16, cursor: "pointer",
                                borderBottom: "1px solid rgba(255,255,255,0.08)",
                            }}
                        >+</button>
                        <button
                            aria-label="Alejar"
                            onClick={() => mapRef.current?.setZoom((mapRef.current.getZoom() || 12) - 1)}
                            style={{
                                width: 32, height: 32, border: "none", background: "transparent",
                                color: "#e5e3ec", fontSize: 16, cursor: "pointer",
                                borderBottom: "1px solid rgba(255,255,255,0.08)",
                            }}
                        >−</button>
                        <button
                            aria-label="Recentrar"
                            title="Recentrar mapa"
                            onClick={() => {
                                if (mapRef.current) {
                                    mapRef.current.panTo(CENTRO_DEFAULT);
                                    mapRef.current.setZoom(ZOOM_DEFAULT);
                                    setDirecciones(null);
                                    setPasosRuta([]);
                                    setResumenRuta(null);
                                }
                            }}
                            style={{
                                width: 32, height: 32, border: "none", background: "transparent",
                                color: "#e5e3ec", display: "flex", alignItems: "center", justifyContent: "center",
                                cursor: "pointer",
                            }}
                        >
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                <circle cx="12" cy="12" r="2" />
                                <path d="M12 2v4M12 18v4M2 12h4M18 12h4" />
                            </svg>
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}