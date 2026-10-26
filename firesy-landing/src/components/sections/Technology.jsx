import { useState } from "react";
import "../../styles/technology.css";

// Imágenes (cambia los nombres por los de tus archivos en assets/images).
// Si un nodo tiene img: null, se muestra un ícono en su lugar.
import camImg from "../../assets/images/camara.png";
import iotImg from "../../assets/images/sensor.png";
import edgeImg from "../../assets/images/edge.png";
import cloudImg from "../../assets/images/cloud.png";
import alertImg from "../../assets/images/alertas.png";

const ICONS = {
  cam: (
    <>
      <rect x="3" y="7" width="18" height="12" rx="2.5" />
      <circle cx="12" cy="13" r="3.5" />
      <path d="M8 7l1.5-2h5L16 7" />
    </>
  ),
  iot: (
    <>
      <circle cx="12" cy="12" r="1.8" />
      <path d="M8 8a5.7 5.7 0 000 8M16 8a5.7 5.7 0 010 8M5 5a10 10 0 000 14M19 5a10 10 0 010 14" />
    </>
  ),
  edge: (
    <>
      <rect x="7" y="7" width="10" height="10" rx="1.8" />
      <path d="M10 3v4M14 3v4M10 17v4M14 17v4M3 10h4M3 14h4M17 10h4M17 14h4" />
    </>
  ),
  cloud: <path d="M7 18a4 4 0 010-8 5 5 0 019.6-1A4.5 4.5 0 0117 18z" />,
  alert: (
    <>
      <path d="M6 16v-5a6 6 0 0112 0v5l1.5 2h-15z" />
      <path d="M10 20.5a2 2 0 004 0" />
    </>
  ),
};

const NODES = [
  { k: "cam", t: "Cámaras · YOLOv8n", r: 98, lab: "top", img: camImg,
    d: "Visión por computadora que detecta fuego y humo en tiempo real." },
  { k: "iot", t: "Sensores IoT", r: 90, lab: "right", img: iotImg,
    d: "Recopilan datos ambientales de la vivienda de forma continua." },
  { k: "edge", t: "Edge", r: 98, lab: "bottom", img: edgeImg,
    d: "Analiza los datos en el lugar y dispara la alerta al instante, sin esperar a la nube." },
  { k: "cloud", t: "Cloud", r: 92, lab: "bottom", fit: "contain", img: cloudImg,
    d: "Almacena y gestiona los datos y el historial. No interviene en la alerta, así no se pierde tiempo." },
  { k: "alert", t: "Alertas", r: 90, lab: "left", fit: "contain", img: alertImg,
    d: "Se disparan directo desde el Edge, en tiempo real, según el nivel de riesgo detectado." },
];

// [origen, destino, segundos del recorrido, secundario?]
// cámaras→edge, sensores→edge, edge→alertas (directo y rápido), edge→cloud (solo guarda datos)
const FLOWS = [[0, 2, 2.4], [1, 2, 2.4], [2, 4, 1.2], [2, 3, 3.8, true]];

// Geometría de la telaraña
const CX = 540, CY = 430;
const RAD = [272, 282, 266, 284, 274];
const ANG = [-90, -16, 56, 124, 196];

// posición de la etiqueta respecto al centro del nodo: [x, y, anclaje]
const LABEL = {
  top: (r) => [0, -(r + 22), "middle"],
  bottom: (r) => [0, r + 38, "middle"],
  right: (r) => [r + 20, 6, "start"],
  left: (r) => [-(r + 20), 6, "end"],
};

const pt = (i, k = 1) => {
  const a = (ANG[i] * Math.PI) / 180;
  return [CX + RAD[i] * k * Math.cos(a), CY + RAD[i] * k * Math.sin(a)];
};

const ringPath = (k) => {
  let d = "";
  for (let i = 0; i < 5; i++) {
    const a = pt(i, k), b = pt((i + 1) % 5, k);
    const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2;
    const c = [mx + (CX - mx) * 0.2, my + (CY - my) * 0.2]; // cuelga hacia el centro
    d += `${i ? "" : `M${a[0]},${a[1]}`} Q${c[0]},${c[1]} ${b[0]},${b[1]} `;
  }
  return d;
};

export default function Technology() {
  const [active, setActive] = useState(2);
  const current = NODES[active];

  return (
    <section id="tecnologia" className="tech">
      <span className="tech-tag">Tecnología</span>
      <h2 className="tech-title">Tecnología inteligente para la detección temprana</h2>
      <p className="tech-sub">
        Inteligencia artificial, sensores IoT y procesamiento Edge–Cloud conectados
        como una sola red. Toca cada punto para conocerlo.
      </p>

      <svg className="tech-web" viewBox="0 0 1080 860" role="img" aria-label="Red de tecnologías de FireSy">
        <defs>
          <linearGradient id="fs-g" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#6b1190" />
            <stop offset="1" stopColor="#f2535a" />
          </linearGradient>
          <filter id="fs-blur" x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation="12" />
          </filter>
          {NODES.map((n, i) => (
            <clipPath id={`fs-cp${i}`} key={n.k}>
              <circle r={n.r} />
            </clipPath>
          ))}
        </defs>

        {/* hilos radiales */}
        {NODES.map((n, i) => {
          const p = pt(i, 1.12);
          return <line key={n.k} className="tech-thread" x1={CX} y1={CY} x2={p[0]} y2={p[1]} />;
        })}
        {/* anillos curvos */}
        {[0.3, 0.52, 0.74, 0.96, 1.12].map((k) => (
          <path key={k} className="tech-thread" d={ringPath(k)} />
        ))}

        {/* flujos de datos */}
        {FLOWS.map(([a, b, dur, soft], n) => {
          const A = pt(a), B = pt(b);
          const dx = B[0] - A[0], dy = B[1] - A[1], len = Math.hypot(dx, dy);
          const ux = dx / len, uy = dy / len;
          const ra = NODES[a].r + 12, rb = NODES[b].r + 12;
          const p = [A[0] + ux * ra, A[1] + uy * ra];
          const q = [B[0] - ux * rb, B[1] - uy * rb];
          return (
            <g key={n}>
              <path id={`fs-f${n}`} d={`M${p[0]},${p[1]} L${q[0]},${q[1]}`}
                fill="none" stroke="url(#fs-g)" strokeWidth={soft ? 2 : 3.5} strokeLinecap="round"
                strokeDasharray={soft ? "2 9" : undefined} opacity={soft ? 0.65 : 0.9} />
              <circle r="5.5" fill="#fff" stroke="#f2535a" strokeWidth="2.5">
                <animateMotion dur={`${dur}s`} repeatCount="indefinite">
                  <mpath href={`#fs-f${n}`} />
                </animateMotion>
              </circle>
            </g>
          );
        })}

        {/* núcleo */}
        <g className="tech-core">
          <circle cx={CX} cy={CY} r="66" fill="url(#fs-g)" />
          <text x={CX} y={CY + 8} fontSize="24">FireSy</text>
        </g>

        {/* nodos */}
        {NODES.map((n, i) => {
          const [x, y] = pt(i);
          return (
            <g
              key={n.k}
              className={`tech-node${active === i ? " on" : ""}`}
              transform={`translate(${x},${y})`}
              tabIndex={0}
              onMouseEnter={() => setActive(i)}
              onFocus={() => setActive(i)}
              onClick={() => setActive(i)}
            >
              <circle className="tech-halo" r={n.r + 16} />
              <g className="tech-pop">
                <circle r={n.r + 4} fill="url(#fs-g)" />
                <circle r={n.r + 1} fill="#fff" />
                {n.img ? (
                  n.fit === "contain" ? (
                    <g clipPath={`url(#fs-cp${i})`}>
                      <image href={n.img} x={-n.r * 1.4} y={-n.r * 1.4}
                        width={n.r * 2.8} height={n.r * 2.8}
                        preserveAspectRatio="xMidYMid slice" filter="url(#fs-blur)" />
                      <image href={n.img} x={-n.r * 0.92} y={-n.r * 0.92}
                        width={n.r * 1.84} height={n.r * 1.84}
                        preserveAspectRatio="xMidYMid meet" />
                    </g>
                  ) : (
                    <image href={n.img} x={-n.r} y={-n.r} width={n.r * 2} height={n.r * 2}
                      clipPath={`url(#fs-cp${i})`} preserveAspectRatio="xMidYMid slice" />
                  )
                ) : (
                  <>
                    <circle r={n.r - 4} fill="url(#fs-g)" />
                    <g className="tech-ico" transform="translate(-19,-19) scale(1.58)">{ICONS[n.k]}</g>
                  </>
                )}
              </g>
              <text
                x={LABEL[n.lab](n.r)[0]}
                y={LABEL[n.lab](n.r)[1]}
                style={{ textAnchor: LABEL[n.lab](n.r)[2] }}
              >
                {n.t}
              </text>
            </g>
          );
        })}
      </svg>

      <div className="tech-info" aria-live="polite">
        <b>{current.t}</b>
        <span>{current.d}</span>
      </div>
    </section>
  );
}