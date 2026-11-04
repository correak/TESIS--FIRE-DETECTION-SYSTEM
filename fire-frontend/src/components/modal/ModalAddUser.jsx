import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { BiX, BiShow, BiHide } from 'react-icons/bi';
import API from '../../services/api_fire';
import ModalMessage from './ModalMessage';
import ReportIcon from '../../assets/images/add_p.png';

const soloLetras = /^[a-zA-ZáéíóúÁÉÍÓÚñÑ\s]+$/;
const MIN_PASSWORD = 8;
const NUMERO_ADMIN = "Oficina Adm";

const FORM_INICIAL = {
    nombre: "",
    apellido: "",
    email: "",
    password: "",
    role: "adminlocal",
    dni: "",
    telefono: "",
    location_id: "",
    nombre_lugar: "",
    direccion: "",
    referencia: "",
};

const inputStyle = {
    width: "100%", padding: "10px 14px", background: "#141829",
    border: "1px solid #1e293b13", borderRadius: 8, color: "#fff", fontSize: 14,
    outline: "none", boxSizing: "border-box",
};

const labelStyle = {
    display: "block", fontSize: 13, fontWeight: 500, color: "#94a3b8", marginBottom: 6,
};

const ROLES_LABEL = {
    adminlocal: "Administrador Local",
};

export default function ModalAddUser({ isOpen, onClose, onSuccess }) {
    const [formData, setFormData] = useState(FORM_INICIAL);
    const [verPassword, setVerPassword] = useState(false);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState("");
    const [showSaved, setShowSaved] = useState(false);
    const [savedName, setSavedName] = useState("");

    const [hoverCancel, setHoverCancel] = useState(false);
    const [hoverSave, setHoverSave] = useState(false);

    if (!isOpen) return null;

    const setField = (key, value) => setFormData(prev => ({ ...prev, [key]: value }));

    const resetAndClose = () => {
        setFormData(FORM_INICIAL);
        setVerPassword(false);
        setError("");
        setShowSaved(false);
        onClose();
    };

    const handleClose = () => {
        if (saving) return;
        resetAndClose();
    };

    const handleSubmit = async () => {
        if (saving) return;

        const nombre = formData.nombre.trim();
        const apellido = formData.apellido.trim();
        const email = formData.email.trim();
        const dni = formData.dni.trim();
        const telefono = formData.telefono.trim();
        const location_id = formData.location_id.trim();
        const nombre_lugar = formData.nombre_lugar.trim();
        const direccion = formData.direccion.trim();
        const referencia = formData.referencia.trim();

        if (!nombre) return setError("El nombre es obligatorio");
        if (!soloLetras.test(nombre)) return setError("El nombre solo puede tener letras");
        if (!apellido) return setError("El apellido es obligatorio");
        if (!soloLetras.test(apellido)) return setError("El apellido solo puede tener letras");
        if (!/^\S+@\S+\.\S+$/.test(email)) return setError("Ingresa un email válido");
        if (formData.password.length < MIN_PASSWORD) return setError(`La contraseña debe tener al menos ${MIN_PASSWORD} caracteres`);
        if (!/^\d{8}$/.test(dni)) return setError("El DNI debe tener exactamente 8 dígitos");
        if (!/^\d{9,15}$/.test(telefono)) return setError("El teléfono debe tener entre 9 y 15 dígitos");
        if (!location_id) return setError("El ID de complejo es obligatorio");
        if (!nombre_lugar) return setError("El nombre de la residencia es obligatorio");
        if (!direccion) return setError("La ubicación base es obligatoria");

        const dataToSend = {
            nombre,
            apellido,
            email,
            password: formData.password,
            dni,
            telefono,
            role: formData.role,
            vivienda: {
                location_id,
                tipo: "complejo",
                nombre_lugar,
                direccion,
                numero_residencia: NUMERO_ADMIN,
                referencia: referencia || null,
            },
        };

        setSaving(true);
        setError("");
        try {
            await API.post("/auth/register", dataToSend);
            setSavedName(`${nombre} ${apellido}`);
            setShowSaved(true);
            onSuccess?.();
        } catch (err) {
            console.error("Error detallado:", err.response?.data);
            const detalle = err?.response?.data?.detail || err?.message || "Datos inválidos";
            if (Array.isArray(detalle)) {
                setError(
                    detalle.map(d => String(d.msg || "").replace(/^Value error, /, "")).filter(Boolean).join(" · ")
                    || "Datos inválidos"
                );
            } else {
                setError(typeof detalle === "string" ? detalle : "Datos inválidos");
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
                                    Registrar personal staff
                                </h2>
                                <p style={{ margin: "3px 0 0", fontSize: 12, color: "#cbd5e1", fontWeight: 500 }}>
                                    Nueva cuenta de {ROLES_LABEL[formData.role]}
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

                    <div style={{ padding: 32 }}>
                        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14 }}>
                            <div>
                                <label style={labelStyle}>Nombre</label>
                                <input
                                    style={inputStyle} autoComplete="off" placeholder="Ej. María"
                                    value={formData.nombre} onChange={e => setField("nombre", e.target.value)}
                                />
                            </div>
                            <div>
                                <label style={labelStyle}>Apellido</label>
                                <input
                                    style={inputStyle} autoComplete="off" placeholder="Ej. Pérez"
                                    value={formData.apellido} onChange={e => setField("apellido", e.target.value)}
                                />
                            </div>

                            <div style={{ gridColumn: "1 / -1" }}>
                                <label style={labelStyle}>Email corporativo</label>
                                <input
                                    type="email" style={inputStyle} autoComplete="off" placeholder="correo@empresa.com"
                                    value={formData.email} onChange={e => setField("email", e.target.value)}
                                />
                            </div>

                            <div style={{ gridColumn: "1 / -1" }}>
                                <label style={labelStyle}>Contraseña temporal</label>
                                <div style={{ position: "relative" }}>
                                    <input
                                        type={verPassword ? "text" : "password"}
                                        autoComplete="new-password"
                                        placeholder={`Mínimo ${MIN_PASSWORD} caracteres`}
                                        value={formData.password}
                                        onChange={e => setField("password", e.target.value)}
                                        style={{ ...inputStyle, paddingRight: 38 }}
                                    />
                                    <button
                                        type="button"
                                        tabIndex={-1}
                                        onClick={() => setVerPassword(v => !v)}
                                        title={verPassword ? "Ocultar" : "Mostrar"}
                                        style={{
                                            position: "absolute", right: 8, top: "50%", transform: "translateY(-50%)",
                                            background: "transparent", border: "none", color: "#94a3b8",
                                            cursor: "pointer", display: "flex", alignItems: "center", fontSize: 17, padding: 2,
                                        }}
                                    >
                                        {verPassword ? <BiHide /> : <BiShow />}
                                    </button>
                                </div>
                            </div>

                            <div>
                                <label style={labelStyle}>DNI</label>
                                <input
                                    style={inputStyle} autoComplete="off" maxLength={8} placeholder="8 dígitos"
                                    value={formData.dni} onChange={e => setField("dni", e.target.value)}
                                />
                            </div>
                            <div>
                                <label style={labelStyle}>Teléfono</label>
                                <input
                                    style={inputStyle} autoComplete="off" placeholder="9 a 15 dígitos"
                                    value={formData.telefono} onChange={e => setField("telefono", e.target.value)}
                                />
                            </div>

                            <div style={{ gridColumn: "1 / -1" }}>
                                <label style={labelStyle}>Asignar privilegios</label>
                                <select
                                    style={{ ...inputStyle, cursor: "default" }}
                                    value={formData.role}
                                    disabled
                                >
                                    <option value="adminlocal">Administrador Local (Gestión de Edificio)</option>
                                </select>
                            </div>

                            <div style={{ gridColumn: "1 / -1" }}>
                                <label style={labelStyle}>ID de complejo a administrar</label>
                                <input
                                    style={inputStyle} autoComplete="off" placeholder="Ej. LIMA-01"
                                    value={formData.location_id} onChange={e => setField("location_id", e.target.value)}
                                />
                                <small style={{ color: "#a855f7", fontSize: 11, marginTop: 4, display: "block" }}>
                                    * Obligatorio para vincular al Admin con su sede.
                                </small>
                            </div>

                            <div style={{ gridColumn: "1 / -1" }}>
                                <label style={labelStyle}>Nombre de la residencia</label>
                                <input
                                    style={inputStyle} autoComplete="off" placeholder="Ej. Residencial Las Torres"
                                    value={formData.nombre_lugar} onChange={e => setField("nombre_lugar", e.target.value)}
                                />
                            </div>

                            <div style={{ gridColumn: "1 / -1" }}>
                                <label style={labelStyle}>Ubicación base</label>
                                <input
                                    style={inputStyle} autoComplete="off" placeholder="Ej. Av. Larco 123, Miraflores"
                                    value={formData.direccion} onChange={e => setField("direccion", e.target.value)}
                                />
                            </div>

                            <div style={{ gridColumn: "1 / -1" }}>
                                <label style={labelStyle}>Referencia (opcional)</label>
                                <input
                                    style={inputStyle} autoComplete="off" placeholder="Ej. Frente al parque Kennedy"
                                    value={formData.referencia} onChange={e => setField("referencia", e.target.value)}
                                />
                            </div>
                        </div>

                        {error && (
                            <p style={{ color: "#ef4444", fontSize: 12, margin: "14px 0 0" }}>{error}</p>
                        )}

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
                                onClick={handleSubmit}
                                disabled={saving}
                                onMouseEnter={() => setHoverSave(true)}
                                onMouseLeave={() => setHoverSave(false)}
                                style={{
                                    background: saving ? "#1e293b" : (hoverSave ? "#7c2ae8" : "#9436f1"),
                                    color: "#fff", border: "none", padding: "10px 24px", borderRadius: 99,
                                    fontSize: 14, fontWeight: 600,
                                    cursor: saving ? "not-allowed" : "pointer",
                                    transition: "background 0.2s",
                                    display: "flex", alignItems: "center", justifyContent: "center", minWidth: 170,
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
                                    "Crear cuenta de staff"
                                )}
                            </button>
                        </div>
                    </div>
                </div>
            </div>

            <ModalMessage
                isOpen={showSaved}
                onClose={resetAndClose}
                title="¡Staff registrado!"
                subtitle={savedName}
                description={`La cuenta de ${ROLES_LABEL[formData.role]} se creó correctamente.`}
                buttonText="Aceptar"
            />
        </>,
        document.body
    );
}