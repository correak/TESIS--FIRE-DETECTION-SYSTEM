import { useState } from "react";
import { FaTimes } from "react-icons/fa";
import "../../styles/modalAgregarSensor.css";

export default function ModalAgregarSensor({ onCerrar }) {
    const [form, setForm] = useState({
        nombre: "",
        tipo: "",
        parametro: ""
    });

    const handleSubmit = (e) => {
        e.preventDefault();
        // Por ahora solo cierra — conexión API pendiente
        onCerrar();
    };

    return (
        <div className="mas-overlay" onClick={onCerrar}>
            <div className="mas-modal" onClick={e => e.stopPropagation()}>
                <div className="mas-header">
                    <div>
                        <h2 className="mas-titulo">Configuración de sensores</h2>
                        <div className="mas-divider"></div>
                        <p className="mas-subtitulo">Añadir sensores para la detección de incendios.</p>
                    </div>
                    <button className="mas-close" onClick={onCerrar}><FaTimes /></button>
                </div>

                <form onSubmit={handleSubmit} className="mas-form">
                    <div className="mas-dos-columnas">

                        {/* ── Columna izquierda ── */}
                        <div className="mas-columna">
                            <div className="mas-field">
                                <label className="mas-label">
                                    <span className="mas-label-icon">
                                        <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="5"/><path d="M12 1v2M12 21v2M4.22 4.22l1.42 1.42M18.36 18.36l1.42 1.42M1 12h2M21 12h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42"/></svg>
                                    </span>
                                    Nombre del sensor
                                </label>
                                <input
                                    className="mas-input"
                                    placeholder="SEN-GEN-200-LN"
                                    value={form.nombre}
                                    onChange={e => setForm({...form, nombre: e.target.value})}
                                    required
                                />
                            </div>

                            <div className="mas-field">
                                <label className="mas-label">
                                    <span className="mas-label-icon">
                                        <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="5"/><path d="M12 1v2M12 21v2M4.22 4.22l1.42 1.42M18.36 18.36l1.42 1.42M1 12h2M21 12h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42"/></svg>
                                    </span>
                                    Tipo de sensor
                                </label>
                                <input
                                    className="mas-input"
                                    placeholder="Sensor de Humo"
                                    value={form.tipo}
                                    onChange={e => setForm({...form, tipo: e.target.value})}
                                    required
                                />
                            </div>

                            <div className="mas-field">
                                <label className="mas-label">
                                    <span className="mas-label-icon">
                                        <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="5"/><path d="M12 1v2M12 21v2M4.22 4.22l1.42 1.42M18.36 18.36l1.42 1.42M1 12h2M21 12h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42"/></svg>
                                    </span>
                                    Parámetro principal a monitorear
                                </label>
                                <select
                                    className="mas-select"
                                    value={form.parametro}
                                    onChange={e => setForm({...form, parametro: e.target.value})}
                                    required
                                >
                                    <option value="">Seleccionar...</option>
                                    <option value="humo_temp">Humo (ppm), Temp. (°C)</option>
                                    <option value="gas_co">Gas (ppm), CO (ppm)</option>
                                    <option value="humedad">Humedad (%)</option>
                                    <option value="todos">Todos los parámetros</option>
                                </select>
                            </div>
                        </div>

                        {/* ── Columna derecha ── */}
                        <div className="mas-columna">
                            <div className="mas-conexion-card">
                                <div className="mas-conexion-header">
                                    <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M1.42 9a16 16 0 0 1 21.16 0"/><path d="M5 12.55a11 11 0 0 1 14.08 0"/><path d="M8.53 16.11a6 6 0 0 1 6.95 0"/><line x1="12" y1="20" x2="12.01" y2="20"/></svg>
                                    <span>ESTADO DE CONEXIÓN DEL DISPOSITIVO</span>
                                </div>

                                <div className="mas-conexion-body">
                                    <div className="mas-conexion-campos">
                                        <div className="mas-field">
                                            <label className="mas-label-small">Tasa de transmisión</label>
                                            <input className="mas-input-small" placeholder="5 SEC." readOnly />
                                        </div>
                                        <div className="mas-field">
                                            <label className="mas-label-small">RSSI</label>
                                            <input className="mas-input-small" placeholder="65dBm (Óptimo)" readOnly />
                                        </div>
                                    </div>

                                    {/* Gráfico circular de señal */}
                                    <div className="mas-signal-ring">
                                        <svg viewBox="0 0 120 120" width="110" height="110">
                                            {[...Array(12)].map((_, i) => {
                                                const angle = (i * 30) * (Math.PI / 180);
                                                const x1 = 60 + 35 * Math.cos(angle - Math.PI / 2);
                                                const y1 = 60 + 35 * Math.sin(angle - Math.PI / 2);
                                                const x2 = 60 + 48 * Math.cos(angle - Math.PI / 2);
                                                const y2 = 60 + 48 * Math.sin(angle - Math.PI / 2);
                                                return (
                                                    <line
                                                        key={i}
                                                        x1={x1} y1={y1}
                                                        x2={x2} y2={y2}
                                                        stroke={i < 9 ? "#6366f1" : "#1e293b"}
                                                        strokeWidth="6"
                                                        strokeLinecap="round"
                                                    />
                                                );
                                            })}
                                        </svg>
                                        <span className="mas-signal-pct">100%</span>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>

                    <div className="mas-footer">
                        <button type="button" className="mas-btn-cancelar" onClick={onCerrar}>Cancelar</button>
                        <button type="submit" className="mas-btn-guardar">Guardar sensor</button>
                    </div>
                </form>
            </div>
        </div>
    );
}