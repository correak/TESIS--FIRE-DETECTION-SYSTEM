import { useState, useEffect } from "react";
import { FaTimes } from "react-icons/fa";
import "../../styles/addsensor.css";

const SENSORES_OPCIONES = ["MQ-2", "MQ-7", "MQ-135", "DS18B20", "DHT22", "DHT11"];

const TIPOS_SENSOR = [
    { value: "MQ-2", label: "MQ-2 — Humo y Gas Combustible" },
    { value: "MQ-7", label: "MQ-7 — Monóxido de Carbono (CO)" },
    { value: "MQ-135", label: "MQ-135 — Calidad del Aire (CO₂)" },
    { value: "DS18B20", label: "DS18B20 — Temperatura" },
    { value: "DHT22", label: "DHT22 — Temperatura y Humedad" },
    { value: "DHT11", label: "DHT11 — Temperatura y Humedad" },
];

const PARAMETROS = {
    "MQ-2": "Humo (ppm), Gas combustible (ppm)",
    "MQ-7": "CO (ppm)",
    "MQ-135": "Aire / CO₂ (ppm)",
    "DS18B20": "Temperatura (°C)",
    "DHT22": "Temperatura (°C), Humedad (%)",
    "DHT11": "Temperatura (°C), Humedad (%)",
};

const RSSI_POR_TIPO = {
    "MQ-2": { rssi: "65dBm (Óptimo)", tasa: "5 SEC." },
    "MQ-7": { rssi: "58dBm (Bueno)", tasa: "5 SEC." },
    "MQ-135": { rssi: "62dBm (Óptimo)", tasa: "5 SEC." },
    "DS18B20": { rssi: "70dBm (Óptimo)", tasa: "3 SEC." },
    "DHT22": { rssi: "60dBm (Bueno)", tasa: "4 SEC." },
    "DHT11": { rssi: "55dBm (Bueno)", tasa: "5 SEC." },
};

const MAC_REGEX = /^([0-9A-F]{2}:){5}[0-9A-F]{2}$/;
const normalizarMac = (m = "") => m.trim().toUpperCase().replace(/-/g, ":");

export default function ModalAddSensor({ modo = "dispositivo", onCerrar, onSuccess }) {
    const [macsExistentes, setMacsExistentes] = useState([]);

    const [formDispositivo, setFormDispositivo] = useState({
        nombre: "",
        tipo: "esp32",
        location_id: "",
        ubicacion_fisica: "",
        lat: null,
        lng: null,
        mac_address: "",
        sensores: [],
    });
    const [locations, setLocations] = useState([]);

    const [formSensor, setFormSensor] = useState({
        nombre: "",
        tipo: "MQ-2",
        parametro: PARAMETROS["MQ-2"],
    });

    const [cargando, setCargando] = useState(false);

    useEffect(() => {
        if (modo !== "dispositivo") return;

        const role = localStorage.getItem("role");
        if (role !== "superadmin") return;

        const fetchLocations = async () => {
            try {
                const token = localStorage.getItem("access_token");
                const res = await fetch(`${import.meta.env.VITE_API_URL}/monitoreo/monitor/live`, {
                    headers: {
                        Authorization: `Bearer ${token}`,
                        "ngrok-skip-browser-warning": "true"
                    },
                });
                if (!res.ok) return;

                const data = await res.json();
                if (!Array.isArray(data)) return;

                const locs = data.map(d => ({
                    location_id: d.location_id,
                    residente: d.residente,
                    lat: d.lat,
                    lng: d.lng,
                }));
                setLocations(locs);
                try {
                    const rd = await fetch(`${import.meta.env.VITE_API_URL}/device_iot/`, {
                        headers: { Authorization: `Bearer ${token}`, "ngrok-skip-browser-warning": "true" },
                    });
                    const disps = rd.ok ? await rd.json() : [];
                    setMacsExistentes(
                        (Array.isArray(disps) ? disps : [])
                            .map((d) => normalizarMac(d.mac_address))
                            .filter(Boolean)
                    );
                } catch (e) { console.error(e); }
                if (locs.length > 0) setFormDispositivo(prev => ({
                    ...prev,
                    location_id: locs[0].location_id,
                    lat: locs[0].lat,
                    lng: locs[0].lng,
                }));
            } catch (e) { console.error(e); }
        };
        fetchLocations();
    }, [modo]);

    const toggleSensor = (s) => {
        setFormDispositivo(prev => ({
            ...prev,
            sensores: prev.sensores.includes(s)
                ? prev.sensores.filter(x => x !== s)
                : [...prev.sensores, s],
        }));
    };

    const obtenerUbicacion = () => {
        navigator.geolocation.getCurrentPosition(
            (pos) => setFormDispositivo(prev => ({
                ...prev,
                lat: pos.coords.latitude,
                lng: pos.coords.longitude,
            })),
            () => alert("No se pudo obtener ubicación")
        );
    };

    const handleTipoSensorChange = (tipo) => {
        setFormSensor(prev => ({ ...prev, tipo, parametro: PARAMETROS[tipo] || "" }));
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (modo === "dispositivo" && macError) { alert(macError); return; }
        setCargando(true);
        try {
            const token = localStorage.getItem("access_token");

            if (modo === "dispositivo") {
                const res = await fetch(`${import.meta.env.VITE_API_URL}/device_iot/`, {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json",
                        Authorization: `Bearer ${token}`,
                        "ngrok-skip-browser-warning": "true"
                    },
                    body: JSON.stringify({ ...formDispositivo, mac_address: macNorm }),
                });
                if (!res.ok) {
                    const err = await res.json().catch(() => ({}));
                    throw new Error(typeof err.detail === "string" ? err.detail : "Error al registrar dispositivo");
                }
            } else {

                const res = await fetch(`${import.meta.env.VITE_API_URL}/sensores/registrar`, {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json",
                        Authorization: `Bearer ${token}`,
                        "ngrok-skip-browser-warning": "true"
                    },
                    body: JSON.stringify(formSensor),
                });
                if (!res.ok) {
                    const err = await res.json().catch(() => ({}));
                    throw new Error(typeof err.detail === "string" ? err.detail : "Error al registrar sensor");
                }
            }
            onSuccess?.();
            onCerrar();
        } catch (err) {
            alert("Error: " + err.message);
        } finally {
            setCargando(false);
        }
    };

    const rssiInfo = RSSI_POR_TIPO[formSensor.tipo] || { rssi: "—", tasa: "—" };
    const macNorm = normalizarMac(formDispositivo.mac_address);
    const macError = !macNorm ? ""
        : !MAC_REGEX.test(macNorm) ? "Formato inválido. Usa AA:BB:CC:DD:EE:FF"
            : macsExistentes.includes(macNorm) ? "Esta MAC ya está registrada en otro dispositivo"
                : "";

    return (
        <div className="mas-overlay" onClick={onCerrar}>
            <div className="mas-modal" onClick={e => e.stopPropagation()}>
                <div className="mas-header">
                    <div>
                        <h2 className="mas-titulo">
                            {modo === "dispositivo" ? "Registrar Dispositivo IoT" : "Configuración de sensores"}
                        </h2>
                        <div className="mas-divider"></div>
                        <p className="mas-subtitulo">
                            {modo === "dispositivo"
                                ? "Añade un ESP32, Raspberry Pi u otro dispositivo al sistema."
                                : "Añadir sensores para la detección de incendios."}
                        </p>
                    </div>
                    <button className="mas-close" onClick={onCerrar}><FaTimes /></button>
                </div>

                <form onSubmit={handleSubmit} className="mas-form">
                    <div className="mas-dos-columnas">
                        <div className="mas-columna">

                            {modo === "dispositivo" && (
                                <>
                                    <div className="mas-field">
                                        <label className="mas-label">Nombre del dispositivo</label>
                                        <input className="mas-input" placeholder="ESP32-SALA-01"
                                            value={formDispositivo.nombre}
                                            onChange={e => setFormDispositivo({ ...formDispositivo, nombre: e.target.value })}
                                            required />
                                    </div>
                                    <div className="mas-field">
                                        <label className="mas-label">Tipo de dispositivo</label>
                                        <select className="mas-select" value={formDispositivo.tipo}
                                            onChange={e => setFormDispositivo({ ...formDispositivo, tipo: e.target.value })} required>
                                            <option value="esp32">ESP32</option>
                                        </select>
                                    </div>
                                    <div className="mas-field">
                                        <label className="mas-label">Residencia</label>
                                        <select className="mas-select" value={formDispositivo.location_id}
                                            onChange={e => {
                                                const loc = locations.find(l => l.location_id === e.target.value);
                                                setFormDispositivo({
                                                    ...formDispositivo,
                                                    location_id: e.target.value,
                                                    lat: loc?.lat || null,
                                                    lng: loc?.lng || null,
                                                });
                                            }} required>
                                            {locations.map(l => (
                                                <option key={l.location_id} value={l.location_id}>
                                                    {l.location_id} — {l.residente}
                                                </option>
                                            ))}
                                        </select>
                                    </div>
                                    <div className="mas-field">
                                        <label className="mas-label">Ubicación física</label>
                                        <input className="mas-input" placeholder="sala, cocina, dormitorio..."
                                            value={formDispositivo.ubicacion_fisica}
                                            onChange={e => setFormDispositivo({ ...formDispositivo, ubicacion_fisica: e.target.value })}
                                            required />
                                    </div>
                                    <div className="mas-field">
                                        <label className="mas-label">MAC Address (opcional)</label>
                                        <input
                                            className={`mas-input${macError ? " mas-input-error" : ""}`}
                                            placeholder="AA:BB:CC:DD:EE:FF"
                                            value={formDispositivo.mac_address}
                                            onChange={e => setFormDispositivo({ ...formDispositivo, mac_address: e.target.value })}
                                        />
                                        {macError && <span className="mas-error-texto">{macError}</span>}
                                    </div>


                                </>

                            )}

                            {modo === "sensor" && (
                                <>
                                    <div className="mas-field">
                                        <label className="mas-label">
                                            <span className="mas-label-icon">
                                                <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="5" /><path d="M12 1v2M12 21v2M4.22 4.22l1.42 1.42M18.36 18.36l1.42 1.42M1 12h2M21 12h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42" /></svg>
                                            </span>
                                            Nombre del sensor
                                        </label>
                                        <input className="mas-input" placeholder="SEN-GEN-200-LN"
                                            value={formSensor.nombre}
                                            onChange={e => setFormSensor({ ...formSensor, nombre: e.target.value })}
                                            required />
                                    </div>
                                    <div className="mas-field">
                                        <label className="mas-label">
                                            <span className="mas-label-icon">
                                                <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="5" /><path d="M12 1v2M12 21v2M4.22 4.22l1.42 1.42M18.36 18.36l1.42 1.42M1 12h2M21 12h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42" /></svg>
                                            </span>
                                            Tipo de sensor
                                        </label>
                                        <select className="mas-select" value={formSensor.tipo}
                                            onChange={e => handleTipoSensorChange(e.target.value)} required>
                                            {TIPOS_SENSOR.map(t => (
                                                <option key={t.value} value={t.value}>{t.label}</option>
                                            ))}
                                        </select>
                                    </div>
                                    <div className="mas-field">
                                        <label className="mas-label">
                                            <span className="mas-label-icon">
                                                <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="5" /><path d="M12 1v2M12 21v2M4.22 4.22l1.42 1.42M18.36 18.36l1.42 1.42M1 12h2M21 12h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42" /></svg>
                                            </span>
                                            Parámetro principal a monitorear
                                        </label>
                                        <input className="mas-input" value={formSensor.parametro} readOnly
                                            style={{ color: "#64748b", cursor: "not-allowed" }} />
                                    </div>
                                </>
                            )}
                        </div>


                        <div className="mas-columna">
                            <div className="mas-conexion-card">
                                <div className="mas-conexion-header">
                                    <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M1.42 9a16 16 0 0 1 21.16 0" /><path d="M5 12.55a11 11 0 0 1 14.08 0" /><path d="M8.53 16.11a6 6 0 0 1 6.95 0" /><line x1="12" y1="20" x2="12.01" y2="20" /></svg>
                                    <span>{modo === "dispositivo" ? "SENSORES DEL DISPOSITIVO" : "ESTADO DE CONEXIÓN DEL DISPOSITIVO"}</span>
                                </div>
                                <div className="mas-conexion-body">

                                    {modo === "dispositivo" && (
                                        <>
                                            <div className="mas-conexion-campos">
                                                <div className="mas-field">
                                                    <label className="mas-label-small">Protocolo</label>
                                                    <input className="mas-input-small" value="WiFi / MQTT" readOnly />
                                                </div>
                                                <div className="mas-field">
                                                    <label className="mas-label-small">Frecuencia de envío</label>
                                                    <input className="mas-input-small" value="Cada 2 seg." readOnly />
                                                </div>
                                            </div>
                                            <div className="mas-signal-ring">
                                                <svg viewBox="0 0 120 120" width="110" height="110">
                                                    {[...Array(12)].map((_, i) => {
                                                        const angle = (i * 30) * (Math.PI / 180);
                                                        const x1 = 60 + 35 * Math.cos(angle - Math.PI / 2);
                                                        const y1 = 60 + 35 * Math.sin(angle - Math.PI / 2);
                                                        const x2 = 60 + 48 * Math.cos(angle - Math.PI / 2);
                                                        const y2 = 60 + 48 * Math.sin(angle - Math.PI / 2);
                                                        return (
                                                            <line key={i} x1={x1} y1={y1} x2={x2} y2={y2}
                                                                stroke={i < 9 ? "#6366f1" : "#1e293b"}
                                                                strokeWidth="6" strokeLinecap="round" />
                                                        );
                                                    })}
                                                </svg>
                                            </div>
                                        </>
                                    )}


                                    {modo === "sensor" && (
                                        <>
                                            <div className="mas-conexion-campos">
                                                <div className="mas-field">
                                                    <label className="mas-label-small">Tasa de transmisión</label>
                                                    <input className="mas-input-small" value={rssiInfo.tasa} readOnly />
                                                </div>
                                                <div className="mas-field">
                                                    <label className="mas-label-small">RSSI</label>
                                                    <input className="mas-input-small" value={rssiInfo.rssi} readOnly />
                                                </div>
                                            </div>
                                            <div className="mas-signal-ring">
                                                <svg viewBox="0 0 120 120" width="110" height="110">
                                                    {[...Array(12)].map((_, i) => {
                                                        const angle = (i * 30) * (Math.PI / 180);
                                                        const x1 = 60 + 35 * Math.cos(angle - Math.PI / 2);
                                                        const y1 = 60 + 35 * Math.sin(angle - Math.PI / 2);
                                                        const x2 = 60 + 48 * Math.cos(angle - Math.PI / 2);
                                                        const y2 = 60 + 48 * Math.sin(angle - Math.PI / 2);
                                                        return (
                                                            <line key={i} x1={x1} y1={y1} x2={x2} y2={y2}
                                                                stroke={i < 9 ? "#6366f1" : "#1e293b"}
                                                                strokeWidth="6" strokeLinecap="round" />
                                                        );
                                                    })}
                                                </svg>
                                                <span className="mas-signal-pct">100%</span>
                                            </div>
                                        </>
                                    )}
                                </div>
                            </div>
                        </div>
                    </div>

                    <div className="mas-footer">
                        <button type="button" className="mas-btn-cancelar" onClick={onCerrar}>Cancelar</button>
                        <button type="submit" className="mas-btn-guardar" disabled={cargando || !!macError}>
                            {cargando
                                ? "Registrando..."
                                : modo === "dispositivo" ? "Registrar dispositivo" : "Guardar sensor"}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}