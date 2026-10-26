import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { BiX, BiTrash, BiLock, BiWifiOff } from 'react-icons/bi';
import ModalDeleteUser from './ModalDeleteUser';
import ModalMessage from './ModalMessage';
import MonitoreoIcon from '../../assets/images/monitoreo_cam.png';

export default function EditCameraModal({
    cam,
    onClose,
    onSave,
    onDelete,
    esIpValida,
    normalizarUrl,
    mensajeError
}) {
    if (!cam) return null;

    const [form, setForm] = useState({
        name: cam.name || "",
        ip: cam.isLocal ? "" : (cam.ip || ""),
        ubicacion: cam.ubicacion || "",
        type: cam.type || "RGB",
        password: "",
    });
    const [filtroTermico, setFiltroTermico] = useState(cam.filtroTermico || false);
    const [cambiarPassword, setCambiarPassword] = useState(false);
    const [saving, setSaving] = useState(false);
    const [showDelete, setShowDelete] = useState(false);
    const [showDeleted, setShowDeleted] = useState(false);
    const [showSaved, setShowSaved] = useState(false); // <-- Nuevo estado para el modal de éxito al guardar
    const [deleting, setDeleting] = useState(false);
    const [error, setError] = useState("");

    // Estados para hover de los botones principales
    const [hoverDelete, setHoverDelete] = useState(false);
    const [hoverCancel, setHoverCancel] = useState(false);
    const [hoverSave, setHoverSave] = useState(false);

    // Vista previa con debounce
    const [previewIp, setPreviewIp] = useState(cam.isLocal ? "" : cam.ip);
    const [previewError, setPreviewError] = useState(false);

    const proxyUrl = (ip, ruta) => {
        try {
            const host = new URL(normalizarUrl(ip)).hostname;
            return `${import.meta.env.VITE_API_URL}/cam/${host}/${ruta}`;
        } catch {
            return "";
        }
    };


    const ipValida = cam.isLocal || (typeof esIpValida === 'function' ? esIpValida(form.ip) : true);
    const ipConError = !cam.isLocal && form.ip.length > 0 && !ipValida;

    useEffect(() => {
        if (cam.isLocal) return;
        const t = setTimeout(() => {
            setPreviewIp(ipValida ? form.ip : "");
            setPreviewError(false);
        }, 600);
        return () => clearTimeout(t);
    }, [form.ip, cam.isLocal, ipValida]);

    const previewSrc = previewIp && typeof normalizarUrl === 'function'
        ? `${normalizarUrl(previewIp).replace(/\/video\/?$/, "").replace(/\/$/, "")}/shot.jpg`
        : null;

    const passwordInvalida = cambiarPassword && !form.password;
    const puedeGuardar = form.name.trim() && ipValida && !passwordInvalida && !saving;

    const handleTogglePassword = (checked) => {
        setCambiarPassword(checked);
        if (!checked) setForm(f => ({ ...f, password: "" }));
    };

    const handleSave = async () => {
        if (!puedeGuardar) return;
        setSaving(true);
        setError("");
        try {
            await onSave({
                ...cam,
                name: form.name.trim(),
                ip: cam.isLocal ? cam.ip : form.ip.trim(),
                ubicacion: form.ubicacion,
                type: form.type,
                filtroTermico: form.type === "Térmica" ? filtroTermico : false,
                ...(cambiarPassword && form.password ? { password: form.password } : {}),
            });
            setShowSaved(true); // <-- Muestra el modal de éxito en lugar de cerrar de golpe
        } catch (err) {
            setError(typeof mensajeError === 'function' ? mensajeError(err, "No se pudieron guardar los cambios") : "Error al guardar");
        } finally {
            setSaving(false);
        }
    };

    const handleConfirmDelete = async () => {
        setDeleting(true);
        setError("");
        try {
            await onDelete(cam.id);
            setShowDelete(false);
            setShowDeleted(true);
        } catch (err) {
            setShowDelete(false);
            setError(typeof mensajeError === 'function' ? mensajeError(err, "No se pudo eliminar la cámara") : "Error al eliminar");
        } finally {
            setDeleting(false);
        }
    };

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
                    background: "rgba(0, 0, 0, 0.76)", backdropFilter: "blur(4px)",
                    fontFamily: "Inter, sans-serif",
                }}
            >
                <div
                    style={{
                        width: "90%", maxWidth: 750, background: "#0b0f19", border: "1px solid #1e293b02",
                        borderRadius: 1, boxShadow: "0 20px 50px rgba(0,0,0,0.5)",
                        color: "#f1f5f9", display: "flex", flexDirection: "column",
                        maxHeight: "90vh", overflowY: "auto", overflowX: "hidden"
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
                            <div style={{ width: 52, height: 52, flexShrink: 0, background: "rgba(0,0,0,0.3)", borderRadius: "50%", padding: 6, display: "flex", alignItems: "center", justifyContent: "center", border: "1px solid rgba(255,255,255,0.1)" }}>
                                <img src={MonitoreoIcon} alt="icono" style={{ width: "100%", height: "100%", objectFit: "contain" }} />
                            </div>
                            <div>
                                <h2 style={{ margin: 0, fontSize: 18, fontWeight: 700, color: "#f1f5f9", lineHeight: 1.2 }}>Editar</h2>
                                <p style={{ margin: "3px 0 0", fontSize: 12, color: "#cbd5e1", fontWeight: 500 }}>Configuración de cámara</p>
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

                    {/* Cuerpo del Modal */}
                    <div style={{ padding: 32 }}>
                        <div style={{ display: "grid", gridTemplateColumns: cam.isLocal ? "1fr" : "1fr 1fr", gap: 24, alignItems: "start" }}>

                            {/* Columna Formulario */}
                            <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
                                <div>
                                    <label style={{ display: "block", fontSize: 13, fontWeight: 500, color: "#94a3b8", marginBottom: 6 }}>
                                        Nombre
                                    </label>
                                    <input
                                        style={{
                                            width: "100%", padding: "10px 14px", background: "#020617",
                                            border: "1px solid #1e293b", borderRadius: 8, color: "#fff", fontSize: 14,
                                            outline: "none", boxSizing: "border-box"
                                        }}
                                        value={form.name}
                                        onChange={e => setForm({ ...form, name: e.target.value })}
                                    />
                                </div>

                                <div>
                                    <label style={{ display: "block", fontSize: 13, fontWeight: 500, color: "#94a3b8", marginBottom: 6 }}>
                                        Ubicación
                                    </label>
                                    <input
                                        style={{
                                            width: "100%", padding: "10px 14px", background: "#020617",
                                            border: "1px solid #1e293b", borderRadius: 8, color: "#fff", fontSize: 14,
                                            outline: "none", boxSizing: "border-box"
                                        }}
                                        value={form.ubicacion}
                                        onChange={e => setForm({ ...form, ubicacion: e.target.value })}
                                    />
                                </div>

                                {!cam.isLocal && (
                                    <>
                                        <div>
                                            <label style={{ display: "block", fontSize: 13, fontWeight: 500, color: "#94a3b8", marginBottom: 6 }}>
                                                Dirección IP
                                            </label>
                                            <input
                                                placeholder="192.168.1.xxx"
                                                style={{
                                                    width: "100%", padding: "10px 14px", background: "#020617",
                                                    border: `1px solid ${ipConError ? "#ef4444" : "#1e293b"}`,
                                                    borderRadius: 8, color: "#fff", fontSize: 14, outline: "none", boxSizing: "border-box"
                                                }}
                                                value={form.ip}
                                                onChange={e => setForm({ ...form, ip: e.target.value })}
                                            />
                                            {ipConError && (
                                                <small style={{ color: "#ef4444", fontSize: 11, marginTop: 4, display: "block" }}>
                                                    Ingresa una IP válida (ej. 192.168.1.20)
                                                </small>
                                            )}
                                        </div>

                                        <div>
                                            <label style={{ display: "block", fontSize: 13, fontWeight: 500, color: "#94a3b8", marginBottom: 6 }}>
                                                Tipo
                                            </label>
                                            <select
                                                style={{
                                                    width: "100%", padding: "10px 14px", background: "#020617",
                                                    border: "1px solid #1e293b", borderRadius: 8, color: "#fff", fontSize: 14,
                                                    outline: "none", boxSizing: "border-box", cursor: "pointer"
                                                }}
                                                value={form.type}
                                                onChange={e => setForm({ ...form, type: e.target.value })}
                                            >
                                                <option value="RGB">RGB</option>
                                                <option value="Térmica">Térmica</option>
                                            </select>
                                        </div>

                                        {form.type === "Térmica" && (
                                            <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 12, color: "#94a3b8", cursor: "pointer" }}>
                                                <input
                                                    type="checkbox"
                                                    checked={filtroTermico}
                                                    onChange={e => setFiltroTermico(e.target.checked)}
                                                    style={{ accentColor: "#7c3aed", width: 15, height: 15 }}
                                                />
                                                Simular filtro térmico
                                            </label>
                                        )}

                                        <div style={{ display: "flex", flexDirection: "column", gap: 6, marginTop: 4 }}>
                                            <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 12, color: "#94a3b8", cursor: "pointer" }}>
                                                <input
                                                    type="checkbox"
                                                    checked={cambiarPassword}
                                                    onChange={e => handleTogglePassword(e.target.checked)}
                                                    style={{ accentColor: "#7c3aed", width: 15, height: 15 }}
                                                />
                                                <BiLock size={14} /> Cambiar contraseña
                                            </label>
                                            <input
                                                type="password"
                                                autoComplete="new-password"
                                                placeholder={cambiarPassword ? "Nueva contraseña" : "Contraseña bloqueada"}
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
                                    </>
                                )}
                            </div>

                            {/* Columna Vista Previa */}
                            {!cam.isLocal && (
                                <div style={{
                                    background: "#020617", border: "1px solid #1e293b", borderRadius: 12,
                                    height: "100%", minHeight: 220, overflow: "hidden", display: "flex",
                                    alignItems: "center", justifyContent: "center", position: "relative"
                                }}>
                                    {!previewSrc || previewError ? (
                                        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 8, color: "#64748b" }}>
                                            <BiWifiOff size={32} opacity={0.5} />
                                            <span style={{ fontSize: 13 }}>{!previewSrc ? "Sin vista previa" : "Sin señal"}</span>
                                        </div>
                                    ) : (
                                        <img
                                            key={previewSrc}
                                            src={previewSrc}
                                            alt="preview"
                                            onError={() => setPreviewError(true)}
                                            style={{
                                                width: "100%", height: "100%", objectFit: "cover",
                                                filter: filtroTermico && form.type === "Térmica"
                                                    ? "hue-rotate(200deg) saturate(3) contrast(1.4) brightness(0.85)"
                                                    : "none",
                                                transition: "filter 0.4s",
                                            }}
                                        />
                                    )}
                                </div>
                            )}
                        </div>

                        {error && (
                            <p style={{ color: "#ef4444", fontSize: 12, margin: "14px 0 0" }}>{error}</p>
                        )}

                        {/* Acciones del Modal */}
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 28, paddingTop: 16, borderTop: "1px solid #1e293b" }}>
                            <button
                                type="button"
                                onClick={() => setShowDelete(true)}
                                onMouseEnter={() => setHoverDelete(true)}
                                onMouseLeave={() => setHoverDelete(false)}
                                style={{
                                    background: hoverDelete ? "rgba(239, 68, 68, 0.15)" : "transparent",
                                    color: "#ef4444", border: "1px solid #ef4444", padding: "10px 20px",
                                    borderRadius: 99, fontSize: 14, fontWeight: 600, cursor: "pointer",
                                    display: "flex", alignItems: "center", gap: 6, transition: "all 0.2s"
                                }}
                            >
                                <BiTrash size={16} /> Eliminar
                            </button>

                            <div style={{ display: "flex", gap: 12 }}>
                                <button
                                    type="button"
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

                                <button
                                    type="button"
                                    onClick={handleSave}
                                    disabled={!puedeGuardar}
                                    onMouseEnter={() => setHoverSave(true)}
                                    onMouseLeave={() => setHoverSave(false)}
                                    style={{
                                        background: !puedeGuardar ? "#1e293b" : (hoverSave ? "#7c2ae8" : "#9436f1"),
                                        color: !puedeGuardar ? "#64748b" : "#fff",
                                        border: "none", padding: "10px 24px", borderRadius: 99,
                                        fontSize: 14, fontWeight: 600,
                                        cursor: !puedeGuardar || saving ? "not-allowed" : "pointer",
                                        transition: "background 0.2s",
                                        display: "flex", alignItems: "center", justifyContent: "center", minWidth: 130
                                    }}
                                >
                                    {saving ? (
                                        <div
                                            style={{
                                                width: 18,
                                                height: 18,
                                                border: '3px solid rgba(255,255,255,0.3)',
                                                borderTop: '3px solid #fff',
                                                borderRadius: '50%',
                                                animation: 'spin 0.8s linear infinite',
                                            }}
                                        />
                                    ) : (
                                        "Guardar cambios"
                                    )}
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            {/* Modal de Confirmación para Eliminar */}
            <ModalDeleteUser
                isOpen={showDelete}
                onClose={() => !deleting && setShowDelete(false)}
                onDelete={handleConfirmDelete}
                loading={deleting}
                message={`¿Deseas eliminar la cámara "${cam.name}"? Esta acción no se puede deshacer.`}
            />

            {/* Modal de Éxito al Eliminar */}
            <ModalMessage
                isOpen={showDeleted}
                onClose={() => { setShowDeleted(false); onClose(); }}
                title="Cámara eliminada"
                subtitle={cam.name}
                description="La cámara se eliminó correctamente."
                buttonText="Aceptar"
            />

            {/* Modal de Éxito al Guardar Cambios */}
            <ModalMessage
                isOpen={showSaved}
                onClose={() => { setShowSaved(false); onClose(); }}
                title="Cambios guardados"
                subtitle={form.name}
                description="Los cambios de la cámara se guardaron correctamente."
                buttonText="Aceptar"
            />
        </>,
        document.body
    );
}