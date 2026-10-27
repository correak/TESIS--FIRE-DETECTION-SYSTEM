import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { BiX, BiSolidWebcam, BiLock } from 'react-icons/bi';
import { MdOutlineWifiTethering, MdArrowBackIos } from 'react-icons/md';
import MonitoreoIcon from '../../assets/images/add_p.png';
import ModalMessage from './ModalMessage';
import { urlSnapshotProxy } from '../../utils/camUrl';

const normalizarUrl = (ip) => {
    if (!ip) return "";
    const limpio = ip.trim();
    return /^https?:\/\//i.test(limpio) ? limpio : `http://${limpio}`;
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

export default function AddCameraModal({ onClose, onAdd }) {
    const [mode, setMode] = useState(null);
    const [form, setForm] = useState({ name: "", ip: "", type: "RGB", ubicacion: "", password: "" });
    const [facingMode, setFacingMode] = useState("user");
    const [connecting, setConnecting] = useState(false);
    const [connected, setConnected] = useState(false);
    const [localStream, setLocalStream] = useState(null);
    const previewRef = useRef(null);
    const [filtroTermico, setFiltroTermico] = useState(false);
    const [cambiarPassword, setCambiarPassword] = useState(false);
    const [showSuccess, setShowSuccess] = useState(false);
    const [previewError, setPreviewError] = useState(false);

    // Estados para hover de botones
    const [hoverCancel, setHoverCancel] = useState(false);
    const [hoverConnect, setHoverConnect] = useState(false);
    const [hoverAdd, setHoverAdd] = useState(false);

    // Validaciones de IP
    const ipValida = esIpValida(form.ip);
    const ipConError = form.ip.length > 0 && !ipValida;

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

    const handleTogglePassword = (checked) => {
        setCambiarPassword(checked);
        if (!checked) setForm(f => ({ ...f, password: "" }));
    };

    const handleConectar = () => {
        if (!ipValida) return;
        setPreviewError(false);
        setConnecting(true);
        setTimeout(() => { setConnecting(false); setConnected(true); }, 2000);
    };

    const handleVolver = () => {
        setMode(null);
        setConnected(false);
        setConnecting(false);
        setPreviewError(false);
    };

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
            if (!ipValida) return;
            onAdd({
                id: Date.now(), name: form.name, zone: "Nueva zona", ip: form.ip,
                type: form.type, isLocal: false, ubicacion: form.ubicacion,
                filtroTermico: filtroTermico,
                password: cambiarPassword && form.password ? form.password : null,
                status: "online", recording: false, detections: [], temp: null, area: null, nv: false
            });
        }

        setShowSuccess(true);
        setTimeout(() => {
            setShowSuccess(false);
            onClose();
        }, 1400);
    };

    useEffect(() => {
        return () => { if (localStream) localStream.getTracks().forEach(t => t.stop()); };
    }, [localStream]);

    return createPortal(
        <>
            <style>
                {`
                  @keyframes spin {
                    0% { transform: rotate(0deg); }
                    100% { transform: rotate(360deg); }
                  }
                `}
            </style>

            <div
                onClick={(e) => e.stopPropagation()}
                style={{
                    position: "fixed", inset: 0, zIndex: 99999,
                    display: "flex", alignItems: "center", justifyContent: "center",
                    background: "rgba(0, 0, 0, 0.77)", backdropFilter: "blur(4px)",
                    fontFamily: "Inter, sans-serif",
                }}
            >
                <div
                    style={{
                        width: "90%", maxWidth: mode ? 750 : 480, background: "#0b0f19", border: "1px solid #1e293b00",
                        borderRadius: 1, boxShadow: "0 20px 50px rgba(0,0,0,0.5)",
                        color: "#f1f5f9", display: "flex", flexDirection: "column",
                        maxHeight: "90vh", overflowY: "auto", overflowX: "hidden", transition: "all 0.3s ease"
                    }}
                >
                    {/* Banner de Cabecera Estilizado */}
                    <div style={{
                        position: "relative", overflow: "hidden", padding: "20px 28px",
                        display: "flex", alignItems: "center", justifyContent: "space-between",
                        borderBottom: "1px solid rgba(124, 58, 237, 0.2)",
                    }}>
                        <div style={{
                            position: "absolute", inset: 0,
                            backgroundImage: `url(${MonitoreoIcon})`,
                            backgroundSize: "cover", backgroundPosition: "center",
                            filter: "blur(16px) brightness(0.28) saturate(1.4)",
                            transform: "scale(1.5)", zIndex: 0,
                        }} />
                        <div style={{
                            position: "absolute", inset: 0,
                            background: "linear-gradient(90deg, rgba(165,85,211,0.45) 0%, rgba(29,26,46,0.3) 50%, rgba(41,38,63,0.6) 100%)",
                            zIndex: 1,
                        }} />

                        <div style={{ display: "flex", alignItems: "center", gap: 16, position: "relative", zIndex: 2 }}>
                            <div style={{ width: 62, height: 62, flexShrink: 0, background: "rgba(0,0,0,0.3)", borderRadius: "50%", padding: 6, display: "flex", alignItems: "center", justifyContent: "center", border: "1px solid rgba(255,255,255,0.1)" }}>
                                <img src={MonitoreoIcon} alt="icono" style={{ width: "100%", height: "100%", objectFit: "contain" }} />
                            </div>
                            <div>
                                <h2 style={{ margin: 0, fontSize: 18, fontWeight: 700, color: "#f1f5f9", lineHeight: 1.2 }}>
                                    {!mode ? "Nueva cámara" : mode === "ip" ? "Cámara por IP" : "Cámara local"}
                                </h2>
                                <p style={{ margin: "3px 0 0", fontSize: 12, color: "#cbd5e1", fontWeight: 500 }}>Configuración de dispositivo</p>
                            </div>
                        </div>

                        <button
                            onClick={onClose}
                            style={{
                                background: "rgba(0,0,0,0.3)", border: "1px solid rgba(255,255,255,0.1)",
                                color: "#94a3b8", cursor: "pointer", fontSize: 18, width: 32, height: 32,
                                borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center",
                                position: "relative", zIndex: 2, transition: "color 0.2s"
                            }}
                        >
                            <BiX />
                        </button>
                    </div>

                    {/* Contenido del modal */}
                    <div style={{ padding: 32 }}>
                        {!mode && (
                            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16, padding: "10px 0" }}>
                                <button
                                    onClick={() => setMode("ip")}
                                    style={{
                                        background: "#020617", border: "1px solid #1e293b", borderRadius: 12,
                                        padding: "24px 16px", display: "flex", flexDirection: "column", alignItems: "center",
                                        gap: 12, cursor: "pointer", color: "#f1f5f9", transition: "all 0.2s"
                                    }}
                                    onMouseEnter={e => e.currentTarget.style.borderColor = "#9436f1"}
                                    onMouseLeave={e => e.currentTarget.style.borderColor = "#1e293b"}
                                >
                                    <MdOutlineWifiTethering size={36} color="#a855f7" />
                                    <span style={{ fontSize: 14, fontWeight: 600 }}>Cámara por IP</span>
                                    <small style={{ fontSize: 11, color: "#64748b", textAlign: "center" }}>Red local</small>
                                </button>

                                <button
                                    onClick={() => setMode("local")}
                                    style={{
                                        background: "#020617", border: "1px solid #1e293b", borderRadius: 12,
                                        padding: "24px 16px", display: "flex", flexDirection: "column", alignItems: "center",
                                        gap: 12, cursor: "pointer", color: "#f1f5f9", transition: "all 0.2s"
                                    }}
                                    onMouseEnter={e => e.currentTarget.style.borderColor = "#9436f1"}
                                    onMouseLeave={e => e.currentTarget.style.borderColor = "#1e293b"}
                                >
                                    <BiSolidWebcam size={36} color="#a855f7" />
                                    <span style={{ fontSize: 14, fontWeight: 600 }}>Cámara local</span>
                                    <small style={{ fontSize: 11, color: "#64748b", textAlign: "center" }}>Laptop / Celular</small>
                                </button>
                            </div>
                        )}

                        {mode === "ip" && (
                            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 24, alignItems: "start" }}>
                                <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
                                    <div>
                                        <label style={{ display: "block", fontSize: 13, fontWeight: 500, color: "#94a3b8", marginBottom: 6 }}>Nombre</label>
                                        <input
                                            style={{ width: "100%", padding: "10px 14px", background: "#020617", border: "1px solid #1e293b", borderRadius: 8, color: "#fff", fontSize: 14, outline: "none", boxSizing: "border-box" }}
                                            placeholder="Ej. CAM-001" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })}
                                        />
                                    </div>
                                    <div>
                                        <label style={{ display: "block", fontSize: 13, fontWeight: 500, color: "#94a3b8", marginBottom: 6 }}>Ubicación</label>
                                        <input
                                            style={{ width: "100%", padding: "10px 14px", background: "#020617", border: "1px solid #1e293b", borderRadius: 8, color: "#fff", fontSize: 14, outline: "none", boxSizing: "border-box" }}
                                            placeholder="Ej. Sala, Cocina" value={form.ubicacion} onChange={e => setForm({ ...form, ubicacion: e.target.value })}
                                        />
                                    </div>
                                    <div>
                                        <label style={{ display: "block", fontSize: 13, fontWeight: 500, color: "#94a3b8", marginBottom: 6 }}>Dirección IP</label>
                                        <input
                                            style={{
                                                width: "100%", padding: "10px 14px", background: "#020617",
                                                border: `1px solid ${ipConError ? "#ef4444" : "#1e293b"}`,
                                                borderRadius: 8, color: "#fff", fontSize: 14, outline: "none", boxSizing: "border-box"
                                            }}
                                            placeholder="192.168.1.xxx" value={form.ip} onChange={e => setForm({ ...form, ip: e.target.value })}
                                        />
                                        {ipConError && (
                                            <small style={{ color: "#ef4444", fontSize: 11, marginTop: 4, display: "block" }}>
                                                Ingresa una IP o URL válida (ej. 192.168.1.20 o http://192.168.1.20:8080)
                                            </small>
                                        )}
                                    </div>

                                    {/* Contraseña protegida con checkbox */}
                                    <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                                        <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 12, color: "#94a3b8", cursor: "pointer" }}>
                                            <input
                                                type="checkbox"
                                                checked={cambiarPassword}
                                                onChange={e => handleTogglePassword(e.target.checked)}
                                                style={{ accentColor: "#9436f1", width: 15, height: 15 }}
                                            />
                                            <BiLock size={14} /> Contraseña de acceso
                                        </label>
                                        <input
                                            type="password"
                                            autoComplete="new-password"
                                            placeholder={cambiarPassword ? "Ingresa la contraseña" : "Contraseña bloqueada"}
                                            value={form.password}
                                            disabled={!cambiarPassword}
                                            onChange={e => setForm({ ...form, password: e.target.value })}
                                            style={{
                                                width: "100%", padding: "10px 14px", background: "#020617",
                                                border: "1px solid #1e293b", borderRadius: 8, color: "#fff", fontSize: 14,
                                                outline: "none", boxSizing: "border-box",
                                                opacity: cambiarPassword ? 1 : 0.45,
                                                cursor: cambiarPassword ? "text" : "not-allowed"
                                            }}
                                        />
                                    </div>

                                    <div>
                                        <label style={{ display: "block", fontSize: 13, fontWeight: 500, color: "#94a3b8", marginBottom: 6 }}>Tipo</label>
                                        <select
                                            style={{ width: "100%", padding: "10px 14px", background: "#020617", border: "1px solid #1e293b", borderRadius: 8, color: "#fff", fontSize: 14, outline: "none", boxSizing: "border-box", cursor: "pointer" }}
                                            value={form.type} onChange={e => setForm({ ...form, type: e.target.value })}
                                        >
                                            <option>RGB</option>
                                            <option>Térmica</option>
                                        </select>
                                    </div>
                                    {form.type === "Térmica" && (
                                        <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 12, color: "#94a3b8", cursor: "pointer" }}>
                                            <input type="checkbox" checked={filtroTermico} onChange={e => setFiltroTermico(e.target.checked)} style={{ accentColor: "#9436f1", width: 15, height: 15 }} />
                                            Simular filtro térmico
                                        </label>
                                    )}
                                </div>

                                {/* Vista previa */}
                                <div style={{ background: "#020617", border: "1px solid #1e293b", borderRadius: 12, height: "100%", minHeight: 260, overflow: "hidden", display: "flex", alignItems: "center", justifyContent: "center", position: "relative" }}>
                                    {connecting && (
                                        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 8, color: "#94a3b8" }}>
                                            <div style={{ width: 24, height: 24, border: '3px solid rgba(255,255,255,0.3)', borderTop: '3px solid #fff', borderRadius: '50%', animation: 'spin 0.8s linear infinite' }} />
                                            <span style={{ fontSize: 13 }}>Conectando...</span>
                                        </div>
                                    )}
                                    {!connecting && !connected && (
                                        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 8, color: "#64748b" }}>
                                            <BiSolidWebcam size={32} opacity={0.5} />
                                            <span style={{ fontSize: 13 }}>Sin conexión</span>
                                        </div>
                                    )}
                                    {connected && (
                                        previewError ? (
                                            <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 8, color: "#64748b" }}>
                                                <BiSolidWebcam size={32} opacity={0.5} />
                                                <span style={{ fontSize: 13 }}>Sin señal</span>
                                            </div>
                                        ) : (
                                            <img
                                                src={urlSnapshotProxy(form.ip)}
                                                alt="preview"
                                                onError={() => setPreviewError(true)}
                                                style={{
                                                    width: "100%", height: "100%", objectFit: "cover",
                                                    filter: filtroTermico ? "hue-rotate(200deg) saturate(3) contrast(1.4) brightness(0.85)" : "none",
                                                    transition: "filter 0.4s"
                                                }}
                                            />
                                        )
                                    )}
                                </div>
                            </div>
                        )}

                        {mode === "local" && (
                            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 24, alignItems: "start" }}>
                                <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
                                    <div>
                                        <label style={{ display: "block", fontSize: 13, fontWeight: 500, color: "#94a3b8", marginBottom: 6 }}>Nombre</label>
                                        <input
                                            style={{ width: "100%", padding: "10px 14px", background: "#020617", border: "1px solid #1e293b", borderRadius: 8, color: "#fff", fontSize: 14, outline: "none", boxSizing: "border-box" }}
                                            placeholder="Ej. Mi laptop" autoComplete="off" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })}
                                        />
                                    </div>
                                    <div>
                                        <label style={{ display: "block", fontSize: 13, fontWeight: 500, color: "#94a3b8", marginBottom: 6 }}>Ubicación</label>
                                        <input
                                            style={{ width: "100%", padding: "10px 14px", background: "#020617", border: "1px solid #1e293b", borderRadius: 8, color: "#fff", fontSize: 14, outline: "none", boxSizing: "border-box" }}
                                            placeholder="Ej. Sala, Cocina" autoComplete="off" value={form.ubicacion} onChange={e => setForm({ ...form, ubicacion: e.target.value })}
                                        />
                                    </div>
                                    <div>
                                        <label style={{ display: "block", fontSize: 13, fontWeight: 500, color: "#94a3b8", marginBottom: 6 }}>Selecciona cámara</label>
                                        <div style={{ display: "flex", gap: 8 }}>
                                            <button
                                                onClick={() => { setFacingMode("user"); startLocalPreview("user"); }}
                                                style={{
                                                    flex: 1, padding: "10px", borderRadius: 8, fontSize: 13, fontWeight: 600, cursor: "pointer",
                                                    background: facingMode === "user" ? "#9436f1" : "#020617",
                                                    color: "#fff", border: `1px solid ${facingMode === "user" ? "#9436f1" : "#1e293b"}`,
                                                    transition: "all 0.2s"
                                                }}
                                            >
                                                Frontal / Laptop
                                            </button>
                                            <button
                                                onClick={() => { setFacingMode("environment"); startLocalPreview("environment"); }}
                                                style={{
                                                    flex: 1, padding: "10px", borderRadius: 8, fontSize: 13, fontWeight: 600, cursor: "pointer",
                                                    background: facingMode === "environment" ? "#9436f1" : "#020617",
                                                    color: "#fff", border: `1px solid ${facingMode === "environment" ? "#9436f1" : "#1e293b"}`,
                                                    transition: "all 0.2s"
                                                }}
                                            >
                                                Trasera
                                            </button>
                                        </div>
                                    </div>
                                </div>

                                <div style={{ background: "#020617", border: "1px solid #1e293b", borderRadius: 12, height: "100%", minHeight: 220, overflow: "hidden", display: "flex", alignItems: "center", justifyContent: "center" }}>
                                    {!connected ? (
                                        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 8, color: "#64748b" }}>
                                            <BiSolidWebcam size={32} opacity={0.5} />
                                            <span style={{ fontSize: 13 }}>Selecciona una cámara</span>
                                        </div>
                                    ) : (
                                        <video ref={previewRef} autoPlay muted playsInline style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                                    )}
                                </div>
                            </div>
                        )}

                        {/* Pie del modal con acciones */}
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 28, paddingTop: 16, borderTop: "1px solid #1e293b" }}>
                            {mode ? (
                                <button
                                    onClick={handleVolver}
                                    style={{
                                        background: "transparent", color: "#94a3b8", border: "1px solid #1e293b", padding: "10px 18px",
                                        borderRadius: 99, fontSize: 14, fontWeight: 600, cursor: "pointer", display: "flex", alignItems: "center", gap: 6
                                    }}
                                >
                                    <MdArrowBackIos size={14} /> Volver
                                </button>
                            ) : <div />}

                            <div style={{ display: "flex", gap: 12, marginLeft: "auto" }}>
                                <button
                                    onClick={onClose}
                                    onMouseEnter={() => setHoverCancel(true)}
                                    onMouseLeave={() => setHoverCancel(false)}
                                    style={{
                                        background: hoverCancel ? "#374151" : "#4b5563",
                                        color: "#fff", border: "none", padding: "10px 20px",
                                        borderRadius: 99, fontSize: 14, fontWeight: 600, cursor: "pointer",
                                        transition: "background 0.2s"
                                    }}
                                >
                                    Cancelar
                                </button>

                                {mode === "ip" && !connected && (
                                    <button
                                        onClick={handleConectar}
                                        disabled={connecting || !ipValida}
                                        onMouseEnter={() => setHoverConnect(true)}
                                        onMouseLeave={() => setHoverConnect(false)}
                                        style={{
                                            background: !ipValida ? "#1e293b" : (hoverConnect ? "#7c2ae8" : "#9436f1"),
                                            color: !ipValida ? "#64748b" : "#fff",
                                            border: "none", padding: "10px 24px", borderRadius: 99,
                                            fontSize: 14, fontWeight: 600, cursor: !ipValida || connecting ? "not-allowed" : "pointer",
                                            transition: "background 0.2s"
                                        }}
                                    >
                                        {connecting ? "Conectando..." : "Conectar"}
                                    </button>
                                )}

                                {((connected || mode === "local") && (mode !== "ip" || connected)) && (
                                    <button
                                        onClick={handleAdd}
                                        onMouseEnter={() => setHoverAdd(true)}
                                        onMouseLeave={() => setHoverAdd(false)}
                                        style={{
                                            background: hoverAdd ? "#7c2ae8" : "#9436f1",
                                            color: "#fff", border: "none", padding: "10px 24px",
                                            borderRadius: 99, fontSize: 14, fontWeight: 600, cursor: "pointer",
                                            transition: "background 0.2s"
                                        }}
                                    >
                                        Agregar cámara
                                    </button>
                                )}
                            </div>
                        </div>
                    </div>
                </div>

                <ModalMessage
                    isOpen={showSuccess}
                    onClose={() => { }}
                    title="¡Cámara agregada!"
                    subtitle={form.name}
                    description="La cámara se registró correctamente."
                    buttonText=""
                />
            </div>
        </>,
        document.body
    );
}