import React, { useState } from "react";
import { createPortal } from "react-dom";
import { BiX } from "react-icons/bi";
import ModalMessage from "./ModalMessage";
import SensorIcon from "../../assets/images/sensor_sen.png";

const API = import.meta.env.VITE_API_URL;

const TIPOS = ["MQ-2", "MQ-7", "MQ-135", "DS18B20", "DHT22", "DHT11"];

// Sugerencias de parámetro según el tipo (el usuario puede escribir cualquier otro)
const PARAMETROS = {
    "MQ-2": ["Humo", "Gas", "Humo / Gas"],
    "MQ-7": ["Monóxido de carbono (CO)"],
    "MQ-135": ["Calidad del aire (CO₂)"],
    "DS18B20": ["Temperatura"],
    "DHT22": ["Temperatura / Humedad"],
    "DHT11": ["Temperatura / Humedad"],
};

const campo = {
    width: "100%", padding: "10px 14px", background: "#020411",
    border: "1px solid #1e293b00", borderRadius: 8, color: "#fff", fontSize: 14,
    outline: "none", boxSizing: "border-box",
};
const etiqueta = { display: "block", fontSize: 13, fontWeight: 500, color: "#94a3b8", marginBottom: 6 };

export default function ModalEditSensor({ sensor, token, onClose, onSaved }) {
    if (!sensor) return null;

    const [form, setForm] = useState({
        nombre: sensor.nombre || "",
        tipo: sensor.tipo || "",
        parametro: sensor.parametro || "",
        activo: sensor.activo !== false,
    });
    const [saving, setSaving] = useState(false);
    const [showSaved, setShowSaved] = useState(false);
    const [error, setError] = useState("");
    const [hoverCancel, setHoverCancel] = useState(false);
    const [hoverSave, setHoverSave] = useState(false);

    const tipos = [...new Set([sensor.tipo, ...TIPOS])].filter(Boolean);
    const sugerencias = PARAMETROS[form.tipo] || [];
    const puedeGuardar = !!form.tipo && !saving;

    const handleSave = async () => {
        if (!puedeGuardar) return;
        setSaving(true);
        setError("");
        try {
            const res = await fetch(`${API}/sensores/registrados/${sensor._id}`, {
                method: "PUT",
                headers: {
                    Authorization: `Bearer ${token}`,
                    "ngrok-skip-browser-warning": "true",
                    "Content-Type": "application/json",
                },
                body: JSON.stringify({
                    nombre: form.nombre.trim() || null,
                    tipo: form.tipo,
                    parametro: form.parametro.trim() || null,
                    activo: form.activo,
                }),
            });
            if (!res.ok) {
                const j = await res.json().catch(() => ({}));
                throw new Error(typeof j.detail === "string" ? j.detail : "No se pudieron guardar los cambios");
            }
            onSaved?.();          // refresca la lista del padre
            setShowSaved(true);
        } catch (e) {
            setError(e.message);
        } finally {
            setSaving(false);
        }
    };

    return createPortal(
        <>
            <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>

            <div
                onClick={(e) => e.stopPropagation()}
                style={{
                    position: "fixed", inset: 0, zIndex: 99999,
                    display: "flex", alignItems: "center", justifyContent: "center",
                    background: "rgba(0, 0, 0, 0.76)", backdropFilter: "blur(4px)",
                    fontFamily: "Inter, sans-serif",
                }}
            >
                <div style={{
                    width: "90%", maxWidth: 520, background: "#0b0f19",
                    borderRadius: 1, boxShadow: "0 20px 50px rgba(0,0,0,0.5)",
                    color: "#f1f5f9", display: "flex", flexDirection: "column",
                    maxHeight: "90vh", overflowY: "auto", overflowX: "hidden",
                }}>
                    {/* Banner */}
                    <div style={{
                        position: "relative", overflow: "hidden", padding: "20px 28px",
                        display: "flex", alignItems: "center", justifyContent: "space-between",
                        borderBottom: "1px solid rgba(124, 58, 237, 0.2)",
                    }}>
                        <div style={{
                            position: "absolute", inset: 0,
                            backgroundImage: `url(${SensorIcon})`,
                            backgroundSize: "cover", backgroundPosition: "center",
                            filter: "blur(16px) brightness(0.28) saturate(1.4)",
                            transform: "scale(1.5)", zIndex: 0,
                        }} />
                        <div style={{
                            position: "absolute", inset: 0, zIndex: 1,
                            background: "linear-gradient(90deg, rgba(165,85,211,0.45) 0%, rgba(29,26,46,0.3) 50%, rgba(41,38,63,0.6) 100%)",
                        }} />

                        <div style={{ display: "flex", alignItems: "center", gap: 16, position: "relative", zIndex: 2 }}>
                            <div style={{
                                width: 52, height: 52, flexShrink: 0, background: "rgba(0,0,0,0.3)",
                                borderRadius: "50%", padding: 6, display: "flex", alignItems: "center",
                                justifyContent: "center", border: "1px solid rgba(255, 255, 255, 0)",
                            }}>
                                <img src={SensorIcon} alt="" style={{ width: "100%", height: "100%", objectFit: "contain" }} />
                            </div>
                            <div>
                                <h2 style={{ margin: 0, fontSize: 18, fontWeight: 700, lineHeight: 1.2 }}>Editar</h2>
                                <p style={{ margin: "3px 0 0", fontSize: 12, color: "#cbd5e1", fontWeight: 500 }}>
                                    Configuración de sensor
                                </p>
                            </div>
                        </div>

                        <button
                            onClick={onClose}
                            style={{
                                background: "rgba(0,0,0,0.3)", border: "1px solid rgba(255, 255, 255, 0)",
                                color: "#94a3b8", cursor: "pointer", fontSize: 18, width: 32, height: 32,
                                borderRadius: "50%", display: "flex", alignItems: "center",
                                justifyContent: "center", position: "relative", zIndex: 2,
                            }}
                        >
                            <BiX />
                        </button>
                    </div>

                    {/* Cuerpo */}
                    <div style={{ padding: 32 }}>
                        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
                            <div>
                                <label style={etiqueta}>Nombre</label>
                                <input
                                    style={campo}
                                    placeholder="Ej: Sensor de cocina"
                                    value={form.nombre}
                                    onChange={(e) => setForm({ ...form, nombre: e.target.value })}
                                />
                            </div>

                            <div>
                                <label style={etiqueta}>Tipo</label>
                                <select
                                    style={{ ...campo, cursor: "pointer" }}
                                    value={form.tipo}
                                    onChange={(e) => setForm({ ...form, tipo: e.target.value })}
                                >
                                    {tipos.map((t) => <option key={t} value={t}>{t}</option>)}
                                </select>
                            </div>

                            <div>
                                <label style={etiqueta}>Parámetro</label>
                                <input
                                    style={campo}
                                    list="sensor-parametros"
                                    placeholder="Ej: Humo / Gas"
                                    value={form.parametro}
                                    onChange={(e) => setForm({ ...form, parametro: e.target.value })}
                                />
                                <datalist id="sensor-parametros">
                                    {sugerencias.map((p) => <option key={p} value={p} />)}
                                </datalist>
                            </div>

                            <div>
                                <label style={etiqueta}>Estado</label>
                                <select
                                    style={{ ...campo, cursor: "pointer" }}
                                    value={form.activo ? "1" : "0"}
                                    onChange={(e) => setForm({ ...form, activo: e.target.value === "1" })}
                                >
                                    <option value="1">Activo</option>
                                    <option value="0">Inactivo</option>
                                </select>
                            </div>
                        </div>

                        {error && <p style={{ color: "#ef4444", fontSize: 12, margin: "14px 0 0" }}>{error}</p>}

                        {/* Acciones (sin eliminar) */}
                        <div style={{
                            display: "flex", justifyContent: "flex-end", gap: 12,
                            marginTop: 28, paddingTop: 16, borderTop: "1px solid #1e293b",
                        }}>
                            <button
                                type="button"
                                onClick={onClose}
                                onMouseEnter={() => setHoverCancel(true)}
                                onMouseLeave={() => setHoverCancel(false)}
                                style={{
                                    background: hoverCancel ? "#374151" : "#4b5563", color: "#fff",
                                    border: "none", padding: "10px 20px", borderRadius: 99,
                                    fontSize: 14, fontWeight: 600, cursor: "pointer", transition: "background 0.2s",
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
                                    cursor: !puedeGuardar ? "not-allowed" : "pointer",
                                    transition: "background 0.2s",
                                    display: "flex", alignItems: "center", justifyContent: "center", minWidth: 130,
                                }}
                            >
                                {saving ? (
                                    <div style={{
                                        width: 18, height: 18, border: "3px solid rgba(255,255,255,0.3)",
                                        borderTop: "3px solid #fff", borderRadius: "50%",
                                        animation: "spin 0.8s linear infinite",
                                    }} />
                                ) : "Guardar cambios"}
                            </button>
                        </div>
                    </div>
                </div>
            </div>

            <ModalMessage
                isOpen={showSaved}
                onClose={() => { setShowSaved(false); onClose(); }}
                title="Cambios guardados"
                subtitle={form.nombre || form.tipo}
                description="Los cambios del sensor se guardaron correctamente."
                buttonText="Aceptar"
            />
        </>,
        document.body
    );
}