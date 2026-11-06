import { CartesianGrid } from "recharts";
import { FiInbox } from "react-icons/fi";

export const AXIS = {
  axisLine: false,
  tickLine: false,
  tickMargin: 8,
  tick: { fill: "#7c86a2", fontSize: 10 },
};

export const CURSOR_BAR = { fill: "rgba(148,54,241,0.08)", radius: 6 };
export const CURSOR_LINE = { stroke: "rgba(255,255,255,0.18)", strokeDasharray: "3 3" };
export const TRACK = { fill: "rgba(255,255,255,0.035)", radius: 6 };
export const DOT = (color) => ({ r: 5, stroke: "#141a29", strokeWidth: 2, fill: color });

export const grid = (props = {}) => (
  <CartesianGrid stroke="rgba(255,255,255,0.05)" strokeDasharray="3 6" {...props} />
);

export const areaGrad = (id, color, from = 0.4) => (
  <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
    <stop offset="0%" stopColor={color} stopOpacity={from} />
    <stop offset="100%" stopColor={color} stopOpacity={0} />
  </linearGradient>
);

export function CustomTooltip({ active, payload, label }) {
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

export function Vacio({ texto = "Aún no hay datos suficientes para esta gráfica.", alto = 220 }) {
  return (
    <div style={{ height: alto, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 6, color: "#8b94a5", fontSize: 12, textAlign: "center" }}>
      <FiInbox size={18} style={{ opacity: 0.6 }} />
      <span>{texto}</span>
    </div>
  );
}