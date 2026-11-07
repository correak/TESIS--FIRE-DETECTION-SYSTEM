import { useState, useEffect, useMemo, useRef, Fragment } from "react";
import {
    ComposedChart, Area, XAxis, YAxis, Tooltip,
    ResponsiveContainer, CartesianGrid, ReferenceLine,
} from "recharts";
import { FiInbox } from "react-icons/fi";
import ExcelJS from "exceljs";
import { saveAs } from "file-saver";
import { FaFire } from "react-icons/fa";
import { RiFileExcel2Fill, RiFireFill } from "react-icons/ri";
import { IoAddOutline, IoWaterOutline } from "react-icons/io5";
import {
    MdOutlineCleaningServices, MdAir, MdOutlineDevicesOther, MdWifi, MdWifiOff,
    MdSensors, MdEdit, MdDeleteOutline, MdScience, MdVisibility, MdKeyboardArrowRight,
} from "react-icons/md";
import { TbWind } from "react-icons/tb";
import { WiThermometer } from "react-icons/wi";
import { BsCloudFog2 } from "react-icons/bs";

import SensorIcon from "../assets/images/sensor_sen.png";
import ModalAddSensor from "../components/modal/ModalAddSensor";
import ModalEditSensor from "../components/modal/ModalEditSensor";
import ModalDeleteUser from "../components/modal/ModalDeleteUser";
import ModalMessage from "../components/modal/ModalMessage";
import ModalSimulador from "../components/modal/ModalSimulador";
import { AXIS, CURSOR_LINE, DOT, areaGrad, CustomTooltip, Vacio } from "../components/chartStyle";
import { createPortal } from "react-dom";
import { Link } from "react-router-dom";
import ModalDetalleDispositivo from "../components/modal/ModalDetalleDispositivo";
import "../styles/sensor.css";

const API = import.meta.env.VITE_API_URL;
const TZ = "America/Lima";
const SIMULADOR_ON = true;

const UMBRAL_OFFLINE_SEG = 45;
const UMBRAL_TRANSICION_ADMIN_SEG = 15;
const UMBRAL_OFFLINE_CLIENTE_SEG = 15;
const UMBRAL_TRANSICION_SEG = 7;

const POLLING_RESIDENTE_MS = 5000;
const POLLING_LIVE_MS = 5000;
const POLLING_ADMIN_MS = 15000;

const COLOR_SIN_DATO = "#64748b";

const NIVEL_COLOR = { CRITICAL: "#ef4444", HIGH: "#f97316", MEDIUM: "#eab308", LOW: "#22c55e" };
const NIVEL_BG = {
    CRITICAL: "rgba(239, 68, 68, 0.15)", HIGH: "rgba(249, 115, 22, 0.15)",
    MEDIUM: "rgba(234, 179, 8, 0.15)", LOW: "rgba(34, 197, 94, 0.15)",
};
const NIVEL_TEXTO = { CRITICAL: "Crítico", HIGH: "Alto", MEDIUM: "Medio", LOW: "Bajo" };

const CARDS_USER = [
    { key: "humo", label: "Humo", icono: TbWind, color: "#e5e7eb", unidad: "ppm", umbral: { medium: 300, high: 600, critical: 900 } },
    { key: "gas", label: "Gas", icono: FaFire, color: "#2b8fe6", unidad: "ppm", umbral: { medium: 200, high: 500, critical: 800 } },
    { key: "temperatura", label: "Temperatura", icono: WiThermometer, color: "#ec1f78", unidad: "°C", umbral: { medium: 45, high: 65, critical: 85 } },
    { key: "aire", label: "Aire (CO₂)", icono: MdAir, color: "#818cf8", unidad: "ppm", umbral: { medium: 800, high: 1200, critical: 1500 } },
];

const CARDS_FULL = [
    ...CARDS_USER,
    { key: "co", label: "CO", icono: BsCloudFog2, color: "#a855f7", unidad: "ppm", umbral: { medium: 50, high: 100, critical: 200 } },
    { key: "humedad", label: "Humedad", icono: IoWaterOutline, color: "#bef264", unidad: "%", umbral: { medium: 80, high: 90, critical: 100 } },
];

const SENSOR_KEYS_MAP = {
    "MQ-2": [{ key: "humo", label: "Humo", color: "#e5e7eb" }, { key: "gas", label: "Gas", color: "#2b8fe6" }],
    "MQ-7": [{ key: "co", label: "CO", color: "#a855f7" }],
    "MQ-135": [{ key: "aire", label: "Aire (CO₂)", color: "#818cf8" }],
    "DS18B20": [{ key: "temperatura", label: "Temperatura", color: "#ec1f78" }],
    "DHT22": [{ key: "temperatura", label: "Temperatura", color: "#ec1f78" }, { key: "humedad", label: "Humedad", color: "#bef264" }],
    "DHT11": [{ key: "temperatura", label: "Temperatura", color: "#ec1f78" }, { key: "humedad", label: "Humedad", color: "#bef264" }],
};

const TIPOS_CON_GRAFICA = Object.keys(SENSOR_KEYS_MAP);
const DEVICE_INFO_MOCK = { señal: "Excelente", firmware: "v1.2.0", latencia: "80 ms" };
const OPCIONES_FILAS = [10, 20, 50];
const FILTROS_VACIOS = { residente: "", lugar: "", depto: "", nivel: "", fechaDesde: "", fechaHasta: "" };

const UMBRALES_EXCEL = {
    humo: [300, "FFF97316"],
    gas: [200, "FFFBBF24"],
    temperatura: [45, "FFEF4444"],
    co: [50, "FFA855F7"],
    aire: [800, "FF818CF8"],
};
const COLOR_NIVEL_EXCEL = { LOW: "FF22C55E", MEDIUM: "FFEAB308", HIGH: "FFF97316", CRITICAL: "FFEF4444" };

const ESTILO_INSIGNIA_ROL = {
    display: "inline-flex", alignItems: "center",
    padding: "4px 12px", borderRadius: 999,
    fontSize: 10, fontWeight: 800, letterSpacing: "0.08em", textTransform: "uppercase",
    color: "#c7d2fe",
    background: "#10111d",
    border: "1px solid rgba(129, 140, 248, 0.35)",
};

const ESTILO_PILL_OFFLINE = { background: "rgba(148,163,184,0.1)", color: "#94a3b8" };

const ESTILO_PILL_VERIFICANDO = {
    background: "rgba(168,85,247,0.12)", color: "#c4a4f5",
    display: "inline-flex", alignItems: "center", gap: 6,
};

const authHeaders = (token) => ({ Authorization: `Bearer ${token}`, "ngrok-skip-browser-warning": "true" });

const aISO = (ts) => (/Z$|[+-]\d{2}:?\d{2}$/.test(ts) ? ts : `${ts}Z`);
const norm = (s) => (s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

function sensorOffline(obj) {
    if (!obj) return true;
    if (obj.esp32_activo === false) return true;
    const seg = obj.segundos_desde_ultimo_envio;
    return typeof seg === "number" && seg > UMBRAL_OFFLINE_SEG;
}

function sensorVerificando(obj) {
    if (!obj || obj.esp32_activo === false) return false;
    const seg = obj.segundos_desde_ultimo_envio;
    return typeof seg === "number" && seg > UMBRAL_TRANSICION_ADMIN_SEG && seg <= UMBRAL_OFFLINE_SEG;
}

function calcularNivel(valor, umbral) {
    if (valor >= umbral.critical) return "CRITICAL";
    if (valor >= umbral.high) return "HIGH";
    if (valor >= umbral.medium) return "MEDIUM";
    return "LOW";
}

const deptoDe = (d) => {
    if (d.departamento != null && d.departamento !== "") return String(d.departamento);
    const m = (d.location_id || "").match(/DPTO[-_]?(\w+)$/i);
    return m ? m[1] : null;
};

function parseUbicacion(d) {
    const id = d.location_id || "";
    const nombre = d.nombre_lugar && d.nombre_lugar !== id ? d.nombre_lugar : id;
    return { location_id: id, grupo: nombre, nombre, depto: deptoDe(d) };
}

function filtrarComplejo(lista, esLocal) {
    if (!esLocal) return lista;
    const userData = JSON.parse(localStorage.getItem("userData") || "{}");
    const locId = userData?.vivienda?.location_id || "";
    if (!locId) return [];
    return lista.filter((d) => d.location_id === locId || d.location_id?.startsWith(`${locId}-`));
}

const nivelLabel = (n) => <span>{NIVEL_TEXTO[n] || "—"}</span>;

const fechaCorta = (ts) => {
    if (!ts) return "—";
    const d = new Date(aISO(ts));
    return isNaN(d.getTime()) ? "—" : d.toLocaleDateString("es-PE", { timeZone: TZ });
};

const formatearHistorial = (hist) =>
    (Array.isArray(hist) ? hist : []).map((h) => {
        let hora = "—", fecha = "—", fechaISO = "";
        if (h.timestamp) {
            const d = new Date(aISO(h.timestamp));
            if (!isNaN(d.getTime())) {
                const p = Object.fromEntries(
                    new Intl.DateTimeFormat("en-CA", {
                        timeZone: TZ, hourCycle: "h23",
                        year: "numeric", month: "2-digit", day: "2-digit",
                        hour: "2-digit", minute: "2-digit", second: "2-digit",
                    }).formatToParts(d).map((x) => [x.type, x.value])
                );
                fechaISO = `${p.year}-${p.month}-${p.day}`;
                fecha = `${p.day}/${p.month}/${p.year.slice(-2)}`;
                hora = `${p.hour}:${p.minute}:${p.second}`;
            }
        }
        return { ...h, hora, fecha, fechaISO, full: fecha !== "—" ? `${fecha} ${hora}` : "" };
    });

function cardsDeSensores(sensores) {
    const seen = new Set();
    return (sensores || [])
        .flatMap((s) => SENSOR_KEYS_MAP[s] || [])
        .filter(({ key }) => (seen.has(key) ? false : seen.add(key)))
        .map(({ key }) => CARDS_FULL.find((c) => c.key === key))
        .filter(Boolean);
}

async function exportarExcelHistorial({ filas, dispositivos, liveData, titulo, incluirAire, archivo }) {
    try {
        const workbook = new ExcelJS.Workbook();
        workbook.creator = "Sistema IoT";
        workbook.created = new Date();
        const ws = workbook.addWorksheet("Historial Sensores");

        const columnas = [
            { header: "Fecha", key: "fecha", width: 14 },
            { header: "Hora", key: "hora", width: 12 },
            { header: "Residente", key: "residente", width: 25 },
            { header: "Residencia", key: "location_id", width: 18 },
            { header: "Dispositivo", key: "dispositivo", width: 22 },
            { header: "Humo", key: "humo", width: 12 },
            { header: "Gas", key: "gas", width: 12 },
            { header: "Temperatura", key: "temperatura", width: 16 },
            { header: "CO", key: "co", width: 12 },
            { header: "Humedad", key: "humedad", width: 14 },
            ...(incluirAire ? [{ header: "Aire CO₂", key: "aire", width: 14 }] : []),
            { header: "Riesgo", key: "nivel", width: 14 },
            { header: "Conexión actual", key: "estado", width: 16 },
        ];
        const total = columnas.length;

        ws.mergeCells(1, 1, 1, total);
        const t = ws.getCell(1, 1);
        t.value = titulo;
        t.font = { bold: true, size: 16, color: { argb: "FFFFFFFF" } };
        t.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF492158" } };
        t.alignment = { horizontal: "center", vertical: "middle" };
        ws.getRow(1).height = 30;

        ws.mergeCells(2, 1, 2, total);
        const f = ws.getCell(2, 1);
        f.value = `Fecha de exportación: ${new Date().toLocaleString("es-PE")}`;
        f.font = { italic: true, color: { argb: "FF666666" } };
        f.alignment = { horizontal: "center" };

        const headerRow = ws.getRow(4);
        columnas.forEach((col, i) => {
            const cell = headerRow.getCell(i + 1);
            cell.value = col.header;
            cell.font = { bold: true, color: { argb: "FFFFFFFF" } };
            cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF2188A1" } };
            cell.alignment = { horizontal: "center", vertical: "middle" };
            cell.border = { top: { style: "thin" }, left: { style: "thin" }, bottom: { style: "thin" }, right: { style: "thin" } };
            ws.getColumn(i + 1).width = col.width;
        });
        headerRow.height = 25;

        const borde = { style: "thin", color: { argb: "FFD1D5DB" } };
        const idxNivel = columnas.findIndex((c) => c.key === "nivel") + 1;

        filas.forEach((d) => {
            const disp = dispositivos.find((x) => x.location_id === d.location_id);
            const loc = liveData.find((x) => x.location_id === d.location_id);
            const nivelClave = d.nivel || "LOW";
            const valores = {
                fecha: d.fecha || "—",
                hora: d.hora || "—",
                residente: d.residente || "—",
                location_id: d.location_id || "—",
                dispositivo: disp?.nombre || "—",
                humo: d.humo ?? 0,
                gas: d.gas ?? 0,
                temperatura: d.temperatura !== undefined ? `${d.temperatura} °C` : "—",
                co: d.co ?? 0,
                humedad: d.humedad !== undefined ? `${d.humedad} %` : "—",
                aire: d.aire ?? 0,
                nivel: NIVEL_TEXTO[nivelClave] || nivelClave,
                estado: sensorOffline(loc) ? "Sin conexión" : "En línea",
            };
            const row = ws.addRow(columnas.map((c) => valores[c.key]));

            row.eachCell((cell) => {
                cell.alignment = { horizontal: "center", vertical: "middle" };
                cell.border = { top: borde, left: borde, bottom: borde, right: borde };
            });

            row.getCell(idxNivel).font = {
                bold: true,
                color: { argb: COLOR_NIVEL_EXCEL[nivelClave] || COLOR_NIVEL_EXCEL.LOW },
            };

            Object.entries(UMBRALES_EXCEL).forEach(([key, [umbral, argb]]) => {
                const idx = columnas.findIndex((c) => c.key === key) + 1;
                if (idx > 0 && d[key] > umbral) row.getCell(idx).font = { bold: true, color: { argb } };
            });
        });

        ws.autoFilter = { from: { row: 4, column: 1 }, to: { row: 4, column: total } };
        ws.views = [{ state: "frozen", ySplit: 4 }];

        for (let i = 5; i <= ws.rowCount; i++) {
            if (i % 2 === 0) {
                ws.getRow(i).eachCell((cell) => {
                    if (!cell.fill || !cell.fill.fgColor) {
                        cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF8FAFC" } };
                    }
                });
            }
        }

        const buffer = await workbook.xlsx.writeBuffer();
        saveAs(
            new Blob([buffer], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }),
            archivo
        );
    } catch (error) {
        console.error("Error al exportar Excel:", error);
    }
}

function SpinnerMini({ size = 14, color = "#a855f7" }) {
    return (
        <span
            style={{
                display: "inline-block",
                width: size, height: size,
                borderRadius: "50%",
                border: `2px solid ${color}33`,
                borderTopColor: color,
                animation: "sen-spin-mini 0.8s linear infinite",
                flexShrink: 0,
            }}
        />
    );
}

function SensorHeroBanner({ titulo, subtitulo, badge, metricas }) {
    return (
        <div className="sen-banner">
            <div className="sen-banner-bg" style={{ backgroundImage: `url(${SensorIcon})` }} />
            <div className="sen-banner-overlay" />

            <div className="sen-banner-main">
                <div className="sen-banner-avatar">
                    <img src={SensorIcon} alt="" />
                </div>
                <div style={{ minWidth: 0 }}>
                    <p className="sen-banner-title">{titulo}</p>
                    <p className="sen-banner-sub">{subtitulo}</p>
                    <span className="sen-banner-badge" style={ESTILO_INSIGNIA_ROL}>{badge}</span>
                </div>
            </div>

            <div className="sen-banner-stats">
                {metricas.map((m, i) => (
                    <div key={m.label} style={{ display: "flex", alignItems: "center" }}>
                        <div className="sen-banner-stat">
                            <div className="sen-banner-stat-top">
                                <span className="sen-banner-num" style={{ color: m.color }}>{m.val}</span>
                                {m.icon}
                            </div>
                            <p className="sen-banner-lbl">{m.label}</p>
                        </div>
                        {i < metricas.length - 1 && <div className="sen-banner-sep" />}
                    </div>
                ))}
            </div>
        </div>
    );
}

function BarraAcciones({ children }) {
    return (
        <>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "flex-end", marginBottom: 10 }}>
                <div style={{ display: "flex", gap: 8, alignItems: "center" }}>{children}</div>
            </div>
            <div style={{ height: 1, borderBottom: "1px solid #344053", margin: "0 10px 15px" }} />
        </>
    );
}

function BotonSimulador({ onClick }) {
    if (!SIMULADOR_ON) return null;
    return (
        <button className="sen-btn-export" onClick={onClick}>
            <MdScience /> Simulador
        </button>
    );
}

function ResumenCards({ stats }) {
    const items = [
        { label: "Dispositivos totales", valor: stats.totalDisp, icono: MdOutlineDevicesOther },
        { label: "En línea", valor: stats.dispOnline, icono: MdWifi },
        { label: "Sin conexión", valor: stats.dispOffline, icono: MdWifiOff },
        { label: "Alertas críticas", valor: stats.criticos, icono: RiFireFill },
        { label: "Nº de Sensores", valor: stats.totalSensors, icono: MdSensors },
    ];
    return (
        <div className="sen-resumen-grid">
            {items.map(({ label, valor, icono: Icono }) => (
                <div key={label} className="sen-resumen-card">
                    <div className="sen-resumen-icono"><Icono size={22} color="#ffffff" /></div>
                    <div>
                        <span className="sen-resumen-label">{label}</span>
                        <span className="sen-resumen-valor">{valor}</span>
                    </div>
                </div>
            ))}
        </div>
    );
}

function AvisoSinDispositivo() {
    return (
        <div style={{
            display: "flex", alignItems: "center", gap: 14,
            padding: "16px 20px", marginBottom: "1.25rem", borderRadius: 12,
            background: "rgba(234,179,8,0.08)", border: "1px solid rgba(234,179,8,0.35)",
        }}>
            <MdWifiOff size={28} color="#eab308" style={{ flexShrink: 0 }} />
            <div>
                <p style={{ margin: 0, color: "#fde68a", fontWeight: 600, fontSize: 14 }}>
                    No tienes un dispositivo IoT asociado
                </p>
                <p style={{ margin: "4px 0 0", color: "#a2a9b4", fontSize: 13 }}>
                    Pídele al administrador que registre y te asocie un dispositivo para que tus sensores
                    empiecen a enviar datos. Mientras tanto, espera a que te lo asignen.
                </p>
            </div>
        </div>
    );
}

function AvisoSensoresOffline() {
    return (
        <div style={{
            display: "flex", alignItems: "center", gap: 14,
            padding: "14px 20px", marginBottom: "1.25rem", borderRadius: 12,
            background: "rgba(100,116,139,0.12)", border: "1px solid rgba(100,116,139,0.35)",
        }}>
            <MdWifiOff size={26} color={COLOR_SIN_DATO} style={{ flexShrink: 0 }} />
            <div>
                <p style={{ margin: 0, color: "#cbd5e1", fontWeight: 600, fontSize: 14 }}>
                    Tus sensores no están transmitiendo
                </p>
                <p style={{ margin: "4px 0 0", color: "#94a3b8", fontSize: 13 }}>
                    No se están recibiendo lecturas. Verifica que tu dispositivo esté encendido y conectado.
                </p>
            </div>
        </div>
    );
}

function AvisoVerificandoConexion({ cantidad }) {
    return (
        <div style={{
            display: "flex", alignItems: "center", gap: 14,
            padding: "14px 20px", marginBottom: "1.25rem", borderRadius: 12,
            background: "rgba(168,85,247,0.08)", border: "1px solid rgba(168,85,247,0.35)",
        }}>
            <SpinnerMini size={26} />
            <div>
                <p style={{ margin: 0, color: "#e9d5ff", fontWeight: 600, fontSize: 14 }}>
                    {cantidad
                        ? `Verificando conexión de ${cantidad} dispositivo${cantidad > 1 ? "s" : ""}…`
                        : "Verificando conexión del dispositivo…"}
                </p>
                <p style={{ margin: "4px 0 0", color: "#a2a9b4", fontSize: 13 }}>
                    Se dejaron de recibir lecturas. Si no se restablecen en unos segundos, pasarán a «Sin conexión».
                </p>
            </div>
        </div>
    );
}

function EstadoConexion({ online, verificando = false }) {
    if (verificando) {
        return (
            <span className="sen-estado-pill" style={ESTILO_PILL_VERIFICANDO}>
                <SpinnerMini size={10} /> Verificando…
            </span>
        );
    }
    return (
        <span className="sen-estado-pill" style={!online ? ESTILO_PILL_OFFLINE : {}}>
            <span className="sen-estado-dot" style={!online ? { background: "#94a3b8" } : {}} />
            {online ? "En línea" : "Sin conexión"}
        </span>
    );
}

function PillEstado({ activo }) {
    return (
        <span className="sen-estado-pill" style={!activo ? ESTILO_PILL_OFFLINE : {}}>
            {activo ? "Activo" : "Inactivo"}
        </span>
    );
}

const ChipsSensores = ({ sensores, grande = false }) => (
    <div style={{ display: "flex", flexWrap: "wrap", gap: grande ? 6 : 4 }}>
        {(sensores || []).map((s) => (
            <span key={s} style={{
                fontSize: grande ? 12 : 10, padding: grande ? "4px 10px" : "1px 6px", borderRadius: 999,
                background: "rgba(129,140,248,0.15)", color: "#818cf8", fontWeight: 600,
            }}>{s}</span>
        ))}
    </div>
);

function InfoVivienda({ loc, depto, disp }) {
    if (!loc) return null;

    const emoji = loc.tipo === "complejo" ? "🏢" : "🏡";
    const tipo = loc.tipo ? loc.tipo.charAt(0).toUpperCase() + loc.tipo.slice(1) : null;

    const datos = [
        { label: "Residente", valor: loc.residente },
        depto && { label: "Departamento", valor: `N° ${depto}` },
        { label: "Dirección", valor: loc.direccion },
        loc.referencia && { label: "Referencia", valor: loc.referencia },
        tipo && { label: "Tipo", valor: tipo },
        { label: "Dispositivo", valor: disp?.nombre },
    ].filter(Boolean);

    return (
        <div style={{ marginBottom: "1.25rem" }}>
            <p style={{ margin: "0 0 8px 2px", color: "#e9d5ff", fontWeight: 600, fontSize: 15 }}>
                {loc.nombre_lugar || "Vivienda"}
            </p>

            <div style={{
                display: "flex", alignItems: "center", gap: 18,
                padding: "14px 20px", borderRadius: 12,
                background: "rgba(168,85,247,0.08)", border: "1px solid rgba(168,85,247,0.35)",
            }}>
                <span style={{ fontSize: 28, lineHeight: 1, flexShrink: 0 }} role="img" aria-label="Vivienda">
                    {emoji}
                </span>

                <div style={{
                    flex: 1, minWidth: 0, display: "grid", gap: "10px 24px",
                    gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))",
                }}>
                    {datos.map(({ label, valor }) => (
                        <div key={label} style={{ minWidth: 0 }}>
                            <p style={{ margin: 0, color: "#a2a9b4", fontSize: 11 }}>{label}</p>
                            <p style={{ margin: "2px 0 0", color: "#e2e8f0", fontSize: 13, fontWeight: 600 }}>
                                {valor || "—"}
                            </p>
                        </div>
                    ))}
                </div>

                <Link
                    to="/mapa"
                    state={{ location_id: loc.location_id }}
                    style={{
                        flexShrink: 0, display: "inline-flex", alignItems: "center", gap: 6,
                        fontSize: 13, fontWeight: 600, color: "#ffffff", textDecoration: "none",
                    }}
                >
                    Ver mapa
                    <MdKeyboardArrowRight size={18} color="rgba(255,255,255,0.45)" />
                </Link>
            </div>
        </div>
    );
}

function GraficaHistorial({ titulo, selectorIzq, opciones, valor, onChange, data, lineas, offline = false, info = null }) {
    // Con una sola línea mostramos su umbral "Alto" como referencia
    const cfg = lineas.length === 1 ? CARDS_FULL.find((c) => c.key === lineas[0].key) : null;
    const umbral = cfg?.umbral?.high;
    const maxVal = Math.max(0, ...data.flatMap((d) => lineas.map((l) => Number(d[l.key]) || 0)));
    const mostrarUmbral = umbral != null && maxVal >= umbral * 0.5;
    return (
        <div className="sen-grafica-card">
            <div className="sen-grafica-header">
                <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                    <p className="sen-grafica-titulo">{titulo}</p>
                    {selectorIzq}
                </div>
                <select className="sen-grafica-select" value={valor} onChange={(e) => onChange(e.target.value)}>
                    {opciones.length > 0
                        ? opciones.map((s) => <option key={s} value={s}>{s}</option>)
                        : <option value="">Sin sensores</option>}
                </select>
            </div>
            <div style={{
                opacity: offline ? 0.35 : 1,
                filter: offline ? "grayscale(1)" : "none",
                transition: "opacity 0.3s",
            }}>
                {data.length < 2 || lineas.length === 0
                    ? <Vacio alto={200} texto="Aún no hay lecturas para esta gráfica." />
                    : (
                        <ResponsiveContainer width="100%" height={200}>
                            <ComposedChart data={data} margin={{ top: 8, right: 12, left: -10, bottom: 0 }}>
                                <defs>
                                    {lineas.map(({ key, color }) => (
                                        <Fragment key={key}>{areaGrad(`gSen-${key}`, color, lineas.length > 1 ? 0.28 : 0.45)}</Fragment>
                                    ))}
                                </defs>

                                <CartesianGrid stroke="rgba(255,255,255,0.05)" strokeDasharray="3 6" vertical={false} />
                                <XAxis
                                    dataKey="hora"
                                    {...AXIS}
                                    minTickGap={30}
                                    tickFormatter={(v) => (!v || v === "—" ? "" : v.split(":").slice(0, 2).join(":"))}
                                />
                                <YAxis {...AXIS} domain={[0, (max) => Math.ceil(Math.max(max, mostrarUmbral ? umbral : 0) * 1.1)]} />
                                <Tooltip content={<CustomTooltip />} cursor={CURSOR_LINE} />

                                {mostrarUmbral && (
                                    <ReferenceLine
                                        y={umbral}
                                        stroke="#ef4444"
                                        strokeDasharray="4 4"
                                        label={{ value: `Alto ${umbral}${cfg.unidad}`, fill: "#ef4444", fontSize: 10, position: "insideTopRight" }}
                                    />
                                )}

                                {lineas.map(({ key, label, color }) => (
                                    <Area
                                        key={key}
                                        type="monotone"
                                        dataKey={key}
                                        name={label}
                                        stroke={color}
                                        strokeWidth={2.5}
                                        fill={`url(#gSen-${key})`}
                                        isAnimationActive={false}
                                        activeDot={DOT(color)}
                                    />
                                ))}
                            </ComposedChart>
                        </ResponsiveContainer>
                    )}
            </div>

            {/* Leyenda propia (reemplaza <Legend /> de recharts) */}
            {lineas.length > 1 && !offline && data.length >= 2 && (
                <div style={{ display: "flex", justifyContent: "center", gap: 14, flexWrap: "wrap", fontSize: 11, color: "#cbd5e1", marginTop: 6 }}>
                    {lineas.map(({ key, label, color }) => (
                        <span key={key} style={{ display: "inline-flex", alignItems: "center", gap: 5 }}>
                            <i style={{ width: 8, height: 8, borderRadius: "50%", background: color, display: "inline-block" }} />
                            {label}
                        </span>
                    ))}
                </div>
            )}

            {offline && (
                <p style={{ margin: "8px 0 0", textAlign: "center", fontSize: 12, fontWeight: 700, color: "#cbd5e1" }}>
                    Sin transmisión de sensores. Se muestra el historial hasta la última conexión.
                </p>
            )}
        </div>
    );
}

function Tabs({ tabs, tab, onChange }) {
    return (
        <div style={{ display: "flex", gap: 0, borderBottom: "1px solid #1e293b", marginBottom: "1.25rem" }}>
            {tabs.map(({ key, label }) => (
                <button
                    key={key}
                    onClick={() => onChange(key)}
                    onMouseEnter={(e) => { if (tab !== key) e.currentTarget.style.color = "#e2e8f0"; }}
                    onMouseLeave={(e) => { if (tab !== key) e.currentTarget.style.color = "#4b5563"; }}
                    style={{
                        background: "transparent",
                        border: "none",
                        borderBottom: `4px solid ${tab === key ? "#a305ff" : "transparent"}`,
                        color: tab === key ? "#ffffff" : "#4b5563",
                        padding: "10px 20px",
                        fontSize: 13, fontWeight: 500,
                        cursor: "pointer",
                        letterSpacing: "0.05em",
                        marginBottom: -1,
                        transition: "color 0.15s",
                    }}>
                    {label}
                </button>
            ))}
        </div>
    );
}

function Paginador({ pagina, setPagina, totalPaginas, filasPorPagina, onFilasChange }) {
    return (
        <div className="sen-paginador">
            <div className="sen-pag-grupo">
                <span>Mostrar:</span>
                <select className="sen-pag-select" value={filasPorPagina} onChange={(e) => onFilasChange(Number(e.target.value))}>
                    {OPCIONES_FILAS.map((n) => <option key={n} value={n}>{n}</option>)}
                </select>
                <span>registros por página</span>
            </div>
            <div className="sen-pag-grupo">
                <button className="sen-pag-btn" disabled={pagina <= 1} onClick={() => setPagina(pagina - 1)}>Anterior</button>
                <span className="sen-pag-info">Página {pagina} de {totalPaginas}</span>
                <button className="sen-pag-btn" disabled={pagina >= totalPaginas} onClick={() => setPagina(pagina + 1)}>Siguiente</button>
            </div>
        </div>
    );
}

function BotonLimpiar({ onClick }) {
    return (
        <div className="sen-filtro-field" style={{ alignSelf: "flex-end" }}>
            <button className="sen-btn-limpiar" onClick={onClick}>
                <MdOutlineCleaningServices /> Limpiar
            </button>
        </div>
    );
}

function CardSensor({ card, valor, compacto = false }) {
    const sinLectura = valor == null;
    const nivel = sinLectura ? null : calcularNivel(valor, card.umbral);
    const colorValor = sinLectura ? COLOR_SIN_DATO : NIVEL_COLOR[nivel];
    const Icono = card.icono;

    const t = compacto
        ? { pad: "8px 10px", label: 10, valor: 15, unidad: 10, icono: 18, badge: 9, badgePad: "1px 6px", top: 6, right: 8 }
        : { pad: "0.75rem", label: undefined, valor: 22, unidad: undefined, icono: 32, badge: undefined, badgePad: undefined, top: 8, right: 8 };

    return (
        <div
            className={`sen-card sen-card-${card.key}`}
            style={{ padding: t.pad, minHeight: "unset", opacity: sinLectura ? 0.7 : 1 }}
        >
            <div style={{ position: "absolute", top: t.top, right: t.right, opacity: 0.75, filter: sinLectura ? "grayscale(1)" : "none" }}>
                {Icono && <Icono size={t.icono} color={sinLectura ? COLOR_SIN_DATO : card.color} />}
            </div>
            <div className="sen-card-label" style={{ fontSize: t.label }}>{card.label}</div>
            <p className="sen-card-valor" style={{ color: colorValor, fontSize: t.valor, margin: compacto ? "4px 0" : undefined }}>
                {sinLectura ? "—" : valor}
                {!sinLectura && <span className="sen-card-unidad" style={{ fontSize: t.unidad }}>{card.unidad}</span>}
            </p>
            <span
                className="sen-card-badge"
                style={{
                    fontSize: t.badge, padding: t.badgePad,
                    ...(sinLectura
                        ? { color: COLOR_SIN_DATO, background: "rgba(100,116,139,0.15)" }
                        : { color: colorValor, background: NIVEL_BG[nivel] }),
                }}
            >
                {sinLectura ? "Sin conexión" : nivelLabel(nivel)}
            </span>
            <div className="sen-card-barra-track" style={compacto ? { marginTop: 6 } : undefined}>
                <div
                    className="sen-card-barra-fill"
                    style={{
                        width: sinLectura ? "0%" : `${Math.min((valor / card.umbral.critical) * 100, 100)}%`,
                        background: sinLectura ? COLOR_SIN_DATO : card.color,
                    }}
                />
            </div>
        </div>
    );
}

function ModalDetalle({ titulo, subtitulo, onClose, children, footer }) {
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

    return createPortal(
        <div className="sen-modal-overlay" onClick={onClose}>
            <div className="sen-modal" onClick={(e) => e.stopPropagation()}>
                <div className="sen-modal-header">
                    <div className="sen-modal-header-bg" style={{ backgroundImage: `url(${SensorIcon})` }} />
                    <div className="sen-modal-header-overlay" />
                    <div className="sen-modal-header-main">
                        <div className="sen-modal-avatar"><img src={SensorIcon} alt="" /></div>
                        <div style={{ minWidth: 0 }}>
                            <p className="sen-modal-titulo">{titulo}</p>
                            <p className="sen-modal-sub">{subtitulo}</p>
                        </div>
                    </div>
                    <button className="sen-modal-close" onClick={onClose} aria-label="Cerrar">✕</button>
                </div>

                <div className="sen-modal-body">{children}</div>
                {footer && <div className="sen-modal-footer">{footer}</div>}
            </div>
        </div>,
        document.body
    );
}

function DrawerDispositivo({ disp, liveData, historialMap, onClose, esLocal, residenciaDe, token }) {
    const loc = liveData.find((l) => l.location_id === disp.location_id);
    const offline = sensorOffline(loc);
    const verificando = sensorVerificando(loc);
    const ult = historialMap[disp.location_id]?.slice(-1)[0];
    const cards = esLocal ? cardsDeSensores(disp.sensores) : CARDS_FULL;

    const info = [
        {
            label: "Conexión",
            valor: verificando ? "Verificando…" : offline ? "Sin conexión" : "En línea",
            color: verificando ? "#c4a4f5" : offline ? "#94a3b8" : "#22c55e",
        },
        { label: "MAC", valor: disp.mac_address || "—" },
        { label: "Tipo", valor: disp.tipo?.toUpperCase() || "ESP32" },
        { label: "Últ. envío", valor: loc?.ultima_conexion_esp32 || "—" },
        disp.firmware && { label: "Firmware", valor: disp.firmware },
        !offline && loc?.rssi != null && { label: "Señal", valor: `${loc.rssi} dBm` },
    ].filter(Boolean);

    return (
        <ModalDetalleDispositivo
            disp={disp}
            loc={loc}
            token={token}
            subtitulo={residenciaDe ? residenciaDe(disp.location_id) : disp.location_id}
            onClose={onClose}
        >
            <div className="sen-drawer-section">
                <p className="sen-section-label">Estado actual</p>
                <div style={{ marginBottom: "1rem", display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
                    <EstadoConexion online={!offline} verificando={verificando} />
                    {ult && (
                        <span style={{ color: "#aab0b9", fontSize: 12 }}>
                            {offline ? "Última lectura" : "Últ. lectura"}: {ult.hora}
                        </span>
                    )}
                </div>
                <div
                    className="sen-modal-cards"
                    style={{
                        display: "grid",
                        gridTemplateColumns: `repeat(${cards.length}, minmax(0, 1fr))`,
                        gap: 8,
                    }}
                >
                    {cards.map((card) => (
                        <CardSensor key={card.key} card={card} compacto valor={offline ? null : (ult?.[card.key] ?? 0)} />
                    ))}
                </div>
            </div>

            <div className="sen-drawer-section">
                <p className="sen-section-label">Sensores asociados</p>
                <ChipsSensores sensores={disp.sensores} grande />
            </div>

            {!esLocal && (
                <div className="sen-drawer-section">
                    <p className="sen-section-label">Información del dispositivo</p>
                    <div className="sen-drawer-info-grid">
                        {info.map(({ label, valor }) => (
                            <div key={label} className="sen-drawer-info-item">
                                <span className="sen-drawer-info-label">{label}</span>
                                <span className="sen-drawer-info-val">{valor}</span>
                            </div>
                        ))}
                    </div>
                </div>
            )}
        </ModalDetalleDispositivo>
    );
}

function DrawerSensor({ sensor, ultimoDoc, online, onClose, onEditar, onEliminar }) {
    const claves = SENSOR_KEYS_MAP[sensor.tipo] || [];
    const cards = claves.map(({ key }) => CARDS_FULL.find((c) => c.key === key)).filter(Boolean);

    const info = [
        { label: "Tipo", valor: sensor.tipo },
        { label: "Parámetro", valor: sensor.parametro || "—" },
        { label: "Registrado", valor: fechaCorta(sensor.fecha_registro) },
        { label: "Actualizado", valor: fechaCorta(sensor.fecha_actualizacion) },
    ];

    return (
        <ModalDetalle
            titulo={sensor.nombre || sensor.tipo}
            subtitulo={sensor.tipo}
            onClose={onClose}
            footer={
                <>
                    <button className="sen-btn-agregar" onClick={() => onEditar(sensor)}>
                        <MdEdit /> Editar
                    </button>
                    <button className="sen-btn-peligro" onClick={() => onEliminar(sensor)}>
                        <MdDeleteOutline /> Eliminar
                    </button>
                </>
            }
        >
            <div className="sen-drawer-section">
                <p className="sen-section-label">Lectura actual</p>
                {cards.length === 0 ? (
                    <p style={{ color: "#94a3b8", fontSize: 12, margin: 0 }}>Este tipo de sensor no tiene lecturas asociadas.</p>
                ) : (
                    <div className="sen-modal-cards">
                        {cards.map((card) => (
                            <CardSensor key={card.key} card={card} valor={online ? (ultimoDoc?.[card.key] ?? 0) : null} />
                        ))}
                    </div>
                )}
            </div>

            <div className="sen-drawer-section">
                <p className="sen-section-label">Información</p>
                <div className="sen-drawer-info-grid">
                    {info.map(({ label, valor, color }) => (
                        <div key={label} className="sen-drawer-info-item">
                            <span className="sen-drawer-info-label">{label}</span>
                            <span className="sen-drawer-info-val" style={color ? { color } : undefined}>{valor}</span>
                        </div>
                    ))}
                    <div className="sen-drawer-info-item">
                        <span className="sen-drawer-info-label">Estado</span>
                        <PillEstado activo={sensor.activo !== false} />
                    </div>
                </div>
            </div>
        </ModalDetalle>
    );
}

function useSensoresData(token, esLocal) {
    const [liveData, setLiveData] = useState([]);
    const [historialMap, setHistorialMap] = useState({});
    const [dispositivos, setDispositivos] = useState([]);
    const [cargando, setCargando] = useState(true);

    useEffect(() => {
        let activo = true;
        const headers = authHeaders(token);

        const fetchLive = async () => {
            try {
                const res = await fetch(`${API}/monitoreo/monitor/live`, { headers });
                const live = await res.json();
                if (!activo) return;
                setLiveData(filtrarComplejo(Array.isArray(live) ? live : [], esLocal));
            } catch (e) {
                console.error(e);
            }
        };

        fetchLive();
        const iv = setInterval(fetchLive, POLLING_LIVE_MS);
        return () => { activo = false; clearInterval(iv); };
    }, [token, esLocal]);

    useEffect(() => {
        let activo = true;
        const headers = authHeaders(token);

        const fetchAll = async () => {
            try {
                const [liveRes, dispRes] = await Promise.all([
                    fetch(`${API}/monitoreo/monitor/live`, { headers }),
                    fetch(`${API}/device_iot/${esLocal ? "complejo" : ""}`, { headers }),
                ]);
                const live = await liveRes.json();
                const disps = await dispRes.json();

                const lista = filtrarComplejo(Array.isArray(live) ? live : [], esLocal);

                const entries = await Promise.all(
                    lista.map(async (d) => {
                        const r = await fetch(`${API}/sensores/historial/${d.location_id}?limite=60`, { headers });
                        return [d.location_id, formatearHistorial(await r.json())];
                    })
                );

                if (!activo) return;
                setDispositivos(Array.isArray(disps) ? disps : []);
                setHistorialMap(Object.fromEntries(entries));
            } catch (e) {
                console.error(e);
            } finally {
                if (activo) setCargando(false);
            }
        };

        fetchAll();
        const iv = setInterval(fetchAll, POLLING_ADMIN_MS);
        return () => { activo = false; clearInterval(iv); };
    }, [token, esLocal]);

    return { liveData, historialMap, dispositivos, cargando };
}

function SensorAdmin({ token, esLocal }) {
    const userData = JSON.parse(localStorage.getItem("userData") || "{}");
    const { liveData, historialMap, dispositivos, cargando } = useSensoresData(token, esLocal);
    useEffect(() => { console.log("LIVE[0]:", liveData[0]); }, [liveData]);
    const [modalAbierto, setModalAbierto] = useState(false);
    const [exitoRegistro, setExitoRegistro] = useState(false);
    const [graficaKey, setGraficaKey] = useState("");
    const [graficaLoc, setGraficaLoc] = useState("");
    const [drawerDisp, setDrawerDisp] = useState(null);
    const [tab, setTab] = useState(esLocal ? "dispositivos" : "historial");
    const [pagina, setPagina] = useState(1);
    const [filasPorPagina, setFilasPorPagina] = useState(20);
    const [filtros, setFiltros] = useState(FILTROS_VACIOS);
    const [lugar, setLugar] = useState("");
    const [depto, setDepto] = useState("");
    const locGrafica = liveData.find((d) => d.location_id === graficaLoc);

    const ubicaciones = useMemo(
        () => liveData.filter((d) => d.location_id).map(parseUbicacion),
        [liveData]
    );

    const ubicPorId = useMemo(
        () => new Map(ubicaciones.map((u) => [u.location_id, u])),
        [ubicaciones]
    );

    const lugares = useMemo(() => [...new Set(ubicaciones.map((u) => u.grupo))], [ubicaciones]);

    const deptos = useMemo(
        () => ubicaciones
            .filter((u) => u.grupo === lugar && u.depto)
            .map((u) => u.depto)
            .sort((a, b) => a.localeCompare(b, "es", { numeric: true })),
        [ubicaciones, lugar]
    );

    const residenciaDe = (id) => {
        const u = ubicPorId.get(id);
        if (!u) return id || "—";
        return u.depto ? `${u.nombre} · Dep. ${u.depto}` : u.nombre;
    };

    useEffect(() => {
        if (esLocal || !lugares.length) return;
        if (!lugares.includes(lugar)) setLugar(lugares[0]);
    }, [esLocal, lugares, lugar]);

    useEffect(() => {
        if (esLocal) return;
        if (!deptos.length) { if (depto) setDepto(""); return; }
        if (!deptos.includes(depto)) setDepto(deptos[0]);
    }, [esLocal, deptos, depto]);

    useEffect(() => {
        if (esLocal) return;
        const u = ubicaciones.find((x) => x.grupo === lugar && (x.depto ?? "") === depto);
        if (u) setGraficaLoc(u.location_id);
    }, [esLocal, ubicaciones, lugar, depto]);

    const cambiarTab = (key) => { setTab(key); setFiltros(FILTROS_VACIOS); setPagina(1); };
    useEffect(() => { setPagina(1); }, [filtros]);

    useEffect(() => {
        if (liveData.length > 0 && !liveData.some((d) => d.location_id === graficaLoc)) {
            setGraficaLoc(liveData[0].location_id);
        }
    }, [liveData, graficaLoc]);

    const dispGrafica = dispositivos.find((d) => d.location_id === graficaLoc);
    const graficaOpciones = dispGrafica?.sensores || [];

    useEffect(() => {
        if (graficaOpciones.length && !graficaOpciones.includes(graficaKey)) setGraficaKey(graficaOpciones[0]);
    }, [graficaOpciones, graficaKey]);

    const lineasActivas = SENSOR_KEYS_MAP[graficaKey] || [];
    const histGrafica = historialMap[graficaLoc] || [];
    const graficaOffline = sensorOffline(liveData.find((d) => d.location_id === graficaLoc));
    const locations = useMemo(
        () => [...new Set(liveData.map((d) => d.location_id).filter(Boolean))],
        [liveData]
    );

    const setFiltro = (k) => (e) => setFiltros((f) => ({ ...f, [k]: e.target.value }));
    const limpiar = () => setFiltros(FILTROS_VACIOS);

    const deptosFiltro = useMemo(() => {
        const set = new Set(
            ubicaciones
                .filter((u) => u.depto && (esLocal || u.grupo === filtros.lugar))
                .map((u) => u.depto)
        );
        return [...set].sort((a, b) => a.localeCompare(b, "es", { numeric: true }));
    }, [ubicaciones, esLocal, filtros.lugar]);

    const coincideUbicacion = (id) => {
        const u = ubicPorId.get(id);
        if (filtros.lugar && u?.grupo !== filtros.lugar) return false;
        if (filtros.depto && u?.depto !== filtros.depto) return false;
        return true;
    };

    const camposResidencia = (
        <>
            {!esLocal && (
                <div className="sen-filtro-field">
                    <label className="sen-filtro-label">Residencia</label>
                    <select
                        className="sen-filtro-select"
                        value={filtros.lugar}
                        onChange={(e) => setFiltros((f) => ({ ...f, lugar: e.target.value, depto: "" }))}
                    >
                        <option value="">Todas</option>
                        {lugares.map((l) => <option key={l} value={l}>{l}</option>)}
                    </select>
                </div>
            )}
            <div className="sen-filtro-field">
                <label className="sen-filtro-label">Departamento</label>
                <select
                    className="sen-filtro-select"
                    value={filtros.depto}
                    disabled={deptosFiltro.length === 0}
                    onChange={setFiltro("depto")}
                >
                    <option value="">
                        {deptosFiltro.length > 0
                            ? "Todos"
                            : (esLocal || filtros.lugar ? "Sin departamentos" : "Elige una residencia")}
                    </option>
                    {deptosFiltro.map((n) => <option key={n} value={n}>Dep. {n}</option>)}
                </select>
            </div>
        </>
    );

    const estaOnline = (locationId) => !sensorOffline(liveData.find((l) => l.location_id === locationId));
    const estaVerificando = (locationId) => sensorVerificando(liveData.find((l) => l.location_id === locationId));
    const dispVerificando = useMemo(() => liveData.filter(sensorVerificando).length, [liveData]);

    const stats = useMemo(() => {
        const totalDisp = dispositivos.length;
        const dispOnline = liveData.filter((d) => !sensorOffline(d)).length;
        return {
            totalDisp,
            dispOnline,
            dispOffline: Math.max(totalDisp - dispOnline, 0),
            criticos: liveData.filter((d) => d.nivel === "CRITICAL").length,
            totalSensors: dispositivos.reduce((acc, d) => acc + (d.sensores?.length || 0), 0),
        };
    }, [liveData, dispositivos]);

    const historialFiltrado = useMemo(() => {
        const rows = [];
        liveData.forEach((loc) => {
            (historialMap[loc.location_id] || []).forEach((d) =>
                rows.push({ ...d, location_id: loc.location_id, residente: loc.residente || "—" })
            );
        });
        return rows
            .filter((r) => {
                if (tab !== "historial") return true;
                if (filtros.residente && !norm(r.residente).includes(norm(filtros.residente))) return false;
                if (!coincideUbicacion(r.location_id)) return false;
                if (filtros.nivel && (r.nivel || "LOW") !== filtros.nivel) return false;
                if (filtros.fechaDesde && (!r.fechaISO || r.fechaISO < filtros.fechaDesde)) return false;
                if (filtros.fechaHasta && (!r.fechaISO || r.fechaISO > filtros.fechaHasta)) return false;
                return true;
            })
            .sort((a, b) => (b.timestamp || "").localeCompare(a.timestamp || ""));
    }, [liveData, historialMap, filtros, tab, ubicPorId]);

    const totalPaginas = Math.max(1, Math.ceil(historialFiltrado.length / filasPorPagina));
    const historialPaginado = historialFiltrado.slice((pagina - 1) * filasPorPagina, pagina * filasPorPagina);

    const dispositivosFiltrados = useMemo(() => dispositivos.filter((d) => {
        if (filtros.residente && !norm(d.nombre).includes(norm(filtros.residente))) return false;
        if (!coincideUbicacion(d.location_id)) return false;
        if (filtros.nivel) {
            const online = !sensorOffline(liveData.find((l) => l.location_id === d.location_id));
            if (filtros.nivel === "online" && !online) return false;
            if (filtros.nivel === "offline" && online) return false;
        }
        return true;
    }), [dispositivos, liveData, filtros, ubicPorId]);

    const totalPaginasDisp = Math.max(1, Math.ceil(dispositivosFiltrados.length / filasPorPagina));
    const dispositivosPaginados = dispositivosFiltrados.slice(
        (pagina - 1) * filasPorPagina,
        pagina * filasPorPagina
    );

    useEffect(() => {
        const max = tab === "dispositivos" ? totalPaginasDisp : totalPaginas;
        if (pagina > max) setPagina(max);
    }, [tab, pagina, totalPaginasDisp, totalPaginas]);

    const exportar = () => exportarExcelHistorial({
        filas: historialFiltrado,
        dispositivos,
        liveData,
        incluirAire: !esLocal,
        titulo: esLocal
            ? `REPORTE DE HISTORIAL — ${userData?.vivienda?.nombre_lugar || "Mi Complejo"}`
            : "REPORTE DE HISTORIAL DE SENSORES IoT",
        archivo: `Reporte_Sensores${esLocal ? "_Complejo" : ""}_${Date.now()}.xlsx`,
    });

    const metricas = esLocal
        ? [
            { label: "Dispositivos Edge", val: stats.totalDisp, color: "#fff", icon: <MdOutlineDevicesOther size={20} color="#c9b8de" /> },
            { label: "En línea", val: stats.dispOnline, color: "#22c55e", icon: <MdWifi size={20} color="#22c55e" /> },
            { label: "Críticos", val: stats.criticos, color: "#ef4444", icon: <RiFireFill size={20} color="#ef4444" /> },
        ]
        : [
            { label: "Dispositivos Edge", val: stats.totalDisp, color: "#c4a4f5", icon: <MdOutlineDevicesOther size={20} color="#a855f7" /> },
            { label: "En línea", val: stats.dispOnline, color: "#22c55e", icon: <MdWifi size={20} color="#22c55e" /> },
            { label: "Sin conexión", val: stats.dispOffline, color: "#94a3b8", icon: <MdWifiOff size={20} color="#94a3b8" /> },
            { label: "Críticos", val: stats.criticos, color: "#ef4444", icon: <RiFireFill size={20} color="#a855f7" /> },
        ];

    const selectorResidencia = esLocal ? (
        <select className="sen-grafica-select" value={graficaLoc} onChange={(e) => setGraficaLoc(e.target.value)}>
            {[...ubicaciones]
                .sort((a, b) => (a.depto || "").localeCompare(b.depto || "", "es", { numeric: true }))
                .map((u) => (
                    <option key={u.location_id} value={u.location_id}>
                        {u.depto ? `Dep. N° ${u.depto}` : u.nombre}
                    </option>
                ))}
        </select>
    ) : (
        <>
            <select className="sen-grafica-select" value={lugar} onChange={(e) => setLugar(e.target.value)}>
                {lugares.map((l) => <option key={l} value={l}>{l}</option>)}
            </select>
            <select
                className="sen-grafica-select"
                value={depto}
                disabled={deptos.length === 0}
                onChange={(e) => setDepto(e.target.value)}
            >
                {deptos.length === 0
                    ? <option value="">Sin departamentos</option>
                    : deptos.map((n) => <option key={n} value={n}>Dep. {n}</option>)}
            </select>
        </>
    );
    const tabs = esLocal
        ? [{ key: "dispositivos", label: "Dispositivos del complejo" }, { key: "historial", label: "Historial de eventos" }]
        : [{ key: "historial", label: "Historial" }, { key: "dispositivos", label: "Dispositivos registrados" }];

    return (
        <div className="sen-page">
            <BarraAcciones>
                <button className="sen-btn-export" onClick={exportar}><RiFileExcel2Fill /> Exportar</button>
                {!esLocal && (
                    <button className="sen-btn-agregar" onClick={() => setModalAbierto(true)}>
                        <IoAddOutline /> Registrar Dispositivo
                    </button>
                )}
            </BarraAcciones>

            <SensorHeroBanner
                titulo="Sensores IoT"
                subtitulo={esLocal ? "Gestión de dispositivos y monitoreo de datos en tiempo real" : "Gestión de todos los Dispositivos IoT"}
                badge={esLocal ? "Admin Local" : "Super Admin"}
                metricas={metricas}
            />

            {cargando ? (
                <div className="sen-spinner-wrap"><div className="sen-spinner" /></div>
            ) : (
                <>
                    {dispVerificando > 0 && <AvisoVerificandoConexion cantidad={dispVerificando} />}

                    <ResumenCards stats={stats} />

                    {!esLocal && (
                        <InfoVivienda
                            loc={locGrafica}
                            depto={ubicPorId.get(graficaLoc)?.depto}
                            disp={dispGrafica}
                        />
                    )}

                    <GraficaHistorial
                        titulo={esLocal ? "Detalle por residencia" : "Historial de lecturas"}
                        selectorIzq={selectorResidencia}
                        opciones={graficaOpciones}
                        valor={graficaKey}
                        onChange={setGraficaKey}
                        data={histGrafica}
                        lineas={lineasActivas}
                        offline={graficaOffline}
                    />

                    <Tabs tabs={tabs} tab={tab} onChange={cambiarTab} />

                    {tab === "dispositivos" && (
                        <>
                            <div className="sen-filtros-grid" style={{ marginBottom: "1.25rem" }}>
                                <div className="sen-filtro-field">
                                    <label className="sen-filtro-label">Nombre dispositivo</label>
                                    <input className="sen-filtro-input" placeholder="Buscar dispositivo..."
                                        value={filtros.residente} onChange={setFiltro("residente")} />
                                </div>

                                {camposResidencia}

                                <div className="sen-filtro-field">
                                    <label className="sen-filtro-label">Estado</label>
                                    <select className="sen-filtro-select" value={filtros.nivel} onChange={setFiltro("nivel")}>
                                        <option value="">Todos</option>
                                        <option value="online">En línea</option>
                                        <option value="offline">Offline</option>
                                    </select>
                                </div>
                                <BotonLimpiar onClick={limpiar} />
                            </div>

                            <div className="sen-tabla-card">
                                <div className="sen-tabla-head">
                                    <p className="sen-section-label" style={{ margin: 0 }}>
                                        {esLocal ? "Dispositivos del complejo" : "Dispositivos registrados"}
                                    </p>
                                </div>
                                <div className="sen-tabla-wrap">
                                    <table className="sen-tabla">
                                        <thead>
                                            <tr>
                                                <th>Nombre</th><th>Residencia</th><th>Ubicación</th>
                                                {!esLocal && <th>MAC</th>}
                                                <th>Sensores</th><th>Estado</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {dispositivosPaginados.map((d, i) => (
                                                <tr key={d._id || i} className="sen-fila-clickeable" onClick={() => setDrawerDisp(d)}>
                                                    <td style={{ color: "#e2e8f0", fontWeight: 500 }}>{d.nombre}</td>
                                                    <td style={{ color: "#c2c2c5" }}>{residenciaDe(d.location_id)}</td>
                                                    <td style={{ color: "#94a3b8" }}>{d.ubicacion_fisica || "—"}</td>
                                                    {!esLocal && (
                                                        <td style={{ color: "#64748b", fontFamily: "monospace", fontSize: 11 }}>{d.mac_address || "—"}</td>
                                                    )}
                                                    <td><ChipsSensores sensores={d.sensores} /></td>
                                                    <td>
                                                        <EstadoConexion
                                                            online={estaOnline(d.location_id)}
                                                            verificando={estaVerificando(d.location_id)}
                                                        />
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>

                                <Paginador
                                    pagina={pagina}
                                    setPagina={setPagina}
                                    totalPaginas={totalPaginasDisp}
                                    filasPorPagina={filasPorPagina}
                                    onFilasChange={(n) => { setFilasPorPagina(n); setPagina(1); }}
                                />
                            </div>
                        </>
                    )}

                    {tab === "historial" && (
                        <>
                            <div className="sen-filtros-grid" style={{ marginBottom: "1.25rem" }}>
                                <div className="sen-filtro-field">
                                    <label className="sen-filtro-label">Residente</label>
                                    <input className="sen-filtro-input" placeholder="Buscar por nombre..."
                                        value={filtros.residente} onChange={setFiltro("residente")} />
                                </div>

                                {camposResidencia}

                                <div className="sen-filtro-field">
                                    <label className="sen-filtro-label">Nivel de riesgo</label>
                                    <select className="sen-filtro-select" value={filtros.nivel} onChange={setFiltro("nivel")}>
                                        <option value="">Todos</option>
                                        <option value="CRITICAL">Crítico</option>
                                        <option value="HIGH">Alto</option>
                                        <option value="MEDIUM">Medio</option>
                                        <option value="LOW">Bajo</option>
                                    </select>
                                </div>
                                <div className="sen-filtro-field">
                                    <label className="sen-filtro-label">Desde</label>
                                    <input type="date" className="sen-filtro-input" value={filtros.fechaDesde}
                                        max={filtros.fechaHasta || undefined} onChange={setFiltro("fechaDesde")} />
                                </div>
                                <div className="sen-filtro-field">
                                    <label className="sen-filtro-label">Hasta</label>
                                    <input type="date" className="sen-filtro-input" value={filtros.fechaHasta}
                                        min={filtros.fechaDesde || undefined} onChange={setFiltro("fechaHasta")} />
                                </div>
                                <BotonLimpiar onClick={limpiar} />
                            </div>

                            <div className="sen-tabla-card">
                                <div className="sen-tabla-head">
                                    <p className="sen-section-label" style={{ margin: 0 }}>
                                        {esLocal
                                            ? `Historial de eventos: N° ${historialFiltrado.length} registros`
                                            : "Historial de registros de datos de sensores"}
                                    </p>
                                </div>
                                <div className="sen-tabla-wrap">
                                    <table className="sen-tabla">
                                        <thead>
                                            <tr>
                                                <th>Fecha</th><th>Hora</th><th>Residente</th><th>Residencia</th>
                                                {!esLocal && <th>Dispositivo</th>}
                                                <th>Humo</th><th>Gas</th><th>Temp</th><th>CO</th><th>Humedad</th>
                                                {!esLocal && <th>Aire CO₂</th>}
                                                <th>{esLocal ? "Nivel" : "Riesgo"}</th><th>Conexión actual</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {historialPaginado.map((d, i) => {
                                                const niv = d.nivel || "LOW";
                                                const disp = dispositivos.find((x) => x.location_id === d.location_id);
                                                return (
                                                    <tr key={`${d.location_id}-${d.timestamp}-${i}`}>
                                                        <td style={{ color: esLocal ? "#64748b" : undefined }}>{d.fecha}</td>
                                                        <td style={{ color: esLocal ? "#64748b" : undefined }}>{d.hora}</td>
                                                        <td style={{ color: "#e2e8f0" }}>{d.residente}</td>
                                                        <td style={{ color: "#ccccd1" }}>{residenciaDe(d.location_id)}</td>
                                                        {!esLocal && <td style={{ color: "#818cf8" }}>{disp?.nombre || "—"}</td>}
                                                        <td style={{ color: d.humo > 300 ? "#f97316" : "#94a3b8" }}>{d.humo}</td>
                                                        <td style={{ color: d.gas > 200 ? "#eab308" : "#94a3b8" }}>{d.gas}</td>
                                                        <td style={{ color: d.temperatura > 45 ? "#ef4444" : "#94a3b8" }}>{d.temperatura}°C</td>
                                                        <td style={{ color: d.co > 50 ? "#a78bfa" : "#94a3b8" }}>{d.co}</td>
                                                        <td style={{ color: "#94a3b8" }}>{d.humedad}%</td>
                                                        {!esLocal && <td style={{ color: d.aire > 800 ? "#818cf8" : "#94a3b8" }}>{d.aire}</td>}
                                                        <td>
                                                            <span className="sen-tabla-nivel" style={{ color: NIVEL_COLOR[niv], background: NIVEL_BG[niv] }}>
                                                                {nivelLabel(niv)}
                                                            </span>
                                                        </td>
                                                        <td>
                                                            <EstadoConexion
                                                                online={estaOnline(d.location_id)}
                                                                verificando={estaVerificando(d.location_id)}
                                                            />
                                                        </td>
                                                    </tr>
                                                );
                                            })}
                                        </tbody>
                                    </table>
                                </div>
                                <Paginador pagina={pagina} setPagina={setPagina} totalPaginas={totalPaginas}
                                    filasPorPagina={filasPorPagina}
                                    onFilasChange={(n) => { setFilasPorPagina(n); setPagina(1); }} />
                            </div>
                        </>
                    )}
                </>
            )}

            {modalAbierto && (
                <ModalAddSensor modo="dispositivo"
                    onCerrar={() => setModalAbierto(false)}
                    onSuccess={() => { setModalAbierto(false); setExitoRegistro(true); }} />
            )}

            <ModalMessage
                isOpen={exitoRegistro}
                onClose={() => setExitoRegistro(false)}
                title="¡Registro exitoso!"
                subtitle="Dispositivo"
                description="El dispositivo se registró correctamente."
                buttonText="Aceptar"
            />

            {drawerDisp && (
                <DrawerDispositivo
                    disp={drawerDisp}
                    liveData={liveData}
                    historialMap={historialMap}
                    esLocal={esLocal}
                    residenciaDe={residenciaDe}
                    token={token}
                    onClose={() => setDrawerDisp(null)}
                />
            )}
        </div>
    );
}

function SensorResidente({ token }) {
    const locationId = JSON.parse(localStorage.getItem("userData") || "{}")?.vivienda?.location_id || "";

    const [ultimoDoc, setUltimoDoc] = useState(null);
    const [historial, setHistorial] = useState([]);
    const [dispositivos, setDispositivos] = useState([]);
    const [registrados, setRegistrados] = useState([]);
    const [grafica, setGrafica] = useState("");
    const [cargando, setCargando] = useState(true);
    const [recarga, setRecarga] = useState(0);
    const [ahora, setAhora] = useState(Date.now());
    const [ultimoCambio, setUltimoCambio] = useState(0);
    const firmaRef = useRef(null);
    const [tab, setTab] = useState("historial");
    const [filtroNivel, setFiltroNivel] = useState("");
    const [filtroFecha, setFiltroFecha] = useState("");
    const [pagina, setPagina] = useState(1);
    const [filasPorPagina, setFilasPorPagina] = useState(20);
    const [paginaSens, setPaginaSens] = useState(1);
    const [filasSens, setFilasSens] = useState(10);
    const [modalAbierto, setModalAbierto] = useState(false);
    const [mensajeRegistro, setMensajeRegistro] = useState(null);
    const [sensorDrawer, setSensorDrawer] = useState(null);
    const [sensorEditar, setSensorEditar] = useState(null);
    const [sensorEliminar, setSensorEliminar] = useState(null);
    const [eliminando, setEliminando] = useState(false);
    const [errorEliminar, setErrorEliminar] = useState("");
    const [simAbierto, setSimAbierto] = useState(false);

    useEffect(() => {
        const t = setInterval(() => setAhora(Date.now()), 1000);
        return () => clearInterval(t);
    }, []);

    const segSinDatos = ultimoCambio > 0 ? (ahora - ultimoCambio) / 1000 : 0;
    const esp32Online = ultimoCambio > 0 && segSinDatos < UMBRAL_OFFLINE_CLIENTE_SEG;
    const pasandoOffline = esp32Online && segSinDatos >= UMBRAL_TRANSICION_SEG;

    useEffect(() => {
        if (!locationId) { setCargando(false); return; }
        let activo = true;
        const headers = authHeaders(token);

        const fetchData = async () => {
            try {
                const [dispRes, regRes] = await Promise.all([
                    fetch(`${API}/device_iot/mi-dispositivo`, { headers }),
                    fetch(`${API}/sensores/registrados`, { headers }),
                ]);
                const dispJson = await dispRes.json();
                const regJson = await regRes.json();
                const listaDisp = Array.isArray(dispJson) ? dispJson.filter((d) => d?._id) : [];
                const listaReg = Array.isArray(regJson) ? regJson : [];

                const locId = listaDisp[0]?.location_id || locationId;
                const [ultRes, histRes] = await Promise.all([
                    fetch(`${API}/sensores/ultimos/${locId}`, { headers }),
                    fetch(`${API}/sensores/historial/${locId}?limite=60`, { headers }),
                ]);
                const ult = await ultRes.json();
                const hist = await histRes.json();

                if (!activo) return;
                setDispositivos(listaDisp);
                setRegistrados(listaReg);

                if (ult?.timestamp) {
                    const firma = ult._id || `${ult.timestamp}|${ult.humo}|${ult.gas}|${ult.temperatura}|${ult.co}|${ult.humedad}|${ult.aire}`;
                    if (firma !== firmaRef.current) {
                        const primera = firmaRef.current === null;
                        firmaRef.current = firma;
                        const edadSeg = (Date.now() - new Date(aISO(ult.timestamp)).getTime()) / 1000;
                        setUltimoCambio(primera ? Date.now() - Math.max(0, edadSeg) * 1000 : Date.now());
                    }
                    setUltimoDoc(ult);
                } else {
                    firmaRef.current = null;
                    setUltimoCambio(0);
                    setUltimoDoc(null);
                }
                setHistorial(formatearHistorial(hist));
            } catch (e) {
                console.error(e);
            } finally {
                if (activo) setCargando(false);
            }
        };

        fetchData();
        const iv = setInterval(fetchData, POLLING_RESIDENTE_MS);
        return () => { activo = false; clearInterval(iv); };
    }, [locationId, token, recarga]);

    useEffect(() => { setPagina(1); }, [filtroNivel, filtroFecha]);

    const tiposSensores = useMemo(() => [...new Set([
        ...dispositivos.flatMap((d) => d.sensores || []),
        ...registrados.map((s) => s.tipo),
    ].filter(Boolean))], [dispositivos, registrados]);

    const totalSensores = tiposSensores.length;
    const tieneDatos = !!ultimoDoc?.timestamp;
    const sinDispositivo = !cargando && dispositivos.length === 0;
    const sinNada = sinDispositivo && registrados.length === 0 && !tieneDatos;
    const sensoresApagados = !esp32Online;
    const nivelGeneral = tieneDatos && esp32Online ? (ultimoDoc.nivel || "LOW") : null;
    const lectura = (key) => (esp32Online ? (ultimoDoc?.[key] ?? 0) : null);

    const cards = useMemo(() => {
        const propias = cardsDeSensores(tiposSensores);
        return propias.length ? propias : CARDS_FULL;
    }, [tiposSensores]);

    const graficaOpciones = useMemo(
        () => tiposSensores.filter((t) => TIPOS_CON_GRAFICA.includes(t)),
        [tiposSensores]
    );
    const lineasActivas = SENSOR_KEYS_MAP[grafica] || [];

    useEffect(() => {
        if (graficaOpciones.length && !graficaOpciones.includes(grafica)) setGrafica(graficaOpciones[0]);
    }, [graficaOpciones, grafica]);

    const historialFiltrado = useMemo(() => [...historial].reverse().filter((d) => {
        if (filtroNivel && (d.nivel || "LOW") !== filtroNivel) return false;
        if (filtroFecha && d.fechaISO !== filtroFecha) return false;
        return true;
    }), [historial, filtroNivel, filtroFecha]);

    const totalPaginas = Math.max(1, Math.ceil(historialFiltrado.length / filasPorPagina));
    const historialPaginado = historialFiltrado.slice((pagina - 1) * filasPorPagina, pagina * filasPorPagina);
    const totalPaginasSens = Math.max(1, Math.ceil(registrados.length / filasSens));
    const registradosPaginados = registrados.slice(
        (paginaSens - 1) * filasSens,
        paginaSens * filasSens
    );
    useEffect(() => {
        if (paginaSens > totalPaginasSens) setPaginaSens(totalPaginasSens);
    }, [paginaSens, totalPaginasSens]);
    const tabsResidente = [
        { key: "historial", label: "Historial" },
        { key: "sensores", label: "Mis sensores" },
    ];

    const exportarCSV = () => {
        const cols = ["fecha", "hora", "humo", "gas", "temperatura", "co", "humedad", "aire", "nivel"];
        const valor = (d, c) => (c === "nivel" ? (NIVEL_TEXTO[d.nivel || "LOW"] || d.nivel) : d[c] ?? "");
        const filas = historialFiltrado.map((d) => cols.map((c) => valor(d, c)).join(","));
        const blob = new Blob(["\uFEFF" + [cols.join(","), ...filas].join("\n")], { type: "text/csv;charset=utf-8;" });
        const url = URL.createObjectURL(blob);
        Object.assign(document.createElement("a"), { href: url, download: `sensores_${locationId}_${Date.now()}.csv` }).click();
        URL.revokeObjectURL(url);
    };

    const alRegistrarSensor = () => {
        setModalAbierto(false);
        setRecarga((n) => n + 1);
        setMensajeRegistro(
            dispositivos.length
                ? { title: "¡Registro exitoso!", description: "El sensor se registró correctamente." }
                : {
                    title: "Sensor registrado",
                    description: "El sensor ha sido registrado, pero se necesita que el administrador registre y te asocie el dispositivo IoT para tus sensores.",
                }
        );
    };

    const alModificarSensor = (titulo, descripcion) => {
        setSensorEditar(null);
        setSensorEliminar(null);
        setSensorDrawer(null);
        setRecarga((n) => n + 1);
        setMensajeRegistro({ title: titulo, description: descripcion });
    };

    const cerrarEliminar = () => {
        if (eliminando) return;
        setSensorEliminar(null);
        setErrorEliminar("");
    };

    const confirmarEliminar = async () => {
        setEliminando(true);
        setErrorEliminar("");
        try {
            const res = await fetch(`${API}/sensores/registrados/${sensorEliminar._id}`, {
                method: "DELETE",
                headers: authHeaders(token),
            });
            if (!res.ok) {
                const j = await res.json().catch(() => ({}));
                throw new Error(typeof j.detail === "string" ? j.detail : "No se pudo eliminar el sensor");
            }
            alModificarSensor("Sensor eliminado", "El sensor se eliminó correctamente.");
        } catch (e) {
            setErrorEliminar(e.message);
        } finally {
            setEliminando(false);
        }
    };

    return (
        <div className="sen-page">
            <BarraAcciones>
                <div className={`sen-esp32-badge ${esp32Online ? "online" : "offline"}`}>
                    {pasandoOffline ? <SpinnerMini size={12} /> : <span className="sen-esp32-dot" />}
                    {pasandoOffline ? "Verificando conexión…" : `ESP32 ${esp32Online ? "En línea" : "Sin conexión"}`}
                </div>
                <BotonSimulador onClick={() => setSimAbierto(true)} />
                <button className="sen-btn-export" onClick={exportarCSV}><RiFileExcel2Fill /> Exportar</button>
                <button className="sen-btn-agregar" onClick={() => setModalAbierto(true)}>
                    <IoAddOutline /> Registrar Sensor
                </button>
            </BarraAcciones>

            <SensorHeroBanner
                titulo="Mi Vivienda"
                subtitulo="Estado de tus sensores en tiempo real"
                badge="Residente"
                metricas={[
                    {
                        label: "Nivel de riesgo",
                        val: nivelGeneral ? nivelLabel(nivelGeneral) : "—",
                        color: nivelGeneral ? NIVEL_COLOR[nivelGeneral] : COLOR_SIN_DATO,
                    },
                    { label: "Sensores", val: totalSensores, color: "#818cf8", icon: <MdSensors size={20} color="#818cf8" /> },
                ]}
            />

            {cargando ? (
                <div className="sen-spinner-wrap"><div className="sen-spinner" /></div>
            ) : sinNada ? (
                <AvisoSinDispositivo />
            ) : (
                <>
                    {sinDispositivo && <AvisoSinDispositivo />}
                    {!sinDispositivo && pasandoOffline && <AvisoVerificandoConexion />}
                    {!sinDispositivo && sensoresApagados && <AvisoSensoresOffline />}

                    <div className="sen-cards-grid">
                        {cards.map(({ key, label, icono: Icono, color, unidad, umbral }) => {
                            const valor = lectura(key);
                            const sinLectura = valor == null;
                            const colorS = sinLectura ? COLOR_SIN_DATO : color;
                            return (
                                <div
                                    key={key}
                                    className={`sen-card sen-card-${key}`}
                                    style={{
                                        padding: "10px 14px", minHeight: "unset",
                                        opacity: sinLectura ? 0.7 : pasandoOffline ? 0.85 : 1,
                                    }}
                                >
                                    <div style={{ position: "absolute", right: "0.75rem", top: "50%", transform: "translateY(-50%)" }}>
                                        <div style={{
                                            width: 50, height: 50, borderRadius: "50%",
                                            background: sinLectura ? "rgba(100,116,139,0.12)" : `${color}22`,
                                            display: "flex", alignItems: "center", justifyContent: "center",
                                            filter: sinLectura ? "grayscale(1)" : "none",
                                        }}>
                                            <Icono size={30} color={colorS} style={{ opacity: 0.9 }} />
                                        </div>
                                    </div>
                                    <div className="sen-card-label" style={{ fontSize: 12 }}>{label}</div>
                                    <p className="sen-card-valor" style={{ color: colorS, fontSize: 20, margin: "6px 0" }}>
                                        {sinLectura ? "—" : valor}
                                        {!sinLectura && <span className="sen-card-unidad" style={{ fontSize: 12 }}>{unidad}</span>}
                                    </p>
                                    <div className="sen-card-barra-track" style={{ marginTop: 6 }}>
                                        <div className="sen-card-barra-fill"
                                            style={{
                                                width: sinLectura ? "0%" : `${Math.min((valor / umbral.critical) * 100, 100)}%`,
                                                background: colorS,
                                            }} />
                                    </div>
                                </div>
                            );
                        })}
                    </div>

                    <GraficaHistorial
                        titulo="Historial de lecturas"
                        opciones={graficaOpciones}
                        valor={grafica}
                        onChange={setGrafica}
                        data={historial}
                        lineas={lineasActivas}
                        offline={sensoresApagados}
                    />

                    <Tabs tabs={tabsResidente} tab={tab} onChange={setTab} />

                    {tab === "historial" && (
                        <>
                            <div className="sen-filtros-grid" style={{ marginBottom: "1.25rem" }}>
                                <div className="sen-filtro-field">
                                    <label className="sen-filtro-label">Nivel de riesgo</label>
                                    <select className="sen-filtro-select" value={filtroNivel}
                                        onChange={(e) => setFiltroNivel(e.target.value)}>
                                        <option value="">Todos</option>
                                        <option value="CRITICAL">Crítico</option>
                                        <option value="HIGH">Alto</option>
                                        <option value="MEDIUM">Medio</option>
                                        <option value="LOW">Bajo</option>
                                    </select>
                                </div>
                                <div className="sen-filtro-field">
                                    <label className="sen-filtro-label">Fecha</label>
                                    <input type="date" className="sen-filtro-input" value={filtroFecha}
                                        onChange={(e) => setFiltroFecha(e.target.value)} />
                                </div>
                                <BotonLimpiar onClick={() => { setFiltroNivel(""); setFiltroFecha(""); }} />
                            </div>

                            <div className="sen-tabla-card">
                                <div className="sen-tabla-head">
                                    <p className="sen-section-label" style={{ margin: 0 }}>
                                        Últimos registros : N° {historialFiltrado.length} registros
                                    </p>
                                </div>
                                <div className="sen-tabla-wrap">
                                    <table className="sen-tabla">
                                        <thead>
                                            <tr>
                                                <th>Hora</th>
                                                {cards.map(({ key, label }) => <th key={key}>{label}</th>)}
                                                <th>Riesgo</th>
                                                <th>Conexión actual</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {historialPaginado.map((d, i) => {
                                                const niv = d.nivel || "LOW";
                                                return (
                                                    <tr key={`${d.timestamp}-${i}`}>
                                                        <td style={{ color: "#64748b", fontFamily: "monospace", fontSize: 11 }}>{d.hora}</td>
                                                        {cards.map((cfg) => (
                                                            <td key={cfg.key} style={{ color: d[cfg.key] > cfg.umbral.medium ? cfg.color : "#94a3b8" }}>
                                                                {d[cfg.key] ?? 0}{cfg.unidad}
                                                            </td>
                                                        ))}
                                                        <td>
                                                            <span className="sen-tabla-nivel" style={{ color: NIVEL_COLOR[niv], background: NIVEL_BG[niv] }}>
                                                                {nivelLabel(niv)}
                                                            </span>
                                                        </td>
                                                        <td><EstadoConexion online={esp32Online} verificando={pasandoOffline} /></td>
                                                    </tr>
                                                );
                                            })}
                                        </tbody>
                                    </table>
                                </div>
                                <Paginador pagina={pagina} setPagina={setPagina} totalPaginas={totalPaginas}
                                    filasPorPagina={filasPorPagina}
                                    onFilasChange={(n) => { setFilasPorPagina(n); setPagina(1); }} />
                            </div>
                        </>
                    )}

                    {tab === "sensores" && (
                        <div className="sen-tabla-card">
                            <div className="sen-tabla-head">
                                <p className="sen-section-label" style={{ margin: 0 }}>
                                    Mis sensores registrados : N° {registrados.length}
                                </p>
                            </div>
                            {registrados.length === 0 ? (
                                <p className="sen-vacio">Aún no has registrado sensores. Usa el botón «Registrar Sensor».</p>
                            ) : (
                                <div className="sen-tabla-wrap">
                                    <table className="sen-tabla">
                                        <thead>
                                            <tr>
                                                <th>Nombre</th><th>Tipo</th><th>Parámetro</th>
                                                <th>Lectura actual</th><th>Registrado</th><th>Estado</th>
                                                <th style={{ textAlign: "right" }}>Acciones</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {registradosPaginados.map((s) => {
                                                const claves = SENSOR_KEYS_MAP[s.tipo] || [];
                                                return (
                                                    <tr key={s._id} className="sen-fila-clickeable" onClick={() => setSensorDrawer(s)}>
                                                        <td style={{ color: "#e2e8f0", fontWeight: 500 }}>{s.nombre || "—"}</td>
                                                        <td><ChipsSensores sensores={[s.tipo]} /></td>
                                                        <td style={{ color: "#94a3b8" }}>{s.parametro || "—"}</td>
                                                        <td style={{ color: esp32Online ? "#94a3b8" : COLOR_SIN_DATO }}>
                                                            {claves.length
                                                                ? claves.map(({ key, label }) => {
                                                                    const c = CARDS_FULL.find((x) => x.key === key);
                                                                    return esp32Online
                                                                        ? `${label} ${ultimoDoc?.[key] ?? 0}${c?.unidad || ""}`
                                                                        : `${label} —`;
                                                                }).join(" · ")
                                                                : "—"}
                                                        </td>
                                                        <td style={{ color: "#64748b" }}>{fechaCorta(s.fecha_registro)}</td>
                                                        <td><PillEstado activo={s.activo !== false} /></td>
                                                        <td>
                                                            <div className="sen-acciones">
                                                                <button className="sen-btn-icono" title="Ver detalle"
                                                                    onClick={(e) => { e.stopPropagation(); setSensorDrawer(s); }}>
                                                                    <MdVisibility size={16} />
                                                                </button>
                                                                <button className="sen-btn-icono" title="Editar"
                                                                    onClick={(e) => { e.stopPropagation(); setSensorEditar(s); }}>
                                                                    <MdEdit size={16} />
                                                                </button>
                                                                <button className="sen-btn-icono peligro" title="Eliminar"
                                                                    onClick={(e) => { e.stopPropagation(); setSensorEliminar(s); }}>
                                                                    <MdDeleteOutline size={16} />
                                                                </button>
                                                            </div>
                                                        </td>
                                                    </tr>
                                                );
                                            })}
                                        </tbody>
                                    </table>
                                </div>

                            )}
                        </div>
                    )}
                    <Paginador
                        pagina={paginaSens}
                        setPagina={setPaginaSens}
                        totalPaginas={totalPaginasSens}
                        filasPorPagina={filasSens}
                        onFilasChange={(n) => { setFilasSens(n); setPaginaSens(1); }}
                    />
                </>
            )}

            {modalAbierto && (
                <ModalAddSensor modo="sensor"
                    onCerrar={() => setModalAbierto(false)}
                    onSuccess={alRegistrarSensor} />
            )}

            <ModalMessage
                isOpen={!!mensajeRegistro}
                onClose={() => setMensajeRegistro(null)}
                title={mensajeRegistro?.title || ""}
                subtitle="Sensor"
                description={mensajeRegistro?.description || ""}
                buttonText="Aceptar"
            />

            {sensorDrawer && (
                <DrawerSensor
                    sensor={sensorDrawer}
                    ultimoDoc={ultimoDoc}
                    online={esp32Online}
                    onClose={() => setSensorDrawer(null)}
                    onEditar={(s) => { setSensorDrawer(null); setSensorEditar(s); }}
                    onEliminar={(s) => { setSensorDrawer(null); setSensorEliminar(s); }}
                />
            )}

            {sensorEditar && (
                <ModalEditSensor
                    sensor={sensorEditar}
                    token={token}
                    onClose={() => setSensorEditar(null)}
                    onSaved={() => setRecarga((n) => n + 1)}
                />
            )}

            <ModalDeleteUser
                isOpen={!!sensorEliminar}
                onClose={cerrarEliminar}
                onDelete={confirmarEliminar}
                loading={eliminando}
                message={
                    errorEliminar ||
                    `¿Deseas eliminar el sensor "${sensorEliminar?.nombre || sensorEliminar?.tipo || ""}"? Esta acción no se puede deshacer.`
                }
            />

            {simAbierto && <ModalSimulador token={token} onClose={() => setSimAbierto(false)} />}
        </div>
    );
}

export default function Sensor() {
    const role = localStorage.getItem("role") || "user";
    const token = localStorage.getItem("access_token");

    if (role === "superadmin") return <SensorAdmin token={token} esLocal={false} />;
    if (role === "adminlocal") return <SensorAdmin token={token} esLocal />;
    return <SensorResidente token={token} />;
}