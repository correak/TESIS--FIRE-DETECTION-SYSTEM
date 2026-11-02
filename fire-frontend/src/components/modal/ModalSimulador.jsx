import React, { useState, useEffect, useCallback } from "react";
import { createPortal } from "react-dom";
import { BiX } from "react-icons/bi";
import SensorIcon from "../../assets/images/sensor_sen.png";

const API = import.meta.env.VITE_API_URL;
const INTERVALO_DEFECTO = 5;

const ESCENARIOS = [
    { key: "normal", label: "Normal", desc: "Valores estables, sin riesgo" },
    { key: "vela", label: "Vela", desc: "Subida lenta y progresiva (alerta)" },
    { key: "humo", label: "Humo", desc: "Humo alto y constante (alerta)" },
    { key: "incendio", label: "Incendio", desc: "Escalada rápida hasta peligro" },
    { key: "ciclo", label: "Ciclo", desc: "Alterna 10 lecturas peligro / 10 normal" },
];

const CAMPOS = ["humo", "gas", "temperatura", "aire", "humedad", "co"];

const claseNivel = (n = "") => {
    const v = String(n).toLowerCase();
    if (["low", "bajo", "normal"].includes(v)) return "bajo";
    if (["medium", "medio"].includes(v)) return "medio";
    if (["high", "alto", "danger", "peligro"].includes(v)) return "alto";
    return "";
};

const formatearTiempo = (seg) => {
    const h = String(Math.floor(seg / 3600)).padStart(2, "0");
    const m = String(Math.floor((seg % 3600) / 60)).padStart(2, "0");
    const s = String(seg % 60).padStart(2, "0");
    return `${h}:${m}:${s}`;
};

/* Estilos propios del modal (no dependen de sensor.css) */
const CSS = `
.simm-overlay {
    position: fixed; inset: 0; z-index: 99998;
    background: rgba(0, 0, 0, 0.76); backdrop-filter: blur(4px);
}
.simm-modal {
    position: fixed; top: 50%; left: 50%; transform: translate(-50%, -50%);
    z-index: 99999; width: 90%; max-width: 520px; max-height: 90vh;
    overflow-y: auto; background: #0b0f19; color: #f1f5f9;
    box-shadow: 0 20px 50px rgba(0,0,0,0.5);
    font-family: 'Inter', sans-serif;
}
.simm-banner {
    position: relative; overflow: hidden; padding: 20px 28px;
    display: flex; align-items: center; justify-content: space-between;
    border-bottom: 1px solid rgba(124, 58, 237, 0.2);
}
.simm-banner-bg {
    position: absolute; inset: 0; background-size: cover; background-position: center;
    filter: blur(16px) brightness(0.28) saturate(1.4); transform: scale(1.5); z-index: 0;
}
.simm-banner-overlay {
    position: absolute; inset: 0; z-index: 1;
    background: linear-gradient(90deg, rgba(165,85,211,0.45) 0%, rgba(29,26,46,0.3) 50%, rgba(41,38,63,0.6) 100%);
}
.simm-banner-main { display: flex; align-items: center; gap: 16px; position: relative; z-index: 2; }
.simm-avatar {
    width: 52px; height: 52px; flex-shrink: 0; background: rgba(0,0,0,0.3);
    border-radius: 50%; padding: 6px; display: flex; align-items: center;
    justify-content: center; border: 1px solid rgba(255,255,255,0.1); box-sizing: border-box;
}
.simm-avatar img { width: 100%; height: 100%; object-fit: contain; }
.simm-titulo { margin: 0; font-size: 18px; font-weight: 700; color: #f1f5f9; line-height: 1.2; }
.simm-sub { margin: 3px 0 0; font-size: 12px; color: #cbd5e1; font-weight: 500; }
.simm-close {
    background: rgba(0,0,0,0.3); border: 1px solid rgba(255,255,255,0.1);
    color: #94a3b8; cursor: pointer; font-size: 18px; width: 32px; height: 32px;
    border-radius: 50%; display: flex; align-items: center; justify-content: center;
    position: relative; z-index: 2; transition: color 0.2s;
}
.simm-close:hover { color: #fff; }
.simm-body { display: flex; flex-direction: column; gap: 16px; padding: 28px 32px 8px; }

.simm-aviso {
    display: flex; align-items: center; justify-content: space-between; gap: 14px;
    background: rgba(148, 54, 241, 0.08); border: 1px solid rgba(148, 54, 241, 0.3);
    border-radius: 10px; padding: 12px 14px;
}
.simm-aviso-texto { margin: 0; font-size: 12px; line-height: 1.5; color: #cbd5e1; }
.simm-aviso-texto strong { color: #f1f5f9; font-weight: 600; }
.simm-aviso-emoji { font-size: 26px; line-height: 1; flex-shrink: 0; }

.simm-crono {
    display: flex; flex-direction: column; align-items: center; gap: 8px;
    background: #020617; border: 1px solid #1e293b2a; border-radius: 12px; padding: 18px 12px;
}
.simm-tiempo {
    font-family: Arial, Calibri, sans-serif;
    font-variant-numeric: tabular-nums;
    font-size: 40px; font-weight: 700; letter-spacing: 0.02em;
    color: #64748b; line-height: 1;
}
.simm-crono.on .simm-tiempo { color: #fff; }
.simm-badge {
    font-size: 12px; font-weight: 600; padding: 4px 14px; border-radius: 99px;
    background: rgba(239,68,68,0.14); color: #f87171;
}
.simm-crono.on .simm-badge { background: rgba(34,197,94,0.14); color: #4ade80; }
@keyframes simm-spin { to { transform: rotate(360deg); } }

.simm-field { display: flex; flex-direction: column; gap: 6px; }
.simm-label { font-size: 13px; font-weight: 500; color: #94a3b8; }
.simm-opcional { font-size: 11px; color: #64748b; margin-left: 6px; }
.simm-input {
    width: 100%; padding: 10px 14px; background: #020617; border: 1px solid #1e293b02;
    border-radius: 8px; color: #fff; font-size: 14px; font-family: inherit;
    outline: none; box-sizing: border-box;
}
.simm-input:focus { border-color: #9436f1; }
.simm-input:disabled { opacity: 0.5; cursor: not-allowed; }
.simm-hint { color: #94a3b8; font-size: 11px; }
.simm-grid { display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 8px; }
.simm-item {
    background: #020617; border: 1px solid #1e293b; border-radius: 8px; padding: 10px 12px;
    display: flex; flex-direction: column; gap: 4px;
}
.simm-item-label { font-size: 11px; color: #64748b; text-transform: capitalize; }
.simm-item-val {
    font-family: Arial, Calibri, sans-serif;
    font-variant-numeric: tabular-nums;
    font-size: 17px; font-weight: 700; color: #f1f5f9; line-height: 1.3;
}
.simm-item-val.bajo { color: #4ade80; }
.simm-item-val.medio { color: #fbbf24; }
.simm-item-val.alto { color: #f87171; }
.simm-error { margin: 0; color: #ef4444; font-size: 12px; }

.simm-foot {
    display: flex; justify-content: flex-end; gap: 12px;
    margin: 20px 32px 28px; padding-top: 16px; border-top: 1px solid #1e293b;
}
.simm-btn {
    border: none; border-radius: 99px; padding: 10px 22px; font-size: 14px;
    font-weight: 600; font-family: inherit; color: #fff; cursor: pointer;
    transition: background 0.2s; display: flex; align-items: center;
    justify-content: center; min-width: 110px;
}
.simm-btn:disabled { opacity: 0.6; cursor: not-allowed; }
.simm-btn.gris { background: #4b5563; }
.simm-btn.gris:hover:not(:disabled) { background: #374151; }
.simm-btn.morado { background: #9436f1; }
.simm-btn.morado:hover:not(:disabled) { background: #7c2ae8; }
.simm-btn.rojo { background: #dc2626; }
.simm-btn.rojo:hover:not(:disabled) { background: #b91c1c; }
.simm-spinner {
    width: 18px; height: 18px; border: 3px solid rgba(255, 255, 255, 0.11);
    border-top: 3px solid #fff; border-radius: 50%; animation: simm-spin 0.8s linear infinite;
}
`;

export default function ModalSimulador({ token, locationId = null, onClose }) {
    const [escenario, setEscenario] = useState("normal");
    const [intervalo, setIntervalo] = useState("");        // opcional
    const [estado, setEstado] = useState(null);
    const [cargando, setCargando] = useState(false);
    const [error, setError] = useState("");
    const [inicio, setInicio] = useState(null);            // ms del arranque (cronómetro)
    const [segundos, setSegundos] = useState(0);

    const headers = {
        Authorization: `Bearer ${token}`,
        "ngrok-skip-browser-warning": "true",
        "Content-Type": "application/json",
    };
    const qs = locationId ? `?location_id=${encodeURIComponent(locationId)}` : "";

    const cargarEstado = useCallback(async () => {
        try {
            const res = await fetch(`${API}/simulador/estado${qs}`, { headers });
            if (res.status === 404) throw new Error("El simulador no está habilitado en el servidor");
            if (!res.ok) {
                const j = await res.json().catch(() => ({}));
                throw new Error(typeof j.detail === "string" ? j.detail : "No se pudo consultar el simulador");
            }
            const j = await res.json();
            setEstado(j);
            setError("");
            if (j.corriendo && j.escenario) setEscenario(j.escenario);
        } catch (e) {
            setError(e.message);
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [qs, token]);

    // Consulta el estado cada 3 s mientras el modal está abierto
    useEffect(() => {
        cargarEstado();
        const iv = setInterval(cargarEstado, 3000);
        return () => clearInterval(iv);
    }, [cargarEstado]);

    const corriendo = !!estado?.corriendo;

    // Cronómetro: si el simulador ya venía corriendo, estima el inicio con iteración × intervalo
    useEffect(() => {
        if (!corriendo) { setInicio(null); setSegundos(0); return; }
        setInicio((prev) => prev ?? Date.now() - (estado.iteracion || 0) * (estado.intervalo || INTERVALO_DEFECTO) * 1000);
    }, [corriendo]); // eslint-disable-line react-hooks/exhaustive-deps

    useEffect(() => {
        if (!inicio) return;
        const tick = () => setSegundos(Math.max(0, Math.floor((Date.now() - inicio) / 1000)));
        tick();
        const iv = setInterval(tick, 1000);
        return () => clearInterval(iv);
    }, [inicio]);

    const llamar = async (url, opciones) => {
        setCargando(true);
        setError("");
        try {
            const res = await fetch(url, { headers, ...opciones });
            if (!res.ok) {
                const j = await res.json().catch(() => ({}));
                throw new Error(typeof j.detail === "string" ? j.detail : "Error en el simulador");
            }
            await cargarEstado();
            return true;
        } catch (e) {
            setError(e.message);
            return false;
        } finally {
            setCargando(false);
        }
    };

    const iniciar = async () => {
        const n = Number(intervalo);
        const valor = n >= 1 ? n : INTERVALO_DEFECTO;      // vacío o inválido → 5 s
        const ok = await llamar(`${API}/simulador/iniciar`, {
            method: "POST",
            body: JSON.stringify({ location_id: locationId, escenario, intervalo: valor }),
        });
        if (ok) setInicio(Date.now());                      // reinicia el cronómetro
    };

    const detener = () => llamar(`${API}/simulador/detener${qs}`, { method: "POST" });

    const lec = corriendo ? estado?.ultima_lectura : null;
    const nivel = corriendo ? estado?.ultimo_nivel : null;
    const cambioEscenario = corriendo && escenario !== estado?.escenario;

    return createPortal(
        <>
            <style>{CSS}</style>
            <div className="simm-overlay" onClick={onClose} />
            <div className="simm-modal">
                {/* Banner */}
                <div className="simm-banner">
                    <div className="simm-banner-bg" style={{ backgroundImage: `url(${SensorIcon})` }} />
                    <div className="simm-banner-overlay" />
                    <div className="simm-banner-main">
                        <div className="simm-avatar"><img src={SensorIcon} alt="" /></div>
                        <div>
                            <h2 className="simm-titulo">Simulador</h2>
                            <p className="simm-sub">Simulación de sensores · solo pruebas</p>
                        </div>
                    </div>
                    <button className="simm-close" onClick={onClose}><BiX /></button>
                </div>

                <div className="simm-body">
                    {/* Aviso */}
                    <div className="simm-aviso">
                        <p className="simm-aviso-texto">
                            <strong>Este simulador es solo para pruebas.</strong> Se realizaron
                            calibraciones en distintos escenarios, y los datos que genera
                            corresponden a valores reales obtenidos en escenarios controlados.
                        </p>
                        <span className="simm-aviso-emoji" role="img" aria-label="Pruebas">🧪</span>
                    </div>

                    {/* Cronómetro */}
                    <div className={`simm-crono ${corriendo ? "on" : ""}`}>
                        <span className="simm-tiempo">{formatearTiempo(segundos)}</span>
                        <span className="simm-badge">
                            {corriendo ? "Activo" : "Detenido"}
                        </span>
                    </div>

                    <div className="simm-field">
                        <label className="simm-label">Escenario</label>
                        <select className="simm-input" value={escenario} onChange={(e) => setEscenario(e.target.value)}>
                            {ESCENARIOS.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}
                        </select>
                        <small className="simm-hint">{ESCENARIOS.find((s) => s.key === escenario)?.desc}</small>
                    </div>

                    <div className="simm-field">
                        <label className="simm-label">
                            Intervalo (segundos)<span className="simm-opcional">opcional</span>
                        </label>
                        <input type="number" min="1" step="1" className="simm-input"
                            placeholder={`${INTERVALO_DEFECTO} (por defecto)`}
                            value={intervalo} onChange={(e) => setIntervalo(e.target.value)}
                            disabled={corriendo} />
                    </div>

                    <div className="simm-grid">
                        {CAMPOS.map((k) => (
                            <div key={k} className="simm-item">
                                <span className="simm-item-label">{k}</span>
                                <span className="simm-item-val">{lec?.[k] ?? "-"}</span>
                            </div>
                        ))}
                        <div className="simm-item">
                            <span className="simm-item-label">Nivel</span>
                            <span className={`simm-item-val ${claseNivel(nivel)}`}>{nivel || "-"}</span>
                        </div>
                    </div>

                    {estado?.ultimo_error && <p className="simm-error">Error al guardar: {estado.ultimo_error}</p>}
                    {error && <p className="simm-error">{error}</p>}
                </div>

                <div className="simm-foot">
                    <button className="simm-btn gris" onClick={onClose}>Cerrar</button>

                    {corriendo ? (
                        <>
                            {cambioEscenario && (
                                <button className="simm-btn morado" onClick={iniciar} disabled={cargando}>
                                    Aplicar escenario
                                </button>
                            )}
                            <button className="simm-btn rojo" onClick={detener} disabled={cargando}>
                                {cargando ? <div className="simm-spinner" /> : "Detener"}
                            </button>
                        </>
                    ) : (
                        <button className="simm-btn morado" onClick={iniciar} disabled={cargando}>
                            {cargando ? <div className="simm-spinner" /> : "Iniciar"}
                        </button>
                    )}
                </div>
            </div>
        </>,
        document.body
    );
}