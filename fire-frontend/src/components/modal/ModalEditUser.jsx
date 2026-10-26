import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { BiX, BiLock, BiShow, BiHide } from 'react-icons/bi';
import ModalMessage from './ModalMessage';
import ReportIcon from '../../assets/images/edit_p.png';

const soloLetras = /^[a-zA-ZáéíóúÁÉÍÓÚñÑ\s]+$/;

const inputStyle = {
    width: "100%", padding: "10px 14px", background: "#020617",
    border: "1px solid #1e293b", borderRadius: 8, color: "#fff", fontSize: 14,
    outline: "none", boxSizing: "border-box",
};

const labelStyle = {
    display: "block", fontSize: 13, fontWeight: 500, color: "#94a3b8", marginBottom: 6,
};

const MIN_PASSWORD = 8; // ajusta a la regla que uses en el registro

const CAMPOS = [
    { key: "nombre", label: "Nombre", full: false },
    { key: "apellido", label: "Apellido", full: false },
    { key: "email", label: "Email", full: true, type: "email" },
    { key: "telefono", label: "Teléfono", full: false },
    { key: "dni", label: "DNI", full: false },
];

/**
 * Props:
 *  - user: usuario a editar (obligatorio; renderízalo solo cuando exista)
 *  - onClose: cierra el modal
 *  - onSave(payload): async, hace el PUT. Debe lanzar error si falla.
 */
export default function ModalEditUser({ user, onClose, onSave }) {
    const [form, setForm] = useState({
        nombre: user.nombre || "",
        apellido: user.apellido || "",
        email: user.email || "",
        telefono: user.telefono || "",
        dni: user.dni || "",
    });
    const [cambiarPassword, setCambiarPassword] = useState(false);
    const [password, setPassword] = useState("");
    const [confirmPassword, setConfirmPassword] = useState("");
    const [verPassword, setVerPassword] = useState(false);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState("");
    const [showSaved, setShowSaved] = useState(false);

    // Hover de botones
    const [hoverCancel, setHoverCancel] = useState(false);
    const [hoverSave, setHoverSave] = useState(false);

    const handleTogglePassword = (checked) => {
        setCambiarPassword(checked);
        if (!checked) {
            setPassword("");
            setConfirmPassword("");
            setVerPassword(false);
        }
    };

    const handleClose = () => {
        if (saving) return;
        onClose();
    };

    const handleSave = async () => {
        if (saving) return;

        const nombre = form.nombre.trim();
        const apellido = form.apellido.trim();
        const email = form.email.trim();
        const telefono = form.telefono.trim();
        const dni = form.dni.trim();

        if (!nombre) return setError("El nombre es obligatorio");
        if (!soloLetras.test(nombre)) return setError("El nombre solo puede tener letras");
        if (apellido && !soloLetras.test(apellido)) return setError("El apellido solo puede tener letras");
        if (dni && !/^\d{8}$/.test(dni)) return setError("El DNI debe tener exactamente 8 dígitos");
        if (telefono && !/^\d{9,15}$/.test(telefono)) return setError("El teléfono debe tener entre 9 y 15 dígitos");
        if (!/^\S+@\S+\.\S+$/.test(email)) return setError("Ingresa un email válido");

        if (cambiarPassword) {
            if (password.length < MIN_PASSWORD) return setError(`La contraseña debe tener al menos ${MIN_PASSWORD} caracteres`);
            if (password !== confirmPassword) return setError("Las contraseñas no coinciden");
        }

        // Solo enviamos los campos que realmente cambiaron
        const nuevos = { nombre, apellido, email, telefono, dni };
        const payload = {};
        Object.keys(nuevos).forEach(k => {
            if (nuevos[k] !== (user[k] || "")) payload[k] = nuevos[k];
        });

        if (cambiarPassword && password) payload.password = password;

        if (Object.keys(payload).length === 0) {
            onClose();
            return;
        }

        setSaving(true);
        setError("");
        try {
            await onSave(payload);
            setShowSaved(true);
        } catch (err) {
            const detalle = err?.response?.data?.detail || err?.message || "No se pudo guardar";
            if (Array.isArray(detalle)) {
                // Errores de validación de Pydantic: [{ msg: "Value error, ..." }, ...]
                setError(
                    detalle.map(d => String(d.msg || "").replace(/^Value error, /, "")).filter(Boolean).join(" · ")
                    || "Datos inválidos"
                );
            } else {
                setError(typeof detalle === "string" ? detalle : "No se pudo guardar");
            }
        } finally {
            setSaving(false);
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
                onClick={(e) => { e.stopPropagation(); handleClose(); }}
                style={{
                    position: "fixed", inset: 0, zIndex: 99999,
                    display: "flex", alignItems: "center", justifyContent: "center",
                    background: "rgba(0, 0, 0, 0.76)", backdropFilter: "blur(4px)",
                    fontFamily: "Inter, sans-serif",
                }}
            >
                <div
                    onClick={(e) => e.stopPropagation()}
                    style={{
                        width: "90%", maxWidth: 560, background: "#0b0f19", border: "1px solid #1e293b02",
                        borderRadius: 1, boxShadow: "0 20px 50px rgba(0,0,0,0.5)",
                        color: "#f1f5f9", display: "flex", flexDirection: "column",
                        maxHeight: "90vh", overflowY: "auto", overflowX: "hidden",
                    }}
                >
                    {/* Banner de cabecera */}
                    <div style={{
                        position: "relative", overflow: "hidden", padding: "20px 28px",
                        display: "flex", alignItems: "center", justifyContent: "space-between",
                        borderBottom: "1px solid rgba(124, 58, 237, 0.2)",
                    }}>
                        <div style={{
                            position: "absolute", inset: 0,
                            backgroundImage: `url(${ReportIcon})`,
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
                            <div style={{
                                width: 52, height: 52, flexShrink: 0, background: "rgba(0,0,0,0.3)",
                                borderRadius: "50%", padding: 6, display: "flex", alignItems: "center",
                                justifyContent: "center", border: "1px solid rgba(255,255,255,0.1)",
                            }}>
                                <img src={ReportIcon} alt="icono" style={{ width: "100%", height: "100%", objectFit: "contain" }} />
                            </div>
                            <div>
                                <h2 style={{ margin: 0, fontSize: 18, fontWeight: 700, color: "#f1f5f9", lineHeight: 1.2 }}>
                                    Editar usuario
                                </h2>
                                <p style={{ margin: "3px 0 0", fontSize: 12, color: "#cbd5e1", fontWeight: 500 }}>
                                    {user.nombre} {user.apellido}
                                </p>
                            </div>
                        </div>

                        <button
                            onClick={handleClose}
                            style={{
                                background: "rgba(0,0,0,0.3)", border: "1px solid rgba(255,255,255,0.1)",
                                color: "#94a3b8", cursor: "pointer", fontSize: 18, width: 32, height: 32,
                                borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center",
                                position: "relative", zIndex: 2, transition: "color 0.2s",
                            }}
                        >
                            <BiX />
                        </button>
                    </div>

                    {/* Cuerpo */}
                    <div style={{ padding: 32 }}>
                        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14 }}>
                            {CAMPOS.map(f => (
                                <div key={f.key} style={{ gridColumn: f.full ? "1 / -1" : "auto" }}>
                                    <label style={labelStyle}>{f.label}</label>
                                    <input
                                        type={f.type || "text"}
                                        autoComplete="off"
                                        value={form[f.key]}
                                        onChange={e => setForm(prev => ({ ...prev, [f.key]: e.target.value }))}
                                        style={inputStyle}
                                    />
                                </div>
                            ))}
                        </div>

                        {/* Cambio de contraseña (por si el usuario la olvidó) */}
                        <div style={{ display: "flex", flexDirection: "column", gap: 10, marginTop: 20, paddingTop: 16, borderTop: "1px solid #1e293b" }}>
                            <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 12, color: "#94a3b8", cursor: "pointer" }}>
                                <input
                                    type="checkbox"
                                    checked={cambiarPassword}
                                    onChange={e => handleTogglePassword(e.target.checked)}
                                    style={{ accentColor: "#9436f1", width: 15, height: 15 }}
                                />
                                <BiLock size={14} /> Restablecer contraseña
                            </label>

                            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14 }}>
                                <div style={{ position: "relative" }}>
                                    <input
                                        type={verPassword ? "text" : "password"}
                                        autoComplete="new-password"
                                        placeholder={cambiarPassword ? "Nueva contraseña" : "Contraseña bloqueada"}
                                        value={password}
                                        disabled={!cambiarPassword}
                                        onChange={e => setPassword(e.target.value)}
                                        style={{
                                            ...inputStyle, paddingRight: 38,
                                            opacity: cambiarPassword ? 1 : 0.45,
                                            cursor: cambiarPassword ? "text" : "not-allowed",
                                        }}
                                    />
                                    <button
                                        type="button"
                                        tabIndex={-1}
                                        disabled={!cambiarPassword}
                                        onClick={() => setVerPassword(v => !v)}
                                        title={verPassword ? "Ocultar" : "Mostrar"}
                                        style={{
                                            position: "absolute", right: 8, top: "50%", transform: "translateY(-50%)",
                                            background: "transparent", border: "none", color: "#94a3b8",
                                            cursor: cambiarPassword ? "pointer" : "not-allowed",
                                            display: "flex", alignItems: "center", fontSize: 17, padding: 2,
                                            opacity: cambiarPassword ? 1 : 0.45,
                                        }}
                                    >
                                        {verPassword ? <BiHide /> : <BiShow />}
                                    </button>
                                </div>
                                <input
                                    type={verPassword ? "text" : "password"}
                                    autoComplete="new-password"
                                    placeholder="Confirmar contraseña"
                                    value={confirmPassword}
                                    disabled={!cambiarPassword}
                                    onChange={e => setConfirmPassword(e.target.value)}
                                    style={{
                                        ...inputStyle,
                                        opacity: cambiarPassword ? 1 : 0.45,
                                        cursor: cambiarPassword ? "text" : "not-allowed",
                                    }}
                                />
                            </div>
                            {cambiarPassword && (
                                <small style={{ color: "#64748b", fontSize: 11 }}>
                                    Mínimo {MIN_PASSWORD} caracteres. Comunícasela al usuario por un canal seguro.
                                </small>
                            )}
                        </div>

                        {error && (
                            <p style={{ color: "#ef4444", fontSize: 12, margin: "14px 0 0" }}>{error}</p>
                        )}

                        {/* Acciones */}
                        <div style={{
                            display: "flex", justifyContent: "flex-end", alignItems: "center",
                            gap: 12, marginTop: 28, paddingTop: 16, borderTop: "1px solid #1e293b",
                        }}>
                            <button
                                type="button"
                                onClick={handleClose}
                                disabled={saving}
                                onMouseEnter={() => setHoverCancel(true)}
                                onMouseLeave={() => setHoverCancel(false)}
                                style={{
                                    background: hoverCancel ? "#374151" : "#4b5563",
                                    color: "#fff", border: "none", padding: "10px 20px",
                                    borderRadius: 99, fontSize: 14, fontWeight: 600,
                                    cursor: saving ? "not-allowed" : "pointer",
                                    transition: "background 0.2s",
                                }}
                            >
                                Cancelar
                            </button>

                            <button
                                type="button"
                                onClick={handleSave}
                                disabled={saving}
                                onMouseEnter={() => setHoverSave(true)}
                                onMouseLeave={() => setHoverSave(false)}
                                style={{
                                    background: saving ? "#1e293b" : (hoverSave ? "#7c2ae8" : "#9436f1"),
                                    color: "#fff", border: "none", padding: "10px 24px", borderRadius: 99,
                                    fontSize: 14, fontWeight: 600,
                                    cursor: saving ? "not-allowed" : "pointer",
                                    transition: "background 0.2s",
                                    display: "flex", alignItems: "center", justifyContent: "center", minWidth: 150,
                                }}
                            >
                                {saving ? (
                                    <div style={{
                                        width: 18, height: 18,
                                        border: '3px solid rgba(255,255,255,0.3)',
                                        borderTop: '3px solid #fff',
                                        borderRadius: '50%',
                                        animation: 'spin 0.8s linear infinite',
                                    }} />
                                ) : (
                                    "Guardar cambios"
                                )}
                            </button>
                        </div>
                    </div>
                </div>
            </div>

            {/* Modal de éxito al guardar cambios */}
            <ModalMessage
                isOpen={showSaved}
                onClose={() => { setShowSaved(false); onClose(); }}
                title="Cambios guardados"
                subtitle={`${form.nombre} ${form.apellido}`.trim()}
                description="Los datos del usuario se guardaron correctamente."
                buttonText="Aceptar"
            />
        </>,
        document.body
    );
}