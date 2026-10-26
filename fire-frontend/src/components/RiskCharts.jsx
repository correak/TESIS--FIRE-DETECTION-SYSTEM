import React, { useState, useEffect, useMemo } from "react";
import {
  PieChart, Pie, Cell, ResponsiveContainer, Tooltip,
  ComposedChart, Area, Line, XAxis, YAxis, CartesianGrid, ReferenceLine,
  BarChart, Bar,
} from "recharts";
import { FiMaximize2, FiX, FiInbox, FiChevronDown, FiChevronUp } from "react-icons/fi";

/* ════════════════════════════════════════════════════════════════
   Constantes y utilidades
   ════════════════════════════════════════════════════════════════ */
const NIVEL_COLOR = { CRITICAL: "#ef4444", HIGH: "#f97316", MEDIUM: "#fbbf24", LOW: "#22c55e", NORMAL: "#22c55e" };
const NIVEL_LABEL = { CRITICAL: "Crítico", HIGH: "Alto", MEDIUM: "Medio", LOW: "Normal", NORMAL: "Normal" };

const AXIS = { stroke: "#475569", tick: { fill: "#8b94a5", fontSize: 10 } };
const GRID = "rgba(255,255,255,0.06)";
const ALTURA = 220;

const etiqueta = (ts) => (ts ? ts.slice(11, 19) : "");

function CustomTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  return (
    <div style={{ background: "#14161f", border: "1px solid #2b2e38", borderRadius: 4, padding: "8px 10px", fontSize: 11 }}>
      {(payload[0]?.payload?.full ?? label) != null && (
        <p style={{ margin: "0 0 4px", color: "#cbd5e1", fontWeight: 600 }}>{payload[0]?.payload?.full ?? label}</p>
      )}
      {payload.map((p, i) => (
        <div key={i} style={{ display: "flex", gap: 6, color: "#f1f5f9" }}>
          <span style={{ color: p.color || p.payload?.color }}>{p.name}:</span>
          <strong>{p.value}</strong>
        </div>
      ))}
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

// Serie ordenada por tiempo, de la unidad seleccionada (o de todas si es global)
function serieDe(historial = [], selLoc, n = 30) {
  const base = selLoc?.isGlobal || !selLoc?.location_id
    ? historial
    : historial.filter((h) => h.location_id === selLoc.location_id);
  return base
    .filter((h) => h.timestamp)
    .slice()
    .sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp))
    .slice(-n)
    .map((h) => ({
      t: etiqueta(h.timestamp),
      full: h.timestamp.replace("T", " ").slice(0, 19),
      ts: new Date(h.timestamp).getTime(),
      Q: h.Q_kW ?? 0,
      score: Number((h.score ?? 0).toFixed(1)),
      ASET: h.ASET_min ?? null,
      segura: h.evacuacion_segura,
    }));
}

/* ════════════════════════════════════════════════════════════════
   GRÁFICAS POR UNIDAD
   ════════════════════════════════════════════════════════════════ */
/* ── Lecturas en vivo: se acumulan en memoria cada vez que llega un dato nuevo ──
   El historial de la base solo guarda incidentes, así que una unidad en estado
   normal casi nunca tiene 2 puntos y la gráfica salía vacía. */
const _muestras = {};
const MAX_MUESTRAS = 120; // ~8 min a 4 s por lectura
let _avisoFaltantes = false;

export function registrarMuestra(d) {
  if (!d?.location_id || d.isGlobal) return;
  if (!_muestras[d.location_id]) _muestras[d.location_id] = [];
  const arr = _muestras[d.location_id];
  const ahora = Date.now();
  const ultimo = arr[arr.length - 1];
  if (ultimo && ahora - ultimo.ts < 1500) return; // evita duplicados
  arr.push({
    ts: ahora,
    t: new Date(ahora).toTimeString().slice(0, 8),
    full: new Date(ahora).toLocaleString(),
    Q: d.modelo_fisico?.Q_kW ?? 0,
    score: Number((d.score ?? 0).toFixed(1)),
  });
  if (arr.length > MAX_MUESTRAS) arr.shift();
}

// Opcional: llamarla desde fetchAll() para acumular también fuera de esta pestaña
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
            <defs>
              <linearGradient id="gradQ" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#f97316" stopOpacity={0.5} />
                <stop offset="100%" stopColor="#f97316" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid stroke={GRID} vertical={false} />
            <XAxis dataKey="t" {...AXIS} />
            <YAxis {...AXIS} unit=" kW" />
            <Tooltip content={<CustomTooltip />} />
            <ReferenceLine y={100} stroke="#ef4444" strokeDasharray="4 4" label={{ value: "Umbral 100 kW", fill: "#ef4444", fontSize: 10, position: "insideTopRight" }} />
            <Area type="monotone" dataKey="Q" name="Potencia (kW)" stroke="#f97316" strokeWidth={2} fill="url(#gradQ)" />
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
            <CartesianGrid stroke={GRID} vertical={false} />
            <XAxis dataKey="t" {...AXIS} />
            <YAxis {...AXIS} unit=" min" domain={[0, 10]} />
            <Tooltip content={<CustomTooltip />} />
            <ReferenceLine y={2} stroke="#ef4444" strokeDasharray="4 4" label={{ value: "Mínimo 2 min", fill: "#ef4444", fontSize: 10, position: "insideTopRight" }} />
            <Bar dataKey="margen" name="Margen (min; 10 = seguro o sin estimar)" radius={[2, 2, 0, 0]}>
              {data.map((d, i) => (
                <Cell key={i} fill={d.sinEstimar ? "#64748b" : d.seguro ? "#22c55e" : d.margen < 2 ? "#ef4444" : "#fbbf24"} />
              ))}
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
// Si el backend aún no manda p_fire, se aproxima desde el nivel del experto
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
            <CartesianGrid stroke={GRID} horizontal={false} />
            <XAxis type="number" domain={[0, 100]} unit="%" {...AXIS} />
            <YAxis type="category" dataKey="experto" width={100} {...AXIS} />
            <Tooltip content={<CustomTooltip />} />
            <Bar dataKey="valor" name="Prob. de fuego (%)" radius={[0, 2, 2, 0]}>
              {data.map((d, i) => <Cell key={i} fill={d.color} />)}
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
  const vel = selLoc?.factores?.velocidad;
  return (
    <Tarjeta
      titulo="Velocidad de crecimiento"
      sub={vel != null ? `Crecimiento actual: ${Number(vel).toFixed(1)} kW por muestra` : "Cambio de potencia por minuto (kW/min)"}
    >
      {data.length < 2 ? <Vacio /> : (
        <ResponsiveContainer width="100%" height={ALTURA}>
          <ComposedChart data={data} margin={{ top: 8, right: 12, left: -10, bottom: 0 }}>
            <CartesianGrid stroke={GRID} vertical={false} />
            <XAxis dataKey="t" {...AXIS} />
            <YAxis {...AXIS} unit=" kW/m" />
            <Tooltip content={<CustomTooltip />} />
            <ReferenceLine y={0} stroke="#475569" />
            <Line type="monotone" dataKey="dQ" name="dQ/dt" stroke="#38bdf8" strokeWidth={2} dot={false} />
          </ComposedChart>
        </ResponsiveContainer>
      )}
    </Tarjeta>
  );
}

/* ════════════════════════════════════════════════════════════════
   GRÁFICAS GLOBALES
   ════════════════════════════════════════════════════════════════ */
export function DistribucionNiveles({ liveData = [] }) {
  const data = useMemo(() => {
    const conteo = {};
    liveData.forEach((d) => {
      const n = d.nivel === "LOW" || !d.nivel ? "NORMAL" : d.nivel;
      conteo[n] = (conteo[n] || 0) + 1;
    });
    return Object.entries(conteo).map(([n, v]) => ({ nivel: n, name: NIVEL_LABEL[n] || n, value: v, color: NIVEL_COLOR[n] }));
  }, [liveData]);
  return (
    <Tarjeta titulo="Distribución de niveles" sub="Unidades por nivel de riesgo">
      {data.length === 0 ? <Vacio /> : (
        <ResponsiveContainer width="100%" height={ALTURA}>
          <PieChart>
            <Pie data={data} dataKey="value" nameKey="name" innerRadius={50} outerRadius={80} paddingAngle={2} stroke="none">
              {data.map((d, i) => <Cell key={i} fill={d.color} />)}
            </Pie>
            <Tooltip content={<CustomTooltip />} />
          </PieChart>
        </ResponsiveContainer>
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
        .map((d) => ({ unidad: d.location_id, score: Number((d.score || 0).toFixed(1)), color: NIVEL_COLOR[d.nivel] || NIVEL_COLOR.NORMAL }))
        .sort((a, b) => b.score - a.score)
        .slice(0, 8),
    [liveData]
  );
  return (
    <Tarjeta titulo="Ranking de unidades" sub="Las 8 con mayor score de riesgo">
      {data.length === 0 ? <Vacio /> : (
        <ResponsiveContainer width="100%" height={ALTURA}>
          <BarChart data={data} layout="vertical" margin={{ top: 4, right: 16, left: 20, bottom: 0 }}>
            <CartesianGrid stroke={GRID} horizontal={false} />
            <XAxis type="number" domain={[0, 100]} {...AXIS} />
            <YAxis type="category" dataKey="unidad" width={80} {...AXIS} />
            <Tooltip content={<CustomTooltip />} />
            <Bar dataKey="score" name="Score" radius={[0, 2, 2, 0]}>
              {data.map((d, i) => <Cell key={i} fill={d.color} />)}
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
      if (!h.timestamp) return;
      const k = h.timestamp.slice(0, 13); // por hora
      const n = h.nivel === "LOW" || !h.nivel ? "NORMAL" : h.nivel;
      buckets[k] = buckets[k] || { k, t: `${k.slice(5, 10)} ${k.slice(11, 13)}h`, CRITICAL: 0, HIGH: 0, MEDIUM: 0, NORMAL: 0 };
      buckets[k][n] = (buckets[k][n] || 0) + 1;
    });
    return Object.values(buckets).sort((a, b) => a.k.localeCompare(b.k)).slice(-24);
  }, [historial]);
  return (
    <Tarjeta titulo="Línea de tiempo de eventos" sub="Eventos por hora según nivel" full>
      {data.length === 0 ? <Vacio /> : (
        <ResponsiveContainer width="100%" height={ALTURA}>
          <BarChart data={data} margin={{ top: 8, right: 12, left: -10, bottom: 0 }}>
            <CartesianGrid stroke={GRID} vertical={false} />
            <XAxis dataKey="t" {...AXIS} />
            <YAxis {...AXIS} allowDecimals={false} />
            <Tooltip content={<CustomTooltip />} />
            <Bar dataKey="NORMAL" name="Normal" stackId="a" fill={NIVEL_COLOR.NORMAL} />
            <Bar dataKey="MEDIUM" name="Medio" stackId="a" fill={NIVEL_COLOR.MEDIUM} />
            <Bar dataKey="HIGH" name="Alto" stackId="a" fill={NIVEL_COLOR.HIGH} />
            <Bar dataKey="CRITICAL" name="Crítico" stackId="a" fill={NIVEL_COLOR.CRITICAL} />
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
      if (!h.timestamp) return;
      const k = h.timestamp.slice(0, 13);
      buckets[k] = buckets[k] || { k, t: `${k.slice(5, 10)} ${k.slice(11, 13)}h`, suma: 0, n: 0, max: 0 };
      const q = h.Q_kW ?? 0;
      buckets[k].suma += q; buckets[k].n += 1; buckets[k].max = Math.max(buckets[k].max, q);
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
            <CartesianGrid stroke={GRID} vertical={false} />
            <XAxis dataKey="t" {...AXIS} />
            <YAxis {...AXIS} unit=" kW" />
            <Tooltip content={<CustomTooltip />} />
            <Area type="monotone" dataKey="promedio" name="Promedio" stroke="#a78bfa" fill="#a78bfa33" strokeWidth={2} />
            <Line type="monotone" dataKey="maximo" name="Máximo" stroke="#ef4444" strokeWidth={2} dot={false} />
          </ComposedChart>
        </ResponsiveContainer>
      )}
    </Tarjeta>
  );
}

/* ════════════════════════════════════════════════════════════════
   TENDENCIAS
   ════════════════════════════════════════════════════════════════ */
export function TendenciaHistorica({ historial, selLoc }) {
  const vivo = serieEnVivo(selLoc);
  const usaVivo = vivo.length >= 2;
  const data = usaVivo ? vivo : serieDe(historial, selLoc, 40);
  // El eje de potencia se ajusta a los datos; el umbral de 100 kW solo se dibuja si es relevante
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
            <CartesianGrid stroke={GRID} vertical={false} />
            <XAxis dataKey="t" minTickGap={30} {...AXIS} />
            <YAxis yAxisId="izq" {...AXIS} domain={[0, 100]} />
            <YAxis yAxisId="der" orientation="right" {...AXIS} domain={[0, topeQ]} />
            <Tooltip content={<CustomTooltip />} />
            {mostrarUmbral && <ReferenceLine yAxisId="der" y={100} stroke="#ef4444" strokeDasharray="4 4" />}
            <Area yAxisId="izq" type="monotone" dataKey="score" name="Score" stroke="#a78bfa" fill="#a78bfa33" strokeWidth={2} isAnimationActive={false} />
            <Line yAxisId="der" type="monotone" dataKey="Q" name="Potencia (kW)" stroke="#f97316" strokeWidth={2} dot={false} isAnimationActive={false} />
          </ComposedChart>
        </ResponsiveContainer>
      )}
    </Tarjeta>
  );
}

export function SaludSensores({ liveData = [] }) {
  const online = liveData.filter((d) => d.ultima_conexion != null).length;
  const offline = liveData.length - online;
  const data = [
    { name: "En línea", value: online, color: "#22c55e" },
    { name: "Offline", value: offline, color: "#ef4444" },
  ].filter((d) => d.value > 0);
  return (
    <Tarjeta titulo="Salud de sensores" sub={`${online} de ${liveData.length} unidades en línea`}>
      {data.length === 0 ? <Vacio /> : (
        <>
          <ResponsiveContainer width="100%" height={ALTURA - 40}>
            <PieChart>
              <Pie data={data} dataKey="value" nameKey="name" innerRadius={45} outerRadius={70} paddingAngle={2} stroke="none">
                {data.map((d, i) => <Cell key={i} fill={d.color} />)}
              </Pie>
              <Tooltip content={<CustomTooltip />} />
            </PieChart>
          </ResponsiveContainer>
          {offline > 0 && (
            <p style={{ margin: "6px 0 0", fontSize: 11, color: "#fca5a5", textAlign: "center" }}>
              Offline: {liveData.filter((d) => d.ultima_conexion == null).map((d) => d.location_id).join(", ")}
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
      const hora = h.timestamp ? new Date(h.timestamp).getHours() : null;
      if (hora != null && !isNaN(hora)) conteo[hora].eventos += 1;
    });
    return conteo;
  }, [historial]);
  const hayDatos = data.some((d) => d.eventos > 0);
  return (
    <Tarjeta titulo="Patrón horario" sub="Eventos registrados por hora del día">
      {!hayDatos ? <Vacio /> : (
        <ResponsiveContainer width="100%" height={ALTURA}>
          <BarChart data={data} margin={{ top: 8, right: 12, left: -10, bottom: 0 }}>
            <CartesianGrid stroke={GRID} vertical={false} />
            <XAxis dataKey="hora" {...AXIS} interval={2} />
            <YAxis {...AXIS} allowDecimals={false} />
            <Tooltip content={<CustomTooltip />} />
            <Bar dataKey="eventos" name="Eventos" fill="#a78bfa" radius={[2, 2, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      )}
    </Tarjeta>
  );
}

/* ════════════════════════════════════════════════════════════════
   Tarjetas pequeñas y modal
   ════════════════════════════════════════════════════════════════ */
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

function GaugeMini({ label, valor, pct, alerta, onFocus }) {
  const radio = 26; const circunferencia = 2 * Math.PI * radio;
  const offset = circunferencia * (1 - Math.min(Math.max(pct, 0), 1));
  const color = alerta ? "#ef4444" : "#22c55e";
  return (
    <div className="ra-gauge-card">
      <button className="ra-gauge-focus" onClick={onFocus} aria-label={`Ver detalle de ${label}`}><FiMaximize2 size={11} /></button>
      <svg width="64" height="64" viewBox="0 0 64 64">
        <circle cx="32" cy="32" r={radio} fill="none" stroke="#2d334d" strokeWidth="6" />
        <circle cx="32" cy="32" r={radio} fill="none" stroke={color} strokeWidth="6" strokeLinecap="round" strokeDasharray={circunferencia} strokeDashoffset={offset} transform="rotate(-90 32 32)" />
        <text x="32" y="36" textAnchor="middle" fontSize="12" fontWeight="600" fill={alerta ? color : "#f1f5f9"}>{valor}</text>
      </svg>
      <span className="ra-gauge-label">{label}</span>
    </div>
  );
}

function SparkMini({ label, points, alerta, valor, onFocus }) {
  const color = alerta ? "#ef4444" : "#22c55e";
  return (
    <div className="ra-gauge-card">
      <button className="ra-gauge-focus" onClick={onFocus} aria-label={`Ver detalle de ${label}`}><FiMaximize2 size={11} /></button>
      <svg width="64" height="40" viewBox="0 0 64 40">
        <polyline points={points} fill="none" stroke={color} strokeWidth="2.5" />
      </svg>
      {valor && <span style={{ fontSize: 11, fontWeight: 700, color, marginTop: 2 }}>{valor}</span>}
      <span className="ra-gauge-label">{label}</span>
    </div>
  );
}

function BarsMini({ label, valores, maxValor, valor, onFocus }) {
  return (
    <div className="ra-gauge-card ra-gauge-wide">
      <button className="ra-gauge-focus" onClick={onFocus} aria-label={`Ver detalle de ${label}`}><FiMaximize2 size={11} /></button>
      <svg width="64" height="40" viewBox="0 0 64 40">
        {valores.map((v, i) => {
          const h = maxValor > 0 ? (v / maxValor) * 32 : 1;
          return <rect key={i} x={i * 8} y={36 - h} width="5" height={Math.max(h, 1)} fill="#6b7383" />;
        })}
      </svg>
      {valor && <span style={{ fontSize: 11, fontWeight: 700, color: "#a78bfa", marginTop: 2 }}>{valor}</span>}
      <span className="ra-gauge-label">{label}</span>
    </div>
  );
}

/* ════════════════════════════════════════════════════════════════
   Secciones que usa la página
   ════════════════════════════════════════════════════════════════ */
export function ResumenGlobal({ liveData, historial }) {
  return (
    <div className="ra-charts-sections">
      <TendenciasMiniStrip historial={historial} liveData={liveData} selLoc={{ isGlobal: true }} />
      <LineaTiempoFases historial={historial} />
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14 }}>
        <DistribucionNiveles liveData={liveData} />
        <RankingUnidades liveData={liveData} />
      </div>
      <HRRGlobalTrend historial={historial} />
    </div>
  );
}

/* ── Modelo físico: Q, llama, ancho, tiempo a flashover ── */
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
          <div style={{ width: `${pct}%`, height: "100%", background: colorPct, transition: "width 0.3s" }} />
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

/* ── Desglose del score: probabilidad / severidad / dinámica ── */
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
              <Tooltip content={<CustomTooltip />} />
              {partes.map((p) => <Bar key={p.clave} dataKey={p.clave} stackId="s" fill={p.color} />)}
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

/* ── Barra de resumen: score + fase del incendio + datos clave ── */
const FASES = [
  { id: "SIN_FUEGO", label: "Sin fuego" },
  { id: "IGNICION", label: "Ignición" },
  { id: "CRECIMIENTO", label: "Crecimiento" },
  { id: "ESTABLE", label: "Estable" },
  { id: "FLASHOVER", label: "Flashover" },
  { id: "DECAY", label: "Decaimiento" },
];

function ScoreMini({ score = 0, nivel }) {
  const val = Math.max(0, Math.min(100, score));
  const color = NIVEL_COLOR[nivel] || NIVEL_COLOR.NORMAL;
  const r = 42;
  const arco = Math.PI * r;
  const d = "M 13 55 A 42 42 0 0 1 97 55";
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 6, flexShrink: 0 }}>
      <svg width="110" height="66" viewBox="0 0 110 66">
        <path d={d} fill="none" stroke="#2d334d" strokeWidth="9" strokeLinecap="round" />
        <path d={d} fill="none" stroke={color} strokeWidth="9" strokeLinecap="round"
          strokeDasharray={arco} strokeDashoffset={arco * (1 - val / 100)} style={{ transition: "stroke-dashoffset 0.4s" }} />
        <text x="55" y="52" textAnchor="middle" fontSize="22" fontWeight="700" fill={color}>{val.toFixed(0)}</text>
      </svg>
      <span style={{ fontSize: 10, fontWeight: 700, padding: "2px 10px", borderRadius: 99, background: `${color}22`, color, border: `1px solid ${color}66` }}>
        {NIVEL_LABEL[nivel] || "Sin datos"}
      </span>
    </div>
  );
}

function TarjetaDato({ label, valor, color }) {
  return (
    <div style={{ background: "#0d0f1a", border: "1px solid rgba(255,255,255,0.05)", borderRadius: 4, padding: "10px 14px", minWidth: 0 }}>
      <div style={{ fontSize: 10, color: "#8b94a5", textTransform: "uppercase", letterSpacing: "0.05em" }}>{label}</div>
      <div style={{ fontSize: 18, fontWeight: 700, marginTop: 4, color: color || "#f1f5f9" }}>{valor}</div>
    </div>
  );
}

function ResumenUnidad({ selLoc }) {
  const fase = selLoc?.fase || "SIN_FUEGO";
  const idx = Math.max(0, FASES.findIndex((f) => f.id === fase));
  const n = FASES.length;

  const aset = selLoc?.evacuacion?.ASET_min;
  const segura = selLoc?.evacuacion?.evacuacion_segura;
  const urgencia = selLoc?.evacuacion?.urgencia;
  const pct = selLoc?.modelo_fisico?.pct_flashover ?? 0;

  const colorAset = aset == null ? "#8b94a5" : aset < 2 ? "#ef4444" : "#22c55e";
  const textoUrg = !urgencia || urgencia === "NINGUNA" ? "—" : urgencia.startsWith("CR") ? "Crítica" : "Urgente";
  const colorUrg = textoUrg === "Crítica" ? "#ef4444" : textoUrg === "Urgente" ? "#f97316" : "#8b94a5";
  const colorPct = pct >= 80 ? "#ef4444" : pct >= 50 ? "#f97316" : "#22c55e";

  const margenPista = `${50 / n}%`;

  return (
    <div style={{ display: "flex", gap: 24, alignItems: "center", flexWrap: "wrap", background: "#1a1929", border: "1px solid rgba(255,255,255,0.05)", padding: "16px 18px" }}>
      <ScoreMini score={selLoc?.score ?? 0} nivel={selLoc?.nivel} />

      <div style={{ flex: "1 1 420px", minWidth: 0 }}>
        <div style={{ fontSize: 11, fontWeight: 600, color: "#cbd5e1", marginBottom: 12 }}>Fase del incendio</div>

        <div style={{ position: "relative", display: "grid", gridTemplateColumns: `repeat(${n}, 1fr)`, marginBottom: 14 }}>
          <div style={{ position: "absolute", top: 6, left: margenPista, right: margenPista, height: 2, background: "#2d334d" }} />
          <div style={{ position: "absolute", top: 6, left: margenPista, width: `${(idx / (n - 1)) * (100 - 100 / n)}%`, height: 2, background: "#6d5bd0", transition: "width 0.3s" }} />
          {FASES.map((f, i) => {
            const activa = i === idx;
            const pasada = i < idx;
            return (
              <div key={f.id} style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 8, position: "relative", zIndex: 1, minWidth: 0 }}>
                <div style={{ height: 14, display: "flex", alignItems: "center" }}>
                  <i style={{
                    display: "block", borderRadius: "50%",
                    width: activa ? 14 : 9, height: activa ? 14 : 9,
                    background: activa ? "#f97316" : pasada ? "#6d5bd0" : "#2d334d",
                    boxShadow: activa ? "0 0 8px #f97316" : "none",
                  }} />
                </div>
                <span style={{ fontSize: 10, textAlign: "center", maxWidth: "100%", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", color: activa ? "#f97316" : "#8b94a5", fontWeight: activa ? 700 : 500 }}>
                  {f.label}
                </span>
              </div>
            );
          })}
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(120px, 1fr))", gap: 10 }}>
          <TarjetaDato label="ASET" valor={aset != null ? `${aset} min` : "—"} color={colorAset} />
          <TarjetaDato label="Urgencia" valor={textoUrg} color={colorUrg} />
          <TarjetaDato label="Evacuación segura" valor={segura === false ? "No" : "Sí"} color={segura === false ? "#ef4444" : "#22c55e"} />
          <TarjetaDato label="Cercanía a flashover" valor={`${pct.toFixed(0)}%`} color={colorPct} />
        </div>
      </div>
    </div>
  );
}

/* ── Vista por unidad: lo esencial a la vista, el resto plegado ── */
export function KPIStrip({ selLoc, historial = [], liveData = [] }) {
  const [verMas, setVerMas] = useState(false);
  const [, setTick] = useState(0);

  // Cada lectura nueva de la unidad entra al buffer y fuerza el redibujado de la gráfica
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

  return (
    <>
      <ResumenUnidad selLoc={selLoc} />

      <div style={{ marginTop: 14 }}>
        <TendenciaHistorica historial={historial} selLoc={selLoc} />
      </div>

      {(hayExpertos || hayDesglose) && (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))", gap: 14, marginTop: 14 }}>
          {hayExpertos && <CorrelacionMultimodal selLoc={selLoc} />}
          {hayDesglose && <DesgloseRiesgo selLoc={selLoc} />}
        </div>
      )}

      <div style={{ marginTop: 14 }}>
        <TendenciasMiniStrip historial={historial} liveData={liveData} />
      </div>

      <button className="ra-detail-toggle" onClick={() => setVerMas((v) => !v)}>
        {verMas ? <FiChevronUp size={14} /> : <FiChevronDown size={14} />}
        {verMas ? "Ocultar análisis detallado" : "Ver análisis detallado: modelo físico, evacuación y velocidad"}
      </button>

      {verMas && (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))", gap: 14, marginTop: 14 }}>
          <ModeloFisicoCard selLoc={selLoc} />
          <VentanaEvacuacionBar selLoc={selLoc} historial={historial} />
          <DerivadaVelocidad selLoc={selLoc} historial={historial} />
        </div>
      )}
    </>
  );
}

export function TendenciasMiniStrip({ historial = [], liveData = [] }) {
  const [modalAbierto, setModalAbierto] = useState(null);
  const online = liveData.filter((d) => d.ultima_conexion != null).length;
  const pctOnline = liveData.length ? Math.round((online / liveData.length) * 100) : 0;

  const dataHoras = useMemo(() => {
    const conteo = Array.from({ length: 24 }, () => 0);
    historial.forEach((h) => {
      const hora = h.timestamp ? new Date(h.timestamp).getHours() : null;
      if (hora != null && !isNaN(hora)) conteo[hora] += 1;
    });
    return conteo;
  }, [historial]);
  const maxEventos = Math.max(1, ...dataHoras);
  const barrasHoras = dataHoras.filter((_, i) => i % 3 === 0);
  const horaPico = dataHoras.reduce((max, v, i) => (v > dataHoras[max] ? i : max), 0);
  const valorPatron = dataHoras.some((v) => v > 0) ? `Pico ${horaPico}h` : "—";

  const cerrar = () => setModalAbierto(null);

  return (
    <>
      <div className="ra-kpi-strip">
        <GaugeMini label="Sensores online" valor={`${pctOnline}%`} pct={pctOnline / 100} alerta={pctOnline <= 90} onFocus={() => setModalAbierto("salud")} />
        <BarsMini label="Patrón horario" valores={barrasHoras} maxValor={maxEventos} valor={valorPatron} onFocus={() => setModalAbierto("horario")} />
      </div>

      {modalAbierto === "salud" && (
        <DetailModal titulo="Salud de sensores" onClose={cerrar}><SaludSensores liveData={liveData} /></DetailModal>
      )}
      {modalAbierto === "horario" && (
        <DetailModal titulo="Patrón horario" onClose={cerrar}><PatronHorario historial={historial} /></DetailModal>
      )}
    </>
  );
}