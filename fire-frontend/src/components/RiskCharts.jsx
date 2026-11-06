import React, { useState, useEffect, useMemo } from "react";
import {
  PieChart, Pie, Cell, ResponsiveContainer, Tooltip,
  ComposedChart, Area, Line, XAxis, YAxis, CartesianGrid, ReferenceLine,
  BarChart, Bar,
} from "recharts";
import { FiMaximize2, FiX, FiInbox, FiChevronDown, FiChevronUp } from "react-icons/fi";

const NIVEL_COLOR = { CRITICAL: "#f82222", HIGH: "#f97316", MEDIUM: "#fdb603", LOW: "#3dd31f", NORMAL: "#21dd2b", SIN_DATOS: "#64748b" };
const NIVEL_LABEL = { CRITICAL: "Crítico", HIGH: "Alto", MEDIUM: "Medio", LOW: "Normal", NORMAL: "Normal", SIN_DATOS: "Sin datos" };
const UMBRAL_OFFLINE_SEG = 45;
const ALTURA = 220;

/* ============================================================
   ESTILO COMPARTIDO DE GRÁFICOS
   Nota: en Recharts 2.x los hijos del gráfico deben ser los
   componentes propios de Recharts, por eso estos helpers son
   FUNCIONES que se llaman  {grid({...})}  y no componentes <Grid />.
   ============================================================ */
const AXIS = {
  axisLine: false,
  tickLine: false,
  tickMargin: 8,
  tick: { fill: "#7c86a2", fontSize: 10 },
};
const CURSOR_BAR = { fill: "rgba(148,54,241,0.08)", radius: 6 };
const CURSOR_LINE = { stroke: "rgba(255,255,255,0.18)", strokeDasharray: "3 3" };
const TRACK = { fill: "rgba(255,255,255,0.035)", radius: 6 };
const DOT = (color) => ({ r: 5, stroke: "#141a29", strokeWidth: 2, fill: color });

const grid = (props = {}) => (
  <CartesianGrid stroke="rgba(255,255,255,0.05)" strokeDasharray="3 6" {...props} />
);

const areaGrad = (id, color, from = 0.4) => (
  <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
    <stop offset="0%" stopColor={color} stopOpacity={from} />
    <stop offset="100%" stopColor={color} stopOpacity={0} />
  </linearGradient>
);

const gid = (c, h) => `bg${h ? "h" : "v"}${c.replace("#", "")}`;
const fillDe = (c, h = false) => `url(#${gid(c, h)})`;

const barGradients = (colors, horizontal = false) => (
  <defs>
    {[...new Set(colors)].map((c) => (
      <linearGradient
        key={c}
        id={gid(c, horizontal)}
        x1="0" y1="0"
        x2={horizontal ? "1" : "0"}
        y2={horizontal ? "0" : "1"}
      >
        <stop offset="0%" stopColor={c} stopOpacity={horizontal ? 0.5 : 1} />
        <stop offset="100%" stopColor={c} stopOpacity={horizontal ? 1 : 0.5} />
      </linearGradient>
    ))}
  </defs>
);

const sensorOffline = (u) => {
  if (!u) return false;
  if (u.esp32_activo === false) return true;
  const seg = u.segundos_desde_ultimo_envio;
  return typeof seg === "number" && seg > UMBRAL_OFFLINE_SEG;
};

export const sinDatos = (u) => {
  const cams = u?.camaras || [];
  return sensorOffline(u) && (cams.length === 0 || cams.every((c) => !c.activa));
};

const nombreResidencia = (d) =>
  d?.nombre_lugar && d.nombre_lugar !== d.location_id ? d.nombre_lugar : d?.location_id || "—";

const nivelDe = (d) =>
  sinDatos(d) ? "SIN_DATOS" : (!d?.nivel || d.nivel === "LOW" ? "NORMAL" : d.nivel);

function fechaServidor(ts) {
  if (!ts) return null;
  let iso = String(ts).replace(" ", "T");
  if (!/(Z|[+-]\d{2}:?\d{2})$/.test(iso)) iso += "Z";
  const d = new Date(iso);
  return isNaN(d.getTime()) ? null : d;
}

const fmtHMS = new Intl.DateTimeFormat("es-PE", { timeZone: "America/Lima", hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" });
const fmtHora = new Intl.DateTimeFormat("en-US", { timeZone: "America/Lima", hour: "numeric", hourCycle: "h23" });
const fmtClave = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Lima", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", hourCycle: "h23" });
const fmtCompleto = new Intl.DateTimeFormat("es-PE", { timeZone: "America/Lima", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" });

const horaLima = (ts) => { const d = fechaServidor(ts); return d ? Number(fmtHora.format(d)) % 24 : null; };
const etiqueta = (ts) => { const d = fechaServidor(ts); return d ? fmtHMS.format(d) : ""; };
const completo = (ts) => { const d = fechaServidor(ts); return d ? fmtCompleto.format(d) : ""; };

function claveHora(ts) {
  const d = fechaServidor(ts);
  if (!d) return null;
  const p = Object.fromEntries(fmtClave.formatToParts(d).map((x) => [x.type, x.value]));
  const hh = p.hour === "24" ? "00" : p.hour;
  return { k: `${p.year}-${p.month}-${p.day}T${hh}`, t: `${p.month}-${p.day} ${hh}h` };
}

const colorFraccion = (f) => (f >= 1 ? "#22c55e" : f > 0 ? "#fbbf24" : "#ef4444");

const hace = (seg) =>
  seg == null ? "Sin lecturas registradas"
    : seg < 120 ? `Último envío hace ${Math.round(seg)} s`
      : seg < 7200 ? `Último envío hace ${Math.round(seg / 60)} min`
        : `Último envío hace ${Math.round(seg / 3600)} h`;

function CustomTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  const titulo = payload[0]?.payload?.full ?? label;
  return (
    <div style={{
      background: "rgba(18,20,36,0.92)",
      backdropFilter: "blur(8px)",
      border: "1px solid rgba(255,255,255,0.08)",
      borderRadius: 10,
      padding: "10px 12px",
      fontSize: 11,
      boxShadow: "0 8px 24px rgba(0,0,0,0.45)",
    }}>
      {titulo != null && titulo !== "" && (
        <p style={{ margin: "0 0 6px", color: "#94a3b8", fontWeight: 600, fontSize: 10, letterSpacing: "0.04em" }}>{titulo}</p>
      )}
      {payload.map((p, i) => {
        const c = typeof p.color === "string" && p.color.startsWith("url")
          ? p.payload?.color
          : (p.color || p.payload?.color);
        return (
          <div key={i} style={{ display: "flex", alignItems: "center", gap: 8, color: "#f1f5f9", lineHeight: 1.6 }}>
            <i style={{ width: 8, height: 8, borderRadius: "50%", background: c, boxShadow: `0 0 6px ${c}`, display: "inline-block" }} />
            <span style={{ color: "#cbd5e1" }}>{p.name}</span>
            <strong style={{ marginLeft: "auto", paddingLeft: 12 }}>{p.value}</strong>
          </div>
        );
      })}
    </div>
  );
}

function Tarjeta({ titulo, sub, children, full }) {
  return (
    <div className={`ra-grafica-card-v2${full ? " full-width" : ""}`}>
      <p className="ra-grafica-titulo">{titulo}</p>
      {sub && <small className="ra-card-sub">{sub}</small>}
      {children}
    </div>
  );
}

function Vacio({ texto = "Aún no hay datos suficientes para esta gráfica." }) {
  return (
    <div style={{ height: ALTURA, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 6, color: "#8b94a5", fontSize: 12, textAlign: "center" }}>
      <FiInbox size={18} style={{ opacity: 0.6 }} />
      <span>{texto}</span>
    </div>
  );
}

/* Donut con el total al centro (texto superpuesto con HTML) */
function DonutCentro({ alto, valor, etiquetaCentro, children }) {
  return (
    <div style={{ position: "relative" }}>
      <ResponsiveContainer width="100%" height={alto}>
        {children}
      </ResponsiveContainer>
      <div style={{
        position: "absolute", inset: 0, display: "flex", flexDirection: "column",
        alignItems: "center", justifyContent: "center", pointerEvents: "none",
      }}>
        <span style={{ fontSize: 26, fontWeight: 700, color: "#f8fafc", lineHeight: 1 }}>{valor}</span>
        <span style={{ fontSize: 10, color: "#7c86a2", marginTop: 4 }}>{etiquetaCentro}</span>
      </div>
    </div>
  );
}

function DetailModal({ titulo, onClose, children }) {
  useEffect(() => {
    const onKey = (e) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="ra-modal-overlay" onClick={onClose}>
      <div className="ra-modal-content" style={{ maxWidth: 760 }} onClick={(e) => e.stopPropagation()}>
        <div className="ra-modal-header">
          <span>{titulo}</span>
          <button className="ra-modal-close" onClick={onClose} aria-label="Cerrar"><FiX size={16} /></button>
        </div>
        <div className="ra-modal-body">{children}</div>
      </div>
    </div>
  );
}

function serieDe(historial = [], selLoc, n = 30) {
  const base = selLoc?.isGlobal || !selLoc?.location_id
    ? historial
    : historial.filter((h) => h.location_id === selLoc.location_id);
  return base
    .map((h) => ({ h, ts: fechaServidor(h.timestamp)?.getTime() }))
    .filter((x) => x.ts != null)
    .sort((a, b) => a.ts - b.ts)
    .slice(-n)
    .map(({ h, ts }) => ({
      t: etiqueta(h.timestamp),
      full: completo(h.timestamp),
      ts,
      Q: h.Q_kW ?? 0,
      score: Number((h.score ?? 0).toFixed(1)),
      ASET: h.ASET_min ?? null,
      segura: h.evacuacion_segura,
    }));
}

const _muestras = {};
const MAX_MUESTRAS = 120;
let _avisoFaltantes = false;

export function registrarMuestra(d) {
  if (!d?.location_id || d.isGlobal) return;
  if (!_muestras[d.location_id]) _muestras[d.location_id] = [];
  const arr = _muestras[d.location_id];
  const ahora = Date.now();
  const ultimo = arr[arr.length - 1];
  if (ultimo && ahora - ultimo.ts < 1500) return;
  arr.push({
    ts: ahora,
    t: new Date(ahora).toTimeString().slice(0, 8),
    full: new Date(ahora).toLocaleString(),
    Q: d.modelo_fisico?.Q_kW ?? 0,
    score: Number((d.score ?? 0).toFixed(1)),
  });
  if (arr.length > MAX_MUESTRAS) arr.shift();
}

export function registrarMuestras(lista) {
  (Array.isArray(lista) ? lista : []).forEach(registrarMuestra);
}

function serieEnVivo(selLoc) {
  if (!selLoc?.location_id || selLoc.isGlobal) return [];
  return (_muestras[selLoc.location_id] || []).slice();
}

export function CurvaCrecimientoFire({ selLoc, historial }) {
  const data = useMemo(() => serieDe(historial, selLoc), [historial, selLoc]);
  return (
    <Tarjeta titulo="Curva de crecimiento del fuego" sub="Potencia térmica (kW) en el tiempo" full>
      {data.length < 2 ? <Vacio /> : (
        <ResponsiveContainer width="100%" height={ALTURA}>
          <ComposedChart data={data} margin={{ top: 8, right: 12, left: -10, bottom: 0 }}>
            <defs>{areaGrad("gradQ", "#f97316", 0.5)}</defs>
            {grid({ vertical: false })}
            <XAxis dataKey="t" {...AXIS} />
            <YAxis {...AXIS} unit=" kW" />
            <Tooltip content={<CustomTooltip />} cursor={CURSOR_LINE} />
            <ReferenceLine y={100} stroke="#ef4444" strokeDasharray="4 4" label={{ value: "Umbral 100 kW", fill: "#ef4444", fontSize: 10, position: "insideTopRight" }} />
            <Area type="monotone" dataKey="Q" name="Potencia (kW)" stroke="#f97316" strokeWidth={2.5} fill="url(#gradQ)" activeDot={DOT("#f97316")} />
          </ComposedChart>
        </ResponsiveContainer>
      )}
    </Tarjeta>
  );
}

export function VentanaEvacuacionBar({ selLoc, historial }) {
  const actual = selLoc?.evacuacion?.ASET_min;
  const data = useMemo(
    () => serieDe(historial, selLoc, 20).map((d) => ({ ...d, margen: d.ASET ?? 10, seguro: d.ASET == null && d.segura !== false, sinEstimar: d.ASET == null && d.segura === false })),
    [historial, selLoc]
  );
  const colorDe = (d) => (d.sinEstimar ? "#64748b" : d.seguro ? "#22c55e" : d.margen < 2 ? "#ef4444" : "#fbbf24");
  return (
    <Tarjeta
      titulo="Ventana de evacuación (ASET)"
      sub={actual != null
        ? `Margen actual: ${actual} min`
        : selLoc?.evacuacion?.evacuacion_segura === false
          ? "Hay fuego, pero aún no se puede estimar el tiempo a flashover"
          : "Sin riesgo de evacuación en este momento"}
    >
      {data.length === 0 ? <Vacio /> : (
        <ResponsiveContainer width="100%" height={ALTURA}>
          <BarChart data={data} margin={{ top: 8, right: 12, left: -10, bottom: 0 }}>
            {barGradients(["#64748b", "#22c55e", "#ef4444", "#fbbf24"])}
            {grid({ vertical: false })}
            <XAxis dataKey="t" {...AXIS} />
            <YAxis {...AXIS} unit=" min" domain={[0, 10]} />
            <Tooltip content={<CustomTooltip />} cursor={CURSOR_BAR} />
            <ReferenceLine y={2} stroke="#ef4444" strokeDasharray="4 4" label={{ value: "Mínimo 2 min", fill: "#ef4444", fontSize: 10, position: "insideTopRight" }} />
            <Bar dataKey="margen" name="Margen (min; 10 = seguro o sin estimar)" radius={[6, 6, 0, 0]} maxBarSize={22}>
              {data.map((d, i) => <Cell key={i} fill={fillDe(colorDe(d))} />)}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      )}
    </Tarjeta>
  );
}

const EXPERT_LABEL = {
  Vision: "Visión", Sensors: "Sensores", Temporal: "Temporal", Area: "Área",
  HRR: "HRR (térmico)", Phase: "Fase", Correlation: "Correlación",
};
const P_POR_NIVEL = { LOW: 0.1, MEDIUM: 0.4, HIGH: 0.65, CRITICAL: 0.9 };

function votosExpertos(selLoc) {
  return (selLoc?.experts || []).map((e) => {
    const exacto = typeof e.p_fire === "number";
    const p = exacto ? e.p_fire : (P_POR_NIVEL[e.level] ?? 0);
    return {
      experto: EXPERT_LABEL[e.name] || e.name,
      valor: Math.round(p * 100),
      color: NIVEL_COLOR[e.level] || NIVEL_COLOR.NORMAL,
      exacto,
    };
  });
}

export function CorrelacionMultimodal({ selLoc }) {
  const data = useMemo(() => votosExpertos(selLoc), [selLoc]);
  const aproximado = data.some((d) => !d.exacto);
  const altos = selLoc?.votos_altos;
  return (
    <Tarjeta
      titulo="Votos de los expertos"
      sub={`${altos != null ? `${altos} de ${data.length} expertos votan riesgo alto` : "Probabilidad de fuego según cada experto"}${aproximado ? " · valores aproximados por nivel" : ""}`}
    >
      {data.length === 0 ? <Vacio texto="Esta unidad aún no reporta votos de expertos." /> : (
        <ResponsiveContainer width="100%" height={Math.max(ALTURA, data.length * 34)}>
          <BarChart data={data} layout="vertical" margin={{ top: 4, right: 16, left: 20, bottom: 0 }}>
            {barGradients(data.map((d) => d.color), true)}
            {grid({ horizontal: false })}
            <XAxis type="number" domain={[0, 100]} unit="%" {...AXIS} />
            <YAxis type="category" dataKey="experto" width={100} {...AXIS} />
            <Tooltip content={<CustomTooltip />} cursor={CURSOR_BAR} />
            <Bar dataKey="valor" name="Prob. de fuego (%)" barSize={14} radius={[0, 6, 6, 0]} background={TRACK}>
              {data.map((d, i) => <Cell key={i} fill={fillDe(d.color, true)} />)}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      )}
    </Tarjeta>
  );
}

export function DerivadaVelocidad({ selLoc, historial }) {
  const data = useMemo(() => {
    const s = serieDe(historial, selLoc, 30);
    return s.slice(1).map((d, i) => {
      const min = Math.max((d.ts - s[i].ts) / 60000, 1 / 60);
      return { t: d.t, dQ: Number(((d.Q - s[i].Q) / min).toFixed(2)) };
    });
  }, [historial, selLoc]);
  return (
    <Tarjeta titulo="Velocidad de crecimiento" sub="Cambio de potencia por minuto (kW/min)">
      {data.length < 2 ? <Vacio /> : (
        <ResponsiveContainer width="100%" height={ALTURA}>
          <ComposedChart data={data} margin={{ top: 8, right: 12, left: -10, bottom: 0 }}>
            {grid({ vertical: false })}
            <XAxis dataKey="t" {...AXIS} />
            <YAxis {...AXIS} unit=" kW/m" />
            <Tooltip content={<CustomTooltip />} cursor={CURSOR_LINE} />
            <ReferenceLine y={0} stroke="#475569" />
            <Line type="monotone" dataKey="dQ" name="dQ/dt" stroke="#38bdf8" strokeWidth={2.5} dot={false} activeDot={DOT("#38bdf8")} />
          </ComposedChart>
        </ResponsiveContainer>
      )}
    </Tarjeta>
  );
}

export function DistribucionNiveles({ liveData = [] }) {
  const data = useMemo(() => {
    const conteo = {};
    liveData.forEach((d) => { const n = nivelDe(d); conteo[n] = (conteo[n] || 0) + 1; });
    return ["CRITICAL", "HIGH", "MEDIUM", "NORMAL", "SIN_DATOS"]
      .filter((n) => conteo[n])
      .map((n) => ({ nivel: n, name: NIVEL_LABEL[n], value: conteo[n], color: NIVEL_COLOR[n] }));
  }, [liveData]);
  const total = data.reduce((a, d) => a + d.value, 0);

  return (
    <Tarjeta titulo="Distribución de niveles" sub="Unidades por nivel de riesgo">
      {data.length === 0 ? <Vacio /> : (
        <DonutCentro alto={ALTURA} valor={total} etiquetaCentro="unidades">
          <PieChart>
            <Pie data={data} dataKey="value" nameKey="name" innerRadius={58} outerRadius={80} paddingAngle={4} cornerRadius={6} stroke="none">
              {data.map((d, i) => <Cell key={i} fill={d.color} />)}
            </Pie>
            <Tooltip content={<CustomTooltip />} />
          </PieChart>
        </DonutCentro>
      )}
      <div style={{ display: "flex", justifyContent: "center", gap: 14, flexWrap: "wrap", fontSize: 11, color: "#cbd5e1" }}>
        {data.map((d) => (
          <span key={d.nivel} style={{ display: "inline-flex", alignItems: "center", gap: 5 }}>
            <i style={{ width: 8, height: 8, borderRadius: "50%", background: d.color, display: "inline-block" }} />
            {d.name} ({d.value})
          </span>
        ))}
      </div>
    </Tarjeta>
  );
}

export function RankingUnidades({ liveData = [] }) {
  const data = useMemo(
    () =>
      liveData
        .filter((d) => !sinDatos(d))
        .map((d) => ({ unidad: d.location_id, score: Number((d.score || 0).toFixed(1)), color: NIVEL_COLOR[nivelDe(d)] }))
        .sort((a, b) => b.score - a.score)
        .slice(0, 8),
    [liveData]
  );
  return (
    <Tarjeta titulo="Ranking de unidades" sub="Las 8 con mayor score (solo unidades con señal)">
      {data.length === 0 ? <Vacio /> : (
        <ResponsiveContainer width="100%" height={ALTURA}>
          <BarChart data={data} layout="vertical" margin={{ top: 4, right: 16, left: 20, bottom: 0 }}>
            {barGradients(data.map((d) => d.color), true)}
            {grid({ horizontal: false })}
            <XAxis type="number" domain={[0, 100]} {...AXIS} />
            <YAxis type="category" dataKey="unidad" width={130} {...AXIS} />
            <Tooltip content={<CustomTooltip />} cursor={CURSOR_BAR} />
            <Bar dataKey="score" name="Score" barSize={14} radius={[0, 6, 6, 0]} background={TRACK}>
              {data.map((d, i) => <Cell key={i} fill={fillDe(d.color, true)} />)}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      )}
    </Tarjeta>
  );
}

export function LineaTiempoFases({ historial = [] }) {
  const data = useMemo(() => {
    const buckets = {};
    historial.forEach((h) => {
      const c = claveHora(h.timestamp);
      if (!c) return;
      const n = h.nivel === "LOW" || !h.nivel ? "NORMAL" : h.nivel;
      buckets[c.k] = buckets[c.k] || { k: c.k, t: c.t, CRITICAL: 0, HIGH: 0, MEDIUM: 0, NORMAL: 0 };
      buckets[c.k][n] = (buckets[c.k][n] || 0) + 1;
    });
    return Object.values(buckets).sort((a, b) => a.k.localeCompare(b.k)).slice(-24);
  }, [historial]);
  return (
    <Tarjeta titulo="Línea de tiempo de eventos" sub="Eventos por hora según nivel" full>
      {data.length === 0 ? <Vacio /> : (
        <ResponsiveContainer width="100%" height={ALTURA}>
          <BarChart data={data} margin={{ top: 8, right: 12, left: -10, bottom: 0 }} barCategoryGap="30%">
            {grid({ vertical: false })}
            <XAxis dataKey="t" {...AXIS} />
            <YAxis {...AXIS} allowDecimals={false} />
            <Tooltip content={<CustomTooltip />} cursor={CURSOR_BAR} />
            <Bar dataKey="NORMAL" name="Normal" stackId="a" fill={NIVEL_COLOR.NORMAL} maxBarSize={22} />
            <Bar dataKey="MEDIUM" name="Medio" stackId="a" fill={NIVEL_COLOR.MEDIUM} maxBarSize={22} />
            <Bar dataKey="HIGH" name="Alto" stackId="a" fill={NIVEL_COLOR.HIGH} maxBarSize={22} />
            <Bar dataKey="CRITICAL" name="Crítico" stackId="a" fill={NIVEL_COLOR.CRITICAL} maxBarSize={22} radius={[6, 6, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      )}
    </Tarjeta>
  );
}

export function HRRGlobalTrend({ historial = [] }) {
  const data = useMemo(() => {
    const buckets = {};
    historial.forEach((h) => {
      const c = claveHora(h.timestamp);
      if (!c) return;
      buckets[c.k] = buckets[c.k] || { k: c.k, t: c.t, suma: 0, n: 0, max: 0 };
      const q = h.Q_kW ?? 0;
      buckets[c.k].suma += q;
      buckets[c.k].n += 1;
      buckets[c.k].max = Math.max(buckets[c.k].max, q);
    });
    return Object.values(buckets)
      .sort((a, b) => a.k.localeCompare(b.k))
      .slice(-24)
      .map((b) => ({ t: b.t, promedio: Number((b.suma / b.n).toFixed(1)), maximo: Number(b.max.toFixed(1)) }));
  }, [historial]);
  return (
    <Tarjeta titulo="Potencia térmica del complejo" sub="Promedio y máximo por hora (kW)" full>
      {data.length < 2 ? <Vacio /> : (
        <ResponsiveContainer width="100%" height={ALTURA}>
          <ComposedChart data={data} margin={{ top: 8, right: 12, left: -10, bottom: 0 }}>
            <defs>{areaGrad("gHrr", "#a78bfa", 0.4)}</defs>
            {grid({ vertical: false })}
            <XAxis dataKey="t" {...AXIS} />
            <YAxis {...AXIS} unit=" kW" />
            <Tooltip content={<CustomTooltip />} cursor={CURSOR_LINE} />
            <Area type="monotone" dataKey="promedio" name="Promedio" stroke="#a78bfa" fill="url(#gHrr)" strokeWidth={2.5} activeDot={DOT("#a78bfa")} />
            <Line type="monotone" dataKey="maximo" name="Máximo" stroke="#ef4444" strokeWidth={2.5} dot={false} activeDot={DOT("#ef4444")} />
          </ComposedChart>
        </ResponsiveContainer>
      )}
    </Tarjeta>
  );
}

export function TendenciaHistorica({ historial, selLoc }) {
  const vivo = serieEnVivo(selLoc);
  const usaVivo = vivo.length >= 2;
  const data = usaVivo ? vivo : serieDe(historial, selLoc, 40);
  const maxQ = Math.max(0, ...data.map((d) => d.Q));
  const mostrarUmbral = maxQ >= 50;
  const topeQ = mostrarUmbral ? Math.max(110, Math.ceil(maxQ * 1.1)) : Math.max(1, Math.ceil(maxQ * 1.2));
  return (
    <Tarjeta
      titulo="Evolución del riesgo"
      sub={usaVivo
        ? "Lecturas en vivo: score (eje izquierdo) y potencia térmica en kW (eje derecho)"
        : "Historial: score (eje izquierdo) y potencia térmica en kW (eje derecho)"}
      full
    >
      {data.length < 2 ? <Vacio texto="Reuniendo lecturas en vivo… la gráfica aparece en unos segundos." /> : (
        <ResponsiveContainer width="100%" height={ALTURA}>
          <ComposedChart data={data} margin={{ top: 8, right: 12, left: -10, bottom: 0 }}>
            <defs>{areaGrad("gScore", "#a78bfa", 0.45)}</defs>
            {grid({ vertical: false })}
            <XAxis dataKey="t" minTickGap={30} {...AXIS} />
            <YAxis yAxisId="izq" {...AXIS} domain={[0, 100]} />
            <YAxis yAxisId="der" orientation="right" {...AXIS} domain={[0, topeQ]} />
            <Tooltip content={<CustomTooltip />} cursor={CURSOR_LINE} />
            {mostrarUmbral && <ReferenceLine yAxisId="der" y={100} stroke="#ef4444" strokeDasharray="4 4" />}
            <Area yAxisId="izq" type="monotone" dataKey="score" name="Score" stroke="#a78bfa" fill="url(#gScore)" strokeWidth={2.5} isAnimationActive={false} activeDot={DOT("#a78bfa")} />
            <Line yAxisId="der" type="monotone" dataKey="Q" name="Potencia (kW)" stroke="#f97316" strokeWidth={2.5} dot={false} isAnimationActive={false} activeDot={DOT("#f97316")} />
          </ComposedChart>
        </ResponsiveContainer>
      )}
    </Tarjeta>
  );
}

export function SaludSensores({ liveData = [] }) {
  const sinSenal = liveData.filter(sinDatos);
  const offline = sinSenal.length;
  const online = liveData.length - offline;
  const data = [
    { name: "Con señal", value: online, color: "#22c52a" },
    { name: "Sin señal", value: offline, color: "#fa2222" },
  ].filter((d) => d.value > 0);
  return (
    <Tarjeta titulo="Señal de las unidades" sub={`${online} de ${liveData.length} unidades con señal`}>
      {data.length === 0 ? <Vacio /> : (
        <>
          <DonutCentro alto={ALTURA - 40} valor={`${online}/${liveData.length}`} etiquetaCentro="con señal">
            <PieChart>
              <Pie data={data} dataKey="value" nameKey="name" innerRadius={52} outerRadius={72} paddingAngle={4} cornerRadius={6} stroke="none">
                {data.map((d, i) => <Cell key={i} fill={d.color} />)}
              </Pie>
              <Tooltip content={<CustomTooltip />} />
            </PieChart>
          </DonutCentro>
          {offline > 0 && (
            <p style={{ margin: "6px 0 0", fontSize: 11, color: "#fca5a5", textAlign: "center" }}>
              Sin señal: {sinSenal.map(nombreResidencia).join(", ")}
            </p>
          )}
        </>
      )}
    </Tarjeta>
  );
}

export function PatronHorario({ historial = [] }) {
  const data = useMemo(() => {
    const conteo = Array.from({ length: 24 }, (_, h) => ({ hora: `${h}h`, eventos: 0 }));
    historial.forEach((h) => {
      const hora = horaLima(h.timestamp);
      if (hora != null) conteo[hora].eventos += 1;
    });
    return conteo;
  }, [historial]);
  const hayDatos = data.some((d) => d.eventos > 0);
  return (
    <Tarjeta titulo="Patrón horario" sub="Eventos registrados por hora del día (hora de Lima)">
      {!hayDatos ? <Vacio /> : (
        <ResponsiveContainer width="100%" height={ALTURA}>
          <BarChart data={data} margin={{ top: 8, right: 12, left: -10, bottom: 0 }}>
            {barGradients(["#a78bfa"])}
            {grid({ vertical: false })}
            <XAxis dataKey="hora" {...AXIS} interval={2} />
            <YAxis {...AXIS} allowDecimals={false} />
            <Tooltip content={<CustomTooltip />} cursor={CURSOR_BAR} />
            <Bar dataKey="eventos" name="Eventos" fill={fillDe("#a78bfa")} radius={[6, 6, 0, 0]} maxBarSize={18} />
          </BarChart>
        </ResponsiveContainer>
      )}
    </Tarjeta>
  );
}

const Detalle = ({ children }) => (
  <small style={{ fontSize: 10, color: "#8b94a5", textAlign: "center", lineHeight: 1.3 }}>{children}</small>
);

function GaugeMini({ label, valor, pct, color = "#22c55e", detalle, onFocus }) {
  const radio = 26;
  const circ = 2 * Math.PI * radio;
  const offset = circ * (1 - Math.min(Math.max(pct || 0, 0), 1));
  return (
    <div className="ra-gauge-card" title={detalle}>
      {onFocus && <button className="ra-gauge-focus" onClick={onFocus} aria-label={`Ver detalle de ${label}`}><FiMaximize2 size={11} /></button>}
      <svg width="64" height="64" viewBox="0 0 64 64">
        <circle cx="32" cy="32" r={radio} fill="none" stroke="#2d334d" strokeWidth="6" />
        <circle cx="32" cy="32" r={radio} fill="none" stroke={color} strokeWidth="6" strokeLinecap="round"
          strokeDasharray={circ} strokeDashoffset={offset} transform="rotate(-90 32 32)"
          style={{ transition: "stroke-dashoffset 0.6s ease", filter: `drop-shadow(0 0 4px ${color}88)` }} />
        <text x="32" y="36" textAnchor="middle" fontSize="12" fontWeight="700" fill={color}>{valor}</text>
      </svg>
      <span className="ra-gauge-label">{label}</span>
      {detalle && <Detalle>{detalle}</Detalle>}
    </div>
  );
}

function BarsMini({ label, valores, valor, detalle, onFocus }) {
  const max = Math.max(1, ...valores);
  return (
    <div className="ra-gauge-card" title={detalle}>
      {onFocus && <button className="ra-gauge-focus" onClick={onFocus} aria-label={`Ver detalle de ${label}`}><FiMaximize2 size={11} /></button>}
      <svg width="64" height="64" viewBox="0 0 64 64">
        {valores.map((v, i) => {
          const h = (v / max) * 44;
          return <rect key={i} x={i * 8} y={54 - h} width="5" height={Math.max(h, 1)} rx="2" fill="#a78bfa" />;
        })}
      </svg>
      <span style={{ fontSize: 12, fontWeight: 700, color: "#a78bfa" }}>{valor}</span>
      <span className="ra-gauge-label">{label}</span>
      {detalle && <Detalle>{detalle}</Detalle>}
    </div>
  );
}

function DatoMini({ label, valor, detalle }) {
  return (
    <div className="ra-gauge-card" title={detalle}>
      <div style={{ height: 64, display: "flex", alignItems: "center", fontSize: 15, fontWeight: 700, color: "#f1f5f9" }}>{valor}</div>
      <span className="ra-gauge-label">{label}</span>
      {detalle && <Detalle>{detalle}</Detalle>}
    </div>
  );
}

export function KPIsGlobales({ liveData = [], historial = [] }) {
  const [modal, setModal] = useState(null);
  const total = liveData.length;
  const conDatos = liveData.filter((d) => !sinDatos(d));
  const conSenal = conDatos.length;
  const enAlerta = conDatos.filter((d) => d.nivel === "HIGH" || d.nivel === "CRITICAL").length;
  const scoreProm = conSenal ? conDatos.reduce((a, d) => a + (d.score || 0), 0) / conSenal : 0;
  const colorScore = conSenal === 0 ? "#64748b" : scoreProm >= 70 ? "#ef4444" : scoreProm >= 40 ? "#f97316" : "#22c55e";

  const porHora = useMemo(() => {
    const c = Array(24).fill(0);
    historial.forEach((h) => {
      const hora = horaLima(h.timestamp);
      if (hora != null) c[hora] += 1;
    });
    return c;
  }, [historial]);

  const hayEventos = porHora.some((v) => v > 0);
  const horaPico = porHora.indexOf(Math.max(...porHora));
  const bloques = Array.from({ length: 8 }, (_, i) => porHora.slice(i * 3, i * 3 + 3).reduce((a, b) => a + b, 0));

  return (
    <>
      <div className="ra-kpi-strip">
        <GaugeMini label="Unidades con señal" valor={`${conSenal}/${total}`} pct={total ? conSenal / total : 0}
          color={total ? colorFraccion(conSenal / total) : "#64748b"}
          detalle="Cámaras o sensor reportando ahora" onFocus={() => setModal("senal")} />
        <GaugeMini label="Unidades en alerta" valor={enAlerta} pct={total ? enAlerta / total : 0}
          color={enAlerta > 0 ? "#ef4444" : "#22c55e"} detalle="Nivel Alto o Crítico" />
        <GaugeMini label="Score promedio" valor={conSenal ? scoreProm.toFixed(0) : "—"} pct={scoreProm / 100}
          color={colorScore} detalle="Solo unidades con señal (0–100)" />
        <BarsMini label="Hora con más eventos" valores={bloques} valor={hayEventos ? `${horaPico}h` : "—"}
          detalle="Eventos por franja de 3 h" onFocus={() => setModal("horario")} />
      </div>

      {modal === "senal" && <DetailModal titulo="Señal de las unidades" onClose={() => setModal(null)}><SaludSensores liveData={liveData} /></DetailModal>}
      {modal === "horario" && <DetailModal titulo="Patrón horario" onClose={() => setModal(null)}><PatronHorario historial={historial} /></DetailModal>}
    </>
  );
}

export function KPIsUnidad({ selLoc }) {
  if (!selLoc || selLoc.isGlobal) return null;
  const camaras = selLoc.camaras || [];
  const camOn = camaras.filter((c) => c.activa).length;
  const fracCam = camaras.length ? camOn / camaras.length : 0;
  const espOn = !sensorOffline(selLoc);
  const s = selLoc.sensores || {};
  const temp = Number(s.temperatura) || 0;
  const colorTemp = !espOn ? "#64748b" : temp >= 60 ? "#ef4444" : temp >= 45 ? "#f97316" : "#22c55e";
  const v = (x) => (espOn && x != null ? Math.round(x) : "—");

  return (
    <div className="ra-kpi-strip">
      <GaugeMini label="Cámaras en línea" valor={`${camOn}/${camaras.length}`} pct={fracCam}
        color={camaras.length ? colorFraccion(fracCam) : "#64748b"}
        detalle={camaras.length ? "Cámaras de esta unidad" : "Sin cámaras registradas"} />
      <GaugeMini label="Sensor ESP32" valor={espOn ? "ON" : "OFF"} pct={espOn ? 1 : 0}
        color={espOn ? "#22c55e" : "#ef4444"} detalle={hace(selLoc.segundos_desde_ultimo_envio)} />
      <GaugeMini label="Temperatura" valor={espOn ? `${Math.round(temp)}°` : "—"} pct={espOn ? temp / 100 : 0}
        color={colorTemp} detalle="Ambiente, en °C (escala 0–100)" />
      <DatoMini label="Humo · Gas · CO" valor={`${v(s.humo)} · ${v(s.gas)} · ${v(s.co)}`}
        detalle="Lecturas crudas del ESP32" />
    </div>
  );
}

export function ResumenGlobal({ liveData, historial }) {
  return (
    <div className="ra-charts-sections">
      <KPIsGlobales liveData={liveData} historial={historial} />
      <LineaTiempoFases historial={historial} />
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14 }}>
        <DistribucionNiveles liveData={liveData} />
        <RankingUnidades liveData={liveData} />
      </div>
      <HRRGlobalTrend historial={historial} />
    </div>
  );
}

function ModeloFisicoCard({ selLoc }) {
  const mf = selLoc?.modelo_fisico;
  if (!mf) {
    return <Tarjeta titulo="Modelo físico" sub="Estimaciones derivadas de la geometría del fuego"><Vacio /></Tarjeta>;
  }
  const pct = Math.max(0, Math.min(100, mf.pct_flashover ?? 0));
  const colorPct = pct >= 80 ? "#ef4444" : pct >= 50 ? "#f97316" : "#22c55e";
  const filas = [
    ["Potencia estimada (Q)", `${mf.Q_kW ?? 0} kW`],
    ["Altura de llama", `${mf.H_llama_m ?? 0} m`],
    ["Ancho de base", mf.ancho_real_m != null ? `${(mf.ancho_real_m * 100).toFixed(0)} cm` : "—"],
    ["Tiempo a flashover", mf.t_flashover_min != null ? `${mf.t_flashover_min} min` : "Sin estimar"],
    ["Fase", selLoc?.fase || "—"],
  ];
  return (
    <Tarjeta titulo="Modelo físico" sub="Estimaciones derivadas de la geometría del fuego">
      <div style={{ marginBottom: 12 }}>
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11, color: "#cbd5e1", marginBottom: 4 }}>
          <span>Cercanía a flashover</span>
          <strong style={{ color: colorPct }}>{pct.toFixed(1)}%</strong>
        </div>
        <div style={{ height: 8, background: "#2d334d", borderRadius: 4, overflow: "hidden" }}>
          <div style={{ width: `${pct}%`, height: "100%", background: colorPct, borderRadius: 4, transition: "width 0.3s" }} />
        </div>
        <div style={{ fontSize: 10, color: "#8b94a5", marginTop: 3 }}>Umbral de referencia: {mf.Q_flashover_kW ?? 500} kW</div>
      </div>
      <dl style={{ margin: 0, display: "grid", gridTemplateColumns: "1fr auto", rowGap: 6, columnGap: 12, fontSize: 12 }}>
        {filas.map(([k, v]) => (
          <React.Fragment key={k}>
            <dt style={{ color: "#8b94a5" }}>{k}</dt>
            <dd style={{ margin: 0, color: "#f1f5f9", fontWeight: 600, textAlign: "right" }}>{v}</dd>
          </React.Fragment>
        ))}
      </dl>
      {mf.hrr_baja_confianza_geometrica && (
        <p style={{ margin: "12px 0 0", fontSize: 11, color: "#fbbf24" }}>
          ⚠ Baja confianza geométrica: el recuadro del fuego no encaja con una base circular a nivel de suelo.
        </p>
      )}
      <p style={{ margin: "8px 0 0", fontSize: 10, color: "#8b94a5" }}>
        Q es un estimado relativo, no una medición directa de potencia térmica.
      </p>
    </Tarjeta>
  );
}

function DesgloseRiesgo({ selLoc }) {
  const rb = selLoc?.risk_breakdown;
  const pesos = rb?.pesos;
  const partes = useMemo(() => {
    if (!rb || !pesos) return [];
    return [
      { clave: "Probabilidad", valor: rb.probabilidad ?? 0, peso: pesos.probabilidad ?? 0, color: "#a78bfa" },
      { clave: "Severidad", valor: rb.severidad ?? 0, peso: pesos.severidad ?? 0, color: "#f97316" },
      { clave: "Dinámica", valor: rb.dinamica ?? 0, peso: pesos.dinamica ?? 0, color: "#38bdf8" },
    ].map((p) => ({ ...p, aporte: Number((p.valor * p.peso).toFixed(1)) }));
  }, [rb, pesos]);

  const fila = useMemo(() => {
    const o = { name: "Score" };
    partes.forEach((p) => { o[p.clave] = p.aporte; });
    return [o];
  }, [partes]);

  return (
    <Tarjeta titulo="Cómo se calcula el score" sub="Aporte de cada componente al score final (0–100)">
      {partes.length === 0 ? <Vacio texto="Esta unidad aún no reporta el desglose del score." /> : (
        <>
          <ResponsiveContainer width="100%" height={70}>
            <BarChart data={fila} layout="vertical" margin={{ top: 4, right: 12, left: 0, bottom: 0 }}>
              <XAxis type="number" domain={[0, 100]} hide />
              <YAxis type="category" dataKey="name" hide />
              <Tooltip content={<CustomTooltip />} cursor={false} />
              {partes.map((p, i) => (
                <Bar
                  key={p.clave}
                  dataKey={p.clave}
                  stackId="s"
                  fill={p.color}
                  barSize={20}
                  radius={i === 0 ? [6, 0, 0, 6] : i === partes.length - 1 ? [0, 6, 6, 0] : 0}
                />
              ))}
            </BarChart>
          </ResponsiveContainer>
          <div style={{ display: "flex", flexDirection: "column", gap: 6, fontSize: 11, color: "#cbd5e1" }}>
            {partes.map((p) => (
              <div key={p.clave} style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <i style={{ width: 8, height: 8, borderRadius: "50%", background: p.color, display: "inline-block" }} />
                <span style={{ flex: 1 }}>{p.clave}</span>
                <span style={{ color: "#8b94a5" }}>{p.valor.toFixed(1)} × {Math.round(p.peso * 100)}%</span>
                <strong style={{ minWidth: 38, textAlign: "right", color: "#f1f5f9" }}>{p.aporte}</strong>
              </div>
            ))}
          </div>
        </>
      )}
    </Tarjeta>
  );
}

const FASES = [
  { id: "SIN_FUEGO", label: "Sin fuego" },
  { id: "IGNICION", label: "Ignición" },
  { id: "CRECIMIENTO", label: "Crecimiento" },
  { id: "ESTABLE", label: "Estable" },
  { id: "FLASHOVER", label: "Flashover" },
  { id: "DECAY", label: "Decaimiento" },
];

function ScoreMini({ score = 0, nivel, vacio = false }) {
  const val = vacio ? 0 : Math.max(0, Math.min(100, score));
  const color = vacio ? NIVEL_COLOR.SIN_DATOS : (NIVEL_COLOR[nivel] || NIVEL_COLOR.NORMAL);
  const r = 46;
  const circ = 2 * Math.PI * r;
  return (
    <div style={{ position: "relative", width: 124, height: 124, flexShrink: 0 }}>
      <style>{`
        @keyframes ra-anillo-giro { to { transform: rotate(360deg); } }
        .ra-anillo-giro { transform-origin: 62px 62px; animation: ra-anillo-giro 1.2s linear infinite; }
        @media (prefers-reduced-motion: reduce) { .ra-anillo-giro { animation-duration: 3s; } }
      `}</style>
      <svg width="124" height="124" viewBox="0 0 124 124" style={{ transform: "rotate(-90deg)" }}>
        <defs>
          <linearGradient id="gRingMini" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity="0.5" />
            <stop offset="100%" stopColor={color} stopOpacity="1" />
          </linearGradient>
        </defs>
        <circle cx="62" cy="62" r={r} fill="none" stroke="rgba(255,255,255,0.06)" strokeWidth="8" />
        {vacio ? (
          <g className="ra-anillo-giro">
            <circle cx="62" cy="62" r={r} fill="none" stroke={color} strokeWidth="8" strokeLinecap="round"
              strokeDasharray={`${circ * 0.22} ${circ}`} opacity="0.9" />
          </g>
        ) : (
          <circle cx="62" cy="62" r={r} fill="none" stroke="url(#gRingMini)" strokeWidth="8" strokeLinecap="round"
            strokeDasharray={circ} strokeDashoffset={circ * (1 - val / 100)}
            style={{ transition: "stroke-dashoffset 0.6s ease", filter: `drop-shadow(0 0 6px ${color}66)` }} />
        )}
      </svg>
      <div style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 2, textAlign: "center" }}>
        {vacio ? (
          <span style={{ fontSize: 11, fontWeight: 600, color, lineHeight: 1.3, padding: "0 14px" }}>
            Esperando datos
          </span>
        ) : (
          <>
            <span style={{ fontSize: 32, fontWeight: 700, lineHeight: 1, color: "#f8fafc" }}>{val.toFixed(0)}</span>
            <span style={{ fontSize: 11, fontWeight: 600, color }}>{NIVEL_LABEL[nivel] || "Sin datos"}</span>
          </>
        )}
      </div>
    </div>
  );
}

function ResumenUnidad({ selLoc }) {
  const vacio = sinDatos(selLoc);

  const fase = selLoc?.fase || "SIN_FUEGO";
  const idx = vacio ? -1 : Math.max(0, FASES.findIndex((f) => f.id === fase));

  const aset = vacio ? null : selLoc?.evacuacion?.ASET_min;
  const segura = selLoc?.evacuacion?.evacuacion_segura;
  const urgencia = vacio ? null : selLoc?.evacuacion?.urgencia;
  const pct = selLoc?.modelo_fisico?.pct_flashover ?? 0;

  const GRIS = "#64748b";
  const colorNivel = vacio ? GRIS : (NIVEL_COLOR[selLoc?.nivel] || NIVEL_COLOR.NORMAL);
  const colorAset = vacio || aset == null ? "#8b94a5" : aset < 2 ? "#ef4444" : "#22c55e";
  const textoUrg = !urgencia || urgencia === "NINGUNA" ? "—" : urgencia.startsWith("CR") ? "Crítica" : "Urgente";
  const colorUrg = textoUrg === "Crítica" ? "#ef4444" : textoUrg === "Urgente" ? "#f97316" : "#8b94a5";
  const colorPct = vacio ? GRIS : pct >= 80 ? "#ef4444" : pct >= 50 ? "#f97316" : "#22c55e";

  const datos = [
    { label: "ASET", valor: aset != null ? aset : "—", unidad: aset != null ? "min" : "", color: colorAset },
    { label: "Urgencia", valor: textoUrg, color: colorUrg },
    { label: "Evacuación segura", valor: vacio ? "—" : segura === false ? "No" : "Sí", color: vacio ? GRIS : segura === false ? "#ef4444" : "#22c55e" },
    { label: "Cercanía a flashover", valor: vacio ? "—" : pct.toFixed(0), unidad: vacio ? "" : "%", color: colorPct },
  ];

  return (
    <div style={{
      display: "flex", gap: 32, alignItems: "center", flexWrap: "wrap",
      padding: "24px 26px",
      borderRadius: 16,
      border: "1px solid rgba(255,255,255,0.06)",
      background: `radial-gradient(520px circle at 0% 0%, ${colorNivel}1f, transparent 65%), #151a2b`,
    }}>
      <ScoreMini score={selLoc?.score ?? 0} nivel={selLoc?.nivel} vacio={vacio} />

      <div style={{ flex: "1 1 420px", minWidth: 0 }}>
        <div style={{ fontSize: 12, color: "#7c86a2", fontWeight: 500 }}>Fase del incendio</div>
        <div style={{ display: "flex", alignItems: "baseline", gap: 12, margin: "4px 0 18px", flexWrap: "wrap" }}>
          <span style={{ fontSize: 24, fontWeight: 700, color: vacio ? "#64748b" : "#f8fafc", lineHeight: 1.1 }}>
            {vacio ? "Sin señal" : FASES[idx]?.label}
          </span>
          {vacio && <span style={{ fontSize: 12, color: GRIS }}>Sin cámaras ni sensores reportando</span>}
        </div>

        <div style={{ display: "grid", gridTemplateColumns: `repeat(${FASES.length}, 1fr)`, gap: 6, marginBottom: 24 }}>
          {FASES.map((f, i) => {
            const activa = i === idx;
            const pasada = i < idx;
            return (
              <div key={f.id} style={{ minWidth: 0 }}>
                <div style={{
                  height: 6, borderRadius: 99,
                  background: activa ? "#f97316" : pasada ? "linear-gradient(90deg, #6d5bd0, #8b7cf0)" : "rgba(255,255,255,0.07)",
                  boxShadow: activa ? "0 0 12px rgba(249,115,22,0.7)" : "none",
                  transition: "background 0.3s, box-shadow 0.3s",
                }} />
                <div style={{
                  marginTop: 8, fontSize: 11, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis",
                  color: activa ? "#fdba74" : pasada ? "#a5a8c9" : "#5d6584",
                  fontWeight: activa ? 600 : 500,
                }}>
                  {f.label}
                </div>
              </div>
            );
          })}
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(120px, 1fr))", gap: 0 }}>
          {datos.map((d, i) => (
            <div key={d.label} style={{
              minWidth: 0,
              padding: "2px 16px",
              paddingLeft: i === 0 ? 0 : 16,
              borderLeft: i === 0 ? "none" : "1px solid rgba(255,255,255,0.07)",
            }}>
              <div style={{ fontSize: 11, color: "#7c86a2", fontWeight: 500, whiteSpace: "nowrap" }}>{d.label}</div>
              <div style={{ marginTop: 6, color: d.color, lineHeight: 1 }}>
                <span style={{ fontSize: 28, fontWeight: 700 }}>{d.valor}</span>
                {d.unidad && <span style={{ fontSize: 12, fontWeight: 500, marginLeft: 3, opacity: 0.7 }}>{d.unidad}</span>}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function KPIStrip({ selLoc, historial = [] }) {
  const [verMas, setVerMas] = useState(false);
  const [, setTick] = useState(0);

  useEffect(() => {
    registrarMuestra(selLoc);
    setTick((t) => t + 1);
    if (selLoc && !selLoc.isGlobal && (!selLoc.experts || !selLoc.risk_breakdown) && !_avisoFaltantes) {
      _avisoFaltantes = true;
      console.warn("[Riesgo] /monitor/live no envía 'experts' y/o 'risk_breakdown': se ocultan las tarjetas de votos y desglose.");
    }
  }, [selLoc]);

  const hayExpertos = (selLoc?.experts?.length ?? 0) > 0;
  const hayDesglose = !!selLoc?.risk_breakdown;
  const vacio = sinDatos(selLoc);

  return (
    <>
      <ResumenUnidad selLoc={selLoc} />

      <div style={{ marginTop: 14 }}>
        <KPIsUnidad selLoc={selLoc} />
      </div>

      <div style={{ marginTop: 14 }}>
        <TendenciaHistorica historial={historial} selLoc={selLoc} />
      </div>

      {(hayExpertos || hayDesglose) && (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))", gap: 14, marginTop: 14 }}>
          {hayExpertos && <CorrelacionMultimodal selLoc={selLoc} />}
          {hayDesglose && <DesgloseRiesgo selLoc={selLoc} />}
        </div>
      )}

      <button className="ra-detail-toggle" onClick={() => setVerMas((v) => !v)}>
        {verMas ? <FiChevronUp size={14} /> : <FiChevronDown size={14} />}
        {verMas ? "Ocultar análisis detallado" : "Ver análisis detallado: modelo físico, evacuación y velocidad"}
      </button>

      {verMas && (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))", gap: 14, marginTop: 14 }}>
          {vacio
            ? <Tarjeta titulo="Modelo físico" sub="Estimaciones derivadas de la geometría del fuego"><Vacio texto="Sin señal de cámaras ni sensores, no hay estimaciones." /></Tarjeta>
            : <ModeloFisicoCard selLoc={selLoc} />}
          <VentanaEvacuacionBar selLoc={selLoc} historial={historial} />
          <DerivadaVelocidad selLoc={selLoc} historial={historial} />
        </div>
      )}
    </>
  );
}


