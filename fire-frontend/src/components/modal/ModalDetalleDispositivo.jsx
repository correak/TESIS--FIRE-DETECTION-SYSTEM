import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import SensorIcon from "../../assets/images/sensor_sen.png";
import "../../styles/sensor.css";

const API = import.meta.env.VITE_API_URL;

function Campo({ label, valor }) {
    return (
        <div className="sen-drawer-info-item">
            <span className="sen-drawer-info-label">{label}</span>
            <span className="sen-drawer-info-val">{valor || "—"}</span>
        </div>
    );
}

function fechaLarga(ts) {
    if (!ts) return "—";
    const d = new Date(ts);
    return isNaN(d) ? "—" : d.toLocaleDateString("es-PE", { day: "numeric", month: "long", year: "numeric" });
}

export default function ModalDetalleDispositivo({ disp, loc, subtitulo, token, onClose, children }) {
    const [residente, setResidente] = useState(null);
    const [cargando, setCargando] = useState(true);
    const deptoCodigo = (disp.location_id || "").split("-").at(-1).replace(/^DPTO[-_]?/i, "");

    useEffect(() => {
        const onKey = (e) => { if (e.key === "Escape") onClose(); };
        window.addEventListener("keydown", onKey);
        const previo = document.body.style.overflow;
        document.body.style.overflow = "hidden";
        return () => {
            window.removeEventListener("keydown", onKey);
            document.body.style.overflow = previo;
        };
    }, [onClose]);

    const [errorRes, setErrorRes] = useState("");

    useEffect(() => {
        const uid = loc?.user_id;
        if (!uid) { setResidente(null); setCargando(false); return; }

        let activo = true;
        setCargando(true);
        setErrorRes("");
        fetch(`${API}/auth/users/por-id/${encodeURIComponent(uid)}`, {
            headers: { Authorization: `Bearer ${token}`, "ngrok-skip-browser-warning": "true" },
        })
            .then(async (r) => {
                if (!r.ok) {
                    const j = await r.json().catch(() => ({}));
                    throw new Error(`${r.status}: ${typeof j.detail === "string" ? j.detail : "error"}`);
                }
                return r.json();
            })
            .then((u) => activo && setResidente(u))
            .catch((e) => {
                if (!activo) return;
                console.error("por-id falló:", e);
                setResidente(null);
                setErrorRes(e.message);
            })
            .finally(() => activo && setCargando(false));
        return () => { activo = false; };
    }, [loc?.user_id, token]);

    const viv = residente?.vivienda || {};
    const nombreCompleto = residente
        ? `${residente.nombre || ""} ${residente.apellido || ""}`.trim()
        : loc?.residente;

    return createPortal(
        <div className="sen-modal-overlay" onClick={onClose}>
            <div className="sen-modal" onClick={(e) => e.stopPropagation()}>
                <div className="sen-modal-header">
                    <div className="sen-modal-header-bg" style={{ backgroundImage: `url(${SensorIcon})` }} />
                    <div className="sen-modal-header-overlay" />
                    <div className="sen-modal-header-main">
                        <div className="sen-modal-avatar"><img src={SensorIcon} alt="" /></div>
                        <div style={{ minWidth: 0 }}>
                            <p className="sen-modal-titulo">{disp.nombre}</p>
                            <p className="sen-modal-sub">{subtitulo}</p>
                        </div>
                    </div>
                    <button className="sen-modal-close" onClick={onClose} aria-label="Cerrar">✕</button>
                </div>

                <div className="sen-modal-body">
                    <div className="sen-drawer-section">
                        <p className="sen-section-label">Residente</p>
                        {cargando ? (
                            <p style={{ color: "#94a3b8", fontSize: 12, margin: 0 }}>Cargando datos…</p>
                        ) : !residente && !loc?.residente ? (
                            <p style={{ color: "#94a3b8", fontSize: 12, margin: 0 }}>
                                No hay un residente asociado a este dispositivo.
                            </p>
                        ) : (
                            <>
                                <div className="sen-drawer-info-grid">
                                    <Campo label="Nombre" valor={nombreCompleto} />
                                    <Campo label="DNI" valor={residente?.dni} />
                                    <Campo label="Teléfono" valor={residente?.telefono} />
                                    <Campo label="Correo" valor={residente?.email} />
                                    <Campo label="Registrado" valor={fechaLarga(residente?.fecha_registro)} />
                                </div>
                                {!residente && (
                                    <p style={{ color: "#eab308", fontSize: 11, margin: "8px 0 0" }}>
                                        No se pudieron cargar los datos completos del residente.
                                        {errorRes && ` (${errorRes})`}
                                    </p>
                                )}
                            </>
                        )}
                    </div>

                    <div className="sen-drawer-section">
                        <p className="sen-section-label">Vivienda</p>
                        <div className="sen-drawer-info-grid">
                            <Campo label="Residencial" valor={viv.nombre_lugar || loc?.nombre_lugar} />
                            <Campo label="Departamento" valor={viv.numero_residencia || disp.departamento || deptoCodigo} />
                            <Campo label="Dirección" valor={viv.direccion || loc?.direccion} />
                            <Campo label="Referencia" valor={viv.referencia || loc?.referencia} />
                            <Campo label="Tipo" valor={viv.tipo || loc?.tipo} />
                            <Campo label="Código" valor={disp.location_id} />
                        </div>
                    </div>

                    {children}
                </div>
            </div>
        </div>,
        document.body
    );
}