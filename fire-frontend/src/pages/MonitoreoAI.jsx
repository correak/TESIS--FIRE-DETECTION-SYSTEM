import { useState, useEffect, useRef } from "react";
import { getRole } from "../utils/auth";
import { BiSolidWebcam, BiPlus, BiWifiOff, BiStop, BiPlay, BiLock } from "react-icons/bi";
import { MdDownload, MdFullscreen, MdFullscreenExit } from "react-icons/md";
import { RiFireFill, RiFileExcel2Fill, RiFullscreenExitFill } from "react-icons/ri";
import { TbAlarmSmoke, TbWind } from "react-icons/tb";
import { GoShieldCheck } from "react-icons/go";
import { RxUpdate } from "react-icons/rx";
import { FaFire } from "react-icons/fa";
import { FiEdit2 } from "react-icons/fi";
import "../styles/monitoreo.css";
import "../styles/monitoreo-admin.css";
import {
    registrarCamara, obtenerCamarasUsuario,
    eliminarCamara, actualizarCamara, detectarStream, obtenerHistorial,
    obtenerMonitorLive,
    descargarVideoEvidencia,
    obtenerAlertasRecientes,
} from "../services/monitoreoService";
import MonitoreoIcon from "../assets/images/monitoreo_cam.png";
import adminGlobalBannerIcon from "../assets/images/camera_icon.png";
import adminLocalBannerIcon from "../assets/images/camara_icon1.png";
import CameraImage from "../components/common/CameraImage";
import EditCameraModal from "../components/modal/EditCameraModal";
import AddCameraModal from "../components/modal/AddCameraModal";
import ModalAviso from "../components/modal/ModalAviso";
import * as XLSX from "xlsx-js-style";
import { urlSnapshotProxy, urlStreamProxy } from "../utils/camUrl.js";
import { servidorCaido } from "../utils/serverStatus";

const estadoCache = {};

const COLOR_SIN_DATO = "#64748b";
const UMBRAL_OFFLINE_SEG = 45;
// Cada cuánto se analiza un frame con la IA (ms). Más alto = menos carga sobre la cámara.
const INTERVALO_DETECCION = 3000;

const ESTILO_BADGE_SIN_DATOS = {
    color: COLOR_SIN_DATO,
    background: "rgba(100,116,139,0.15)",
    border: "1px solid rgba(100,116,139,0.35)",
};

const normalizarUrl = (ip) => {
    if (!ip) return "";
    const limpio = ip.trim();
    return /^https?:\/\//i.test(limpio) ? limpio : `http://${limpio}`;
};

const construirStreamUrl = (ip) => {
    const url = normalizarUrl(ip).replace(/\/+$/, "");
    return url.endsWith("/video") ? url : `${url}/video`;
};

const esIpValida = (valor) => {
    if (!valor) return false;
    try {
        const host = new URL(normalizarUrl(valor)).hostname;
        const ipv4 = /^(25[0-5]|2[0-4]\d|1?\d?\d)(\.(25[0-5]|2[0-4]\d|1?\d?\d)){3}$/;
        const dominio = /^([a-z0-9-]+\.)+[a-z]{2,}$/i;
        if (/^[\d.]+$/.test(host)) return ipv4.test(host);
        return host === "localhost" || dominio.test(host);
    } catch {
        return false;
    }
};

const mensajeError = (err, fallback) =>
    err?.response?.data?.detail || err?.message || fallback;

function sensorOffline(u) {
    if (!u) return false;
    if (u.esp32_activo === false) return true;
    const seg = u.segundos_desde_ultimo_envio;
    return typeof seg === "number" && seg > UMBRAL_OFFLINE_SEG;
}

function residenciaSinDatos(u) {
    const camaras = u?.camaras || [];
    const camarasOff = camaras.length === 0 || camaras.every(c => !c.activa);
    return sensorOffline(u) && camarasOff;
}

const nivelVisible = (u) => (residenciaSinDatos(u) ? "SIN_DATOS" : (u?.nivel || "LOW"));

function LocalCameraStream({ facingMode = "user", paused }) {
    const videoRef = useRef(null);
    const streamRef = useRef(null);

    useEffect(() => {
        navigator.mediaDevices
            .getUserMedia({ video: { facingMode } })
            .then(stream => {
                streamRef.current = stream;
                if (videoRef.current) videoRef.current.srcObject = stream;
            })
            .catch(err => console.error("Camera error:", err));
        return () => { if (streamRef.current) streamRef.current.getTracks().forEach(t => t.stop()); };
    }, [facingMode]);

    useEffect(() => {
        if (!streamRef.current) return;
        streamRef.current.getTracks().forEach(t => { t.enabled = !paused; });
    }, [paused]);

    return (
        <video ref={videoRef} autoPlay muted playsInline
            style={{
                width: "100%", height: "100%", objectFit: "cover",
                filter: paused ? "brightness(0.15)" : "none", transition: "filter 0.3s"
            }} />
    );
}

const ETIQUETA_NIVEL = {
    CRITICAL: "Crítico",
    HIGH: "Alto",
    MEDIUM: "Medio",
    LOW: "Bajo",
    SAFE: "Seguro",
    SIN_DATOS: "Sin datos",
};

const etiquetaNivel = (n) => ETIQUETA_NIVEL[n] || n;

function CameraCard({ cam, onEdit, onTogglePause, paused, onViewStream, riskData, oculto }) {
    const hasDetections = cam.detections?.length > 0;
    const maxConf = hasDetections ? Math.max(...cam.detections.map(d => d.conf)) : 0;
    const isAlert = hasDetections && maxConf > 50;
    const estaOffline = cam.status === "offline";
    const verificando = !!cam.verificando && !estaOffline;

    const nivelColor = (nivel) => {
        if (nivel === "CRITICAL") return "#ff0404";
        if (nivel === "HIGH") return "#f97316";
        if (nivel === "MEDIUM") return "#eab308";
        return "#12dd1c";
    };

    return (
        <div style={{
            background: "#0b0f19",
            border: `4px solid ${isAlert ? "#88183462" : "#1e293b05"}`,
            borderRadius: 11,
            overflow: "hidden",
            display: "flex",
            flexDirection: "column",
            fontFamily: "Inter, sans-serif",
            color: "#f1f5f9"
        }}>
            <div style={{
                padding: "14px 18px",
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                borderBottom: "1px solid #141b27",
                background: "rgba(28, 34, 49, 0.86)"
            }}>
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <span style={{
                        fontSize: 11, fontWeight: 600, padding: "3px 12px", borderRadius: 99,
                        background: verificando ? "rgba(37, 34, 65, 0.64)"
                            : cam.status === "online" ? "rgba(37, 34, 65, 0.64)" : "rgba(29, 9, 9, 0.15)",
                        color: verificando ? "#f8edc0"
                            : cam.status === "online" ? "#d5f0dd" : "#f1dede",
                        border: `1px solid ${verificando ? "rgba(234, 178, 8, 0.7)"
                            : cam.status === "online" ? "rgba(10, 194, 34, 0.82)" : "rgba(239,68,68,0.3)"}`,
                        display: "flex", alignItems: "center", gap: 6
                    }}>
                        <span style={{
                            width: 7, height: 7, borderRadius: "50%",
                            background: verificando ? "#eab308"
                                : cam.status === "online" ? "#00ff40" : "#ef4444",
                            boxShadow: !verificando && cam.status === "online" ? "0 0 6px rgba(23, 255, 2, 0.38)" : "none"
                        }} />
                        {verificando ? "Verificando" : cam.status === "online" ? "En vivo" : "Offline"}
                    </span>
                </div>

                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    {cam.isLocal && cam.status === "online" && (
                        <button
                            onClick={(e) => { e.stopPropagation(); onTogglePause(cam.id); }}
                            title={paused ? "Reanudar" : "Detener"}
                            style={{
                                background: "rgba(255,255,255,0.05)", border: "1px solid #1e293b",
                                color: "#94a3b8", width: 28, height: 28, borderRadius: 99,
                                display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer"
                            }}
                        >
                            {paused ? <BiPlay size={14} /> : <BiStop size={14} />}
                        </button>
                    )}

                    <button
                        onClick={(e) => { e.stopPropagation(); onEdit(cam); }}
                        title="Editar cámara"
                        style={{
                            background: "rgba(255,255,255,0.05)", border: "1px solid #1e293b",
                            color: "#94a3b8", width: 30, height: 30, borderRadius: 99,
                            display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer",
                            transition: "color 0.2s, border-color 0.2s"
                        }}
                        onMouseEnter={e => { e.currentTarget.style.color = "#a855f7"; e.currentTarget.style.borderColor = "#a855f7"; }}
                        onMouseLeave={e => { e.currentTarget.style.color = "#94a3b8"; e.currentTarget.style.borderColor = "#1e293b"; }}
                    >
                        <FiEdit2 size={13} />
                    </button>
                </div>
            </div>

            <div style={{ position: "relative", width: "100%", aspectRatio: "16/9", background: "#020617", overflow: "hidden" }}>
                {estaOffline ? (
                    <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 8, color: COLOR_SIN_DATO }}>
                        <BiWifiOff size={32} opacity={0.6} />
                        <span style={{ fontSize: 13, fontWeight: 500 }}>Sin señal</span>
                    </div>
                ) : cam.isLocal ? (
                    <>
                        <LocalCameraStream facingMode={cam.facingMode || "user"} paused={paused} />
                        {paused && (
                            <div style={{ position: "absolute", inset: "0", background: "rgba(2,6,23,0.85)", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 6, color: "#94a3b8" }}>
                                <BiStop size={28} />
                                <span style={{ fontSize: 12, fontWeight: 600 }}>Detenido</span>
                            </div>
                        )}
                    </>
                ) : oculto ? (
                    // El modal está mostrando esta cámara: no pedimos snapshots para no saturarla
                    <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 8, color: "#94a3b8" }}>
                        <BiSolidWebcam size={30} opacity={0.6} />
                        <span style={{ fontSize: 12, fontWeight: 600 }}>Viendo en vivo</span>
                    </div>
                ) : (
                    <>
                        <CameraImage
                            src={cam.snapshotUrl}
                            style={{
                                width: "100%", height: "100%", objectFit: "cover", position: "absolute", top: 0, left: 0,
                                filter: cam.filtroTermico
                                    ? "hue-rotate(200deg) saturate(3) contrast(1.4) brightness(0.85)"
                                    : "none"
                            }}
                        />

                        {verificando && (
                            <div style={{
                                position: "absolute", inset: 0, background: "#020617",
                                display: "flex", flexDirection: "column",
                                alignItems: "center", justifyContent: "center", gap: 10,
                                color: "#94a3b8", zIndex: 2,
                            }}>
                                <div className="cam-spinner" />
                                <span style={{ fontSize: 12, fontWeight: 600 }}>Verificando conexión...</span>
                            </div>
                        )}

                        {hasDetections && cam.detections.slice(0, 1).map((d, i) => (
                            <div key={i} style={{
                                position: "absolute", border: `2px solid ${d.color}`, borderRadius: 4,
                                top: "20%", left: "15%", width: "55%", height: "55%",
                                pointerEvents: "none"
                            }}>
                                <span style={{
                                    position: "absolute", top: -22, left: 0, fontSize: 11, fontWeight: 700,
                                    color: "#fff", background: d.color, padding: "2px 6px", borderRadius: 3, fontFamily: "monospace"
                                }}>
                                    {d.label} {d.conf}%
                                </span>
                            </div>
                        ))}
                    </>
                )}

                {!estaOffline && <div className="cam-scanline" />}

                {!estaOffline && riskData && riskData.nivel !== "LOW" && riskData.nivel !== "SAFE" && (
                    <div style={{
                        position: "absolute", top: 12, right: 12, background: nivelColor(riskData.nivel),
                        color: "#fff", padding: "4px 10px", borderRadius: 6, fontSize: 11, fontWeight: 700,
                        fontFamily: "monospace", boxShadow: "0 4px 12px rgba(0,0,0,0.3)"
                    }}>
                        {riskData.nivel}
                    </div>
                )}
            </div>

            <div style={{ padding: "16px 18px", display: "flex", flexDirection: "column", gap: 14, background: "#131929" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <span style={{ fontSize: 15, fontWeight: 700, color: "#fff", letterSpacing: "0.02em" }}>
                        {cam.name}
                    </span>
                    {cam.ubicacion && (
                        <span style={{ fontSize: 12, color: "#94a3b8", fontWeight: 500 }}>
                            {cam.ubicacion}
                        </span>
                    )}
                </div>

                <button
                    disabled={estaOffline}
                    title={estaOffline ? "La cámara está offline" : "Ver en vivo"}
                    onClick={(e) => {
                        e.stopPropagation();
                        if (estaOffline) return;
                        onViewStream(cam);
                    }}
                    style={{
                        width: "100%", padding: "11px 0",
                        background: estaOffline ? "#1e293b" : "#9436f1",
                        border: "none", borderRadius: 10,
                        color: estaOffline ? "#64748b" : "#fff",
                        fontSize: 13, fontWeight: 600,
                        cursor: estaOffline ? "not-allowed" : "pointer",
                        display: "flex", alignItems: "center", justifyContent: "center", gap: 8,
                        transition: "background 0.2s",
                    }}
                    onMouseEnter={e => { if (!estaOffline) e.currentTarget.style.background = "#7c2ae8"; }}
                    onMouseLeave={e => { if (!estaOffline) e.currentTarget.style.background = "#9436f1"; }}
                >
                    {estaOffline ? <BiWifiOff size={16} /> : <RiFullscreenExitFill size={16} />}
                    {estaOffline ? "Sin señal" : "Ver en vivo"}
                </button>
            </div>
        </div>
    );
}

function StreamModal({ cam, onClose, paused, onTogglePause, riskData, showBoxes, onToggleBoxes, frameDims }) {
    const [isFullscreen, setIsFullscreen] = useState(false);
    const [reintento, setReintento] = useState(0);
    const videoContainerRef = useRef(null);
    const timerReintento = useRef(null);

    // Limpia el reintento pendiente al cerrar el modal
    useEffect(() => () => clearTimeout(timerReintento.current), []);

    const handleErrorStream = () => {
        clearTimeout(timerReintento.current);
        timerReintento.current = setTimeout(() => setReintento(n => n + 1), 2000);
    };

    const toggleFullscreen = () => {
        if (!document.fullscreenElement) {
            videoContainerRef.current?.requestFullscreen?.();
            setIsFullscreen(true);
        } else {
            document.exitFullscreen?.();
            setIsFullscreen(false);
        }
    };

    return (
        <div style={{
            position: "fixed", inset: 0, zIndex: 99999,
            display: "flex", alignItems: "center", justifyContent: "center",
            background: "rgba(0, 0, 0, 0.77)", backdropFilter: "blur(4px)",
            fontFamily: "Inter, sans-serif",
        }} onClick={onClose}>
            <div style={{
                width: "90%", maxWidth: 850, background: "#0b0f19", border: "1px solid #1e293b",
                borderRadius: 14, boxShadow: "0 20px 50px rgba(0,0,0,0.5)",
                color: "#f1f5f9", display: "flex", flexDirection: "column",
                overflow: "hidden", animation: "fadeIn 0.2s ease-out"
            }} onClick={e => e.stopPropagation()}>

                <div style={{
                    padding: "14px 20px",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    borderBottom: "1px solid #141b27",
                    background: "rgba(28, 34, 49, 0.86)"
                }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                        <span style={{
                            fontSize: 11, fontWeight: 600, padding: "3px 12px", borderRadius: 99,
                            background: cam.status === "online" ? "rgba(37, 34, 65, 0.64)" : "rgba(29, 9, 9, 0.15)",
                            color: cam.status === "online" ? "#d5f0dd" : "#f1dede",
                            border: `1px solid ${cam.status === "online" ? "rgba(10, 194, 34, 0.82)" : "rgba(239,68,68,0.3)"}`,
                            display: "flex", alignItems: "center", gap: 6
                        }}>
                            <span style={{
                                width: 7, height: 7, borderRadius: "50%",
                                background: cam.status === "online" ? "#00ff40" : "#ef4444",
                                boxShadow: cam.status === "online" ? "0 0 6px rgba(23, 255, 2, 0.38)" : "none"
                            }} />
                            {cam.status === "online" ? "En vivo" : "Offline"}
                        </span>
                    </div>

                    <div style={{ display: "flex", gap: 16, alignItems: "center" }}>
                        <label style={{
                            display: "flex", alignItems: "center", gap: 6,
                            cursor: "pointer", fontSize: 12, fontWeight: 600,
                            color: showBoxes ? "#c084fc" : "#94a3b8",
                        }}>
                            <input
                                type="checkbox"
                                checked={showBoxes}
                                onChange={onToggleBoxes}
                                style={{ accentColor: "#9436f1", width: 14, height: 14, cursor: "pointer" }}
                            />
                            Boxes IA
                        </label>

                        {cam.isLocal && cam.status === "online" && (
                            <button onClick={() => onTogglePause(cam.id)} style={{
                                background: "rgba(255,255,255,0.05)", border: "1px solid #1e293b",
                                color: "#d8e3f3", fontSize: 12, fontWeight: 600, cursor: "pointer",
                                padding: "5px 12px", borderRadius: 8,
                                display: "flex", alignItems: "center", gap: 5
                            }}>
                                {paused ? <><BiPlay size={14} /> Reanudar</> : <><BiStop size={14} /> Pausar</>}
                            </button>
                        )}

                        <button onClick={onClose} style={{
                            background: "rgba(255,255,255,0.05)", border: "1px solid #1e293b",
                            color: "#94a3b8", width: 32, height: 32, borderRadius: 99,
                            display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer",
                            fontSize: 16, transition: "color 0.2s"
                        }}
                            onMouseEnter={e => e.currentTarget.style.color = "#fff"}
                            onMouseLeave={e => e.currentTarget.style.color = "#94a3b8"}
                        >✕</button>
                    </div>
                </div>

                <div ref={videoContainerRef} style={{ position: "relative", width: "100%", aspectRatio: "16/9", background: "#020617", overflow: "hidden" }}>
                    {cam.isLocal ? (
                        <>
                            <LocalCameraStream facingMode={cam.facingMode || "user"} paused={paused} />
                            {paused && (
                                <div style={{ position: "absolute", inset: 0, background: "rgba(2,6,23,0.85)", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 8, color: "#94a3b8" }}>
                                    <BiStop size={36} />
                                    <span style={{ fontSize: 14, fontWeight: 600 }}>Stream detenido</span>
                                </div>
                            )}
                        </>
                    ) : (
                        <img
                            key={reintento}
                            src={cam.videoUrl}
                            onError={handleErrorStream}
                            alt="stream en vivo"
                            style={{
                                display: "block", width: "100%", height: "100%", objectFit: "cover",
                                position: "absolute", top: 0, left: 0,
                                filter: cam.filtroTermico
                                    ? "hue-rotate(270deg) saturate(4) contrast(1.5) brightness(0.9)"
                                    : "none"
                            }}
                        />
                    )}
                    {showBoxes && cam.status === "online" && cam.detections?.map((d, i) => {
                        const [x1, y1, x2, y2] = d.box || [0, 0, 0, 0];
                        const frameW = frameDims?.w || 1920;
                        const frameH = frameDims?.h || 1080;

                        return (
                            <div key={i} style={{
                                position: "absolute",
                                border: `2px solid ${d.color}`,
                                borderRadius: 4,
                                left: `${(x1 / frameW) * 100}%`,
                                top: `${(y1 / frameH) * 100}%`,
                                width: `${((x2 - x1) / frameW) * 100}%`,
                                height: `${((y2 - y1) / frameH) * 100}%`,
                                pointerEvents: "none",
                            }}>
                                <span style={{
                                    position: "absolute", top: -22, left: 0,
                                    fontSize: 11, fontWeight: 700, color: "#fff",
                                    background: d.color, padding: "2px 7px",
                                    borderRadius: 3, fontFamily: "monospace", whiteSpace: "nowrap"
                                }}>
                                    {d.label} {d.conf}%
                                </span>
                            </div>
                        );
                    })}

                    {cam.status === "online" && riskData && riskData.nivel !== "LOW" && (
                        <div style={{
                            position: "absolute", top: 12, right: 12,
                            background: (riskData.nivel === "CRITICAL" ? "#ef4444" : "#f97316"),
                            color: "#fff", padding: "5px 12px", borderRadius: 6,
                            fontSize: 12, fontWeight: 700, fontFamily: "monospace",
                            boxShadow: "0 4px 12px rgba(0,0,0,0.3)"
                        }}>
                            {riskData.nivel}
                        </div>
                    )}

                    <button
                        onClick={toggleFullscreen}
                        title={isFullscreen ? "Salir de pantalla completa" : "Pantalla completa"}
                        style={{
                            position: "absolute", bottom: 12, right: 12, zIndex: 10,
                            background: "rgba(44, 55, 82, 0.75)", border: "1px solid rgba(255, 255, 255, 0)",
                            color: "#fff", width: 36, height: 36, borderRadius: 99,
                            display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer",
                            backdropFilter: "blur(4px)", transition: "background 0.2s"
                        }}
                        onMouseEnter={e => e.currentTarget.style.background = "rgba(148, 54, 241, 0.85)"}
                        onMouseLeave={e => e.currentTarget.style.background = "rgba(15, 23, 42, 0.75)"}
                    >
                        {isFullscreen ? <MdFullscreenExit size={20} /> : <MdFullscreen size={20} />}
                    </button>

                    <div className="cam-scanline" />
                </div>

                <div style={{
                    padding: "16px 20px", background: "#131929",
                    display: "flex", justifyContent: "space-between", alignItems: "center",
                    borderTop: "1px solid #1e293b", fontSize: 13, color: "#94a3b8"
                }}>
                    <div style={{ display: "flex", flexDirection: "column", gap: 2 }}>
                        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                            <span style={{ fontSize: 16, fontWeight: 700, color: "#fff" }}>{cam.name}</span>
                            {cam.ubicacion && <span style={{ fontSize: 13, color: "#94a3b8" }}>· {cam.ubicacion}</span>}
                        </div>
                        <div style={{ display: "flex", gap: 14, fontSize: 12, marginTop: 4 }}>
                            <span>Tipo: <strong style={{ color: "#8390a1" }}>{cam.type}</strong></span>
                        </div>
                    </div>

                    <button
                        onClick={onClose}
                        style={{
                            padding: "10px 24px", background: "#9436f1", border: "none",
                            borderRadius: 99, color: "#fff", fontSize: 13, fontWeight: 600, cursor: "pointer",
                            transition: "background 0.2s", boxShadow: "0 4px 15px rgba(148,54,241,0.3)"
                        }}
                        onMouseEnter={e => e.currentTarget.style.background = "#7c2ae8"}
                        onMouseLeave={e => e.currentTarget.style.background = "#9436f1"}
                    >
                        Cerrar
                    </button>
                </div>
            </div>
        </div>
    );
}

const ROLE_META = {
    adminlocal: { label: "Admin Local", icon: adminLocalBannerIcon },
    superadmin: { label: "Super Admin", icon: adminGlobalBannerIcon },
};

const FILTROS_LIVE_VACIOS = { texto: "", lugar: "", depto: "", estado: "", nivel: "" };
const FILTROS_HIST_VACIOS = { texto: "", lugar: "", depto: "", tipo: "", estado: "" };

const norm = (s) => (s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

const lugarDe = (r) =>
    r?.nombre_lugar && r.nombre_lugar !== r.location_id ? r.nombre_lugar : (r?.location_id || "");

const deptoDe = (r) => {
    if (r?.departamento != null && r.departamento !== "") return String(r.departamento);
    const m = (r?.location_id || "").match(/DPTO[-_]?(\w+)$/i);
    return m ? m[1] : null;
};

const getDpto = (location_id) => location_id?.split("-").at(-1) ?? location_id;

const formatoOracion = (txt) =>
    txt ? txt.trim().charAt(0).toUpperCase() + txt.trim().slice(1).toLowerCase() : "";

function MonitorBanner({ role, titulo, subtitulo, stats }) {
    const meta = ROLE_META[role] || ROLE_META.superadmin;
    return (
        <div className="mn-banner">
            <div className="mn-banner-bg" style={{ backgroundImage: `url(${meta.icon})` }} />
            <div className="mn-banner-overlay" />

            <div className="mn-banner-main">
                <div className="mn-banner-avatar">
                    <img src={meta.icon} alt="Monitoreo" />
                </div>
                <div>
                    <h2 className="mn-banner-title">{titulo}</h2>
                    <p className="mn-banner-sub">{subtitulo}</p>
                    <span className="mn-banner-badge">{meta.label}</span>
                </div>
            </div>

            <div className="mn-banner-stats">
                {stats.map((s, i) => (
                    <div key={s.label} style={{ display: "flex", alignItems: "center" }}>
                        <div className="mn-banner-stat">
                            <span className="mn-banner-num" style={{ color: s.color }}>{s.valor}</span>
                            <p className="mn-banner-lbl">{s.label}</p>
                        </div>
                        {i < stats.length - 1 && <div className="mn-banner-sep" />}
                    </div>
                ))}
            </div>
        </div>
    );
}

function Paginador({ page, pages, total, rowsPerPage, onPageChange, onRowsPerPageChange, opciones = [10, 20, 30, 40] }) {
    return (
        <div className="mn-table-footer">
            <div className="mn-footer-left">
                <span>Mostrar:</span>
                <select value={rowsPerPage} onChange={e => onRowsPerPageChange(Number(e.target.value))}>
                    {opciones.map(n => <option key={n} value={n}>{n}</option>)}
                </select>
                <span>registros por página · {total} registro{total !== 1 ? "s" : ""}</span>
            </div>
            <div className="mn-pagination">
                <button disabled={page <= 1} onClick={() => onPageChange(Math.max(1, page - 1))}>Anterior</button>
                <span>Página {page} de {pages}</span>
                <button disabled={page >= pages} onClick={() => onPageChange(Math.min(pages, page + 1))}>Siguiente</button>
            </div>
        </div>
    );
}

function Cargando({ texto }) {
    return (
        <div className="mn-spinner-wrap">
            <div className="mn-spinner" />
            {texto && <span>{texto}</span>}
        </div>
    );
}

function EmptyRow({ colSpan, text = "Sin resultados" }) {
    return <tr className="mn-tabla-empty"><td colSpan={colSpan}>{text}</td></tr>;
}

function StreamPanel({ row, role, onClose }) {
    const [descargandoIMG, setDescargandoIMG] = useState(false);
    const [descargandoMP4, setDescargandoMP4] = useState(false);
    const puedeVer = ["CRITICAL", "HIGH"].includes(row.nivel) || role === "superadmin" || role === "adminlocal";
    const res = row.residencia || {};

    const handleDescargarImagen = () => {
        if (!row.frame_b64) return;
        setDescargandoIMG(true);
        try {
            const link = document.createElement("a");
            link.href = `data:image/jpeg;base64,${row.frame_b64}`;
            link.download = `evidencia_${row.location_id}_${Date.now()}.jpg`;
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
        } finally {
            setDescargandoIMG(false);
        }
    };

    const handleDescargarMP4 = async () => {
        setDescargandoMP4(true);
        try {
            const res = await descargarVideoEvidencia(row.location_id);
            const blob = new Blob([res.data], { type: "video/mp4" });
            const url = URL.createObjectURL(blob);
            const a = document.createElement("a"); a.href = url;
            a.download = `video_${row.location_id}_${Date.now()}.mp4`;
            a.click(); URL.revokeObjectURL(url);
        } catch (err) {
            console.error("Sin video disponible:", err);
        } finally {
            setDescargandoMP4(false);
        }
    };

    return (
        <>
            <div className="mn-evidence-head">
                <div>
                    <strong>{row.nombre_camara}</strong>
                    <small>{res.nombre || "Residencia sin nombre"}</small>
                </div>
                <button className="mn-icon-btn" onClick={onClose} title="Cerrar">✕</button>
            </div>

            <div className="mn-viewport">
                {puedeVer && row.tiene_video && row.video_id ? (
                    <video
                        key={row.video_id}
                        controls
                        autoPlay
                        loop
                        src={`${import.meta.env.VITE_API_URL}/monitoreo/evidencia/video/stream/by-id/${row.video_id}?token=${localStorage.getItem("access_token")}`}
                    />
                ) : puedeVer && row.frame_b64 ? (
                    <img src={`data:image/jpeg;base64,${row.frame_b64}`} alt="Evidencia IA" />
                ) : (
                    <div className="mn-viewport-msg">Stream de video no disponible para este registro</div>
                )}
            </div>

            <div className="mn-evidence-grid">
                <div><span>Residente</span><strong>{row.residente || "—"}</strong></div>
                <div><span>Residencia</span><strong>{res.nombre || "—"}</strong></div>

                {res.departamento && (
                    <div><span>Departamento</span><strong>{res.departamento}</strong></div>
                )}
                <div><span>Dirección</span><strong>{res.direccion || "—"}</strong></div>

                <div><span>Referencia</span><strong>{res.referencia || "—"}</strong></div>
                <div><span>Ubicación de la cámara</span><strong>{row.ubicacion_camara || "No registrada"}</strong></div>

                <div><span>Cámara</span><strong>{row.nombre_camara || "—"}</strong></div>
                <div><span>Tipo de cámara</span><strong>{row.tipo_camara}</strong></div>

                <div>
                    <span>Fecha / Hora</span>
                    <strong >{row.fecha ? `${row.fecha} · ` : ""}{row.hora || "—"}</strong>
                </div>
                <div><span>Confianza IA</span><strong style={{ color: "#38bdf8" }}>{row.confianza}%</strong></div>
            </div>

            <div className="mn-evidence-actions">
                {row.frame_b64 && (
                    <button className="mn-btn-ghost" onClick={handleDescargarImagen} disabled={descargandoIMG}>
                        <MdDownload /> {descargandoIMG ? "Guardando..." : "Foto"}
                    </button>
                )}
                <button className="mn-btn-primary" onClick={handleDescargarMP4} disabled={descargandoMP4 || !row.tiene_video}>
                    <MdDownload /> {descargandoMP4 ? "Descargando..." : "Video MP4"}
                </button>
            </div>
        </>
    );
}

function LiveFrameModal({ residente, onClose }) {
    const canView = ["HIGH", "CRITICAL"].includes(residente.nivel);

    return (
        <div className="mn-modal-overlay" onClick={onClose}>
            <div className="mn-modal" onClick={e => e.stopPropagation()}>
                <div className="mn-modal-head">
                    <div>
                        <span>{residente.residente}</span>
                        <span  style={{ marginLeft: 10 }}>{residente.location_id}</span>
                    </div>
                    <div className="mn-head-actions">
                        <span className={`mn-badge ${residente.nivel}`}>{residente.nivel}</span>
                        <button className="mn-icon-btn" onClick={onClose} title="Cerrar">✕</button>
                    </div>
                </div>

                <div style={{ position: "relative", background: "#000" }}>
                    {canView && residente.frame_b64 ? (
                        <>
                            <img
                                src={`data:image/jpeg;base64,${residente.frame_b64}`}
                                alt="frame evidencia"
                                style={{ width: "100%", display: "block", maxHeight: "60vh", objectFit: "contain" }}
                            />
                            <div className="mn-live-tag"><i /> ÚLTIMO FRAME GUARDADO</div>
                        </>
                    ) : canView ? (
                        <div className="mn-modal-note">
                            <BiWifiOff size={32} />
                            <p>No hay frame guardado aún para este evento.</p>
                        </div>
                    ) : (
                        <div className="mn-modal-note">
                            <BiLock size={32} />
                            <p>
                                Vista restringida por política de privacidad.<br />
                                Solo disponible en alertas <strong style={{ color: "#f97316" }}>HIGH</strong> y{" "}
                                <strong style={{ color: "#ef4444" }}>CRITICAL</strong>.
                            </p>
                        </div>
                    )}
                </div>

                <div className="mn-modal-foot">
                    <div>
                        {residente.fuego > 0 && (
                            <span className="mn-badge off"><RiFireFill /> Fuego detectado · {residente.confianza}%</span>
                        )}
                        {residente.humo > 0 && (
                            <span className="mn-badge smoke"><TbWind /> Humo detectado · {residente.confianza}%</span>
                        )}
                    </div>
                    <span>Score: {residente.score}</span>
                </div>
            </div>
        </div>
    );
}

function FilaCamara({ residente, cam, onVerEnVivo }) {
    const nivel = nivelVisible(residente);
    const canView = ["HIGH", "CRITICAL"].includes(nivel);

    return (
        <tr key={cam.id}>
            <td>
                <div className="mn-cam-cell">
                    <div className="mn-thumb">
                        {canView && residente.frame_b64 ? (
                            <img src={`data:image/jpeg;base64,${residente.frame_b64}`} alt="" />
                        ) : cam.url_stream ? (
                            <>
                                <CameraImage
                                    src={cam.snapshot_url}
                                    style={{ width: "100%", height: "100%", objectFit: "cover", filter: "blur(3px) brightness(0.35)", position: "absolute", inset: 0 }}
                                    fallbackText=""
                                />
                                <BiLock size={14} color="#94a3b8" style={{ position: "relative", zIndex: 1 }} />
                            </>
                        ) : (
                            <BiSolidWebcam size={18} color="#475569" />
                        )}
                    </div>
                    <div>
                        <p className="mn-cell-main">{cam.nombre}</p>
                        {cam.ubicacion && cam.ubicacion !== "—" && <p className="mn-cell-sub">{cam.ubicacion}</p>}
                    </div>
                </div>
            </td>

            <td>
                <p className="mn-cell-main">{residente.residente}</p>
                <p className="mn-cell-sub">
                    {[
                        residente.nombre_lugar && residente.nombre_lugar !== residente.location_id
                            ? residente.nombre_lugar
                            : null,
                        residente.direccion,
                    ].filter(Boolean).join(" · ") || "Sin datos de residencia"}
                </p>
            </td>

            <td><span className={`mn-badge ${cam.tipo === "RGB" ? "rgb" : "thermal"}`}>{cam.tipo}</span></td>

            <td>
                <span className={`mn-badge ${cam.activa ? "ok" : "off"}`}>
                    {cam.activa ? "Online" : "Offline"}
                </span>
            </td>

            <td>
                {nivel === "SIN_DATOS" ? (
                    <span className="mn-badge" style={ESTILO_BADGE_SIN_DATOS}>{etiquetaNivel(nivel)}</span>
                ) : (
                    <span className={`mn-badge ${nivel}`}>{etiquetaNivel(nivel)}</span>
                )}
            </td>

            <td className="mn-muted">{cam.activa ? "En línea" : cam.ultima_conexion || "Sin conexión previa"}</td>

            <td>
                <button
                    className="mn-link-btn"
                    disabled={!canView}
                    title={canView ? "Ver último frame" : "Solo disponible en HIGH/CRITICAL"}
                    onClick={() => canView && onVerEnVivo(residente)}
                >
                    {canView ? <BiPlay size={13} /> : <BiLock size={13} />}
                    {canView ? "Ver stream" : "Privado"}
                </button>
            </td>
        </tr>
    );
}

function HistorialDetecciones() {
    const role = getRole();
    const isAdminLocal = role === "adminlocal";
    const nombre = localStorage.getItem("userName") || "Administrador";
    const [residentes, setResidentes] = useState([]);
    const [loadingLive, setLoadingLive] = useState(true);
    const [modalData, setModalData] = useState(null);
    const [historial, setHistorial] = useState([]);
    const [loadingHist, setLoadingHist] = useState(true);
    const [streamRow, setStreamRow] = useState(null);
    const [page, setPage] = useState(1);
    const [rowsPerPage, setRowsPerPage] = useState(10);
    const [vistaActiva, setVistaActiva] = useState("monitor");
    const [showExportMenu, setShowExportMenu] = useState(false);
    const [aviso, setAviso] = useState(null);
    const [filtrosLive, setFiltrosLive] = useState(FILTROS_LIVE_VACIOS);
    const [pageLive, setPageLive] = useState(1);
    const [rowsLive, setRowsLive] = useState(10);
    const [filtrosHist, setFiltrosHist] = useState(FILTROS_HIST_VACIOS);

    const cargarLive = async () => {
        if (document.hidden || servidorCaido()) return;
        try {
            const res = await obtenerMonitorLive();
            setResidentes(res.data || []);
        } catch (err) {
            console.error("Error monitor live:", err);
        } finally {
            setLoadingLive(false);
        }
    };

    useEffect(() => {
        cargarLive();
        const interval = setInterval(cargarLive, 5000);
        return () => clearInterval(interval);
    }, []);

    const cargar = async () => {
        setLoadingHist(true);
        try {
            const ids = filtrosHist.lugar
                ? residentes.filter(r => lugarDe(r) === filtrosHist.lugar).map(r => r.location_id).join(",")
                : "";
            const res = await obtenerHistorial(ids ? { location_ids: ids } : {});
            const arr = Array.isArray(res.data) ? res.data : (res.data.data ?? []);
            setHistorial(arr.filter(d => (d.fuego > 0 || d.humo > 0)));
        } catch (err) {
            console.error("Error historial:", err);
        } finally {
            setLoadingHist(false);
        }
    };

    useEffect(() => { cargar(); }, [filtrosHist.lugar, residentes.length]);

    useEffect(() => { cargar(); }, []);

    const estadoCamaras = new Map();
    const residenciaConCamaraActiva = new Map();
    residentes.forEach(r => {
        const lista = r.camaras || [];
        lista.forEach(c => estadoCamaras.set(String(c.id), !!c.activa));
        residenciaConCamaraActiva.set(r.location_id, lista.some(c => c.activa));
    });

    const idCamaraValido = (d) => {
        const id = String(d.camera_id ?? "").trim();
        return id && id !== "—" ? id : "";
    };

    const camaraEnLinea = (d) => {
        const id = idCamaraValido(d);
        if (id) return estadoCamaras.get(id) === true;
        return residenciaConCamaraActiva.get(d.location_id) === true;
    };

    const residenteDe = (d) => {
        if (d.residente && d.residente !== "—") return d.residente;
        const r = residentes.find(x => x.location_id === d.location_id);
        return r?.residente || "—";
    };

    const sinValor = (v) => !v || v === "—";

    const camaraDe = (d) => {
        const id = idCamaraValido(d);
        const r = residentes.find(x => x.location_id === d.location_id);
        const c = id
            ? r?.camaras?.find(x => String(x.id) === id)
            : r?.camaras?.[0];

        const nombre = (!d.nombre_camara || d.nombre_camara === "Cámara eliminada")
            ? (c?.nombre || d.nombre_camara || "Cámara eliminada")
            : d.nombre_camara;

        const ubicacion = !sinValor(d.ubicacion_camara)
            ? d.ubicacion_camara
            : !sinValor(c?.ubicacion)
                ? c.ubicacion
                : "";

        return { nombre, ubicacion };
    };

    const historialEnriquecido = historial.map(d => {
        const cam = camaraDe(d);
        const r = residentes.find(x => x.location_id === d.location_id);
        const nombreLugar = r?.nombre_lugar && r.nombre_lugar !== r.location_id ? r.nombre_lugar : "";
        const esDpto = r?.tipo === "departamento";

        return {
            ...d,
            residente: residenteDe(d),
            nombre_camara: cam.nombre,
            ubicacion_camara: cam.ubicacion,
            lugar_residencia: [nombreLugar, r?.direccion].filter(Boolean).join(" · "),
            residencia: {
                nombre: nombreLugar,
                direccion: r?.direccion || "",
                referencia: formatoOracion(r?.referencia),
                departamento: esDpto ? (r?.departamento || getDpto(d.location_id)) : "",
            },
        };
    });

    const setFiltroHist = (k, v) => {
        setFiltrosHist(f => ({ ...f, [k]: v, ...(k === "lugar" ? { depto: "" } : {}) }));
        setPage(1);
    };

    const rDe = (d) => residentes.find(x => x.location_id === d.location_id);

    const lugaresHist = [...new Set(residentes.map(lugarDe))]
        .sort((a, b) => a.localeCompare(b, "es"));

    const deptosHist = [...new Set(
        residentes
            .filter(r => isAdminLocal || lugarDe(r) === filtrosHist.lugar)
            .map(deptoDe)
            .filter(Boolean)
    )].sort((a, b) => a.localeCompare(b, "es", { numeric: true }));

    const filtrados = historialEnriquecido.filter(d => {
        const f = filtrosHist;
        const r = rDe(d) || { location_id: d.location_id };

        if (f.texto) {
            const pajar = norm(`${d.residente} ${d.nombre_camara} ${d.ubicacion_camara || ""}`);
            if (!pajar.includes(norm(f.texto))) return false;
        }
        if (f.lugar && lugarDe(r) !== f.lugar) return false;
        if (f.depto && deptoDe(r) !== f.depto) return false;
        if (f.tipo && d.tipo_camara !== f.tipo) return false;
        if (f.estado === "online" && !camaraEnLinea(d)) return false;
        if (f.estado === "offline" && camaraEnLinea(d)) return false;
        return true;
    });
    console.log("IDs en historial:", [...new Set(historialEnriquecido.map(d => d.location_id))]);
    console.log("Lugares en historial:", [...new Set(historialEnriquecido.map(d => lugarDe(rDe(d) || d)))]);
    const handleExportarExcel = (scope) => {
        let data;
        let sufijo;

        if (scope === "filtrado") {
            data = filtrados;
            sufijo = "_filtrado";
        } else if (scope === "edificio") {
            data = historialEnriquecido;
            sufijo = "_mi_edificio";
        } else {
            data = historialEnriquecido;
            sufijo = "_global_distrito";
        }

        if (!data.length) {
            setAviso("No hay detecciones para exportar con los filtros actuales.");
            return;
        }

        try {
            const headers = [
                isAdminLocal ? "Departamento" : "ID Residencia",
                "Residente", "Cámara", "Tipo", "Fuego", "Humo",
                "Confianza %", "Hora", "Estado actual",
            ];

            const filas = data.map(d => [
                isAdminLocal ? `Dpto. ${getDpto(d.location_id)}` : d.location_id,
                d.residente,
                d.nombre_camara,
                d.tipo_camara,
                d.fuego > 0 ? "Sí" : "No",
                d.humo > 0 ? "Sí" : "No",
                d.confianza,
                d.hora,
                camaraEnLinea(d) ? "En línea" : "Sin conexión",
            ]);

            const ws = XLSX.utils.aoa_to_sheet([headers, ...filas]);
            ws["!cols"] = [
                { wch: 18 }, { wch: 22 }, { wch: 18 }, { wch: 12 },
                { wch: 8 }, { wch: 8 }, { wch: 12 }, { wch: 20 }, { wch: 14 },
            ];

            const range = XLSX.utils.decode_range(ws["!ref"]);
            for (let col = range.s.c; col <= range.e.c; col++) {
                const ref = XLSX.utils.encode_cell({ r: 0, c: col });
                if (!ws[ref]) continue;
                ws[ref].s = {
                    font: { bold: true, color: { rgb: "FFFFFF" } },
                    fill: { fgColor: { rgb: "7C3AED" } },
                    alignment: { horizontal: "center", vertical: "center" },
                };
            }
            for (let row = 1; row <= range.e.r; row++) {
                for (let col = range.s.c; col <= range.e.c; col++) {
                    const ref = XLSX.utils.encode_cell({ r: row, c: col });
                    if (!ws[ref]) continue;
                    ws[ref].s = {
                        fill: { fgColor: { rgb: row % 2 === 0 ? "F3F0FF" : "FFFFFF" } },
                        alignment: { horizontal: col >= 4 && col <= 6 ? "center" : "left" },
                    };
                }
            }

            const wb = XLSX.utils.book_new();
            XLSX.utils.book_append_sheet(wb, ws, "Reporte");
            XLSX.writeFile(wb, `reporte_camaras${sufijo}_${new Date().toISOString().slice(0, 10)}.xlsx`);
        } catch (err) {
            console.error("Error exportando Excel:", err);
            setAviso("No se pudo generar el archivo Excel. Inténtalo de nuevo.");
        }
    };

    const calculatedTotalPages = Math.ceil(filtrados.length / rowsPerPage) || 1;
    const startIndex = (page - 1) * rowsPerPage;
    const paginatedData = filtrados.slice(startIndex, startIndex + rowsPerPage);

    const totalCamarasCount = residentes.reduce((acc, r) => acc + (r.camaras?.length || 0), 0);
    const camarasOnlineCount = residentes.reduce((acc, r) => acc + (r.camaras?.filter(c => c.activa).length || 0), 0);
    const camarasOfflineCount = totalCamarasCount - camarasOnlineCount;

    const setFiltroLive = (k, v) => {
        setFiltrosLive(f => ({ ...f, [k]: v, ...(k === "lugar" ? { depto: "" } : {}) }));
        setPageLive(1);
    };

    const lugaresLive = [...new Set(residentes.map(lugarDe))].sort((a, b) => a.localeCompare(b, "es"));

    const deptosLive = [...new Set(
        residentes
            .filter(r => isAdminLocal || lugarDe(r) === filtrosLive.lugar)
            .map(deptoDe)
            .filter(Boolean)
    )].sort((a, b) => a.localeCompare(b, "es", { numeric: true }));

    const filasLive = residentes
        .flatMap(r => (r.camaras || []).map(cam => ({ r, cam })))
        .filter(({ r, cam }) => {
            const f = filtrosLive;
            if (f.texto) {
                const pajar = norm(`${r.residente} ${cam.nombre} ${cam.ubicacion || ""}`);
                if (!pajar.includes(norm(f.texto))) return false;
            }
            if (f.lugar && lugarDe(r) !== f.lugar) return false;
            if (f.depto && deptoDe(r) !== f.depto) return false;
            if (f.estado === "online" && !cam.activa) return false;
            if (f.estado === "offline" && cam.activa) return false;
            if (f.nivel && nivelVisible(r) !== f.nivel) return false;
            return true;
        });

    const pagesLive = Math.ceil(filasLive.length / rowsLive) || 1;
    const pageLiveSegura = Math.min(pageLive, pagesLive);
    const filasLivePagina = filasLive.slice((pageLiveSegura - 1) * rowsLive, pageLiveSegura * rowsLive);

    return (
        <div className={`mn-page ${isAdminLocal ? "mn-local" : ""}`}>
            <MonitorBanner
                role={role}
                titulo={nombre}
                subtitulo="Monitoreo de cámaras y visión artificial"
                stats={[
                    { valor: `${camarasOnlineCount}/${totalCamarasCount}`, label: "Cámaras online", color: "#38bdf8" },
                    { valor: camarasOfflineCount, label: "Sin conexión", color: camarasOfflineCount > 0 ? "#f97316" : COLOR_SIN_DATO },
                    { valor: historial.length, label: "Detecciones", color: "#22c55e" },
                ]}
            />

            <div className="mn-tabs">
                <div className="mn-tabs-left">
                    <button className={`mn-tab ${vistaActiva === "monitor" ? "active" : ""}`} onClick={() => setVistaActiva("monitor")}>
                        Monitor en vivo
                    </button>
                    <button className={`mn-tab ${vistaActiva === "historial" ? "active" : ""}`} onClick={() => setVistaActiva("historial")}>
                        Historial de detecciones
                    </button>
                </div>

                {vistaActiva === "historial" && (
                    <div className="mn-tabs-actions">
                        <div style={{ position: "relative" }}>
                            <button className="mn-btn-ghost" onClick={() => setShowExportMenu(p => !p)}>
                                <RiFileExcel2Fill /> Exportar Excel ▾
                            </button>
                            {showExportMenu && (
                                <div className="mn-menu" style={{ position: "absolute", top: "calc(100% + 4px)", right: 0, zIndex: 50 }}>
                                    {isAdminLocal ? (
                                        <>
                                            <button onClick={() => { handleExportarExcel("edificio"); setShowExportMenu(false); }}>
                                                Reporte de mi edificio
                                            </button>
                                            <button onClick={() => { handleExportarExcel("filtrado"); setShowExportMenu(false); }}>
                                                Reporte según filtros actuales
                                            </button>
                                        </>
                                    ) : (
                                        <>
                                            <button onClick={() => { handleExportarExcel("global"); setShowExportMenu(false); }}>
                                                Reporte global (todos los edificios)
                                            </button>
                                            <button onClick={() => { handleExportarExcel("filtrado"); setShowExportMenu(false); }}>
                                                Reporte según filtros actuales
                                            </button>
                                        </>
                                    )}
                                </div>
                            )}
                        </div>
                        <button className="mn-btn-ghost" onClick={cargar}><RxUpdate size={13} /> Actualizar</button>
                    </div>
                )}
            </div>

            {vistaActiva === "monitor" && (
                loadingLive && residentes.length === 0 ? (
                    <Cargando />
                ) : (
                    <>
                        <div className="mn-filter-bar">
                            <div className="mn-field">
                                <label>Buscar</label>
                                <input className="mn-input" placeholder="Residente o cámara..."
                                    value={filtrosLive.texto}
                                    onChange={e => setFiltroLive("texto", e.target.value)} />
                            </div>

                            {!isAdminLocal && (
                                <div className="mn-field">
                                    <label>Residencia</label>
                                    <select className="mn-input" value={filtrosLive.lugar}
                                        onChange={e => setFiltroLive("lugar", e.target.value)}>
                                        <option value="">Todas</option>
                                        {lugaresLive.map(l => <option key={l} value={l}>{l}</option>)}
                                    </select>
                                </div>
                            )}

                            <div className="mn-field">
                                <label>Departamento</label>
                                <select className="mn-input" value={filtrosLive.depto}
                                    disabled={deptosLive.length === 0}
                                    onChange={e => setFiltroLive("depto", e.target.value)}>
                                    <option value="">
                                        {deptosLive.length > 0
                                            ? "Todos"
                                            : (isAdminLocal || filtrosLive.lugar ? "Sin departamentos" : "Elige una residencia")}
                                    </option>
                                    {deptosLive.map(n => <option key={n} value={n}>Dep. {n}</option>)}
                                </select>
                            </div>

                            <div className="mn-field">
                                <label>Estado</label>
                                <select className="mn-input" value={filtrosLive.estado}
                                    onChange={e => setFiltroLive("estado", e.target.value)}>
                                    <option value="">Todos</option>
                                    <option value="online">Online</option>
                                    <option value="offline">Offline</option>
                                </select>
                            </div>

                            <div className="mn-field">
                                <label>Nivel</label>
                                <select className="mn-input" value={filtrosLive.nivel}
                                    onChange={e => setFiltroLive("nivel", e.target.value)}>
                                    <option value="">Todos</option>
                                    <option value="CRITICAL">Crítico</option>
                                    <option value="HIGH">Alto</option>
                                    <option value="MEDIUM">Medio</option>
                                    <option value="LOW">Bajo</option>
                                    <option value="SIN_DATOS">Sin datos</option>
                                </select>
                            </div>

                            <button className="mn-btn-primary"
                                onClick={() => { setFiltrosLive(FILTROS_LIVE_VACIOS); setPageLive(1); }}>
                                Limpiar filtros
                            </button>
                        </div>

                        <div className="mn-tabla-card">
                            <div className="mn-tabla-wrap">
                                <table className="mn-tabla">
                                    <thead>
                                        <tr>
                                            {["Cámara", "Residente / Ubicación", "Tipo", "Estado", "Nivel", "Última conexión", "Acción"].map(h => <th key={h}>{h}</th>)}
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {filasLive.length === 0
                                            ? <EmptyRow colSpan={7} text={residentes.length === 0 ? "Sin cámaras registradas" : "Sin resultados con esos filtros"} />
                                            : filasLivePagina.map(({ r, cam }) => (
                                                <FilaCamara key={`${r.location_id}-${cam.id}`} residente={r} cam={cam} onVerEnVivo={setModalData} />
                                            ))}
                                    </tbody>
                                </table>
                            </div>

                            {filasLive.length > 0 && (
                                <Paginador
                                    page={pageLiveSegura} pages={pagesLive} total={filasLive.length}
                                    rowsPerPage={rowsLive}
                                    onPageChange={setPageLive}
                                    onRowsPerPageChange={n => { setRowsLive(n); setPageLive(1); }}
                                />
                            )}
                        </div>
                    </>
                )
            )}

            {vistaActiva === "historial" && (
                <>
                    <div className="mn-filter-bar">
                        <div className="mn-field">
                            <label>Buscar</label>
                            <input className="mn-input" placeholder="Residente o cámara..."
                                value={filtrosHist.texto}
                                onChange={e => setFiltroHist("texto", e.target.value)} />
                        </div>

                        {!isAdminLocal && (
                            <div className="mn-field">
                                <label>Residencia</label>
                                <select className="mn-input" value={filtrosHist.lugar}
                                    onChange={e => setFiltroHist("lugar", e.target.value)}>
                                    <option value="">Todas</option>
                                    {lugaresHist.map(l => <option key={l} value={l}>{l}</option>)}
                                </select>
                            </div>
                        )}

                        <div className="mn-field">
                            <label>Departamento</label>
                            <select className="mn-input" value={filtrosHist.depto}
                                disabled={deptosHist.length === 0}
                                onChange={e => setFiltroHist("depto", e.target.value)}>
                                <option value="">
                                    {deptosHist.length > 0
                                        ? "Todos"
                                        : (isAdminLocal || filtrosHist.lugar ? "Sin departamentos" : "Elige una residencia")}
                                </option>
                                {deptosHist.map(n => <option key={n} value={n}>Dep. {n}</option>)}
                            </select>
                        </div>

                        <div className="mn-field">
                            <label>Tipo de cámara</label>
                            <select className="mn-input" value={filtrosHist.tipo}
                                onChange={e => setFiltroHist("tipo", e.target.value)}>
                                <option value="">Todos</option>
                                <option value="RGB">RGB</option>
                                <option value="Térmica">Térmica</option>
                            </select>
                        </div>

                        <div className="mn-field">
                            <label>Estado</label>
                            <select className="mn-input" value={filtrosHist.estado}
                                onChange={e => setFiltroHist("estado", e.target.value)}>
                                <option value="">Todos</option>
                                <option value="online">En línea</option>
                                <option value="offline">Offline</option>
                            </select>
                        </div>

                        <button className="mn-btn-primary"
                            onClick={() => { setFiltrosHist(FILTROS_HIST_VACIOS); setPage(1); }}>
                            Limpiar filtros
                        </button>
                    </div>

                    {loadingHist ? (
                        <Cargando />
                    ) : (
                        <div className="mn-split">
                            <div className="mn-main">
                                <div className="mn-tabla-card">
                                    <div className="mn-tabla-wrap">
                                        <table className="mn-tabla">
                                            <thead>
                                                <tr>
                                                    <th>{isAdminLocal ? "Departamento" : "ID residencia"}</th>
                                                    <th>Residente</th>
                                                    <th>Cámara</th>
                                                    <th>Tipo</th>
                                                    <th>Detección IA</th>
                                                    <th>Confianza</th>
                                                    <th>Origen</th>
                                                    <th>Estado actual</th>
                                                    {!isAdminLocal && <th>Ver</th>}
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {paginatedData.length === 0 ? (
                                                    <EmptyRow colSpan={isAdminLocal ? 8 : 9} text="Sin detecciones de cámara registradas" />
                                                ) : paginatedData.map((d, i) => {
                                                    const isSelected = streamRow?.camera_id === d.camera_id && streamRow?.hora === d.hora;
                                                    const online = camaraEnLinea(d);
                                                    return (
                                                        <tr key={i} className={isSelected ? "selected" : ""}>
                                                            <td>
                                                                {isAdminLocal ? `Dpto. ${getDpto(d.location_id)}` : d.location_id}
                                                            </td>
                                                            <td>
                                                                <p className="mn-cell-main">{d.residente}</p>
                                                                <p className="mn-cell-sub">{d.lugar_residencia || "—"}</p>
                                                            </td>
                                                            <td>
                                                                <p className="mn-cell-main">{d.nombre_camara}</p>
                                                                {d.eliminada && d.nombre_camara !== "Cámara eliminada" && (
                                                                    <p className="mn-cell-sub">Cámara eliminada</p>
                                                                )}
                                                                {d.ubicacion_camara && <p className="mn-cell-sub">{d.ubicacion_camara}</p>}
                                                            </td>
                                                            <td>
                                                                <span className={`mn-badge ${d.tipo_camara === "RGB" ? "rgb" : "thermal"}`}>{d.tipo_camara}</span>
                                                            </td>
                                                            <td>
                                                                {d.fuego > 0 && (
                                                                    <span className="mn-badge off"><RiFireFill size={13} /> Fuego ({d.fuego})</span>
                                                                )}
                                                                {d.humo > 0 && (
                                                                    <span className="mn-badge smoke"><TbAlarmSmoke size={13} /> Humo ({d.humo})</span>
                                                                )}
                                                                {d.fuego === 0 && d.humo === 0 && <span className="mn-muted">—</span>}
                                                            </td>
                                                            <td>{d.confianza}%</td>
                                                            <td><span className="mn-badge source">Registro de cámara</span></td>
                                                            <td>
                                                                <span className={`mn-badge ${online ? "ok" : "off"}`}>
                                                                    {online ? "En línea" : "Offline"}
                                                                </span>
                                                            </td>
                                                            {!isAdminLocal && (
                                                                <td>
                                                                    <button className="mn-link-btn" onClick={() => setStreamRow(isSelected ? null : d)}>
                                                                        Evidencia
                                                                    </button>
                                                                </td>
                                                            )}
                                                        </tr>
                                                    );
                                                })}
                                            </tbody>
                                        </table>
                                    </div>

                                    {filtrados.length > 0 && (
                                        <Paginador
                                            page={page} pages={calculatedTotalPages} total={filtrados.length}
                                            rowsPerPage={rowsPerPage}
                                            onPageChange={setPage}
                                            onRowsPerPageChange={n => { setRowsPerPage(n); setPage(1); }}
                                        />
                                    )}
                                </div>
                            </div>

                            {streamRow && (
                                <div className="mn-evidence">
                                    <StreamPanel row={streamRow} role={role} onClose={() => setStreamRow(null)} />
                                </div>
                            )}
                        </div>
                    )}
                </>
            )}

            {modalData && <LiveFrameModal residente={modalData} onClose={() => setModalData(null)} />}

            <ModalAviso isOpen={!!aviso} message={aviso} onClose={() => setAviso(null)} />
        </div>
    );
}

function VistaResidente() {
    const [cameras, setCameras] = useState([]);
    const [selected, setSelected] = useState(null);
    const [showModal, setShowModal] = useState(false);
    const [pausedCams, setPausedCams] = useState({});
    const [loading, setLoading] = useState(true);
    const [riskData, setRiskData] = useState(null);
    const [streamCamera, setStreamCamera] = useState(null);
    const [showBoxes, setShowBoxes] = useState(true);
    const [frameDims, setFrameDims] = useState({ w: 1920, h: 1080 });
    const wsRef = useRef(null);
    const [alertasRecientes, setAlertasRecientes] = useState([]);
    const [editingCamera, setEditingCamera] = useState(null);
    const ipCamKey = cameras.filter(c => !c.isLocal).map(c => `${c.id}|${c.ip}`).join(",");

    const cargarCamaras = async (seleccionarId) => {
        try {
            const res = await obtenerCamarasUsuario();
            const cams = res.data.map(c => ({
                id: c.id, name: c.nombre, zone: c.location_id,
                ubicacion: c.ubicacion || "",
                ip: c.url_stream || "local",
                videoUrl: c.url_stream ? urlStreamProxy(c.url_stream) : null,
                snapshotUrl: c.url_stream ? urlSnapshotProxy(c.url_stream) : null,
                type: c.tipo === "rgb" ? "RGB" : "Térmica",
                isLocal: !c.url_stream,
                status: c.url_stream ? (c.activa ? "online" : "offline") : "online",
                verificando: false,
                recording: false, detections: [], temp: null, area: null, nv: false,
                filtroTermico: c.filtro_termico || false,
            }));
            setCameras(cams);
            setSelected(prev =>
                cams.find(c => c.id === (seleccionarId ?? prev?.id)) || cams[0] || null
            );
            setStreamCamera(prev => prev ? (cams.find(c => c.id === prev.id) || null) : prev);
        } catch (err) {
            console.error("Error cargando cámaras:", err);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => { cargarCamaras(); }, []);

    useEffect(() => {
        const cargarAlertas = async () => {
            try {
                const res = await obtenerAlertasRecientes();
                setAlertasRecientes(res.data || []);
            } catch (err) {
                console.error("Error cargando alertas:", err);
                setAlertasRecientes([]);
            }
        };
        cargarAlertas();
    }, []);

    useEffect(() => {
        if (!selected || selected.isLocal) return;
        const userData = JSON.parse(localStorage.getItem("userData") || "{}");
        const locationId = userData?.vivienda?.location_id || "test";

        let cancelado = false;
        let fallos = 0;
        let timer;

        const ciclo = async () => {
            try {
                if (document.hidden || servidorCaido()) return;
                const res = await detectarStream(
                    construirStreamUrl(selected.ip),
                    locationId,
                    selected.type === "RGB" ? "rgb" : "thermal",
                    selected.id
                );
                if (cancelado) return;
                fallos = 0;
                estadoCache[selected.id] = "online";
                setCameras(prev => prev.map(c =>
                    c.id === selected.id ? { ...c, status: "online", verificando: false } : c
                ));

                setRiskData(res.data.risk);
                const detecciones = res.data.detecciones.map(d => ({
                    label: d.class_id === 0 ? "FIRE" : "SMOKE",
                    conf: Math.round(d.confidence * 100),
                    color: d.class_id === 0 ? "#e00909" : "#28e602",
                    box: d.box,
                }));
                if (res.data.frame_width) {
                    setFrameDims({ w: res.data.frame_width, h: res.data.frame_height });
                }

                setCameras(prev => prev.map(c =>
                    c.id === selected.id ? { ...c, detections: detecciones } : c
                ));
                setStreamCamera(prev => prev?.id === selected.id ? { ...prev, detections: detecciones } : prev);

                if (detecciones.length > 0) {
                    const nuevasAlertas = detecciones.map(d => ({
                        hora: new Date().toLocaleTimeString("es-PE", { hour: "2-digit", minute: "2-digit", second: "2-digit" }),
                        camara: selected.name,
                        ubicacion: selected.ubicacion || "—",
                        tipo: d.label,
                        conf: d.conf,
                    }));
                    setAlertasRecientes(prev => [...nuevasAlertas, ...prev].slice(0, 20));
                }
            } catch (err) {
                if (cancelado) return;
                if (err.response?.status === 429) return;

                fallos += 1;
                console.error(`Error detectando stream (${fallos}/3):`, err.response?.status, err.response?.data);

                if (fallos >= 3) {
                    estadoCache[selected.id] = "offline";
                    setCameras(prev => prev.map(c =>
                        c.id === selected.id
                            ? { ...c, detections: [], status: "offline", verificando: false }
                            : c
                    ));
                    setStreamCamera(prev => prev?.id === selected.id ? { ...prev, status: "offline" } : prev);
                    setRiskData(null);
                } else {
                    setCameras(prev => prev.map(c =>
                        c.id === selected.id ? { ...c, verificando: true } : c
                    ));
                }
            } finally {
                if (!cancelado) timer = setTimeout(ciclo, INTERVALO_DETECCION);
            }
        };

        ciclo();
        return () => { cancelado = true; clearTimeout(timer); };
    }, [selected?.id, selected?.isLocal, selected?.ip, selected?.type]);

    useEffect(() => {
        if (!selected || !selected.isLocal || selected.status !== "online") return;
        const userData = JSON.parse(localStorage.getItem("userData") || "{}");
        const locationId = userData?.vivienda?.location_id || "test";
        const ws = new WebSocket(`${import.meta.env.VITE_WS_URL}/monitoreo/ws/${locationId}`);

        wsRef.current = ws;
        ws.onmessage = (event) => {
            const data = JSON.parse(event.data);
            setRiskData(data.risk);
            setCameras(prev => prev.map(c => c.id === selected.id ? {
                ...c, detections: data.detecciones.map(d => ({
                    label: d.class_id === 0 ? "FIRE" : "SMOKE",
                    conf: Math.round(d.confidence * 100),
                    color: d.class_id === 0 ? "#ef4444" : "#22c55e",
                    box: d.box
                }))
            } : c));
        };

        ws.onerror = (e) => console.error("WS error:", e);
        const interval = setInterval(async () => {
            if (ws.readyState !== WebSocket.OPEN) return;
            const video = document.querySelector("video");
            if (!video || video.videoWidth === 0) return;
            const canvas = document.createElement("canvas");
            canvas.width = video.videoWidth || 640;
            canvas.height = video.videoHeight || 480;
            canvas.getContext("2d").drawImage(video, 0, 0);
            canvas.toBlob(async (blob) => {
                if (!blob || ws.readyState !== WebSocket.OPEN) return;
                ws.send(await blob.arrayBuffer());
            }, "image/jpeg", 0.7);
        }, 2000);
        return () => { clearInterval(interval); ws.close(); };
    }, [selected?.id]);

    useEffect(() => {
        if (streamCamera?.status === "offline") setStreamCamera(null);
    }, [streamCamera?.status]);

    useEffect(() => {
        if (!ipCamKey) return;
        let cancelado = false;

        const sincronizar = async () => {
            if (document.hidden || servidorCaido()) return;
            try {
                const res = await obtenerCamarasUsuario();
                if (cancelado) return;
                const activas = new Map(res.data.map(c => [c.id, !!c.activa]));

                setCameras(prev => prev.map(c => {
                    if (c.isLocal || !activas.has(c.id)) return c;
                    const st = activas.get(c.id) ? "online" : "offline";
                    estadoCache[c.id] = st;
                    return { ...c, status: st, ...(st === "offline" ? { detections: [] } : {}) };
                }));
                setStreamCamera(prev => {
                    if (!prev || !activas.has(prev.id)) return prev;
                    return { ...prev, status: activas.get(prev.id) ? "online" : "offline" };
                });
            } catch (err) {
                console.error("Error sincronizando estado:", err);
            }
        };

        sincronizar();
        const interval = setInterval(sincronizar, 5000);
        return () => { cancelado = true; clearInterval(interval); };
    }, [ipCamKey]);

    const handleAdd = async (cam) => {
        try {
            const userData = JSON.parse(localStorage.getItem("userData") || "{}");
            const locationId = userData?.vivienda?.location_id || "test";
            const res = await registrarCamara({
                nombre: cam.name, tipo: cam.type === "RGB" ? "rgb" : "thermal",
                location_id: locationId, ubicacion: cam.ubicacion,
                url_stream: cam.ip !== "local" ? cam.ip : null, activa: true,
                filtro_termico: cam.filtroTermico || false,
                ...(cam.password ? { password: cam.password } : {}),
            });
            await cargarCamaras(res.data.camera.id);
        } catch (err) { console.error("Error registrando cámara:", err); }
    };

    const handleUpdate = async (updatedCam) => {
        try {
            await actualizarCamara(updatedCam.id, {
                nombre: updatedCam.name,
                ubicacion: updatedCam.ubicacion,
                url_stream: updatedCam.isLocal ? null : updatedCam.ip,
                tipo: updatedCam.type === "RGB" ? "rgb" : "thermal",
                filtro_termico: updatedCam.filtroTermico || false,
                ...(updatedCam.password ? { password: updatedCam.password } : {}),
            });
            await cargarCamaras();
        } catch (err) {
            console.error("Error actualizando cámara:", err);
            throw err;
        }
    };

    const handleDelete = async (id) => {
        try {
            await eliminarCamara(id);

            const restantes = cameras.filter(c => c.id !== id);
            setCameras(restantes);
            setSelected(prev => (prev?.id === id ? (restantes[0] || null) : prev));
            setStreamCamera(prev => (prev?.id === id ? null : prev));
            setPausedCams(prev => { const n = { ...prev }; delete n[id]; return n; });
        } catch (err) {
            console.error("Error eliminando cámara:", err);
            throw err;
        }
    };

    if (loading) return <div className="monitor-page"><p style={{ color: "#475569" }}>Cargando cámaras...</p></div>;

    const camarasOnline = cameras.filter(c => c.status === "online").length;
    const sistemaActivo = camarasOnline > 0;
    const textoSistema = sistemaActivo ? "Sistema activo" : cameras.length === 0 ? "Sin cámaras" : "Sin señal";

    return (
        <div className="monitor-page">
            <div className="monitor-header" style={{ justifyContent: "flex-end" }}>

                <div style={{ display: "flex", alignItems: "center", gap: 19 }}>
                    <div style={{
                        display: "flex", alignItems: "center", gap: 8,
                        background: "#22203a", borderRadius: 8, padding: "8px 12px",
                        border: "1px solid #07d400",
                        boxShadow: "0 0 8px rgba(0, 255, 42, 0.25)",
                    }}>
                        <GoShieldCheck color="#04ce41" size={16} />
                        <span style={{ fontSize: 12, fontWeight: 600, color: "#e2f1e4" }}>
                            Tus imágenes son privadas
                        </span>
                    </div>
                    <button className="btn-agregar" onClick={() => setShowModal(true)}>
                        <BiPlus /> Agregar Cámara
                    </button>
                </div>
            </div>

            <div style={{
                position: "relative", borderRadius: 3, overflow: "hidden",
                marginBottom: 10, padding: "22px 32px",
                display: "flex", alignItems: "center", justifyContent: "space-between",
                gap: 20, minHeight: 100,
                border: "1px solid rgba(124, 58, 237, 0)",
            }}>
                <div style={{
                    position: "absolute", inset: 0,
                    backgroundImage: `url(${MonitoreoIcon})`,
                    backgroundSize: "cover", backgroundPosition: "center",
                    filter: "blur(18px) brightness(0.28) saturate(1.4)",
                    transform: "scale(1.6)", zIndex: 0,
                }} />
                <div style={{
                    position: "absolute", inset: 0,
                    background: "linear-gradient(90deg, rgba(165,85,211,0.51) 0%, rgba(29,26,46,0.2) 50%, rgba(67, 60, 119, 0.6) 100%)",
                    zIndex: 1,
                }} />

                <div style={{ display: "flex", alignItems: "center", gap: 19, position: "relative", zIndex: 2 }}>
                    <div style={{ width: 90, height: 80, flexShrink: 0 }}>
                        <img src={MonitoreoIcon} alt="monitoreo" style={{ width: "100%", height: "100%", objectFit: "contain" }} />
                    </div>
                    <div>
                        <p style={{ margin: 0, fontSize: 18, fontWeight: 700, color: "#f1f5f9", lineHeight: 1.2 }}>
                            Monitoreo de Cámaras
                        </p>
                        <p style={{ margin: "9px 0 0", fontSize: 13, color: "#a8b3c2", fontWeight: 700 }}>
                            Vigilancia en tiempo real
                        </p>
                        <span style={{
                            display: "inline-block", marginTop: 6, fontSize: 10, fontWeight: 700,
                            letterSpacing: "0.08em", padding: "5px 10px", borderRadius: 99,
                            background: sistemaActivo ? "rgba(6, 209, 6, 0.97)" : "rgba(100,116,139,0.55)",
                            color: sistemaActivo ? "#f2fff7" : "#e2e8f0",
                            border: "1px solid rgba(76, 112, 89, 0.3)", textTransform: "uppercase",
                        }}>
                            {textoSistema}
                        </span>
                    </div>
                </div>

                <div style={{ display: "flex", alignItems: "center", gap: 28, position: "relative", zIndex: 2 }}>
                    {[
                        { label: "Total cámaras", val: cameras.length, color: "#c084fc" },
                        { label: "En línea", val: camarasOnline, color: camarasOnline > 0 ? "#22c55e" : COLOR_SIN_DATO },
                        { label: "Fuego detectado", val: cameras.filter(c => c.status === "online" && c.detections?.some(d => d.label === "FIRE")).length, color: "#d0ccee", icon: <FaFire size={30} color="#543cdb" /> },
                        { label: "Humo detectado", val: cameras.filter(c => c.status === "online" && c.detections?.some(d => d.label === "SMOKE")).length, color: "#d0ccee", icon: <TbWind size={30} color="#543cdb" /> },
                    ].map((m, i, arr) => (
                        <div key={m.label} style={{ display: "flex", alignItems: "center", gap: 25 }}>
                            <div style={{ textAlign: "center" }}>
                                <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 6 }}>
                                    <span style={{ fontSize: 24, fontWeight: 800, color: m.color, lineHeight: 1 }}>
                                        {m.val}
                                    </span>
                                    {m.icon && <span style={{ display: "flex", alignItems: "center" }}>{m.icon}</span>}
                                </div>
                                <p style={{ margin: "4px 0 0", fontSize: 12, color: "#e5e3ec", fontWeight: 500 }}>
                                    {m.label}
                                </p>
                            </div>
                            {i < arr.length - 1 && (
                                <div style={{ width: 1, height: 38, background: "#ffffff15" }} />
                            )}
                        </div>
                    ))}
                </div>

            </div>

            <div style={{
                display: "flex",
                gap: 24,
                alignItems: "flex-start",
                width: "100%"
            }}>
                <div style={{ flex: 1, minWidth: 0 }}>

                    <div className="cameras-list">
                        {cameras.length === 0 ? (
                            <div className="cam-offline-msg" style={{ gridColumn: "1/-1", padding: "4rem 0" }}>
                                <BiSolidWebcam size={36} />
                                <span>No hay cámaras registradas</span>
                                <small style={{ fontSize: 12, color: "#334155" }}>Agrega una cámara para comenzar</small>
                            </div>
                        ) : cameras.map(cam => (
                            <CameraCard
                                key={cam.id}
                                cam={cam}
                                onEdit={setEditingCamera}
                                onTogglePause={(id) => setPausedCams(prev => ({ ...prev, [id]: !prev[id] }))}
                                paused={!!pausedCams[cam.id]}
                                onViewStream={(c) => { setSelected(c); setStreamCamera(c); }}
                                riskData={cam.id === selected?.id ? riskData : null}
                                oculto={streamCamera?.id === cam.id}
                            />
                        ))}
                    </div>
                </div>

                <div style={{
                    width: 340,
                    flexShrink: 0,
                    background: "rgb(27, 30, 36)",
                    borderRadius: 8,
                    overflow: "hidden",
                    boxShadow: "0 4px 20px rgba(0,0,0,0.3)"
                }}>
                    <div style={{
                        background: "#332d5f69",
                        borderRadius: 8,
                        overflow: "hidden",
                    }}>
                        <div style={{ padding: "14px 16px", borderBottom: "1px solid rgba(255,255,255,0.06)", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                            <span style={{ fontSize: 13, fontWeight: 700, color: "#f1f5f9" }}>Detecciones Recientes</span>
                            <span style={{
                                width: 7, height: 7, borderRadius: "50%",
                                background: sistemaActivo ? "#28fa75" : COLOR_SIN_DATO,
                                animation: sistemaActivo ? "wsPulse 1.5s infinite" : "none",
                                display: "inline-block",
                            }} />
                        </div>

                        <div style={{ maxHeight: 440, overflowY: "auto", padding: "10px", display: "flex", flexDirection: "column", gap: 8 }}>
                            {alertasRecientes.length === 0 ? (
                                <div style={{ padding: "32px 14px", textAlign: "center", fontSize: 12, color: "#64748b" }}>
                                    Sin alertas recientes
                                </div>
                            ) : alertasRecientes.map((alerta, i) => {
                                const esFuego = alerta.tipo === "FIRE";

                                const bgSolidColor = alerta.nivel === "CRITICAL"
                                    ? "#ef4444"
                                    : alerta.nivel === "HIGH"
                                        ? "#f97316"
                                        : "#22c55e";

                                return (
                                    <div key={i} style={{
                                        display: "flex",
                                        alignItems: "center",
                                        justifyContent: "space-between",
                                        padding: "10px 12px",
                                        borderRadius: 6,
                                        background: i % 2 === 0 ? "rgba(255, 255, 255, 0.02)" : "rgba(13, 13, 24, 0.68)",
                                        border: "1px solid rgba(255, 255, 255, 0.04)",
                                    }}>
                                        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                                            <span style={{ fontSize: 11, color: "#94a3b8", fontFamily: "monospace" }}>
                                                {alerta.hora}
                                            </span>
                                            <span style={{
                                                fontSize: 12,
                                                fontWeight: 700,
                                                color: esFuego ? "#efeffd" : "#e2e8f0",
                                                display: "flex",
                                                alignItems: "center",
                                                gap: 5
                                            }}>
                                                {esFuego ? <RiFireFill size={14} color="#f10404" /> : <TbWind size={14} color="#38bdf8" />}
                                                {esFuego ? "Fuego" : "Humo"}
                                            </span>
                                        </div>

                                        <span style={{
                                            fontSize: 10,
                                            fontWeight: 700,
                                            padding: "4px 10px",
                                            borderRadius: 4,
                                            background: bgSolidColor,
                                            color: "#ffffff",
                                            textTransform: "uppercase",
                                            letterSpacing: "0.05em"
                                        }}>
                                            {alerta.nivel === "CRITICAL" ? "Crítico" : alerta.nivel === "HIGH" ? "Alto" : "Normal"}
                                        </span>
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                </div>
            </div>

            {streamCamera && (
                <StreamModal
                    cam={streamCamera}
                    onClose={() => setStreamCamera(null)}
                    paused={!!pausedCams[streamCamera.id]}
                    onTogglePause={(id) => setPausedCams(prev => ({ ...prev, [id]: !prev[id] }))}
                    riskData={streamCamera.id === selected?.id ? riskData : null}
                    showBoxes={showBoxes}
                    onToggleBoxes={() => setShowBoxes(p => !p)}
                    frameDims={frameDims}
                />
            )}

            {showModal && <AddCameraModal onClose={() => setShowModal(false)} onAdd={handleAdd} />}

            {editingCamera && (
                <EditCameraModal
                    cam={editingCamera}
                    onClose={() => setEditingCamera(null)}
                    onSave={handleUpdate}
                    onDelete={handleDelete}
                    esIpValida={esIpValida}
                    normalizarUrl={normalizarUrl}
                    mensajeError={mensajeError}
                />
            )}

        </div>
    );
}

export default function MonitoreoAI() {
    const role = getRole();
    if (["superadmin", "adminlocal"].includes(role)) {
        return <HistorialDetecciones />;
    }
    return <VistaResidente />;
}