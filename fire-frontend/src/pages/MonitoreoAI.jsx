import { useState, useEffect, useRef } from "react";
import { getRole } from "../utils/auth";
import {
    BiSolidWebcam, BiPlus, BiX, BiWifi, BiWifiOff,
    BiTrash, BiStop, BiPlay, BiExpand, BiDownload, BiLock
} from "react-icons/bi";
import { MdSensors, MdOutlineWifiTethering, MdCamera } from "react-icons/md";
import { RiRecordCircleLine, RiFireFill } from "react-icons/ri";
import { TbAlarmSmoke } from "react-icons/tb";
import "../styles/monitoreo.css";
import {
    registrarCamara, obtenerCamaras, obtenerCamarasUsuario,
    eliminarCamara, detectarStream, obtenerHistorial,
    obtenerMonitorLive,
    descargarVideoEvidencia,
    obtenerAlertasRecientes,
} from "../services/monitoreoService";
import { FaCamera } from "react-icons/fa6";
import { AiOutlineClose } from "react-icons/ai";
import { MdDownload } from "react-icons/md";
import { BiWebcam } from "react-icons/bi";
import { RiFileExcel2Fill } from "react-icons/ri";
import { GoShieldCheck } from "react-icons/go";
import totalIcon from "../assets/images/camera_icon.png";
import fireIcon from "../assets/images/flint_ver4.png";
import smokeIcon from "../assets/images/smoke_white_icon.png";
import alertIcon from "../assets/images/risk_icon.png";
import liveIcon from "../assets/images/online_icon.png";
import MonitoreoIcon from "../assets/images/monitoreo_cam.png";
import { LuCheck } from "react-icons/lu";
import { MdArrowBackIos } from "react-icons/md";
import { RxUpdate } from "react-icons/rx";
import { FaCircle } from "react-icons/fa";
import { TbWind } from "react-icons/tb";
import { FaFire } from "react-icons/fa";

const NIVEL_ORDER = { CRITICAL: 4, HIGH: 3, MEDIUM: 2, LOW: 1, SAFE: 0 };
const nivelColor = (n) => ({ CRITICAL: "#ffffff", HIGH: "#ffffff", MEDIUM: "#ffffff", LOW: "#ffffff", SAFE: "#22c55e" }[n] ?? "#94a3b8");
const nivelBg = (n) => ({ CRITICAL: "#ff0000", HIGH: "#ff6f00", MEDIUM: "#ffd500", LOW: "#0fac24", SAFE: "#062010" }[n] ?? "#1e293b");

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

function CameraCard({ cam, onDelete, onTogglePause, paused, onViewStream, riskData }) {
    const [confirmDelete, setConfirmDelete] = useState(false);
    const hasDetections = cam.detections?.length > 0;
    const maxConf = hasDetections ? Math.max(...cam.detections.map(d => d.conf)) : 0;
    const isAlert = hasDetections && maxConf > 50;

    const nivelColor = (nivel) => {
        if (nivel === "CRITICAL") return "#ef4444";
        if (nivel === "HIGH") return "#f97316";
        if (nivel === "MEDIUM") return "#eab308";
        return "#22c55e";
    };

    const handleDelete = (e) => {
        e.stopPropagation();
        if (confirmDelete) { onDelete(cam.id); }
        else { setConfirmDelete(true); setTimeout(() => setConfirmDelete(false), 3000); }
    };

    return (
        <div className={`cam-card ${isAlert ? "cam-card--alert" : ""} ${cam.status === "offline" ? "cam-card--offline" : ""}`}>


            <div className="cam-card__header">
                <div className="cam-card__title">
                    <span className={`cam-dot ${cam.status === "online" ? "cam-dot--on" : "cam-dot--off"}`} />
                    <span className="cam-name">{cam.name}</span>

                </div>
                <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                    <span className={`cam-status-badge ${cam.status === "online" ? "cam-status-badge--on" : "cam-status-badge--off"}`}>
                        {cam.status === "online" ? "Online" : "Offline"}
                    </span>
                    {cam.isLocal && cam.status === "online" && (
                        <button className="cam-action-btn" onClick={(e) => { e.stopPropagation(); onTogglePause(cam.id); }}
                            title={paused ? "Reanudar" : "Detener"}>
                            {paused ? <BiPlay size={13} /> : <BiStop size={13} />}
                        </button>
                    )}
                    <button className={`cam-action-btn ${confirmDelete ? "cam-action-btn--confirm" : ""}`}
                        onClick={handleDelete} title={confirmDelete ? "¿Confirmar?" : "Eliminar"}>
                        <BiTrash size={13} />
                        {confirmDelete && <span className="confirm-text">¿Seguro?</span>}
                    </button>
                </div>
            </div>


            <div className="cam-viewport">
                {cam.status === "offline" ? (
                    <div className="cam-offline-msg"><BiWifiOff size={26} /><span>Sin señal</span></div>
                ) : cam.isLocal ? (
                    <>
                        <LocalCameraStream facingMode={cam.facingMode || "user"} paused={paused} />
                        {paused && (
                            <div className="cam-paused-overlay"><BiStop size={24} /><span>Detenido</span></div>
                        )}
                    </>
                ) : (
                    <>
                        <img src={`${cam.ip.replace("/video", "")}/shot.jpg`} alt="preview"
                            style={{
                                width: "100%", height: "100%", objectFit: "cover", position: "absolute", top: 0, left: 0,
                                filter: cam.filtroTermico
                                    ? "hue-rotate(200deg) saturate(3) contrast(1.4) brightness(0.85)"
                                    : "none"
                            }}
                            onError={(e) => { e.target.style.display = "none"; }} />

                        {hasDetections && cam.detections.slice(0, 2).map((d, i) => (
                            <div key={i} className="detect-box" style={{
                                borderColor: d.color,
                                top: `${20 + i * 12}%`, left: `${15 + i * 5}%`,
                                width: `${50 - i * 8}%`, height: `${52 - i * 8}%`,
                            }}>
                                <span className="detect-label" style={{ background: d.color }}>
                                    {d.label} {d.conf}%
                                </span>
                            </div>
                        ))}
                    </>
                )}


                {cam.status === "online" && <div className="cam-scanline" />}


                {riskData && riskData.nivel !== "LOW" && riskData.nivel !== "SAFE" && (
                    <div className="cam-alert-badge" style={{ background: nivelColor(riskData.nivel) + "dd" }}>
                        {riskData.nivel}
                    </div>
                )}


                <div className="cam-detect-overlay">
                    {cam.status !== "online" ? null :
                        hasDetections ? (
                            <span className="cam-detect-tag cam-detect-tag--fire">
                                {cam.detections[0]?.label} {maxConf}%
                            </span>
                        ) : (
                            <span className="cam-detect-tag cam-detect-tag--safe">
                                ✓ Sin detecciones
                            </span>
                        )
                    }
                </div>
            </div>


            <div className="cam-card__footer">
                <span className="cam-zone">Tipo: <strong style={{ color: "#b0c3df" }}>{cam.type}</strong></span>
                {cam.isLocal && cam.status === "online" && !paused && <span className="cam-nv-badge">En vivo</span>}

            </div>


            {cam.status === "online" && hasDetections && (
                <div className="cam-stats">
                    <div className="cam-stat">
                        <span className="cam-stat__label">Objetos</span>
                        <span className="cam-stat__value">{cam.detections.length}</span>
                    </div>
                    <div className="cam-stat" style={{ flex: 1, marginLeft: 16 }}>
                        <span className="cam-stat__label">Confianza máx.</span>
                        <div style={{ display: "flex", alignItems: "center", gap: 6, marginTop: 2 }}>
                            <div className="conf-bar">
                                <div className="conf-bar__fill"
                                    style={{ width: `${maxConf}%`, background: maxConf > 70 ? "#ef4444" : "#f59e0b" }} />
                            </div>
                            <span className="conf-pct">{maxConf}%</span>
                        </div>
                    </div>
                </div>
            )}


            <button className="btn-stream" onClick={(e) => { e.stopPropagation(); onViewStream(cam); }}>
                <BiExpand size={13} style={{ marginRight: 5 }} /> Ver en vivo
            </button>
        </div>
    );
}

function StreamModal({ cam, onClose, paused, onTogglePause, riskData, showBoxes, onToggleBoxes, frameDims }) {



    const nivelColor = (nivel) => {
        if (nivel === "CRITICAL") return "#ef4444";
        if (nivel === "HIGH") return "#f97316";
        if (nivel === "MEDIUM") return "#eab308";
        return "#22c55e";
    };

    return (
        <div className="stream-modal-overlay" onClick={onClose}>
            <div className="stream-modal" onClick={e => e.stopPropagation()}>

                <div className="stream-modal-header">
                    <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                        <span className={`cam-dot ${cam.status === "online" ? "cam-dot--on" : "cam-dot--off"}`} />
                        <div>
                            <h3 style={{ margin: 0, fontSize: 15, color: "#d45af0" }}>{cam.name}</h3>
                        </div>
                    </div>
                    <div style={{ display: "flex", gap: 20, alignItems: "center" }}>
                        <label style={{
                            display: "flex", alignItems: "center", gap: 6,
                            cursor: "pointer", fontSize: 12, fontWeight: 600,
                            color: showBoxes ? "#dbbbfc" : "#a6adb8",
                        }}>
                            <input
                                type="checkbox"
                                checked={showBoxes}
                                onChange={onToggleBoxes}
                                style={{ accentColor: "#7c3aed", width: 14, height: 14, cursor: "pointer" }}
                            />
                            Boxes
                        </label>
                        {cam.isLocal && (
                            <button onClick={() => onTogglePause(cam.id)} style={{
                                padding: "5px 12px", borderRadius: 4,
                                border: "none",
                                color: "#d8e3f3", fontSize: 12, cursor: "pointer",
                                display: "flex", alignItems: "center", gap: 5, fontFamily: "Inter, sans-serif"
                            }}>
                                {paused ? <><BiPlay size={13} /> Reanudar</> : <><BiStop size={13} /> Pausar</>}
                            </button>
                        )}
                        <button className="stream-close-btn" onClick={onClose}>✕</button>
                    </div>
                </div>


                <div className="stream-modal-body" style={{ position: "relative", overflow: "hidden" }}>
                    {cam.isLocal ? (
                        <>
                            <LocalCameraStream facingMode={cam.facingMode || "user"} paused={paused} />
                            {paused && (
                                <div className="cam-paused-overlay" style={{ position: "absolute", inset: 0 }}>
                                    <BiStop size={36} /><span>Stream detenido</span>
                                </div>
                            )}
                        </>
                    ) : (

                        <img
                            src={`${cam.ip.replace("/video", "")}/video`}
                            alt="stream"
                            className="stream-video"
                            style={{
                                display: "block", width: "100%", height: "100%", objectFit: "cover",
                                filter: cam.filtroTermico
                                    ? "hue-rotate(270deg) saturate(4) contrast(1.5) brightness(0.9)"
                                    : "none"
                            }}
                            onError={(e) => { e.target.style.display = "none"; }}
                        />
                    )}

                    {showBoxes && cam.detections?.map((d, i) => {
                        const [x1, y1, x2, y2] = d.box || [0, 0, 0, 0];
                        const frameW = frameDims?.w || 1920;
                        const frameH = frameDims?.h || 1080;

                        return (
                            <div key={i} style={{
                                position: "absolute",
                                border: `2px solid ${d.color}`,
                                borderRadius: 3,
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

                    {riskData && riskData.nivel !== "LOW" && (
                        <div style={{
                            position: "absolute", top: 10, right: 10,
                            background: (riskData.nivel === "CRITICAL" ? "#ef4444" : "#f97316") + "cc",
                            color: "#fff", padding: "4px 10px", borderRadius: 4,
                            fontSize: 12, fontWeight: 700, fontFamily: "monospace"
                        }}>
                            {riskData.nivel} · {riskData.score}
                        </div>
                    )}

                    <div className="cam-scanline" />
                </div>


                <div className="stream-modal-footer">
                    <span style={{ background: "rgba(22, 22, 24, 0.8)", padding: "3px 8px", borderRadius: 6 }}>
                        Tipo: <strong style={{ color: cam.type === "RGB" ? "#f308a5" : "#da00f7" }}>{cam.type}</strong>
                    </span>
                    <span style={{ background: "rgba(22, 22, 24, 0.8)", padding: "3px 8px", borderRadius: 6 }}>
                        Estado: <strong style={{ color: cam.status === "online" ? "#0cdb58" : "#ff2626" }}>{cam.status}</strong>
                    </span>
                    {riskData && (
                        <span style={{ background: "rgba(22, 22, 24, 0.8)", padding: "3px 8px", borderRadius: 6 }}>
                            Detecciones: <strong style={{ color: "#d9e8f7" }}>{riskData.detecciones}</strong>
                        </span>
                    )}
                    {riskData && (
                        <span style={{ background: "rgba(22, 22, 24, 0.8)", padding: "3px 8px", borderRadius: 6 }}>
                            Score: <strong style={{ color: "#add3fa" }}>{riskData.score}</strong>
                        </span>
                    )}
                </div>
            </div>
        </div>
    );
}


function AddCameraModal({ onClose, onAdd }) {
    const [mode, setMode] = useState(null);
    const [form, setForm] = useState({ name: "", ip: "", type: "RGB", ubicacion: "" });
    const [facingMode, setFacingMode] = useState("user");
    const [connecting, setConnecting] = useState(false);
    const [connected, setConnected] = useState(false);
    const [localStream, setLocalStream] = useState(null);
    const previewRef = useRef(null);
    const [filtroTermico, setFiltroTermico] = useState(false);

    const startLocalPreview = async (facing) => {
        if (localStream) localStream.getTracks().forEach(t => t.stop());
        try {
            const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: facing } });
            setLocalStream(stream);
            setConnected(true);
        } catch {
            alert("No se pudo acceder a la cámara.");
        }
    };
    useEffect(() => {
        if (localStream && connected) {

            setTimeout(() => {
                if (previewRef.current) {
                    previewRef.current.srcObject = localStream;
                }
            }, 150);
        }
    }, [localStream, connected]);

    const handleAdd = () => {
        if (!form.name) return;

        if (mode === "local") {
            if (localStream) localStream.getTracks().forEach(t => t.stop());
            onAdd({
                id: Date.now(), name: form.name, zone: "Dispositivo local", ip: "local",
                type: "RGB", facingMode, isLocal: true, ubicacion: form.ubicacion,
                status: "online", recording: false, detections: [], temp: null, area: null, nv: false
            });
        } else {
            if (!form.ip) return;
            onAdd({
                id: Date.now(), name: form.name, zone: "Nueva zona", ip: form.ip,
                type: form.type, isLocal: false, ubicacion: form.ubicacion,
                filtroTermico: filtroTermico,
                status: "online", recording: false, detections: [], temp: null, area: null, nv: false
            });
        }
        onClose();
    };
    useEffect(() => {
        return () => { if (localStream) localStream.getTracks().forEach(t => t.stop()); };
    }, [localStream]);

    return (
        <div className="modal-overlay" onClick={onClose}>
            <div className="modal-box" onClick={e => e.stopPropagation()}>
                <div className="modal-header1">
                    <h2 className="modal-title">Configuración de cámara</h2>
                    <button className="modal-close" onClick={onClose}><BiX /></button>
                </div>

                {!mode && (
                    <div className="modal-mode-select">
                        <button className="mode-btn" onClick={() => setMode("ip")}>
                            <MdOutlineWifiTethering size={30} />
                            <span>Cámara por IP</span>
                            <small>RTSP / IoT / Red local</small>
                        </button>
                        <button className="mode-btn" onClick={() => setMode("local")}>
                            <BiSolidWebcam size={30} />
                            <span>Cámara local</span>
                            <small>Laptop · celular · RGB</small>
                        </button>
                    </div>
                )}

                {mode === "ip" && (
                    <div className="modal-body">
                        <div className="modal-form">
                            <label className="modal-label"><MdSensors className="modal-label-icon" /> Nombre</label>
                            <input className="modal-input" placeholder="Ej. CAM-001" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} />
                            <label className="modal-label">Ubicación</label>
                            <input className="modal-input" placeholder="Ej. Sala, Cocina" value={form.ubicacion} onChange={e => setForm({ ...form, ubicacion: e.target.value })} />
                            <label className="modal-label"><MdOutlineWifiTethering className="modal-label-icon" /> Dirección IP</label>
                            <input className="modal-input" placeholder="192.168.1.xxx" value={form.ip} onChange={e => setForm({ ...form, ip: e.target.value })} />
                            <label className="modal-label">Tipo</label>
                            <select className="modal-input" value={form.type} onChange={e => setForm({ ...form, type: e.target.value })}>
                                <option>RGB</option>
                                <option>Térmica</option>
                            </select>
                            {form.type === "Térmica" && (
                                <label style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12, color: "#94a3b8", marginTop: 10, cursor: "pointer" }}>
                                    <input
                                        type="checkbox"
                                        checked={filtroTermico}
                                        onChange={e => setFiltroTermico(e.target.checked)}
                                        style={{ accentColor: "#7c3aed" }}
                                    />
                                    Simular filtro térmico
                                </label>
                            )}
                        </div>
                        <div className="modal-preview" style={{ overflow: "hidden", padding: 0, position: "relative" }}>
                            {connecting && <div className="preview-waiting"><div className="preview-spinner" /><span>Conectando...</span></div>}
                            {!connecting && !connected && <div className="preview-waiting preview-waiting--idle"><BiSolidWebcam size={32} opacity={0.3} /><span>Sin conexión</span></div>}
                            {connected && (
                                <>
                                    <img
                                        src={`${form.ip.replace("/video", "")}/shot.jpg`}
                                        alt="preview"
                                        style={{
                                            width: "100%", height: "100%", objectFit: "cover",
                                            filter: filtroTermico
                                                ? "hue-rotate(200deg) saturate(3) contrast(1.4) brightness(0.85)"
                                                : "none",
                                            transition: "filter 0.4s"
                                        }}
                                        onError={(e) => { e.target.style.display = "none"; }}
                                    />
                                </>
                            )}
                        </div>
                    </div>
                )}

                {mode === "local" && (
                    <div className="modal-body">
                        <div className="modal-form">
                            <label className="modal-label"><MdSensors className="modal-label-icon" /> Nombre</label>
                            <input
                                className="modal-input"
                                placeholder="Ej. Mi laptop"
                                autoComplete="off"
                                value={form.name}
                                onChange={e => setForm({ ...form, name: e.target.value })}
                            />
                            <label className="modal-label">Ubicación</label>
                            <input
                                className="modal-input"
                                placeholder="Ej. Sala, Cocina"
                                autoComplete="off"
                                value={form.ubicacion}
                                onChange={e => setForm({ ...form, ubicacion: e.target.value })}
                            />

                            <label className="modal-label" style={{ marginTop: 8 }}>Selecciona cámara</label>
                            <div style={{ display: "flex", gap: 8, marginTop: 4 }}>
                                <button className={`cam-select-btn ${facingMode === "user" ? "cam-select-btn--active" : ""}`}
                                    onClick={() => { setFacingMode("user"); startLocalPreview("user"); }}>Frontal / Laptop</button>
                                <button className={`cam-select-btn ${facingMode === "environment" ? "cam-select-btn--active" : ""}`}
                                    onClick={() => { setFacingMode("environment"); startLocalPreview("environment"); }}>Trasera</button>
                            </div>
                        </div>
                        <div className="modal-preview" style={{ overflow: "hidden", padding: 0 }}>
                            {!connected
                                ? <div className="preview-waiting preview-waiting--idle"><BiSolidWebcam size={32} opacity={0.3} /><span>Selecciona una cámara</span></div>
                                : <video ref={previewRef} autoPlay muted playsInline style={{ width: "100%", height: "100%", objectFit: "cover", borderRadius: "4px" }} />
                            }
                        </div>
                    </div>
                )}

                <div className="modal-actions">
                    {mode && <button className="btn-back" onClick={() => { setMode(null); setConnected(false); setConnecting(false); }}><MdArrowBackIos /></button>}
                    <button className="btn-cancel1" onClick={onClose}>Cancelar</button>
                    {mode === "ip" && !connected && (
                        <button className="btn-connect"
                            onClick={() => { if (!form.ip) return; setConnecting(true); setTimeout(() => { setConnecting(false); setConnected(true); }, 2000); }}
                            disabled={connecting || !form.ip}>
                            {connecting ? "Conectando..." : "Conectar"}
                        </button>
                    )}
                    {connected && (
                        <button
                            className="btn-add"
                            onClick={handleAdd}
                            tabIndex={-1}
                        >
                            Agregar cámara
                        </button>
                    )}
                </div>
            </div>
        </div>
    );
}

function StreamPanel({ row, role, onClose }) {
    console.log("StreamPanel row:", row);
    console.log(localStorage.getItem("token"))
    console.log(localStorage.getItem("access_token"))
    const [fullscreen, setFullscreen] = useState(false);
    const [descargandoPDF, setDescargandoPDF] = useState(false);
    const [descargandoMP4, setDescargandoMP4] = useState(false);
    const puedeVer = ["CRITICAL", "HIGH"].includes(row.nivel);

    const handleDescargarPDF = async () => {
        setDescargandoPDF(true);
        try {
            const doc = new jsPDF({ unit: "mm", format: "a4" });
            const W = 210, margin = 18;
            doc.setFillColor(15, 23, 42);
            doc.rect(0, 0, W, 28, "F");
            doc.setTextColor(241, 245, 249);
            doc.setFontSize(16);
            doc.setFont("helvetica", "bold");
            doc.text("FireWatch AI", margin, 12);
            doc.setFontSize(9);
            doc.setFont("helvetica", "normal");
            doc.setTextColor(148, 163, 184);
            doc.text("Reporte de detección de incendio", margin, 19);
            doc.text(`Generado: ${new Date().toLocaleString("es-PE")}`, W - margin, 19, { align: "right" });
            const nivelColors = { CRITICAL: [239, 68, 68], HIGH: [249, 115, 22], MEDIUM: [234, 179, 8], LOW: [34, 197, 94] };
            const nc = nivelColors[row.nivel] || [148, 163, 184];
            doc.setFillColor(...nc);
            doc.roundedRect(W - margin - 28, 6, 28, 10, 2, 2, "F");
            doc.setTextColor(255, 255, 255);
            doc.setFontSize(9);
            doc.setFont("helvetica", "bold");
            doc.text(row.nivel, W - margin - 14, 12.5, { align: "center" });
            let y = 38;
            doc.setTextColor(30, 41, 59);
            doc.setFontSize(11);
            doc.setFont("helvetica", "bold");
            doc.text("Información de la alerta", margin, y);
            y += 6;
            doc.setDrawColor(226, 232, 240);
            doc.line(margin, y, W - margin, y);
            y += 7;
            const campos = [
                ["ID Residencia", row.location_id],
                ["Residente", row.residente],
                ["Cámara", row.nombre_camara],
                ["Tipo de cámara", row.tipo_camara],
                ["Ubicación", row.ubicacion_camara],
                ["Hora", row.hora],
                ["Timestamp", row.timestamp],
                ["Estado cámara", row.activa ? "Activa" : "Inactiva"],
            ];
            doc.setFontSize(9.5);
            campos.forEach(([label, valor]) => {
                doc.setFont("helvetica", "bold");
                doc.setTextColor(100, 116, 139);
                doc.text(label, margin, y);
                doc.setFont("helvetica", "normal");
                doc.setTextColor(15, 23, 42);
                doc.text(String(valor ?? "—"), margin + 42, y);
                y += 7;
            });
            y += 3;
            doc.setFont("helvetica", "bold");
            doc.setFontSize(11);
            doc.setTextColor(30, 41, 59);
            doc.text("Detección", margin, y);
            y += 6;
            doc.setDrawColor(226, 232, 240);
            doc.line(margin, y, W - margin, y);
            y += 7;
            doc.setFontSize(9.5);
            if (row.fuego > 0) { doc.setFont("helvetica", "bold"); doc.setTextColor(239, 68, 68); doc.text(`Fuego detectado: ${row.fuego} objeto(s)`, margin, y); y += 7; }
            if (row.humo > 0) { doc.setFont("helvetica", "bold"); doc.setTextColor(100, 116, 139); doc.text(`Humo detectado: ${row.humo} objeto(s)`, margin, y); y += 7; }
            y += 2;
            doc.setFont("helvetica", "normal"); doc.setTextColor(100, 116, 139);
            doc.text("Confianza:", margin, y);
            doc.setFont("helvetica", "bold"); doc.setTextColor(15, 23, 42);
            doc.text(`${row.confianza}%`, margin + 25, y);
            y += 4;
            doc.setFillColor(226, 232, 240);
            doc.roundedRect(margin, y, W - margin * 2, 5, 1, 1, "F");
            const fillColor = row.confianza > 80 ? [239, 68, 68] : row.confianza > 50 ? [249, 115, 22] : [34, 197, 94];
            doc.setFillColor(...fillColor);
            doc.roundedRect(margin, y, (W - margin * 2) * (row.confianza / 100), 5, 1, 1, "F");
            y += 12;
            doc.setFont("helvetica", "normal"); doc.setFontSize(9.5); doc.setTextColor(100, 116, 139);
            doc.text("Score de riesgo:", margin, y);
            doc.setFont("helvetica", "bold"); doc.setTextColor(15, 23, 42);
            doc.text(String(row.score ?? "—"), margin + 35, y);
            y += 10;
            if (row.frame_b64) {
                doc.setFont("helvetica", "bold"); doc.setFontSize(11); doc.setTextColor(30, 41, 59);
                doc.text("Frame capturado", margin, y); y += 6;
                doc.setDrawColor(226, 232, 240); doc.line(margin, y, W - margin, y); y += 5;
                const imgW = W - margin * 2;
                const imgH = imgW * (9 / 16);
                doc.addImage(`data:image/jpeg;base64,${row.frame_b64}`, "JPEG", margin, y, imgW, imgH);
                y += imgH + 5;
            }
            const pageH = 297;
            doc.setFillColor(241, 245, 249);
            doc.rect(0, pageH - 14, W, 14, "F");
            doc.setFontSize(8); doc.setFont("helvetica", "normal"); doc.setTextColor(148, 163, 184);
            doc.text("FireWatch AI · Documento confidencial · Solo para uso interno", W / 2, pageH - 6, { align: "center" });
            doc.save(`alerta_${row.camera_id?.slice(-8) || "cam"}_${Date.now()}.pdf`);
        } catch (err) {
            console.error("Error generando PDF:", err);
        } finally {
            setDescargandoPDF(false);
        }
    };

    const handleDescargarMP4 = async () => {
        setDescargandoMP4(true);
        try {
            const res = await descargarVideoEvidencia(row.location_id);
            const blob = new Blob([res.data], { type: "video/mp4" });
            const url = URL.createObjectURL(blob);
            const a = document.createElement("a"); a.href = url;
            a.download = `evidencia_${row.location_id}_${Date.now()}.mp4`;
            a.click(); URL.revokeObjectURL(url);
        } catch (err) {
            console.error("Sin video disponible:", err);
        } finally {
            setDescargandoMP4(false);
        }
    };

    return (
        <>
            <div style={{ background: "#1e293b", borderRadius: 5, overflow: "hidden", fontFamily: "Inter, sans-serif" }}>

                {/* header */}
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "12px 14px" }}>
                    <div>
                        <span style={{ fontSize: 14, fontWeight: 700, color: "#f1f5f9", display: "block" }}>{row.nombre_camara}</span>
                        <span style={{ fontSize: 12, color: "#c6d4e7", fontFamily: "monospace" }}>{row.location_id}</span>
                    </div>
                    <div style={{ display: "flex", gap: 6 }}>
                        <button onClick={onClose}
                            style={{ width: 38, height: 38, border: "none", borderRadius: 1, background: "transparent", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", color: "#e8eaee" }}>
                            <AiOutlineClose />
                        </button>
                    </div>
                </div>

                {/* viewport */}
                <div style={{ width: "100%", aspectRatio: "16/9", background: "#05070a", position: "relative", display: "flex", alignItems: "center", justifyContent: "center", overflow: "hidden" }}>
                    {puedeVer && row.tiene_video && row.video_id ? (
                        <video
                            key={row.video_id}
                            controls
                            autoPlay
                            loop
                            style={{ width: "100%", height: "100%", objectFit: "cover" }}
                            src={`${import.meta.env.VITE_API_URL}/monitoreo/evidencia/video/stream/by-id/${row.video_id}?token=${localStorage.getItem("access_token")}`}
                        />
                    ) : puedeVer && row.frame_b64 ? (
                        <>
                            <img
                                src={`data:image/jpeg;base64,${row.frame_b64}`}
                                alt="evidencia"
                                style={{ width: "100%", height: "100%", objectFit: "cover" }}
                            />
                            <div style={{ position: "absolute", bottom: 8, left: 8, background: "rgba(0,0,0,.6)", color: "#94a3b8", fontSize: 10, padding: "2px 8px", borderRadius: 3 }}>
                                Frame estático · sin video disponible
                            </div>
                        </>
                    ) : puedeVer ? (
                        <>
                            <div style={{ textAlign: "center" }}>
                                <div style={{ fontSize: 44, marginBottom: 6 }}>{row.fuego > 0 ? <RiFireFill size={18} color="#eed4d4" /> : row.humo > 0 ? <FaCamera size={18} color="#94a3b8" /> : <TbWind size={18} color="#11458f" />}</div>
                                <div style={{ color: "#a6b2c2", fontSize: 10, fontFamily: "monospace" }}>{row.nombre_camara} · LIVE</div>
                            </div>
                            {row.fuego > 0 && (
                                <div style={{ position: "absolute", top: "18%", left: "22%", width: "52%", height: "54%", border: "2px solid #ef4444", borderRadius: 3, pointerEvents: "none" }}>
                                    <span style={{ position: "absolute", top: -20, left: 0, background: "#e91e1e", color: "#fff", fontSize: 10, fontWeight: 700, padding: "1px 6px", borderRadius: 3 }}>FUEGO {row.confianza}%</span>
                                </div>
                            )}
                            {row.humo > 0 && (
                                <div style={{ position: "absolute", top: "40%", left: "10%", width: "40%", height: "30%", border: "2px solid #64748b", borderRadius: 3, pointerEvents: "none" }}>
                                    <span style={{ position: "absolute", top: -20, left: 0, background: "#00cc11", color: "#fff", fontSize: 10, fontWeight: 700, padding: "1px 6px", borderRadius: 3 }}>HUMO {row.confianza}%</span>
                                </div>
                            )}
                            <div style={{ position: "absolute", top: 8, left: 8, background: "rgba(239,68,68,.85)", color: "#fff", fontSize: 10, fontWeight: 700, padding: "2px 8px", borderRadius: 3, display: "flex", alignItems: "center", gap: 5 }}>
                                <span style={{ width: 5, height: 5, borderRadius: "50%", background: "#fff", animation: "wsPulse 1.5s infinite" }} /> EN VIVO
                            </div>
                        </>
                    ) : (
                        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 10, padding: "24px 20px", textAlign: "center" }}>
                            <BiLock size={28} color="#b8c7db" />
                            <p style={{ fontSize: 12, color: "#c3d8f5", lineHeight: 1.6, margin: 0 }}>
                                Stream no disponible.<br />Solo visible en alertas<br /><strong>HIGH</strong> y <strong>CRITICAL</strong>.
                            </p>
                        </div>
                    )}
                </div>

                {/* badges fuego/humo */}
                <div style={{ padding: "10px 14px", borderTop: "1px solid #0f172a", display: "flex", gap: 8, flexWrap: "wrap" }}>
                    {row.fuego > 0 && (
                        <span style={{ display: "inline-flex", alignItems: "center", gap: 5, fontSize: 12, fontWeight: 700, padding: "4px 10px", borderRadius: 5, background: "#f30000a4", color: "#f5e5e5", border: "1px solid #ef444444" }}>
                            <RiFireFill size={18} color="#eed4d4" /> Fuego detectado: {row.confianza}% confianza
                        </span>
                    )}
                    {row.humo > 0 && (
                        <span style={{ display: "inline-flex", alignItems: "center", gap: 5, fontSize: 12, fontWeight: 700, padding: "4px 10px", borderRadius: 5, background: "#64748b22", color: "#94a3b8", border: "1px solid #64748b44" }}>
                            <TbWind size={18} color="#94a3b8" /> Humo detectado · {row.confianza}% confianza
                        </span>
                    )}
                </div>

                {/* info grid */}
                <div style={{ padding: "10px 14px 14px" }}>
                    <div style={{ display: "grid", gridTemplateColumns: "55px minmax(0,1fr) 55px 40px 65px", gap: 4, alignItems: "start" }}>
                        {[
                            ["Cámara", row.nombre_camara],
                            ["Tipo", row.tipo_camara],
                            ["Hora", row.hora],
                            ["Nivel", row.nivel],
                            ["Residente", row.residente],
                            ["Estado", row.activa ? "Activa" : "Inactiva"],
                        ].map(([lbl, val]) => (
                            <div key={lbl}>
                                <span style={{ fontSize: 10, color: "#8f969e", display: "block", marginBottom: 2, textTransform: "uppercase", letterSpacing: "0.05em" }}>{lbl}</span>
                                <span style={{ fontSize: 12, fontWeight: 600, color: "#f1f5f9" }}>{val}</span>
                            </div>
                        ))}
                    </div>

                    {/* barra confianza */}
                    <div style={{ marginBottom: 16 }}>
                        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 10, color: "#9ba1aa", marginBottom: 4 }}>
                            <span style={{ textTransform: "uppercase", letterSpacing: "0.05em" }}>Confianza</span>
                            <span style={{ fontWeight: 700, color: row.confianza > 80 ? "#e06565" : row.confianza > 50 ? "#f97316" : "#22c55e" }}>{row.confianza}%</span>
                        </div>
                        <div style={{ height: 6, background: "#0f172a", borderRadius: 3, overflow: "hidden" }}>
                            <div style={{ height: "100%", width: `${row.confianza}%`, borderRadius: 3, transition: "width 0.4s", background: row.confianza > 80 ? "#e21111" : row.confianza > 50 ? "#f97316" : "#22c55e" }} />
                        </div>
                    </div>

                    {/* botones descarga */}
                    <div style={{ display: "flex", gap: 8 }}>
                        <button onClick={handleDescargarPDF} disabled={descargandoPDF}
                            style={{
                                flex: 1, display: "flex", alignItems: "center", justifyContent: "center", gap: 6,
                                padding: "10px 0", borderRadius: 7, border: "none",
                                background: descargandoPDF ? "#4b5563" : "#9436f1",
                                color: "#fff", fontSize: 13, fontWeight: 600,
                                cursor: descargandoPDF ? "not-allowed" : "pointer",
                            }}>
                            <MdDownload /> {descargandoPDF ? "Generando..." : "Descargar PDF"}
                        </button>
                        <button onClick={handleDescargarMP4} disabled={descargandoMP4 || !row.tiene_evidencia}
                            title={!row.tiene_video ? "Sin video disponible" : "Descargar video con boxes"}
                            style={{
                                flex: 1, display: "flex", alignItems: "center", justifyContent: "center", gap: 6,
                                padding: "10px 0", borderRadius: 7, border: "none",
                                background: !row.tiene_video ? "#0f172a" : descargandoMP4 ? "#4b5563" : "#0f4c8a",
                                color: !row.tiene_evidencia ? "#334155" : "#fff",
                                fontSize: 13, fontWeight: 600,
                                cursor: (!row.tiene_evidencia || descargandoMP4) ? "not-allowed" : "pointer",
                                border: !row.tiene_evidencia ? "1px solid #1e293b" : "none",
                            }}>
                            <MdDownload /> {descargandoMP4 ? "Descargando..." : "Descargar MP4"}
                        </button>
                    </div>
                </div>
            </div>

            {/* fullscreen */}
            {fullscreen && puedeVer && (
                <div onClick={() => setFullscreen(false)}
                    style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,.92)", zIndex: 9999, display: "flex", alignItems: "center", justifyContent: "center" }}>
                    <div onClick={e => e.stopPropagation()}
                        style={{ width: "min(90vw,900px)", aspectRatio: "16/9", background: "#0a0f1e", borderRadius: 12, position: "relative", overflow: "hidden", display: "flex", alignItems: "center", justifyContent: "center" }}>
                        <button onClick={() => setFullscreen(false)}
                            style={{ position: "absolute", top: 12, right: 12, background: "rgba(0,0,0,.6)", border: "none", color: "#fff", width: 34, height: 34, borderRadius: "50%", cursor: "pointer", fontSize: 18, display: "flex", alignItems: "center", justifyContent: "center" }}>
                            <BiX />
                        </button>
                        {row.frame_b64 ? (
                            <img src={`data:image/jpeg;base64,${row.frame_b64}`} alt="fullscreen"
                                style={{ width: "100%", height: "100%", objectFit: "contain" }} />
                        ) : (
                            <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 14 }}>
                                <span>{row.fuego > 0 ? <RiFireFill size={60} color="#ef4444" /> : <FaCamera size={60} color="#94a3b8" />}</span>
                                <span style={{ color: "#64748b", fontSize: 13, fontFamily: "monospace" }}>{row.nombre_camara} · EN VIVO</span>
                                {row.fuego > 0 && (
                                    <div style={{ background: "rgba(239,68,68,.15)", border: "2px solid #ef4444", color: "#ef4444", padding: "6px 20px", borderRadius: 8, fontSize: 13, fontWeight: 600 }}>
                                        FUEGO detectado · {row.confianza}% confianza
                                    </div>
                                )}
                            </div>
                        )}
                    </div>
                </div>
            )}
        </>
    );
}

function LiveFrameModal({ residente, onClose }) {
    const canView = ["HIGH", "CRITICAL"].includes(residente.nivel);

    return (
        <div style={{
            position: "fixed", inset: 0, background: "rgba(0,0,0,.85)",
            zIndex: 9999, display: "flex", alignItems: "center", justifyContent: "center",
            fontFamily: "Inter, sans-serif"
        }} onClick={onClose}>
            <div style={{
                width: "min(92vw, 860px)", background: "#0f172a",
                borderRadius: 12, overflow: "hidden",
                border: "1px solid #1e293b"
            }} onClick={e => e.stopPropagation()}>

                {/* header */}
                <div style={{ padding: "14px 18px", borderBottom: "1px solid #1e293b", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <div>
                        <span style={{ fontSize: 15, fontWeight: 700, color: "#f1f5f9" }}>{residente.residente}</span>
                        <span style={{ fontSize: 11, color: "#64748b", fontFamily: "monospace", marginLeft: 10 }}>{residente.location_id}</span>
                    </div>
                    <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                        <span style={{
                            fontSize: 11, fontWeight: 700, padding: "3px 10px", borderRadius: 4,
                            background: nivelBg(residente.nivel), color: nivelColor(residente.nivel),
                            border: `1px solid ${nivelColor(residente.nivel)}44`
                        }}>{residente.nivel}</span>
                        <button onClick={onClose} style={{ background: "transparent", border: "none", color: "#94a3b8", cursor: "pointer", fontSize: 18 }}>✕</button>
                    </div>
                </div>

                {/* body */}
                <div style={{ position: "relative", background: "#020617" }}>
                    {canView && residente.frame_b64 ? (
                        <div style={{ position: "relative" }}>
                            <img
                                src={`data:image/jpeg;base64,${residente.frame_b64}`}
                                alt="frame evidencia"
                                style={{ width: "100%", display: "block", maxHeight: "60vh", objectFit: "contain" }}
                            />
                            {/* boxes CSS sobre el frame */}
                            {residente.boxes?.map((box, i) => {
                                const isImg = document.querySelector(".live-frame-img");
                                return null; // los boxes ya están quemados en el frame por OpenCV
                            })}
                            <div style={{
                                position: "absolute", top: 10, left: 10,
                                background: "rgba(239,68,68,.9)", color: "#fff",
                                fontSize: 10, fontWeight: 700, padding: "3px 8px", borderRadius: 3,
                                display: "flex", alignItems: "center", gap: 5
                            }}>
                                <span style={{ width: 5, height: 5, borderRadius: "50%", background: "#fff", animation: "wsPulse 1.5s infinite" }} />
                                ÚLTIMO FRAME GUARDADO
                            </div>
                        </div>
                    ) : canView && !residente.frame_b64 ? (
                        <div style={{ padding: "60px 20px", textAlign: "center" }}>
                            <BiWifiOff size={32} color="#475569" style={{ marginBottom: 12 }} />
                            <p style={{ color: "#64748b", fontSize: 13 }}>No hay frame guardado aún para este evento.</p>
                        </div>
                    ) : (
                        <div style={{ padding: "60px 20px", textAlign: "center" }}>
                            <BiLock size={32} color="#475569" style={{ marginBottom: 12 }} />
                            <p style={{ color: "#64748b", fontSize: 13, lineHeight: 1.7 }}>
                                Vista restringida por política de privacidad.<br />
                                Solo disponible en alertas <strong style={{ color: "#f97316" }}>HIGH</strong> y <strong style={{ color: "#ef4444" }}>CRITICAL</strong>.
                            </p>
                        </div>
                    )}
                </div>

                {/* footer */}
                <div style={{ padding: "12px 18px", borderTop: "1px solid #1e293b", display: "flex", gap: 16, flexWrap: "wrap" }}>
                    {residente.fuego > 0 && (
                        <span style={{ fontSize: 12, color: "#fca5a5", display: "flex", alignItems: "center", gap: 5 }}>
                            <RiFireFill color="#ef4444" /> Fuego detectado · {residente.confianza}% confianza
                        </span>
                    )}
                    {residente.humo > 0 && (
                        <span style={{ fontSize: 12, color: "#94a3b8", display: "flex", alignItems: "center", gap: 5 }}>
                            <TbWind /> Humo detectado · {residente.confianza}% confianza
                        </span>
                    )}
                    <span style={{ marginLeft: "auto", fontSize: 11, color: "#475569" }}>
                        Score: {residente.score}
                    </span>
                </div>
            </div>
        </div>
    );
}

function ResidenteCard({ residente, onVerEnVivo }) {
    const canView = ["HIGH", "CRITICAL"].includes(residente.nivel);
    const color = nivelColor(residente.nivel);

    if (residente.camaras.length === 0) return null;

    return (
        <>
            {residente.camaras.map((cam, i) => (
                <tr key={cam.id} style={{
                    borderBottom: "0.5px solid #1e293b",
                    background: i % 2 === 0 ? "transparent" : "rgba(255,255,255,.02)"
                }}>
                    {/* Thumbnail + nombre cámara */}
                    <td style={{ padding: "10px 14px" }}>
                        <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
                            <div style={{
                                width: 140, height: 96, borderRadius: 6, overflow: "hidden",
                                background: "#020617", border: "1px solid #1e293b",
                                display: "flex", alignItems: "center", justifyContent: "center",
                                flexShrink: 0, position: "relative"
                            }}>
                                {canView && residente.frame_b64 ? (
                                    <img src={`data:image/jpeg;base64,${residente.frame_b64}`}
                                        alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                                ) : cam.url_stream ? (
                                    <>
                                        <img
                                            src={`${cam.url_stream.replace("/video", "")}/shot.jpg`}
                                            alt=""
                                            style={{ width: "100%", height: "100%", objectFit: "cover", filter: "blur(3px) brightness(0.35)", position: "absolute", inset: 0 }}
                                            onError={(e) => { e.target.style.display = "none"; }}
                                        />
                                        <BiLock size={12} color="#475569" style={{ position: "relative", zIndex: 1 }} />
                                    </>
                                ) : (
                                    <BiSolidWebcam size={16} color="#334155" />
                                )}
                            </div>
                            <div>
                                <div style={{ fontSize: 13, fontWeight: 600, color: "#e2e8f0" }}>{cam.nombre}</div>
                                {cam.ubicacion && cam.ubicacion !== "—" && (
                                    <span style={{ fontSize: 10, padding: "1px 6px", borderRadius: 3, background: "#1e3a5f", color: "#60a5fa", marginTop: 3, display: "inline-block" }}>
                                        {cam.ubicacion}
                                    </span>
                                )}
                            </div>
                        </div>
                    </td>

                    {/* Residente / Ubicación */}
                    <td style={{ padding: "10px 14px" }}>
                        <div style={{ fontSize: 13, color: "#cbd5e1" }}>{residente.residente}</div>
                        <div style={{ fontSize: 11, color: "#475569", marginTop: 2 }}>{residente.location_id}</div>
                    </td>

                    {/* Tipo */}
                    <td style={{ padding: "10px 14px" }}>
                        <span style={{
                            fontSize: 11, fontWeight: 600, padding: "2px 8px", borderRadius: 4,
                            background: cam.tipo === "RGB" ? "#ff0095" : "#d400ff",
                            color: cam.tipo === "RGB" ? "#ffffff" : "#ffffff",
                        }}>{cam.tipo}</span>
                    </td>

                    {/* Estado */}
                    <td style={{ padding: "10px 14px" }}>
                        <span style={{
                            fontSize: 11, fontWeight: 600, padding: "2px 8px", borderRadius: 4,
                            background: cam.activa ? "#6fff5c8c" : "#ff00009f",
                            color: cam.activa ? "#ffffff" : "#ffffff",

                        }}>
                            {cam.activa ? "● Online" : "● Offline"}
                        </span>
                    </td>

                    {/* Nivel riesgo */}
                    <td style={{ padding: "10px 14px" }}>
                        <span style={{
                            fontSize: 10, fontWeight: 700, padding: "2px 8px", borderRadius: 4,
                            background: nivelBg(residente.nivel), color,
                            border: `1px solid ${color}44`,
                        }}>{residente.nivel}</span>
                    </td>

                    {/* Última conexión */}
                    <td style={{ padding: "10px 14px", fontSize: 11, color: "#475569", whiteSpace: "nowrap" }}>
                        {residente.ultima_conexion || "—"}
                    </td>

                    {/* Ver stream */}
                    <td style={{ padding: "10px 14px" }}>
                        <button
                            onClick={() => canView && onVerEnVivo(residente)}
                            disabled={!canView}
                            title={!canView ? "Solo disponible en HIGH/CRITICAL" : "Ver último frame"}
                            style={{
                                display: "flex", alignItems: "center", gap: 5,
                                padding: "5px 10px", borderRadius: 6, fontSize: 12, fontWeight: 600,
                                cursor: canView ? "pointer" : "not-allowed",
                                border: `1px solid ${canView ? color + "66" : "#1e293b"}`,
                                background: canView ? color + "15" : "transparent",
                                color: canView ? color : "#334155",
                                whiteSpace: "nowrap",
                            }}
                        >
                            {canView ? <BiPlay size={12} /> : <BiLock size={12} />}
                            {canView ? "Ver stream" : "Privado"}
                        </button>
                    </td>
                </tr>
            ))}
        </>
    );
}

//historial
function HistorialDetecciones() {
    const role = getRole();

    const [residentes, setResidentes] = useState([]);
    const [loadingLive, setLoadingLive] = useState(true);
    const [modalData, setModalData] = useState(null);

    const [historial, setHistorial] = useState([]);
    const [loadingHist, setLoadingHist] = useState(true);
    const [filtroResidente, setFiltroResidente] = useState("Todos");
    const [filtroTipo, setFiltroTipo] = useState("Todos");
    const [streamRow, setStreamRow] = useState(null);
    const [page, setPage] = useState(1);
    const [totalPages, setTotalPages] = useState(1);
    const [vistaActiva, setVistaActiva] = useState("historial");

    const cargarLive = async () => {
        try {
            const res = await obtenerMonitorLive();
            const data = res.data;
            data.sort((a, b) => (NIVEL_ORDER[b.nivel] ?? 0) - (NIVEL_ORDER[a.nivel] ?? 0));
            setResidentes(data);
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
            const res = await obtenerHistorial();
            const arr = Array.isArray(res.data) ? res.data : (res.data.data ?? []);
            setHistorial(arr.filter(d => ["HIGH", "CRITICAL"].includes(d.nivel)));
            setTotalPages(res.data.pages ?? 1);
        } catch (err) {
            console.error("Error historial:", err);
        } finally {
            setLoadingHist(false);
        }
    };

    useEffect(() => { cargar(); }, [page]);

    const handleDescargarJSON = (row) => {
        const blob = new Blob([JSON.stringify({
            id_residencia: row.location_id, residente: row.residente,
            camara: row.nombre_camara, camera_id: row.camera_id,
            tipo_camara: row.tipo_camara, ubicacion: row.ubicacion_camara,
            deteccion: { fuego: row.fuego, humo: row.humo, confianza: `${row.confianza}%` },
            nivel_riesgo: row.nivel, timestamp: row.timestamp, hora: row.hora,
        }, null, 2)], { type: "application/json" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a"); a.href = url;
        a.download = `evidencia_${row.camera_id?.slice(-8) || "cam"}_${Date.now()}.json`;
        a.click(); URL.revokeObjectURL(url);
    };

    const handleExportarExcel = () => {
        const headers = ["ID Residencia", "Residente", "Cámara", "Tipo", "Fuego", "Humo", "Confianza %", "Nivel", "Score", "Hora", "Estado"];
        const filas = filtrados.map(d => [
            d.location_id, d.residente, d.nombre_camara, d.tipo_camara,
            d.fuego, d.humo, d.confianza, d.nivel, d.score ?? "—", d.hora,
            d.activa ? "Activa" : "Inactiva"
        ]);
        const csv = [headers, ...filas]
            .map(row => row.map(v => `"${String(v ?? "").replace(/"/g, '""')}"`).join(";"))
            .join("\n");
        const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a"); a.href = url;
        a.download = `alertas_${new Date().toISOString().slice(0, 10)}.csv`;
        a.click(); URL.revokeObjectURL(url);
    };

    const residentes_unico = [...new Set(historial.map(d => d.residente))];
    const filtrados = historial.filter(d => {
        if (filtroResidente !== "Todos" && d.residente !== filtroResidente) return false;
        if (filtroTipo !== "Todos" && d.tipo_camara !== filtroTipo) return false;
        return true;
    });

    // Helper: extrae número de dpto del location_id (último segmento tras el guion)
    const getDpto = (location_id) => location_id?.split("-").at(-1) ?? location_id;

    const isAdminLocal = role === "adminlocal";

    return (
        <div className="reportes-containe1r" style={{ fontFamily: "Inter, sans-serif" }}>

            {/* ── HEADER ── */}
            <header className="reportes-header1" style={{ marginBottom: 16 }}>
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                        <span style={{ width: 10, height: 10, borderRadius: "50%", background: "#b108ff", boxShadow: "0 0 8px #dba3ec1e", flexShrink: 0 }} />
                        <h2 style={{ margin: 0, fontSize: 20, fontWeight: 700, color: "#f1f5f9", letterSpacing: "0.02em" }}>
                            Monitoreo de Cámaras
                        </h2>
                    </div>
                    <button
                        onClick={handleExportarExcel}
                        style={{
                            display: "flex", alignItems: "center", gap: 6,
                            padding: "8px 16px", borderRadius: 3,
                            border: "1px solid #05642d", background: "#217a30",
                            color: "#ffffff", fontSize: 13, fontWeight: 600,
                            cursor: "pointer", fontFamily: "Inter, sans-serif",
                        }}
                    >
                        <RiFileExcel2Fill /> Exportar Excel
                    </button>
                </div>
                <div style={{ height: 1, background: "1px #283441", margin: "10px 0 0" }} />
            </header>

            {/* ── KPIs ── */}
            <div className="monitor-kpis" style={{ marginBottom: 16, gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))" }}>
                {[
                    { label: "Total cámaras", valor: residentes.reduce((acc, r) => acc + r.camaras.length, 0), icono: totalIcon, bg: "rgb(17, 142, 151)" },
                    { label: "Total alertas", valor: historial.length, icono: alertIcon, bg: "rgb(17, 142, 151)" },
                    { label: "Fuego detectado", valor: historial.filter(d => d.fuego > 0).length, icono: fireIcon, bg: "rgb(17, 142, 151)" },
                    { label: "Humo detectado", valor: historial.filter(d => d.humo > 0).length, icono: smokeIcon, bg: "rgb(17, 142, 151)" },
                ].map(({ label, valor, icono, bg }) => (
                    <div key={label} className="kpi-card" style={{ display: "flex", alignItems: "center", gap: 12, background: bg, border: "none" }}>
                        <div style={{
                            width: 46, height: 46, borderRadius: "50%",
                            background: "rgba(12, 12, 12, 0.36)",
                            display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0
                        }}>
                            <img src={icono} style={{ width: 28, height: 28, objectFit: "contain" }} />
                        </div>
                        <div>
                            <span style={{ fontSize: 11, color: "#e0d8f0", display: "block", marginBottom: 2, textTransform: "uppercase", letterSpacing: "0.05em" }}>{label}</span>
                            <h3 style={{ margin: 0, color: "#ffffff", fontSize: 22, fontWeight: 700 }}>{valor}</h3>
                        </div>
                    </div>
                ))}
            </div>

            {/* ── TABS ── */}
            <div style={{ display: "flex", alignItems: "center", borderBottom: "1px solid #1e293b", marginBottom: 20 }}>
                <button
                    onClick={() => setVistaActiva("historial")}
                    onMouseEnter={e => { if (vistaActiva !== "historial") e.currentTarget.style.color = "#e2e8f0"; }}
                    onMouseLeave={e => { if (vistaActiva !== "historial") e.currentTarget.style.color = "#64748b"; }}
                    style={{
                        background: "transparent", border: "none",
                        borderBottom: `4px solid ${vistaActiva === "historial" ? "#a200ff" : "transparent"}`,
                        color: vistaActiva === "historial" ? "#ffffff" : "#64748b",
                        padding: "10px 20px", fontSize: 13,
                        fontWeight: vistaActiva === "historial" ? 600 : 400,
                        cursor: "pointer", marginBottom: -1,
                        transition: "color 0.15s", fontFamily: "Inter, sans-serif",
                    }}
                >
                    Historial de alertas
                </button>

                <button
                    onClick={() => setVistaActiva("monitor")}
                    onMouseEnter={e => { if (vistaActiva !== "monitor") e.currentTarget.style.color = "#e2e8f0"; }}
                    onMouseLeave={e => { if (vistaActiva !== "monitor") e.currentTarget.style.color = "#64748b"; }}
                    style={{
                        background: "transparent", border: "none",
                        borderBottom: `4px solid ${vistaActiva === "monitor" ? "#a200ff" : "transparent"}`,
                        color: vistaActiva === "monitor" ? "#ffffff" : "#64748b",
                        padding: "10px 20px", fontSize: 13,
                        fontWeight: vistaActiva === "monitor" ? 600 : 400,
                        cursor: "pointer", marginBottom: -1,
                        transition: "color 0.15s", fontFamily: "Inter, sans-serif",
                        display: "flex", alignItems: "center", gap: 7,
                    }}
                >
                    <span style={{
                        width: 6, height: 6, borderRadius: "50%", background: "#0ac54f",
                        animation: "wsPulse 1.5s infinite", display: "inline-block",
                    }} />
                    Monitor en vivo
                </button>

                {vistaActiva === "historial" && (
                    <button
                        onClick={cargar}
                        onMouseEnter={e => e.currentTarget.style.color = "#e2e8f0"}
                        onMouseLeave={e => e.currentTarget.style.color = "#64748b"}
                        style={{
                            marginLeft: "auto", background: "transparent", border: "none",
                            borderBottom: "2px solid transparent", color: "#64748b",
                            padding: "10px 16px", fontSize: 13, cursor: "pointer",
                            marginBottom: -1, fontFamily: "Inter, sans-serif",
                            display: "flex", alignItems: "center", gap: 6, transition: "color 0.15s",
                        }}
                    >
                        <RxUpdate size={13} /> Actualizar
                    </button>
                )}
            </div>

            {/* ── VISTA: MONITOR EN VIVO ── */}
            {vistaActiva === "monitor" && (
                <div>
                    {loadingLive && residentes.length === 0 ? (
                        <div style={{ color: "#9a9da0", padding: "20px 0", fontSize: 13 }}>Cargando residentes...</div>
                    ) : residentes.length === 0 ? (
                        <div style={{ color: "#ececec", padding: "20px 0", fontSize: 13 }}>Sin residentes registrados.</div>
                    ) : (
                        <div style={{ overflowX: "auto", background: "#332d5f69", borderRadius: 6 }}>
                            <table style={{ width: "100%", borderCollapse: "collapse" }}>
                                <thead>
                                    <tr style={{ borderBottom: "2px solid #433664fa" }}>
                                        {/* COLUMNA 1: superadmin ve "Cámara", adminlocal ve "Cámara" (igual) */}
                                        {[
                                            "Cámara",
                                            "Residente / Ubicación",
                                            "Tipo",
                                            "Estado",
                                            "Riesgo",
                                            "Última conexión",
                                            "Acción",
                                        ].map(h => (
                                            <th key={h} style={{ padding: "8px 14px", textAlign: "left", fontSize: 11, fontWeight: 500, color: "#d0d2d4" }}>{h}</th>
                                        ))}
                                    </tr>
                                </thead>
                                <tbody>
                                    {residentes.map(r => (
                                        <ResidenteCard key={r.location_id} residente={r} onVerEnVivo={setModalData} />
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </div>
            )}

            {/* ── VISTA: HISTORIAL ── */}
            {vistaActiva === "historial" && (
                <>
                    {/* Filtros */}
                    <div style={{ background: "#1e2038", borderRadius: 6, padding: "12px 16px", marginBottom: 16 }}>
                        <div style={{ display: "flex", gap: 12, alignItems: "flex-end", flexWrap: "wrap" }}>
                            <div style={{ display: "flex", flexDirection: "column", gap: 5, flex: "1 1 200px", minWidth: 160 }}>
                                <label style={{ fontSize: 12, color: "#a4a9af", fontWeight: 500, letterSpacing: ".05em" }}>Residente</label>
                                <select className="al-filtro-select" value={filtroResidente} onChange={e => setFiltroResidente(e.target.value)}>
                                    <option value="Todos">Todos los residentes</option>
                                    {residentes_unico.map(r => <option key={r} value={r}>{r}</option>)}
                                </select>
                            </div>
                            <div style={{ display: "flex", flexDirection: "column", gap: 5, flex: "1 1 160px", minWidth: 140 }}>
                                <label style={{ fontSize: 12, color: "#727a85", fontWeight: 500, letterSpacing: ".05em" }}>Tipo</label>
                                <select className="al-filtro-select" value={filtroTipo} onChange={e => setFiltroTipo(e.target.value)}>
                                    <option value="Todos">Todos los tipos</option>
                                    <option>RGB</option>
                                    <option>Térmica</option>
                                </select>
                            </div>
                            <button
                                className="al-filtro-clear"
                                onClick={() => { setFiltroResidente("Todos"); setFiltroTipo("Todos"); }}
                                style={{ alignSelf: "flex-end", whiteSpace: "nowrap" }}
                            >
                                Limpiar
                            </button>
                        </div>
                    </div>

                    {/* Tabla historial */}
                    <div className="table-card1">
                        {loadingHist ? (
                            <div style={{ color: "#475569", padding: "10px 0", fontSize: 13 }}>Cargando historial...</div>
                        ) : (
                            <div className="monitor-history-container">
                                <div style={{ flex: 1, minWidth: 0 }}>
                                    <div className="report-section1">
                                        <div style={{ overflowX: "auto" }}>
                                            <table className="report-table">
                                                <thead>
                                                    <tr>
                                                        {/* ── COLUMNA 1: título cambia según rol ── */}
                                                        <th>{isAdminLocal ? "Departamento" : "ID residencia"}</th>
                                                        <th>Residente</th>
                                                        <th>Cámara</th>
                                                        <th>Tipo</th>
                                                        <th>Detección</th>
                                                        <th>Confianza</th>
                                                        <th>Riesgo</th>
                                                        <th>Origen</th>
                                                        <th>Estado</th>
                                                        <th>{isAdminLocal ? "" : "Ver"}</th>
                                                    </tr>
                                                </thead>
                                                <tbody>
                                                    {filtrados.length === 0 ? (
                                                        <tr>
                                                            <td colSpan={10} style={{ textAlign: "center", padding: "2rem", color: "#9ca3af" }}>Sin detecciones</td>
                                                        </tr>
                                                    ) : filtrados.map((d, i) => {
                                                        const isSelected = streamRow?.camera_id === d.camera_id && streamRow?.hora === d.hora;
                                                        return (
                                                            <tr key={i} style={{ background: isSelected ? "rgba(194,158,255,0.06)" : undefined }}>

                                                                {/* ── COLUMNA 1: superadmin ve ID completo, adminlocal ve Dpto. ── */}
                                                                <td>
                                                                    {isAdminLocal ? (
                                                                        <div>
                                                                            <span style={{ fontSize: 13, fontWeight: 700, color: "#e2e8f0" }}>
                                                                                Dpto. {getDpto(d.location_id)}
                                                                            </span>
                                                                            <br />

                                                                        </div>
                                                                    ) : (
                                                                        <code style={{ fontSize: 12, color: "#b3b7c0", background: "rgba(19,19,19,0.74)", padding: "2px 5px", borderRadius: 4 }}>
                                                                            {d.location_id}
                                                                        </code>
                                                                    )}
                                                                </td>

                                                                {/* Residente */}
                                                                <td>
                                                                    <strong>{d.residente}</strong><br />
                                                                    <small className="text-muted">{d.ubicacion_camara}</small>
                                                                </td>

                                                                {/* Cámara */}
                                                                <td>
                                                                    {d.nombre_camara}<br />
                                                                    <small style={{ fontFamily: "monospace", fontSize: 10, color: "#9ca3af" }}>{d.camera_id?.slice(-8)}</small>
                                                                </td>

                                                                {/* Tipo */}
                                                                <td>{d.tipo_camara}</td>

                                                                {/* Detección */}
                                                                <td>
                                                                    {d.fuego > 0 && (
                                                                        <span style={{ display: "inline-flex", alignItems: "center", gap: 5, fontSize: 11, color: "#ec5555" }}>
                                                                            <RiFireFill size={16} color="#cc3131" /> Fuego ({d.fuego})
                                                                        </span>
                                                                    )}
                                                                    {d.humo > 0 && (
                                                                        <span style={{ display: "inline-flex", alignItems: "center", gap: 5, fontSize: 11, color: "#94a3b8" }}>
                                                                            <TbAlarmSmoke size={16} color="#94a3b8" /> Humo ({d.humo})
                                                                        </span>
                                                                    )}
                                                                    {d.fuego === 0 && d.humo === 0 && (
                                                                        <span style={{ fontSize: 11, color: "#9ca3af" }}>—</span>
                                                                    )}
                                                                </td>

                                                                {/* Confianza */}
                                                                <td>
                                                                    <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                                                                        <div style={{ flex: 1, height: 4, background: "#1e293b", borderRadius: 2, overflow: "hidden", minWidth: 40 }}>
                                                                            <div style={{
                                                                                height: "100%", width: `${d.confianza}%`, borderRadius: 2,
                                                                                background: d.confianza > 80 ? "#ef4444" : d.confianza > 50 ? "#f59e0b" : "#22c55e"
                                                                            }} />
                                                                        </div>
                                                                        <span style={{ fontSize: 11, fontWeight: 700, minWidth: 28 }}>{d.confianza}%</span>
                                                                    </div>
                                                                </td>

                                                                {/* Riesgo */}
                                                                <td>
                                                                    <span style={{ display: "inline-flex", alignItems: "center", gap: 5, background: "#121214fd", padding: "4px 10px", borderRadius: 99 }}>
                                                                        <FaCircle style={{ fontSize: 10, color: nivelBg(d.nivel) }} />
                                                                        <span style={{ fontSize: 10, color: nivelColor(d.nivel) === "#ffffff" ? "#e2e8f0" : nivelColor(d.nivel) }}>
                                                                            {d.nivel}
                                                                        </span>
                                                                    </span>
                                                                </td>

                                                                {/* Origen */}
                                                                <td>
                                                                    {d.fuego > 0 && (
                                                                        <span style={{ display: "inline-flex", alignItems: "center", gap: 5, fontSize: 11, color: "#ff009d", background: "#141414", borderRadius: 6, padding: "3px 10px", fontWeight: "bold" }}>
                                                                            <BiWebcam size={14} color="#f8f8f8" /> Cámara
                                                                        </span>
                                                                    )}
                                                                    {d.humo > 0 && (
                                                                        <span style={{ display: "inline-flex", alignItems: "center", gap: 5, fontSize: 11, color: "#ff00aa", background: "#1a1919", borderRadius: 6, padding: "3px 10px", fontWeight: "bold" }}>
                                                                            <BiWebcam size={14} color="#fdfdfd" /> Cámara
                                                                        </span>
                                                                    )}
                                                                    {d.fuego === 0 && d.humo === 0 && (
                                                                        <span style={{ display: "inline-flex", alignItems: "center", gap: 5, fontSize: 11, color: "#09ff00", background: "#0d0e0d", borderRadius: 6, padding: "3px 10px", fontWeight: "bold" }}>
                                                                            <MdSensors size={14} color="#fefffe" /> Sensores
                                                                        </span>
                                                                    )}
                                                                </td>

                                                                {/* Estado */}
                                                                <td>
                                                                    <span className={`badge ${d.activa ? "badge-online" : "badge-offline"}`}>
                                                                        {d.activa ? "Activa" : "Inactiva"}
                                                                    </span>
                                                                </td>

                                                                {/* Ver evidencia */}
                                                                <td>
                                                                    {!isAdminLocal && (
                                                                        <button
                                                                            className="btn-stream"
                                                                            style={isSelected ? { background: "rgba(124,58,237,.12)", borderColor: "#7c3aed", color: "#a78bfa" } : {}}
                                                                            onClick={() => setStreamRow(isSelected ? null : d)}
                                                                        >
                                                                            <BiPlay size={12} /> Evidencia
                                                                        </button>
                                                                    )}
                                                                </td>

                                                            </tr>
                                                        );
                                                    })}
                                                </tbody>
                                            </table>

                                            {/* Paginación */}
                                            <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 4, padding: "16px 0" }}>
                                                <button
                                                    onClick={() => setPage(p => Math.max(1, p - 1))}
                                                    disabled={page === 1}
                                                    style={{ padding: "6px 12px", borderRadius: 6, border: "1px solid #1e293b", background: "transparent", cursor: page === 1 ? "not-allowed" : "pointer", color: page === 1 ? "#334155" : "#94a3b8", fontSize: 13 }}
                                                >←</button>
                                                {Array.from({ length: totalPages }, (_, i) => i + 1)
                                                    .filter(p => p === 1 || p === totalPages || (p >= page - 2 && p <= page + 2))
                                                    .reduce((acc, p, idx, arr) => { if (idx > 0 && p - arr[idx - 1] > 1) acc.push("..."); acc.push(p); return acc; }, [])
                                                    .map((p, i) => p === "..." ? (
                                                        <span key={i} style={{ padding: "6px 4px", fontSize: 13, color: "#475569" }}>...</span>
                                                    ) : (
                                                        <button key={i} onClick={() => setPage(p)}
                                                            style={{ width: 32, height: 32, borderRadius: 6, border: page === p ? "none" : "1px solid #1e293b", background: page === p ? "#7c3aed" : "transparent", color: page === p ? "#fff" : "#94a3b8", fontWeight: page === p ? 700 : 400, cursor: "pointer", fontSize: 13 }}>
                                                            {p}
                                                        </button>
                                                    ))}
                                                <button
                                                    onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                                                    disabled={page === totalPages}
                                                    style={{ padding: "6px 12px", borderRadius: 6, border: "1px solid #1e293b", background: "transparent", cursor: page === totalPages ? "not-allowed" : "pointer", color: page === totalPages ? "#334155" : "#94a3b8", fontSize: 13 }}
                                                >→</button>
                                            </div>
                                        </div>
                                    </div>
                                </div>

                                {/* Panel de evidencia lateral */}
                                {streamRow && (
                                    <div style={{ width: "35%", flexShrink: 0, position: "sticky", top: 16 }}>
                                        <StreamPanel row={streamRow} role={role} onClose={() => setStreamRow(null)} />
                                    </div>
                                )}
                            </div>
                        )}
                    </div>
                </>
            )}

            {/* Modal frame en vivo */}
            {modalData && (
                <LiveFrameModal residente={modalData} onClose={() => setModalData(null)} />
            )}
        </div>
    );
}

export default function MonitoreoAI() {
    const role = getRole();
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

    if (["superadmin", "adminlocal"].includes(role)) {
        return <HistorialDetecciones />;
    }

    useEffect(() => {
        const cargarCamaras = async () => {
            try {
                const res = await obtenerCamarasUsuario();
                const cams = res.data.map(c => ({
                    id: c.id, name: c.nombre, zone: c.location_id,
                    ip: c.url_stream || "local",
                    type: c.tipo === "rgb" ? "RGB" : "Térmica",
                    isLocal: !c.url_stream,
                    status: c.activa ? "online" : "offline",
                    recording: false, detections: [], temp: null, area: null, nv: false,
                    filtroTermico: c.filtro_termico || false,
                }));
                setCameras(cams);
                if (cams.length > 0) setSelected(cams[0]);
            } catch (err) {
                console.error("Error cargando cámaras:", err);
            } finally {
                setLoading(false);
            }
        };
        cargarCamaras();
    }, []);

    useEffect(() => {
        const cargarAlertas = async () => {
            try {
                const res = await obtenerAlertasRecientes();
                setAlertasRecientes(res.data);
            } catch (err) {
                console.error("Error cargando alertas:", err);
            }
        };
        cargarAlertas();
    }, []);

    useEffect(() => {
        if (!selected || selected.isLocal || selected.status !== "online") return;
        const locationId = localStorage.getItem("location_id") || "test";

        const interval = setInterval(async () => {
            try {
                const streamUrl = selected.ip.startsWith("http") ? selected.ip : `http://${selected.ip}/video`;
                const res = await detectarStream(streamUrl, locationId, selected.type === "RGB" ? "rgb" : "thermal", selected.id);
                setRiskData(res.data.risk);
                const detecciones = res.data.detecciones.map(d => ({
                    label: d.class_id === 0 ? "FIRE" : "SMOKE",
                    conf: Math.round(d.confidence * 100),
                    color: d.class_id === 0 ? "#e00909" : "#28e602",
                    box: d.box
                }));
                if (res.data.frame_width) {
                    setFrameDims({ w: res.data.frame_width, h: res.data.frame_height });
                }

                setCameras(prev => prev.map(c =>
                    c.id === selected.id ? { ...c, detections: detecciones, status: "online" } : c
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
                console.error("Error detectando stream:", err);

                setCameras(prev => prev.map(c =>
                    c.id === selected.id ? { ...c, status: "offline", detections: [] } : c
                ));
                setStreamCamera(prev => prev?.id === selected.id ? { ...prev, status: "offline" } : prev);
                setRiskData(null);
            }
        }, 2000);

        return () => clearInterval(interval);
    }, [selected?.id, selected?.isLocal]);

    useEffect(() => {
        if (!selected || !selected.isLocal || selected.status !== "online") return;
        const locationId = localStorage.getItem("location_id") || "test";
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
                ws.send(await blob.arrayBuffer());
            }, "image/jpeg", 0.7);
        }, 2000);
        return () => { clearInterval(interval); ws.close(); };
    }, [selected?.id]);

    const handleAdd = async (cam) => {
        try {
            const locationId = localStorage.getItem("location_id") || "test";
            const res = await registrarCamara({
                nombre: cam.name, tipo: cam.type === "RGB" ? "rgb" : "thermal",
                location_id: locationId, ubicacion: cam.ubicacion,
                url_stream: cam.ip !== "local" ? cam.ip : null, activa: true,
                filtro_termico: cam.filtroTermico || false,
            });
            const nueva = { ...cam, id: res.data.camera.id };
            setCameras(prev => [...prev, nueva]);
            setSelected(nueva);
        } catch (err) { console.error("Error registrando cámara:", err); }
    };

    const handleDelete = async (id) => {
        try {
            await eliminarCamara(id);
            setCameras(prev => {
                const updated = prev.filter(c => c.id !== id);
                if (selected?.id === id) setSelected(updated[0] || null);
                return updated;
            });
            setPausedCams(prev => { const n = { ...prev }; delete n[id]; return n; });
        } catch (err) { console.error("Error eliminando cámara:", err); }
    };

    if (loading) return <div className="monitor-page"><p style={{ color: "#475569" }}>Cargando cámaras...</p></div>;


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
                {/* fondo blur */}
                <div style={{
                    position: "absolute", inset: 0,
                    backgroundImage: `url(${MonitoreoIcon})`,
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
                        <img src={MonitoreoIcon} alt="monitoreo" style={{ width: "100%", height: "100%", objectFit: "contain" }} />
                    </div>
                    <div>
                        <p style={{ margin: 0, fontSize: 18, fontWeight: 700, color: "#f1f5f9", lineHeight: 1.2 }}>
                            Monitoreo de Cámaras
                        </p>
                        <p style={{ margin: "9px 0 0", fontSize: 13, color: "#afb9c7", fontWeight: 500 }}>
                            Vigilancia en tiempo real · IA de detección activa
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

                {/* derecha — métricas KPI en lugar de cards */}
                <div style={{ display: "flex", alignItems: "center", gap: 28, position: "relative", zIndex: 2 }}>
                    {[
                        { label: "Total cámaras", val: cameras.length, color: "#c084fc" },
                        { label: "En línea", val: cameras.filter(c => c.status === "online").length, color: "#22c55e" },
                        { label: "Fuego detectado", val: cameras.filter(c => c.detections?.some(d => d.label === "FIRE")).length, color: "#dbb3b3", icon: <FaFire size={20} color="#f76c6c" /> },
                        { label: "Humo detectado", val: cameras.filter(c => c.detections?.some(d => d.label === "SMOKE")).length, color: "#f3bd97", icon: <TbWind size={22} color="#9ba8bb" /> },
                    ].map((m, i, arr) => (
                        <div key={m.label} style={{ display: "flex", alignItems: "center", gap: 28 }}>
                            <div style={{ textAlign: "center" }}>
                                <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 6 }}>
                                    <span style={{ fontSize: 28, fontWeight: 800, color: m.color, lineHeight: 1 }}>
                                        {m.val}
                                    </span>
                                    {m.icon && <span style={{ display: "flex", alignItems: "center" }}>{m.icon}</span>}
                                </div>
                                <p style={{ margin: "4px 0 0", fontSize: 11, color: "#bcb9cf", letterSpacing: "0.03em", fontWeight: 600 }}>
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

            <div style={{ display: "grid", gridTemplateColumns: "1fr 300px", gap: 16, alignItems: "start",}}>

                <div>
                    {riskData && riskData.nivel !== "LOW" && (
                        <div className={`risk-panel risk-panel--${riskData.nivel.toLowerCase()}`} style={{ marginBottom: 20 }}>
                            <div className="risk-header">
                                <span className="risk-title">Nivel de Riesgo Activo</span>
                                <span className={`risk-badge risk-badge--${riskData.nivel.toLowerCase()}`}>{riskData.nivel}</span>
                            </div>
                            <div className="risk-score">
                                <span className="risk-score__label">Score</span>
                                <span className="risk-score__value">{riskData.score}</span>
                            </div>
                            <div className="risk-bar">
                                <div className="risk-bar__fill" style={{
                                    width: `${riskData.score}%`,
                                    background: riskData.nivel === "CRITICAL" ? "#ef4444" : riskData.nivel === "HIGH" ? "#f97316" : "#eab308"
                                }} />
                            </div>
                            <p className="risk-detections">{riskData.detecciones} objeto(s) detectado(s)</p>
                        </div>
                    )}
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
                                onDelete={handleDelete}
                                onTogglePause={(id) => setPausedCams(prev => ({ ...prev, [id]: !prev[id] }))}
                                paused={!!pausedCams[cam.id]}
                                onViewStream={(c) => { setSelected(c); setStreamCamera(c); }}
                                riskData={cam.id === selected?.id ? riskData : null}
                            />
                        ))}
                    </div>
                </div>

                <div style={{ background: "rgb(27, 30, 36)", border: "none", borderRadius: 3, overflow: "hidden" }}>
                    <div style={{
                        background: "#332d5f69", border: "none",
                        borderRadius: 10, overflow: "hidden",
                    }}>
                        <div style={{ padding: "14px 16px", borderBottom: "1px solid #1e293b13", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                            <span style={{ fontSize: 13, fontWeight: 700, color: "#f1f5f9" }}>Detecciones Recientes</span>
                            <span style={{ width: 7, height: 7, borderRadius: "50%", background: "#28fa75", animation: "wsPulse 1.5s infinite", display: "inline-block" }} />
                        </div>
                        <div style={{ display: "grid", gridTemplateColumns: "60px 1fr 70px", gap: 4, padding: "8px 14px", background: "#1a172b", borderBottom: "none" }}>
                            {["Hora", "Tipo", "Estado"].map(h => (
                                <span key={h} style={{ fontSize: 10, fontWeight: 600, color: "#b5c2d8", textTransform: "uppercase", letterSpacing: "0.05em", textAlign: "center", }}>{h}</span>
                            ))}
                        </div>
                        <div style={{ maxHeight: 400, overflowY: "auto" }}>
                            {alertasRecientes.length === 0 ? (
                                <div style={{ padding: "24px 14px", textAlign: "center", fontSize: 12, color: "#334155" }}>
                                    Sin alertas recientes
                                </div>
                            ) : alertasRecientes.map((alerta, i) => (
                                <div key={i} style={{
                                    display: "grid", gridTemplateColumns: "60px 1fr 70px",
                                    gap: 4, padding: "9px 14px",
                                    borderBottom: "1px solid #1d2027",
                                    background: i % 2 === 0 ? "transparent" : "rgba(13, 13, 24, 0.68)",
                                    alignItems: "center",
                                }}>
                                    <span style={{ fontSize: 11, color: "#64748b", fontFamily: "monospace", textAlign: "center" }}>{alerta.hora}</span>
                                    <span style={{
                                        fontSize: 12,
                                        fontWeight: 700,
                                        color: alerta.tipo === "FIRE" ? "#ee3737" : "#94a3b8",
                                        textAlign: "center",
                                        alignItems: "center",
                                        gap: 4,
                                    }}>
                                        {alerta.tipo === "FIRE" ? <RiFireFill size={13} /> : <TbWind size={13} />}
                                        {alerta.tipo === "FIRE" ? "Fuego" : "Humo"}
                                    </span>
                                    <span style={{
                                        fontSize: 10, fontWeight: 700, padding: "2px 6px", borderRadius: 4, textAlign: "center",
                                        background: alerta.nivel === "CRITICAL" ? "#ff000071" : alerta.nivel === "HIGH" ? "#ff6a00ad" : "#22c55e22",
                                        color: alerta.nivel === "CRITICAL" ? "#ffffff" : alerta.nivel === "HIGH" ? "#ffffff" : "#22c55e",
                                    }}>
                                        {alerta.nivel === "CRITICAL" ? "Crítico" : alerta.nivel === "HIGH" ? "Alto" : "Normal"}
                                    </span>
                                </div>
                            ))}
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

        </div>
    );
}