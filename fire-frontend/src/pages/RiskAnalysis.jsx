import React, { useState, useEffect, useMemo, useRef } from "react";
import "../styles/riskanalysis.css";
import * as THREE from "three";
import RiskIcon from "../assets/images/riesgo_rsik.png";
import homeIcon from "../assets/images/home_icon.png";
import {
  FiVideoOff, FiActivity, FiBarChart2,
  FiClock, FiSliders, FiChevronLeft, FiChevronRight,
  FiGlobe, FiInbox, FiChevronDown, FiSearch
} from "react-icons/fi";
import { HiVideoCamera } from "react-icons/hi2";
import { Building2, AlertTriangle, Home, WifiOff } from "lucide-react";
import { ResumenGlobal, KPIStrip, registrarMuestras } from "../components/RiskCharts";

const COLOR_SIN_DATO = "#64748b";
const UMBRAL_OFFLINE_SEG = 45;

const NIVEL_COLOR = { CRITICAL: "#ef4444", HIGH: "#f97316", MEDIUM: "#fbbf24", LOW: "#03c249", NORMAL: "#189b48", SIN_DATOS: COLOR_SIN_DATO };
const NIVEL_BG = { CRITICAL: "rgba(239,68,68,0.15)", HIGH: "rgba(249,115,22,0.15)", MEDIUM: "rgba(251,191,36,0.15)", LOW: "rgba(12, 29, 17, 0.59)", NORMAL: "rgba(34,197,94,0.15)", SIN_DATOS: "rgba(100,116,139,0.15)" };
const NIVEL_LABEL = { CRITICAL: "Crítico", HIGH: "Alto", MEDIUM: "Medio", LOW: "Normal", NORMAL: "Normal", SIN_DATOS: "Sin datos" };

const API = import.meta.env.VITE_API_URL;

const getJSON = async (path, token, signal) => {
  const res = await fetch(`${API}${path}`, {
    headers: { Authorization: `Bearer ${token}`, "ngrok-skip-browser-warning": "true" },
    signal,
  });
  if (!res.ok) throw new Error(`${path} respondió ${res.status}`);
  return res.json();
};

const nombreResidencia = (d) =>
  d?.nombre_lugar && d.nombre_lugar !== d.location_id ? d.nombre_lugar : d?.location_id || "—";

const infoResidencia = (d, locId) => {
  if (!d) return { nombre: locId || "—", depto: "", ubicacion: "" };
  const tipo = String(d.tipo || "").toLowerCase();
  const esCasa = tipo === "casa" || tipo === "independiente";
  const partes = String(d.location_id || "").split("-");
  const tieneFormatoDpto = partes.length >= 4;
  return {
    nombre: nombreResidencia(d),
    depto: !esCasa && (d.departamento || tieneFormatoDpto)
      ? (d.departamento || numeroDepto(d.location_id))
      : "",
    ubicacion: d.direccion || "",
  };
};

const numeroDepto = (id) =>
  id ? String(id).split("-").pop().replace(/^dpto[-_]?/i, "") : "—";

function sensorOffline(u) {
  if (!u) return false;
  if (u.esp32_activo === false) return true;
  const seg = u.segundos_desde_ultimo_envio;
  return typeof seg === "number" && seg > UMBRAL_OFFLINE_SEG;
}

function residenciaSinDatos(u) {
  if (!u) return false;
  const camaras = u.camaras || [];
  const camarasOff = camaras.length === 0 || camaras.every((c) => !c.activa);
  return sensorOffline(u) && camarasOff;
}

const nivelVisible = (u) => (residenciaSinDatos(u) ? "SIN_DATOS" : (u?.nivel || "NORMAL"));

function parseFechaServidor(ts) {
  if (!ts) return null;
  const m = String(ts).match(/^(\d{2})\/(\d{2})\/(\d{4})[ T](\d{2}):(\d{2}):(\d{2})/);
  if (m) {
    const [, dd, mm, yyyy, hh, mi, ss] = m;
    return new Date(Date.UTC(+yyyy, +mm - 1, +dd, +hh + 5, +mi, +ss));
  }
  let iso = String(ts).replace(" ", "T");
  if (!/(Z|[+-]\d{2}:?\d{2})$/.test(iso)) iso += "Z";
  const d = new Date(iso);
  return isNaN(d.getTime()) ? null : d;
}

const fmtLima = new Intl.DateTimeFormat("en-US", {
  timeZone: "America/Lima",
  year: "numeric",
  month: "numeric",
  day: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hour12: false,
});

function formatearHoraPeru(timestamp) {
  const fecha = parseFechaServidor(timestamp);
  if (!fecha) return timestamp ? String(timestamp).replace("T", " ").slice(0, 19) : "—";
  const p = Object.fromEntries(fmtLima.formatToParts(fecha).map((x) => [x.type, x.value]));
  const hh = p.hour === "24" ? "00" : p.hour;
  return `${p.day}/${p.month}/${p.year} ${hh}:${p.minute}:${p.second}`;
}

function partirFechaHora(ts) {
  const txt = formatearHoraPeru(ts);
  if (txt === "—") return { fecha: "—", hora: "" };
  const [fecha, hora = ""] = txt.split(" ");
  return { fecha, hora };
}

const fmtFechaISOLima = new Intl.DateTimeFormat("en-CA", {
  timeZone: "America/Lima", year: "numeric", month: "2-digit", day: "2-digit",
});

const fechaISOLima = (ts) => {
  const d = parseFechaServidor(ts);
  return d ? fmtFechaISOLima.format(d) : "";
};

function FechaHora({ ts }) {
  const { fecha, hora } = partirFechaHora(ts);
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 1, lineHeight: 1.2 }}>
      <span style={{ fontWeight: 500, fontSize: 12, color: "var(--text, #cacaca)", whiteSpace: "nowrap" }}>
        {fecha}
      </span>
      {hora && (
        <span style={{ fontSize: 10, color: "var(--text-dim, #8b94a5)", fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" }}>
          {hora}
        </span>
      )}
    </div>
  );
}

function Spinner({ size = 40 }) {
  const grosor = Math.max(3, Math.round(size / 12));
  return (
    <>
      <style>{"@keyframes ra-giro { to { transform: rotate(360deg); } }"}</style>
      <span
        style={{
          display: "inline-block",
          width: size,
          height: size,
          boxSizing: "border-box",
          borderRadius: "50%",
          border: `${grosor}px solid rgba(139,92,246,0.15)`,
          borderTopColor: "#a855f7",
          borderRightColor: "#7c3aed",
          animation: "ra-giro 0.8s linear infinite",
        }}
      />
    </>
  );
}

function LoadingTableRow({ colSpan, mensaje = "Cargando datos..." }) {
  return (
    <tr className="ra-tabla-empty">
      <td colSpan={colSpan} style={{ textAlign: "center", padding: "32px 0" }}>
        <Spinner />
        <div style={{ marginTop: 12 }}>{mensaje}</div>
      </td>
    </tr>
  );
}

function LoadingBlock({ mensaje = "Cargando datos...", alto = 460 }) {
  return (
    <div className="ra-hud-container">
      <div
        className="ra-hud-viewport"
        style={{
          height: alto,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          gap: 12,
          color: "#9aa3b5",
          fontSize: 13,
        }}
      >
        <Spinner size={44} />
        <div>{mensaje}</div>
      </div>
    </div>
  );
}

function EmptyTableRow({ colSpan, mensaje }) {
  return (
    <tr className="ra-tabla-empty">
      <td colSpan={colSpan}>
        <FiInbox size={18} style={{ marginBottom: 6, opacity: 0.6 }} />
        <div>{mensaje}</div>
      </td>
    </tr>
  );
}

function NivelBadge({ nivel }) {
  const n = nivel || "NORMAL";
  return (
    <span className="ra-badge-clean" style={{ background: NIVEL_BG[n], color: NIVEL_COLOR[n] }}>
      {NIVEL_LABEL[n] || n}
    </span>
  );
}

function BannerKPI({ icon: Icon, valor, label, color }) {
  return (
    <div style={{ textAlign: "center", padding: "0 22px" }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 6 }}>
        <span style={{ fontSize: 22, fontWeight: 800, color, lineHeight: 1 }}>{valor}</span>
        <Icon size={20} color={color} />
      </div>
      <div style={{ fontSize: 11, fontWeight: 500, color: "#e2dff0", marginTop: 4 }}>{label}</div>
    </div>
  );
}

function SeparadorKPI() {
  return <div style={{ width: "1px", height: "40px", background: "#3f4452" }} />;
}

const ORDEN_NIVEL = { CRITICAL: 0, HIGH: 1, MEDIUM: 2, LOW: 3, NORMAL: 3, SIN_DATOS: 4 };
const GRUPO_CASAS = "__CASAS__";

const esDptoLoc = (d) => String(d?.location_id || "").split("-").length >= 4;

const grupoDe = (d) => {
  if (!esDptoLoc(d)) return { key: GRUPO_CASAS, nombre: "Casas independientes", esEdificio: false };
  const partes = String(d.location_id).split("-");
  return { key: partes.slice(0, -1).join("-"), nombre: nombreResidencia(d), esEdificio: true };
};

const etiquetaUnidad = (d) =>
  esDptoLoc(d) ? `Dpto ${d.departamento ? String(d.departamento).replace(/^dpto[-_]?/i, "") : numeroDepto(d.location_id)}` : nombreResidencia(d);

function BuildingMatrix({ departamentos, cargando, seleccionado, onSelect, onSelectGlobal }) {
  const [abiertos, setAbiertos] = useState(() => new Set());
  const [busqueda, setBusqueda] = useState("");

  const isGlobalSelected = seleccionado?.isGlobal;
  const criticos = departamentos.filter((d) => nivelVisible(d) === "CRITICAL").length;
  const sinDatosCount = departamentos.filter(residenciaSinDatos).length;
  const todasSinDatos = departamentos.length > 0 && sinDatosCount === departamentos.length;
  const cargandoInicial = cargando && departamentos.length === 0;
  const buscando = busqueda.trim().length > 0;

  const textoGlobal = criticos > 0
    ? `${criticos} crítica${criticos > 1 ? "s" : ""}`
    : todasSinDatos ? "sin datos"
      : sinDatosCount > 0 ? `${sinDatosCount} sin datos` : "estable";
  const colorGlobal = criticos > 0 ? "#ef4444" : sinDatosCount > 0 ? COLOR_SIN_DATO : "#dae5fa";

  // Agrupar por edificio
  const grupos = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    const mapa = new Map();

    departamentos.forEach((d) => {
      if (q) {
        const texto = `${d.residente || ""} ${etiquetaUnidad(d)} ${nombreResidencia(d)}`.toLowerCase();
        if (!texto.includes(q)) return;
      }
      const g = grupoDe(d);
      if (!mapa.has(g.key)) mapa.set(g.key, { ...g, unidades: [] });
      mapa.get(g.key).unidades.push(d);
    });

    const lista = [...mapa.values()].map((g) => {
      g.unidades.sort((a, b) =>
        numeroDepto(a.location_id).localeCompare(numeroDepto(b.location_id), undefined, { numeric: true })
      );
      g.criticas = g.unidades.filter((u) => nivelVisible(u) === "CRITICAL").length;
      g.sinConexion = g.unidades.filter(residenciaSinDatos).length;
      g.peor = g.unidades.reduce((peor, u) => {
        const n = nivelVisible(u);
        return ORDEN_NIVEL[n] < ORDEN_NIVEL[peor] ? n : peor;
      }, "SIN_DATOS");
      return g;
    });

    // Primero los edificios con más urgencia; las casas al final
    return lista.sort((a, b) => {
      if (a.key === GRUPO_CASAS) return 1;
      if (b.key === GRUPO_CASAS) return -1;
      return ORDEN_NIVEL[a.peor] - ORDEN_NIVEL[b.peor] || a.nombre.localeCompare(b.nombre, "es");
    });
  }, [departamentos, busqueda]);

  // Abrir automáticamente el grupo de la unidad seleccionada
  const selKey = seleccionado && !seleccionado.isGlobal ? grupoDe(seleccionado).key : null;
  useEffect(() => {
    if (!selKey) return;
    setAbiertos((prev) => (prev.has(selKey) ? prev : new Set(prev).add(selKey)));
  }, [selKey]);

  const toggle = (key) =>
    setAbiertos((prev) => {
      const n = new Set(prev);
      n.has(key) ? n.delete(key) : n.add(key);
      return n;
    });

  const hayGrupos = grupos.length > 0;
  const todosAbiertos = hayGrupos && grupos.every((g) => abiertos.has(g.key));
  const alternarTodos = () =>
    setAbiertos(todosAbiertos ? new Set() : new Set(grupos.map((g) => g.key)));

  return (
    <div className="ra-matrix-container">
      <div className="ra-matrix-header">
        <span>Complejo</span>
        <small>
          {cargandoInicial ? "Cargando..." : `${grupos.length} grupos · ${departamentos.length} unidades`}
        </small>
      </div>

      <div
        className={`ra-matrix-global ${isGlobalSelected ? "selected" : ""}`}
        onClick={onSelectGlobal}
      >
        <div className="ra-matrix-global-label">
          <FiGlobe color={isGlobalSelected ? "#f3ebf8" : "#9aa3b5"} size={20} />
          Global: todas las unidades
        </div>
        <span className="ra-matrix-global-count" style={{ color: colorGlobal }}>
          {textoGlobal}
        </span>
      </div>

      <div className="ra-matrix-tools">
        <div className="ra-matrix-search">
          <FiSearch size={14} />
          <input
            placeholder="Buscar residente o depto..."
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
          />
        </div>
        {hayGrupos && !buscando && (
          <button className="ra-matrix-toggle-all" onClick={alternarTodos}>
            {todosAbiertos ? "Contraer" : "Expandir"}
          </button>
        )}
      </div>

      <div className="ra-matrix-groups">
        {cargandoInicial ? (
          <div style={{ textAlign: "center", padding: 24, color: "#9aa3b5", fontSize: 13 }}>
            <Spinner size={32} />
            <div style={{ marginTop: 10 }}>Cargando unidades...</div>
          </div>
        ) : !hayGrupos ? (
          <div style={{ textAlign: "center", padding: 24, color: "#9aa3b5", fontSize: 13 }}>
            Sin resultados
          </div>
        ) : (
          grupos.map((g) => {
            const abierto = buscando || abiertos.has(g.key);
            const colorPeor = NIVEL_COLOR[g.peor];
            const Icono = g.esEdificio ? Building2 : Home;

            return (
              <div key={g.key} className={`ra-group ${abierto ? "open" : ""}`}>
                <button className="ra-group-head" onClick={() => toggle(g.key)}>
                  <Icono size={15} className="ra-group-icon" />
                  <span className="ra-group-name" title={g.nombre}>{g.nombre}</span>

                  <span className="ra-group-badges">
                    {g.criticas > 0 && (
                      <span className="ra-group-badge ra-group-badge--crit">{g.criticas} crít.</span>
                    )}
                    {g.sinConexion > 0 && (
                      <span className="ra-group-badge ra-group-badge--off">
                        <WifiOff size={10} /> {g.sinConexion}
                      </span>
                    )}
                  </span>

                  <FiChevronDown size={15} className="ra-group-chevron" />
                </button>

                {abierto && (
                  <div className="ra-group-body">
                    {g.unidades.map((d) => {
                      const isSelected = !isGlobalSelected && seleccionado?.location_id === d.location_id;
                      const sinDatos = residenciaSinDatos(d);
                      return (
                        <div
                          key={d.user_id || d.location_id}
                          className={`ra-matrix-card ${isSelected ? "selected" : ""} ${sinDatos ? "is-offline" : ""}`}
                          onClick={() => onSelect(d)}
                        >
                          <div className="ra-matrix-card-top">
                            <span className="ra-matrix-id" title={d.location_id}>{etiquetaUnidad(d)}</span>
                            {sinDatos ? (
                              <span className="ra-matrix-offline"><WifiOff size={11} /> Sin conexión</span>
                            ) : (
                              <span
                                className="ra-unit-nivel"
                                style={{ color: NIVEL_COLOR[nivelVisible(d)], background: NIVEL_BG[nivelVisible(d)] }}
                              >
                                {NIVEL_LABEL[nivelVisible(d)]}
                              </span>
                            )}
                          </div>
                          <p className="ra-matrix-residente">{d.residente || "Sin asignar"}</p>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}

function clasificarSeveridad(qKw) {
  if (qKw < 3) return { nivel: "FUENTE_MENOR", label: "Fuente térmica menor", color: "#e7b73c" };
  if (qKw < 25) return { nivel: "INCIPIENTE", label: "Fuego incipiente", color: "#f97316" };
  return { nivel: "INCENDIO", label: "Incendio activo", color: "#ef4444" };
}

const _texCache = {};
function getTextura(nombre, stops) {
  if (_texCache[nombre]) return _texCache[nombre];
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const ctx = c.getContext("2d");
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  stops.forEach(([o, col]) => g.addColorStop(o, col));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  _texCache[nombre] = new THREE.CanvasTexture(c);
  return _texCache[nombre];
}
const texLlama = () => getTextura("llama", [[0, "rgba(255,255,255,1)"], [0.35, "rgba(255,255,255,0.6)"], [1, "rgba(255,255,255,0)"]]);
const texHumo = () => getTextura("humo", [[0, "rgba(255,255,255,0.9)"], [0.5, "rgba(255,255,255,0.35)"], [1, "rgba(255,255,255,0)"]]);
const texBrillo = () => getTextura("brillo", [[0, "rgba(255,140,40,0.9)"], [0.4, "rgba(255,80,20,0.35)"], [1, "rgba(255,60,0,0)"]]);

function crearTexturaGrid(base, linea, celdasX, celdasY) {
  const c = document.createElement("canvas");
  c.width = c.height = 512;
  const ctx = c.getContext("2d");
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, 512, 512);
  ctx.strokeStyle = linea;
  ctx.lineWidth = 3;
  ctx.strokeRect(0, 0, 512, 512);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(celdasX, celdasY);
  tex.anisotropy = 8;
  return tex;
}

function crearHabitacion() {
  const W = 3.5, D = 4.0, H = 2.5, T = 0.08, CELDA = 0.25;
  const g = new THREE.Group();

  const base = new THREE.Mesh(
    new THREE.BoxGeometry(W + T * 2, T, D + T * 2),
    new THREE.MeshStandardMaterial({ color: 0x20263d, roughness: 0.9 })
  );
  base.position.y = -T / 2;
  g.add(base);

  const pisoGrid = new THREE.Mesh(
    new THREE.PlaneGeometry(W, D),
    new THREE.MeshStandardMaterial({
      map: crearTexturaGrid("#171b2e", "#4b5aa8", W / CELDA, D / CELDA),
      roughness: 0.85,
    })
  );
  pisoGrid.rotation.x = -Math.PI / 2;
  pisoGrid.position.y = 0.002;
  g.add(pisoGrid);

  const matGrosor = new THREE.MeshStandardMaterial({ color: 0x3a4266, roughness: 0.9 });
  const paredes = [];

  const crearPared = (ancho, pos, rotY, normal) => {
    const wall = new THREE.Group();
    wall.position.set(pos[0], 0, pos[1]);
    wall.rotation.y = rotY;

    const full = new THREE.Group();

    const bloque = new THREE.Mesh(new THREE.BoxGeometry(ancho + T * 2, H, T), matGrosor);
    bloque.position.set(0, H / 2, -T / 2);
    full.add(bloque);

    const cara = new THREE.Mesh(
      new THREE.PlaneGeometry(ancho, H),
      new THREE.MeshStandardMaterial({
        map: crearTexturaGrid("#252c4a", "#3c4880", ancho / CELDA, H / CELDA),
        roughness: 0.9,
      })
    );
    cara.position.set(0, H / 2, 0.002);
    full.add(cara);

    const borde = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.BoxGeometry(ancho + T * 2, H, T)),
      new THREE.LineBasicMaterial({ color: 0xae04fd, transparent: true, opacity: 0.7 })
    );
    borde.position.set(0, H / 2, -T / 2);
    full.add(borde);

    wall.add(full);

    const curb = new THREE.Mesh(new THREE.BoxGeometry(ancho + T * 2, 0.1, T), matGrosor);
    curb.position.set(0, 0.05, -T / 2);
    wall.add(curb);

    g.add(wall);
    paredes.push({ wall, full, normal: new THREE.Vector3(...normal) });
  };

  crearPared(W, [0, -D / 2], 0, [0, 0, 1]);
  crearPared(W, [0, D / 2], Math.PI, [0, 0, -1]);
  crearPared(D, [-W / 2, 0], Math.PI / 2, [1, 0, 0]);
  crearPared(D, [W / 2, 0], -Math.PI / 2, [-1, 0, 0]);

  const ventana = new THREE.Mesh(
    new THREE.PlaneGeometry(1.2, 0.9),
    new THREE.MeshBasicMaterial({ color: 0x60a5fa, transparent: true, opacity: 0.35 })
  );
  ventana.position.set(0.4, 1.45, 0.01);
  paredes[0].full.add(ventana);

  const puerta = new THREE.Mesh(
    new THREE.PlaneGeometry(0.9, 2.0),
    new THREE.MeshBasicMaterial({ color: 0x8a6446, transparent: true, opacity: 0.6 })
  );
  puerta.position.set(0.9, 1.0, 0.01);
  paredes[2].full.add(puerta);

  g.userData.paredes = paredes;
  return g;
}

const _tmpPos = new THREE.Vector3();
const _tmpN = new THREE.Vector3();
const _tmpC = new THREE.Vector3();
function actualizarVisibilidadParedes(habitacion, camera) {
  habitacion.updateWorldMatrix(true, true);
  habitacion.userData.paredes.forEach(({ wall, full, normal }) => {
    wall.getWorldPosition(_tmpPos);
    _tmpN.copy(normal).transformDirection(habitacion.matrixWorld);
    _tmpC.copy(camera.position).sub(_tmpPos);
    full.visible = _tmpN.dot(_tmpC) > 0;
  });
}

function crearHumoSprites(escala, y0, alto = 1.4, opMax = 0.28) {
  const group = new THREE.Group();
  const items = [];
  for (let i = 0; i < 28; i++) {
    const mat = new THREE.SpriteMaterial({
      map: texHumo(), color: 0x666a73, transparent: true,
      depthWrite: false, blending: THREE.NormalBlending, opacity: 0,
    });
    const s = new THREE.Sprite(mat);
    group.add(s);
    items.push({ s, mat, life: Math.random(), speed: 0.25 + Math.random() * 0.2, phase: Math.random() * 100 });
  }
  const update = (dt, t) => {
    items.forEach((p) => {
      p.life += dt * p.speed;
      if (p.life > 1) p.life = 0;
      const l = p.life;
      p.s.position.set(
        Math.sin(t * 0.8 + p.phase) * 0.15 * escala * l,
        y0 + l * alto,
        Math.cos(t * 0.7 + p.phase) * 0.15 * escala * l
      );
      const sc = (0.5 + l * 1.4) * escala;
      p.s.scale.set(sc, sc, 1);
      p.mat.opacity = Math.sin(Math.PI * l) * opMax;
    });
  };
  return { group, update };
}

const BOOST_VISUAL = 1.5;

function crearFuegoRealista(x, z, qKw, hLlama = 0, anchoBase = 0) {
  const altoReal = hLlama > 0 ? hLlama : 0.2 * Math.pow(Math.max(qKw, 0.1), 0.4);
  const anchoReal = anchoBase > 0 ? anchoBase : altoReal * 0.25;
  const alto = THREE.MathUtils.clamp(altoReal * BOOST_VISUAL, 0.06, 2.5);
  const ancho = THREE.MathUtils.clamp(anchoReal * BOOST_VISUAL, 0.012, 1.2);

  const group = new THREE.Group();
  group.position.set(x, 0, z);

  const tamBrillo = THREE.MathUtils.clamp(alto * 4, 0.25, 2.4);
  const brillo = new THREE.Mesh(
    new THREE.PlaneGeometry(tamBrillo, tamBrillo),
    new THREE.MeshBasicMaterial({ map: texBrillo(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })
  );
  brillo.rotation.x = -Math.PI / 2;
  brillo.position.y = 0.01;
  group.add(brillo);

  const nLlamas = THREE.MathUtils.clamp(Math.round(30 + alto * 60), 30, 90);
  const llamas = [];
  for (let i = 0; i < nLlamas; i++) {
    const mat = new THREE.SpriteMaterial({
      map: texLlama(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    });
    const s = new THREE.Sprite(mat);
    group.add(s);
    llamas.push({
      s, mat,
      life: Math.random(),
      speed: 0.6 + Math.random() * 0.6,
      ang: Math.random() * Math.PI * 2,
      rad: Math.random() * (ancho / 2),
      phase: Math.random() * 100,
    });
  }

  const humo = crearHumoSprites(
    THREE.MathUtils.clamp(alto / 0.8, 0.12, 2.5),
    alto,
    THREE.MathUtils.clamp(0.3 + alto * 2, 0.4, 1.6),
    THREE.MathUtils.clamp(0.06 + qKw / 50, 0.06, 0.28)
  );
  group.add(humo.group);

  const baseLuz = THREE.MathUtils.clamp(0.4 + qKw / 12, 0.4, 2);
  const luz = new THREE.PointLight(0xff6a1a, baseLuz, THREE.MathUtils.clamp(alto * 8, 1.2, 5));
  luz.position.set(0, alto * 0.4, 0);
  group.add(luz);

  const anchoSprite = Math.max(ancho * 2.5, alto * 0.35);

  const update = (dt, t) => {
    llamas.forEach((p) => {
      p.life += dt * p.speed;
      if (p.life > 1) {
        p.life = 0;
        p.ang = Math.random() * Math.PI * 2;
        p.rad = Math.random() * (ancho / 2);
      }
      const l = p.life;
      const r = p.rad * (1 - l * 0.8);
      p.s.position.set(
        Math.cos(p.ang) * r + Math.sin(t * 3 + p.phase) * 0.05 * l * alto,
        l * alto,
        Math.sin(p.ang) * r + Math.cos(t * 2.6 + p.phase) * 0.05 * l * alto
      );
      const sc = anchoSprite * (0.35 + 0.65 * (1 - l));
      p.s.scale.set(sc, sc * 1.8, 1);
      p.mat.color.setHSL(0.14 - l * 0.14, 1, 0.62 - l * 0.28);
      p.mat.opacity = Math.min(1, l * 8) * (1 - l) * 0.9;
    });
    humo.update(dt, t);
    luz.intensity = baseLuz * (0.9 + Math.sin(t * 18) * 0.2 + Math.random() * 0.15);
    brillo.material.opacity = 0.75 + Math.sin(t * 9) * 0.15;
  };

  const dispose = () => {
    group.traverse((o) => {
      o.geometry?.dispose?.();
      o.material?.dispose?.();
    });
  };

  return { group, update, dispose };
}

function crearHumoSolo(x, z) {
  const humo = crearHumoSprites(1, 0.2, 1.4, 0.28);
  humo.group.position.set(x, 0, z);
  return {
    group: humo.group,
    update: humo.update,
    dispose: () => humo.group.traverse((o) => o.material?.dispose?.()),
  };
}

// =====================================================================
// REEMPLAZA la función HUDVectorialScanner completa en riskanalysis.jsx.
// Todo lo demás (crearHabitacion, crearFuegoRealista, crearHumoSolo,
// clasificarSeveridad, residenciaSinDatos, COLOR_SIN_DATO...) se queda igual.
// =====================================================================

const SALA = { W: 3.5, D: 4.0 };      // dimensiones de la sala de referencia (igual que crearHabitacion)
const aviso3D = { coords: false, modelo: false };

function HUDVectorialScanner({ selLoc }) {
  const mountRef = useRef(null);
  const markersGroupRef = useRef(null);
  const flameSystemsRef = useRef([]);
  const smokeSystemsRef = useRef([]);
  const targetRef = useRef(new THREE.Vector3(0, 0.9, 0));
  const [errorGL, setErrorGL] = useState(false);

  const sinDatos = !!selLoc && residenciaSinDatos(selLoc);
  const camaraEnLinea = !!selLoc?.camaras?.some((c) => c.activa);

  const mf = selLoc?.modelo_fisico || null;
  const hayModelo = !!mf;
  const Q_kW = mf?.Q_kW ?? null;
  const H_llama = mf?.H_llama_m ?? null;
  const anchoReal = mf?.ancho_real_m ?? null;
  const evac = selLoc?.evacuacion || null;

  // Las detecciones solo se dibujan si la cámara está en línea y traen coordenadas numéricas.
  const { detecciones, descartadas } = useMemo(() => {
    if (sinDatos || !camaraEnLinea) return { detecciones: [], descartadas: 0 };
    const raw = Array.isArray(selLoc?.raw_detections) ? selLoc.raw_detections : [];
    const validas = raw.filter(
      (d) => typeof d?.x_m === "number" && Number.isFinite(d.x_m) &&
        typeof d?.y_m === "number" && Number.isFinite(d.y_m)
    );
    return { detecciones: validas, descartadas: raw.length - validas.length };
  }, [sinDatos, camaraEnLinea, selLoc?.raw_detections]);

  const focos = detecciones.filter((d) => d.class_id === 0).length;
  const humos = detecciones.length - focos;
  const hayFuego = focos > 0;

  // Claves redondeadas: evitan recrear las llamas en cada lectura por pequeñas variaciones
  const detsKey = useMemo(
    () => JSON.stringify(detecciones.map((d) => [d.class_id, Math.round(d.x_m * 10) / 10, Math.round(d.y_m * 10) / 10])),
    [detecciones]
  );
  const Qkey = Q_kW == null ? null : Math.round(Q_kW);
  const Hkey = H_llama == null ? null : Math.round(H_llama * 20) / 20;
  const Akey = anchoReal == null ? null : Math.round(anchoReal * 100) / 100;

  // Avisos en consola (una sola vez) para detectar datos que el backend no manda
  useEffect(() => {
    if (descartadas > 0 && !aviso3D.coords) {
      aviso3D.coords = true;
      console.warn(`[3D] ${descartadas} detección(es) sin x_m / y_m numéricos: no se dibujan.`);
    }
    if (selLoc && !selLoc.isGlobal && !sinDatos && !selLoc.modelo_fisico && !aviso3D.modelo) {
      aviso3D.modelo = true;
      console.warn("[3D] /monitor/live no envía 'modelo_fisico': las métricas se muestran como '—'.");
    }
  }, [descartadas, selLoc, sinDatos]);

  // ---------- Escena (se crea UNA sola vez) ----------
  useEffect(() => {
    const currentMount = mountRef.current;
    if (!currentMount) return;

    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true });
    } catch (e) {
      console.error("[3D] No se pudo iniciar WebGL:", e);
      setErrorGL(true);
      return;
    }

    const w0 = currentMount.clientWidth || 1;
    const h0 = currentMount.clientHeight || 1;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(w0, h0);

    const domElem = renderer.domElement;
    domElem.style.display = "block";
    domElem.style.touchAction = "none";
    domElem.style.cursor = "grab";
    currentMount.appendChild(domElem);
    setErrorGL(false);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x090b11);

    const camera = new THREE.PerspectiveCamera(45, w0 / h0, 0.1, 1000);
    camera.position.set(0, 5, 7.5);
    camera.lookAt(targetRef.current);

    scene.add(new THREE.AmbientLight(0xffffff, 0.6));
    const directionalLight = new THREE.DirectionalLight(0xffffff, 0.8);
    directionalLight.position.set(5, 10, 5);
    scene.add(directionalLight);

    const interactiveGroup = new THREE.Group();
    const habitacion = crearHabitacion();
    interactiveGroup.add(habitacion);
    interactiveGroup.rotation.y = -0.6;
    interactiveGroup.rotation.x = 0.35;

    const markersGroup = new THREE.Group();
    interactiveGroup.add(markersGroup);
    scene.add(interactiveGroup);

    markersGroupRef.current = markersGroup;
    flameSystemsRef.current = [];
    smokeSystemsRef.current = [];

    // Pointer events: funcionan con mouse y con dedo
    let dragging = false;
    let prev = { x: 0, y: 0 };

    const onDown = (e) => {
      dragging = true;
      prev = { x: e.clientX, y: e.clientY };
      domElem.setPointerCapture?.(e.pointerId);
      domElem.style.cursor = "grabbing";
    };
    const onMove = (e) => {
      if (!dragging) return;
      interactiveGroup.rotation.y += (e.clientX - prev.x) * 0.008;
      interactiveGroup.rotation.x += (e.clientY - prev.y) * 0.008;
      interactiveGroup.rotation.x = Math.max(-0.1, Math.min(1.4, interactiveGroup.rotation.x));
      prev = { x: e.clientX, y: e.clientY };
    };
    const onUp = (e) => {
      dragging = false;
      domElem.releasePointerCapture?.(e.pointerId);
      domElem.style.cursor = "grab";
    };
    const onWheel = (e) => {
      e.preventDefault();
      const direction = camera.position.clone().sub(targetRef.current);
      const nueva = THREE.MathUtils.clamp(direction.length() + e.deltaY * 0.004, 1.2, 14);
      direction.setLength(nueva);
      camera.position.copy(targetRef.current).add(direction);
      camera.lookAt(targetRef.current);
    };
    const onLost = (e) => { e.preventDefault(); setErrorGL(true); };
    const onRestored = () => setErrorGL(false);

    domElem.addEventListener("pointerdown", onDown);
    domElem.addEventListener("pointermove", onMove);
    domElem.addEventListener("pointerup", onUp);
    domElem.addEventListener("pointercancel", onUp);
    domElem.addEventListener("wheel", onWheel, { passive: false });
    domElem.addEventListener("webglcontextlost", onLost);
    domElem.addEventListener("webglcontextrestored", onRestored);

    // Se adapta al contenedor (no solo a la ventana)
    const ro = new ResizeObserver(() => {
      const w = currentMount.clientWidth;
      const h = currentMount.clientHeight;
      if (!w || !h) return;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    ro.observe(currentMount);

    let animationFrameId;
    const clock = new THREE.Clock();
    const animate = () => {
      animationFrameId = requestAnimationFrame(animate);
      const dt = Math.min(clock.getDelta(), 0.1);
      const t = clock.elapsedTime;
      flameSystemsRef.current.forEach((s) => s.update(dt, t));
      smokeSystemsRef.current.forEach((s) => s.update(dt, t));
      actualizarVisibilidadParedes(habitacion, camera);
      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(animationFrameId);
      ro.disconnect();
      domElem.removeEventListener("pointerdown", onDown);
      domElem.removeEventListener("pointermove", onMove);
      domElem.removeEventListener("pointerup", onUp);
      domElem.removeEventListener("pointercancel", onUp);
      domElem.removeEventListener("wheel", onWheel);
      domElem.removeEventListener("webglcontextlost", onLost);
      domElem.removeEventListener("webglcontextrestored", onRestored);
      if (domElem.parentNode === currentMount) currentMount.removeChild(domElem);

      scene.traverse((o) => {
        o.geometry?.dispose?.();
        const mats = Array.isArray(o.material) ? o.material : o.material ? [o.material] : [];
        mats.forEach((m) => { m.map?.dispose?.(); m.dispose?.(); });
      });
      flameSystemsRef.current = [];
      smokeSystemsRef.current = [];
      markersGroupRef.current = null;
      renderer.dispose();
      renderer.forceContextLoss?.();   // libera el contexto WebGL (el navegador tiene un límite)
    };
  }, []);

  // ---------- Fuego y humo ----------
  useEffect(() => {
    const markersGroup = markersGroupRef.current;
    if (!markersGroup) return;

    [...flameSystemsRef.current, ...smokeSystemsRef.current].forEach((s) => {
      markersGroup.remove(s.group);
      s.dispose();
    });
    flameSystemsRef.current = [];
    smokeSystemsRef.current = [];

    detecciones.forEach((d) => {
      // Dentro de la sala: una coordenada fuera de rango no saca la llama del cuarto
      const xPos = THREE.MathUtils.clamp(d.x_m, 0, SALA.W) - SALA.W / 2;
      const zPos = THREE.MathUtils.clamp(d.y_m, 0, SALA.D) - SALA.D / 2;

      if (d.class_id === 0) {
        const sistema = crearFuegoRealista(xPos, zPos, mf?.Q_kW ?? 5, mf?.H_llama_m ?? 0, mf?.ancho_real_m ?? 0);
        markersGroup.add(sistema.group);
        flameSystemsRef.current.push(sistema);
      } else {
        const sistema = crearHumoSolo(xPos, zPos);
        markersGroup.add(sistema.group);
        smokeSystemsRef.current.push(sistema);
      }
    });
  }, [detsKey, Qkey, Hkey, Akey]);

  // ---------- Textos de estado ----------
  const mensajeEstado = !selLoc
    ? "Selecciona una unidad"
    : sinDatos
      ? "Sin señal de cámaras ni sensores"
      : !camaraEnLinea
        ? "Cámara sin conexión: no hay detecciones en 3D"
        : hayFuego
          ? null
          : humos > 0
            ? "Humo detectado, sin fuego activo"
            : "Espacio estable, sin fuego activo";
  const estadoApagado = !selLoc || sinDatos || !camaraEnLinea;

  const sev = hayModelo
    ? clasificarSeveridad(Q_kW ?? 0)
    : { label: "Fuego detectado", color: "#f97316" };

  const estiloSinDato = { color: COLOR_SIN_DATO };
  const sinMetricas = sinDatos || !hayModelo;

  const asetTxt = sinDatos || !evac
    ? "—"
    : evac.ASET_min != null
      ? `${evac.ASET_min} min`
      : evac.evacuacion_segura === false ? "Sin estimar" : "Seguro";
  const asetColor = sinDatos || !evac
    ? COLOR_SIN_DATO
    : evac.ASET_min != null
      ? (evac.ASET_min < 2 ? "#ef4444" : "#22c55e")
      : evac.evacuacion_segura === false ? "#fbbf24" : "#22c55e";

  return (
    <div className="ra-hud-container">
      <div className="ra-hud-header">
        <div className="ra-hud-tag">
          <HiVideoCamera color="#8b5cf6" fontSize={18} /> Mapeo espacial 3D interactivo
        </div>
      </div>

      <div
        className="ra-hud-viewport"
        style={{
          width: "100%",
          height: "460px",
          position: "relative",
          overflow: "hidden",
          filter: sinDatos ? "grayscale(1) brightness(0.75)" : "none",
        }}
      >
        {/* El canvas vive en su propio contenedor; los avisos van encima */}
        <div ref={mountRef} style={{ position: "absolute", inset: 0 }} />

        <div className="ra-cam-status-badge">Arrastra para girar, rueda del mouse para acercar</div>
        <div className="ra-hud-overlay-status">
          <i
            className={`ra-dot ${camaraEnLinea ? "on" : ""}`}
            style={camaraEnLinea ? undefined : { background: COLOR_SIN_DATO }}
          />
          {camaraEnLinea ? "Cámara en línea" : "Cámara sin conexión"}
        </div>

        {errorGL && (
          <div className="ra-hud-empty" style={{ borderColor: "rgba(239,68,68,0.4)", maxWidth: 320 }}>
            <span>El visor 3D no está disponible (WebGL desactivado o perdido). Recarga la página.</span>
          </div>
        )}

        {!errorGL && mensajeEstado && (
          <div className="ra-hud-empty" style={estadoApagado ? { borderColor: "rgba(100,116,139,0.4)" } : undefined}>
            <span>{mensajeEstado}</span>
          </div>
        )}

        {hayFuego && (
          <>
            <div className="ra-hud-legend">
              <span className="ra-hud-legend-label">Intensidad</span>
              <div className="ra-hud-legend-bar">
                <div className="ra-hud-legend-track" />
                <div className="ra-hud-legend-scale">
                  <span>1.00</span><span>0.75</span><span>0.50</span><span>0.25</span><span>0.00</span>
                </div>
              </div>
            </div>
            <div className="ra-hud-info-panel">
              <dl>
                <div><dt>Sala</dt><dd>referencial</dd></div>
                <div><dt>Ancho</dt><dd>3.5 m</dd></div>
                <div><dt>Largo</dt><dd>4.0 m</dd></div>
                <div><dt>Alto</dt><dd>2.5 m</dd></div>
                <div><dt>Focos</dt><dd>{focos}</dd></div>
              </dl>
            </div>
            <div className="ra-hud-severity" style={{ "--sev-color": sev.color }}>
              <i />
              {sev.label}
            </div>
          </>
        )}
      </div>

      {selLoc && (
        <div className="ra-hud-metrics-grid">
          <div className="ra-hud-metric-card">
            <small>Potencia térmica (Q)</small>
            <strong style={sinMetricas ? estiloSinDato : (Q_kW > 10 ? { color: "#ef4444" } : undefined)}>
              {sinMetricas ? "—" : `${Q_kW ?? 0} kW`}
            </strong>
          </div>
          <div className="ra-hud-metric-card">
            <small>Altura estimada 3D</small>
            <strong style={sinMetricas ? estiloSinDato : undefined}>
              {sinMetricas ? "—" : H_llama > 0 ? `${H_llama} m` : "0.0 m"}
            </strong>
          </div>
          <div className="ra-hud-metric-card">
            <small>Ancho base real</small>
            <strong style={sinMetricas ? estiloSinDato : undefined}>
              {sinMetricas || anchoReal == null ? "—" : `${(anchoReal * 100).toFixed(1)} cm`}
            </strong>
          </div>
          <div className="ra-hud-metric-card">
            <small>Margen evacuación (ASET)</small>
            <strong style={{ color: asetColor }}>{asetTxt}</strong>
          </div>
        </div>
      )}
    </div>
  );
}

function HUDScannerGlobalPlaceholder() {
  return (
    <div className="ra-hud-container">
      <div className="ra-hud-header">
        <div className="ra-hud-tag"><FiVideoOff color="#ae04fd" /> Mapeo espacial 3D interactivo</div>
        <div className="ra-hud-location">Vista global</div>
      </div>
      <div
        className="ra-hud-viewport"
        style={{ width: "100%", height: "460px", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 14 }}
      >
        <FiGlobe size={28} color="#6b7383" />
        <p style={{ color: "#9aa3b5", fontSize: 13, maxWidth: 320, textAlign: "center", margin: 0 }}>
          El escáner 3D muestra una habitación a la vez. Elige una unidad en la lista de la izquierda para ver su mapeo espacial.
        </p>
      </div>
    </div>
  );
}

export function RiskSuperAdmin({ token }) {
  const [liveData, setLiveData] = useState([]);
  const [historial, setHistorial] = useState([]);
  const [selLoc, setSelLoc] = useState(null);
  const [tab, setTab] = useState("scanner");
  const [filtros, setFiltros] = useState({ nivel: "", fecha: "" });
  const [cargandoLive, setCargandoLive] = useState(true);
  const [cargandoHist, setCargandoHist] = useState(true);
  const [histPage, setHistPage] = useState(1);
  const [lugarSel, setLugarSel] = useState("");
  const [deptoSel, setDeptoSel] = useState("");
  const histPageSize = 10;
  const selectedIdRef = useRef(null);

  const construirGlobal = (liveArray) => {
    const criticos = liveArray.filter((d) => nivelVisible(d) === "CRITICAL").length;
    const nivel = criticos > 0 ? "CRITICAL" : (liveArray.some((d) => nivelVisible(d) === "HIGH") ? "HIGH" : "LOW");
    const conDatos = liveArray.filter((d) => !residenciaSinDatos(d));
    return {
      location_id: "GLOBAL",
      isGlobal: true,
      residente: "Todas las unidades",
      nivel,
      score: conDatos.length ? conDatos.reduce((a, d) => a + (d.score || 0), 0) / conDatos.length : 0,
    };
  };

  const seleccionarUnidad = (d) => {
    selectedIdRef.current = d.location_id;
    setSelLoc(d);
  };

  const seleccionarGlobal = () => {
    selectedIdRef.current = "GLOBAL";
    setSelLoc(construirGlobal(liveData));
  };

  useEffect(() => {
    let cancelado = false;
    let enCurso = false;
    const ctrl = new AbortController();

    const cargarLive = async () => {
      if (enCurso) return;
      enCurso = true;
      try {
        const live = await getJSON("/monitoreo/monitor/live", token, ctrl.signal);
        if (cancelado) return;
        const liveArray = Array.isArray(live) ? live : [];

        setLiveData(liveArray);
        registrarMuestras(liveArray);

        if (selectedIdRef.current === "GLOBAL") {
          setSelLoc(construirGlobal(liveArray));
        } else if (selectedIdRef.current) {
          const actualizado = liveArray.find((d) => d.location_id === selectedIdRef.current);
          if (actualizado) setSelLoc(actualizado);
        } else if (liveArray.length > 0) {
          selectedIdRef.current = liveArray[0].location_id;
          setSelLoc(liveArray[0]);
        }
      } catch (e) {
        if (e.name !== "AbortError") console.error("Error cargando unidades:", e);
      } finally {
        enCurso = false;
        if (!cancelado) setCargandoLive(false);
      }
    };

    cargarLive();
    const iv = setInterval(cargarLive, 4000);
    return () => { cancelado = true; ctrl.abort(); clearInterval(iv); };
  }, [token]);

  useEffect(() => {
    let cancelado = false;
    const ctrl = new AbortController();

    const cargarHistorial = async () => {
      const p = new URLSearchParams({ limit: "200" });
      if (deptoSel) p.set("location_id", deptoSel);
      else if (lugarSel && lugarSel !== GRUPO_CASAS) p.set("prefijo", lugarSel);
      if (filtros.nivel) p.set("nivel", filtros.nivel);
      if (filtros.fecha) p.set("fecha", filtros.fecha);

      setCargandoHist(true);
      try {
        const hist = await getJSON(`/monitoreo/historial/analisis?${p}`, token, ctrl.signal);
        if (!cancelado) setHistorial(hist.data || []);
      } catch (e) {
        if (e.name !== "AbortError") console.error("Error cargando historial:", e);
      } finally {
        if (!cancelado) setCargandoHist(false);
      }
    };

    cargarHistorial();
    const iv = setInterval(cargarHistorial, 15000);
    return () => { cancelado = true; ctrl.abort(); clearInterval(iv); };
  }, [token, deptoSel, lugarSel, filtros.nivel, filtros.fecha]);
  const esGlobal = selLoc?.isGlobal;


  const infoPorLoc = useMemo(
    () => new Map(liveData.map((d) => [d.location_id, infoResidencia(d, d.location_id)])),
    [liveData]
  );

  const edificios = useMemo(() => {
    const m = new Map();
    liveData.forEach((d) => {
      const g = grupoDe(d);
      if (!m.has(g.key)) m.set(g.key, g.nombre);
    });
    return [...m].map(([key, nombre]) => ({ key, nombre }))
      .sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));
  }, [liveData]);

  const unidadesDelEdificio = useMemo(
    () => liveData
      .filter((d) => !lugarSel || grupoDe(d).key === lugarSel)
      .sort((a, b) =>
        numeroDepto(a.location_id).localeCompare(numeroDepto(b.location_id), undefined, { numeric: true })
      ),
    [liveData, lugarSel]
  );

  const histFiltrado = useMemo(() => historial.filter((h) => {
    if (deptoSel) {
      if (h.location_id !== deptoSel) return false;
    } else if (lugarSel && grupoDe({ location_id: h.location_id }).key !== lugarSel) {
      return false;
    }
    if (filtros.nivel && h.nivel !== filtros.nivel) return false;
    if (filtros.fecha && fechaISOLima(h.timestamp) !== filtros.fecha) return false;
    return true;
  }), [historial, filtros, lugarSel, deptoSel]);

  const totalHistPages = Math.ceil(histFiltrado.length / histPageSize) || 1;
  const paginatedHist = histFiltrado.slice((histPage - 1) * histPageSize, histPage * histPageSize);
  const criticos = liveData.filter((d) => nivelVisible(d) === "CRITICAL").length;
  const sinConexion = liveData.filter(residenciaSinDatos).length;
  const esDepartamento = (d) => String(d.location_id || "").split("-").length >= 4;
  const totalDeptos = liveData.filter(esDepartamento).length;
  const totalCasas = liveData.length - totalDeptos;
  const totalEdificios = new Set(
    liveData.filter(esDepartamento).map((d) => d.location_id.split("-").slice(0, -1).join("-"))
  ).size;

  useEffect(() => { setHistPage(1); }, [lugarSel, deptoSel]);

  return (
    <div className="ra-page">
      <div className="ra-banner-clean" style={{ "--banner-image": `url(${RiskIcon})` }}>
        <div style={{ display: "flex", alignItems: "center", gap: "20px" }}>
          <div className="ra-banner-icon-bg">
            <img src={RiskIcon} alt="Riesgo" style={{ width: "83px", height: "83px", objectFit: "contain" }} />
          </div>
          <div>
            <h2 style={{ margin: 0, fontSize: "20px", color: "#ffffff", fontWeight: 600 }}>Centro de mando de incendios</h2>
            <p style={{ margin: "4px 0 8px", fontSize: "14px", fontWeight: 600, color: "#cfcecd" }}>Telemetría multimodal en tiempo real</p>
            <span className="ra-badge-green" style={{ textTransform: "uppercase", fontSize: "11px", letterSpacing: "0.05em" }}>
              Super Admin
            </span>
          </div>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: "32px" }}>
          <BannerKPI icon={Home} valor={liveData.length} label="Residencias en Total" color="#d8b4fe" />
          <SeparadorKPI />
          <BannerKPI icon={Building2} valor={totalEdificios} label={`Edificios (${totalDeptos} dptos.)`} color="#d8b4fe" />
          <SeparadorKPI />
          <BannerKPI icon={Home} valor={totalCasas} label="Casas independientes" color="#d8b4fe" />
          <SeparadorKPI />
          <BannerKPI icon={AlertTriangle} valor={criticos} label="Alertas críticas" color={criticos > 0 ? "#ef4444" : "#22c55e"} />
          <SeparadorKPI />
          <BannerKPI icon={WifiOff} valor={sinConexion} label="Sin conexión" color={COLOR_SIN_DATO} />
        </div>
      </div>

      <div className="ra-view-toggle-bar">
        <button className={`ra-toggle-btn ${tab === "scanner" ? "active" : ""}`} onClick={() => setTab("scanner")}>
          <FiActivity /> Escáner espacial 3D
        </button>
        <button className={`ra-toggle-btn ${tab === "charts" ? "active" : ""}`} onClick={() => setTab("charts")}>
          <FiBarChart2 /> Analítica y modelos físicos
        </button>
        <button className={`ra-toggle-btn ${tab === "historial" ? "active" : ""}`} onClick={() => setTab("historial")}>
          <FiClock /> Historial forense
        </button>
      </div>

      {tab !== "historial" ? (
        <div className="ra-wow-grid">
          <div className="ra-wow-col-left">
            <BuildingMatrix
              departamentos={liveData}
              cargando={cargandoLive}
              seleccionado={selLoc}
              onSelect={seleccionarUnidad}
              onSelectGlobal={seleccionarGlobal}
            />
          </div>

          <div className="ra-wow-col-right">
            {tab === "scanner" && (
              cargandoLive && !selLoc
                ? <LoadingBlock mensaje="Cargando escáner espacial..." />
                : esGlobal
                  ? <HUDScannerGlobalPlaceholder />
                  : <HUDVectorialScanner selLoc={selLoc} />
            )}

            {tab === "charts" && (
              cargandoLive && liveData.length === 0 ? (
                <LoadingBlock mensaje="Cargando analítica..." alto={300} />
              ) : (
                <div className="ra-charts-sections">
                  <div className="ra-charts-section">
                    <div className="ra-section-heading">
                      <span>Estado de la unidad</span>
                      <small>{esGlobal ? "Vista global" : (selLoc?.location_id || "Sin selección")}</small>
                    </div>
                    {esGlobal
                      ? <ResumenGlobal liveData={liveData} historial={historial} />
                      : <KPIStrip selLoc={selLoc} historial={historial} liveData={liveData} />}
                  </div>
                </div>
              )
            )}
          </div>
        </div>
      ) : (
        <div className="ra-historial-container">
          <div className="ra-scope-bar">
            <span>Mostrando:</span>
            <span className="ra-scope-badge">
              {deptoSel
                ? (() => {
                  const u = liveData.find((d) => d.location_id === deptoSel);
                  return u ? `${nombreResidencia(u)} · ${etiquetaUnidad(u)}` : deptoSel;
                })()
                : lugarSel
                  ? edificios.find((e) => e.key === lugarSel)?.nombre
                  : "Todas las residencias"}
            </span>
          </div>

          <div className="ra-filter-bar-v2">
            <FiSliders color="#ae04fd" />

            <div className="ra-field">
              <label className="ra-field-label">Residencia</label>
              <select
                className="ra-select-custom"
                value={lugarSel}
                onChange={(e) => { setLugarSel(e.target.value); setDeptoSel(""); }}
              >
                <option value="">Todas</option>
                {edificios.map((e) => <option key={e.key} value={e.key}>{e.nombre}</option>)}
              </select>
            </div>

            <div className="ra-field">
              <label className="ra-field-label">Departamento / residente</label>
              <select className="ra-select-custom" value={deptoSel} onChange={(e) => setDeptoSel(e.target.value)}>
                <option value="">Todos</option>
                {unidadesDelEdificio.map((d) => (
                  <option key={d.location_id} value={d.location_id}>
                    {etiquetaUnidad(d)}{d.residente ? ` · ${d.residente}` : ""}
                  </option>
                ))}
              </select>
            </div>

            <div className="ra-field">
              <label className="ra-field-label">Nivel</label>
              <select
                className="ra-select-custom"
                value={filtros.nivel}
                onChange={(e) => { setFiltros((f) => ({ ...f, nivel: e.target.value })); setHistPage(1); }}
              >
                <option value="">Todos los niveles</option>
                <option value="CRITICAL">Crítico</option>
                <option value="HIGH">Alto</option>
                <option value="MEDIUM">Medio</option>
                <option value="LOW">Normal</option>
              </select>
            </div>

            <div className="ra-field">
              <label className="ra-field-label">Fecha</label>
              <input
                type="date"
                className="ra-filtro-input1"
                value={filtros.fecha}
                onChange={(e) => { setFiltros((f) => ({ ...f, fecha: e.target.value })); setHistPage(1); }}
              />
            </div>

            <button
              className="ra-filtro-clear-btn"
              onClick={() => { setLugarSel(""); setDeptoSel(""); setFiltros({ nivel: "", fecha: "" }); setHistPage(1); }}
            >
              Limpiar
            </button>

            <span className="ra-count-tag">
              {cargandoHist ? "Cargando..." : `${histFiltrado.length} registros`}
            </span>
          </div>

          <div className="ra-tabla-card">
            <div className="ra-tabla-wrap">
              <table className="ra-tabla">
                <thead>
                  <tr>
                    <th>Fecha / hora</th>
                    <th>Residencia</th>
                    <th>Residente</th>
                    <th>Nivel</th>
                    <th>Score</th>
                    <th>Potencia</th>
                    <th>% Flashover</th>
                    <th>ASET margen</th>
                    <th>Top experto</th>
                  </tr>
                </thead>
                <tbody>
                  {cargandoHist ? (
                    <LoadingTableRow colSpan={9} mensaje="Cargando registros..." />
                  ) : paginatedHist.length === 0 ? (
                    <EmptyTableRow colSpan={9} mensaje="Aún no hay registros con estos filtros." />
                  ) : paginatedHist.map((h, i) => (
                    <tr key={i}>
                      <td><FechaHora ts={h.timestamp} /></td>
                      <td title={h.location_id}>
                        {(() => {
                          const info = infoPorLoc.get(h.location_id) || infoResidencia(null, h.location_id);
                          return (
                            <div style={{ display: "flex", flexDirection: "column", gap: 2, lineHeight: 1.3 }}>
                              <span style={{ fontWeight: 600, color: "var(--text)" }}>{info.nombre}</span>
                              {(info.depto || info.ubicacion) && (
                                <span style={{ fontSize: 11, color: "var(--text-dim)" }}>
                                  {[info.depto ? `Dpto. ${info.depto}` : null, info.ubicacion]
                                    .filter(Boolean)
                                    .join(" · ")}
                                </span>
                              )}
                            </div>
                          );
                        })()}
                      </td>
                      <td>{h.residente || "—"}</td>
                      <td><NivelBadge nivel={h.nivel} /></td>
                      <td style={{ color: NIVEL_COLOR[h.nivel] }}>{(h.score || 0).toFixed(1)}</td>
                      <td style={{ color: h.Q_kW > 0 ? "var(--high)" : "var(--text-dim)" }}>{h.Q_kW ?? 0} kW</td>
                      <td>{h.pct_flashover ?? 0}%</td>
                      <td className={h.ASET_min != null && h.ASET_min < 2 ? "ra-text-danger" : "ra-text-success"}>
                        {h.ASET_min != null ? `${h.ASET_min} min` : "Seguro"}
                      </td>
                      <td>
                        <span className="ra-badge-purple" style={{ backgroundColor: "transparent", padding: 0 }}>
                          {h.top_expert ? `${h.top_expert.name} (${(h.top_expert.confidence * 100).toFixed(0)}%)` : "Consenso"}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="ra-table-footer">
              <span>Página {histPage} de {totalHistPages}</span>
              <div className="ra-pagination-buttons">
                <button disabled={histPage === 1} onClick={() => setHistPage((p) => p - 1)}>
                  <FiChevronLeft /> Anterior
                </button>
                <button disabled={histPage === totalHistPages} onClick={() => setHistPage((p) => p + 1)}>
                  Siguiente <FiChevronRight />
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export function RiskAdminLocal({ token }) {
  const userData = JSON.parse(localStorage.getItem("userData") || "{}");
  const locationId = userData?.vivienda?.location_id || userData?.location_id || "";
  const [liveData, setLiveData] = useState([]);
  const [historial, setHistorial] = useState([]);
  const [errorHist, setErrorHist] = useState(false);
  const [cargando, setCargando] = useState(true);
  const [tab, setTab] = useState("monitoreo");

  const [deptoSel, setDeptoSel] = useState("");
  const [filtros, setFiltros] = useState({ nivel: "", fecha: "" });
  const [page, setPage] = useState(1);
  const pageSize = 10;

  useEffect(() => {
    let cancelado = false;
    const ctrl = new AbortController();
    const cleanLocId = locationId.trim().toLowerCase();

    const filtrar = (arr) => {
      if (!cleanLocId) return arr;
      return arr.filter((x) => {
        const id = x.location_id?.toLowerCase() || "";
        return id === cleanLocId || id.startsWith(`${cleanLocId}-`);
      });
    };

    const cargar = async () => {
      const [live, hist] = await Promise.allSettled([
        getJSON("/monitoreo/monitor/live", token, ctrl.signal),
        getJSON("/monitoreo/historial/analisis?limit=500", token, ctrl.signal)
      ]);
      if (cancelado) return;

      if (live.status === "fulfilled") {
        setLiveData(filtrar(Array.isArray(live.value) ? live.value : []));
      }
      if (hist.status === "fulfilled") {
        setHistorial(filtrar(hist.value.data || []));
        setErrorHist(false);
      } else if (hist.reason?.name !== "AbortError") {
        console.error("Error cargando historial:", hist.reason);
        setErrorHist(true);
      }
      setCargando(false);
    };

    cargar();
    const iv = setInterval(cargar, 5000);
    return () => { cancelado = true; ctrl.abort(); clearInterval(iv); };
  }, [token, locationId]);

  const nombrePorDepto = useMemo(() => {
    const mapa = new Map();
    liveData.forEach((d) => { if (d.residente) mapa.set(d.location_id, d.residente); });
    historial.forEach((h) => {
      if (h.residente && !mapa.has(h.location_id)) mapa.set(h.location_id, h.residente);
    });
    return mapa;
  }, [liveData, historial]);

  const departamentos = useMemo(() => {
    const ids = new Set();
    liveData.forEach((d) => ids.add(d.location_id));
    historial.forEach((h) => ids.add(h.location_id));
    return [...ids]
      .filter(Boolean)
      .sort((a, b) => numeroDepto(a).localeCompare(numeroDepto(b), undefined, { numeric: true }));
  }, [liveData, historial]);

  const coincideFecha = (ts, fecha) => {
    if (!fecha) return true;
    const dmy = fecha.split("-").reverse().join("/");
    return !!ts && (ts.includes(fecha) || ts.includes(dmy));
  };

  const histFiltrado = useMemo(() => historial.filter((h) => {
    if (deptoSel && h.location_id !== deptoSel) return false;
    if (filtros.nivel && !(filtros.nivel === "LOW" ? ["LOW", "NORMAL"].includes(h.nivel) : h.nivel === filtros.nivel)) return false;
    if (filtros.fecha && fechaISOLima(h.timestamp) !== filtros.fecha) return false;
    return true;
  }), [historial, deptoSel, filtros]);

  useEffect(() => { setPage(1); }, [deptoSel, filtros]);

  const criticos = liveData.filter((d) => nivelVisible(d) === "CRITICAL").length;
  const sinConexion = liveData.filter(residenciaSinDatos).length;
  const totalPages = Math.ceil(histFiltrado.length / pageSize) || 1;
  const paginatedHist = histFiltrado.slice((page - 1) * pageSize, page * pageSize);

  return (
    <div className="ra-page ra-local">
      <div className="ra-banner-clean" style={{ "--banner-image": `url(${homeIcon})` }}>
        <div style={{ display: "flex", alignItems: "center", gap: "20px" }}>
          <div className="ra-banner-icon-bg">
            <img src={homeIcon} alt="Departamentos" style={{ width: "90px", height: "90px", objectFit: "contain" }} />
          </div>
          <div>
            <h2 style={{ margin: 0, fontSize: "20px", color: "#f8fafc", fontWeight: 600 }}>Análisis de departamentos</h2>
            <p style={{ margin: "4px 0 8px", fontSize: "13px", color: "#8b94a5" }}>Monitoreo de riesgo en tiempo real</p>
            <span className="ra-badge-green" style={{ textTransform: "uppercase", fontSize: "11px", letterSpacing: "0.05em" }}>
              Admin Local
            </span>
          </div>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: "32px" }}>
          <BannerKPI icon={Home} valor={liveData.length} label="Departamentos" color="#d8b4fe" />
          <SeparadorKPI />
          <BannerKPI
            icon={AlertTriangle}
            valor={criticos}
            label="Críticos"
            color={criticos > 0 ? "#ef4444" : "#22c55e"}
          />
          <SeparadorKPI />
          <BannerKPI icon={WifiOff} valor={sinConexion} label="Sin conexión" color={COLOR_SIN_DATO} />
        </div>
      </div>

      {criticos > 0 && (
        <div className="ra-alerta-banner">
          <b>{criticos} departamento{criticos > 1 ? "s" : ""} en estado crítico</b> — revisar de inmediato
        </div>
      )}

      <div className="ra-view-toggle-bar">
        <button className={`ra-toggle-btn ${tab === "monitoreo" ? "active" : ""}`} onClick={() => setTab("monitoreo")}>
          <FiActivity /> Monitoreo en vivo
        </button>
        <button className={`ra-toggle-btn ${tab === "historial" ? "active" : ""}`} onClick={() => setTab("historial")}>
          <FiClock /> Registro de incidencias
        </button>
      </div>

      {tab === "monitoreo" && (
        <div className="ra-tabla-card">
          <div className="ra-tabla-wrap">
            <table className="ra-tabla">
              <thead>
                <tr>
                  <th>Nº Departamento</th>
                  <th>Residente</th>
                  <th>Nivel de riesgo</th>
                  <th>Score</th>
                  <th>Último evento</th>
                  <th>Estado ESP32</th>
                </tr>
              </thead>
              <tbody>
                {cargando ? (
                  <LoadingTableRow colSpan={6} />
                ) : liveData.length === 0 ? (
                  <EmptyTableRow colSpan={6} mensaje="Aún no hay unidades registradas para este edificio." />
                ) : liveData.map((d, i) => {
                  const online = !sensorOffline(d);
                  const sinDatos = residenciaSinDatos(d);
                  const nivel = nivelVisible(d);
                  return (
                    <tr key={d.location_id || i} style={sinDatos ? { opacity: 0.75 } : undefined}>
                      <td style={{ fontWeight: 500, color: "var(--text)" }}>{numeroDepto(d.location_id)}</td>
                      <td>{d.residente || nombrePorDepto.get(d.location_id) || "—"}</td>
                      <td><NivelBadge nivel={nivel} /></td>
                      <td style={{ color: sinDatos ? COLOR_SIN_DATO : NIVEL_COLOR[d.nivel], fontWeight: 600 }}>
                        {sinDatos ? "—" : (d.score || 0).toFixed(1)}
                      </td>
                      <td><FechaHora ts={d.ultima_conexion_esp32 || d.ultima_conexion} /></td>
                      <td className={online ? "ra-text-success" : "ra-text-danger"}>
                        {online ? "En línea" : "Offline"}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === "historial" && (
        <div className="ra-historial-container">
          <div className="ra-scope-bar">
            <span>Mostrando:</span>
            <span className="ra-scope-badge">
              {deptoSel ? `Departamento ${numeroDepto(deptoSel)}` : "Todos los departamentos"}
            </span>
          </div>

          <div className="ra-filter-bar-v2">
            <FiSliders color="#ae04fd" />

            <div className="ra-field">
              <label className="ra-field-label">Nº Departamento</label>
              <select className="ra-select-custom" value={deptoSel} onChange={(e) => setDeptoSel(e.target.value)}>
                <option value="">Todos los departamentos</option>
                {departamentos.map((id) => (
                  <option key={id} value={id}>{numeroDepto(id)}</option>
                ))}
              </select>
            </div>

            <select
              className="ra-select-custom"
              value={filtros.nivel}
              onChange={(e) => setFiltros((f) => ({ ...f, nivel: e.target.value }))}
            >
              <option value="">Todos los niveles</option>
              <option value="CRITICAL">Crítico</option>
              <option value="HIGH">Alto</option>
              <option value="MEDIUM">Medio</option>
              <option value="LOW">Normal</option>
            </select>

            <input
              type="date"
              className="ra-filtro-input1"
              value={filtros.fecha}
              onChange={(e) => setFiltros((f) => ({ ...f, fecha: e.target.value }))}
            />

            <button
              className="ra-filtro-clear-btn"
              onClick={() => { setDeptoSel(""); setFiltros({ nivel: "", fecha: "" }); }}
            >
              Limpiar
            </button>

            <span className="ra-count-tag">
              {cargando ? "Cargando..." : `${histFiltrado.length} registros`}
            </span>
          </div>

          <div className="ra-tabla-card">
            <div className="ra-tabla-wrap">
              <table className="ra-tabla">
                <thead>
                  <tr>
                    <th>Fecha / hora</th>
                    <th>Nº Departamento</th>
                    <th>Residente</th>
                    <th>Nivel</th>
                    <th>Detección</th>
                    <th>Estado</th>
                  </tr>
                </thead>
                <tbody>
                  {cargando ? (
                    <LoadingTableRow colSpan={6} mensaje="Cargando registros..." />
                  ) : paginatedHist.length === 0 ? (
                    <EmptyTableRow
                      colSpan={6}
                      mensaje={
                        errorHist ? "No se pudo cargar el historial. Inténtalo nuevamente."
                          : deptoSel ? "Aún no hay registro para este departamento."
                            : "Aún no hay registro para este edificio."
                      }
                    />
                  ) : paginatedHist.map((h, i) => (
                    <tr key={i}>
                      <td><FechaHora ts={h.timestamp} /></td>
                      <td style={{ fontWeight: 500, color: "var(--text)" }}>{numeroDepto(h.location_id)}</td>
                      <td>{h.residente || nombrePorDepto.get(h.location_id) || "—"}</td>
                      <td><NivelBadge nivel={h.nivel} /></td>
                      <td className={h.nivel === "CRITICAL" ? "ra-badge-danger-text" : ""}>
                        {h.fuego > 0 ? "Llama activa" : h.humo > 0 ? "Humo detectado" : "Variación de sensores"}
                      </td>
                      <td>
                        <span className={h.evacuacion_segura ? "ra-badge-purple" : "ra-badge-danger-text"}>
                          {h.evacuacion_segura ? "Normalizado" : "Requiere atención"}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="ra-table-footer">
              <span>Página {page} de {totalPages}</span>
              <div className="ra-pagination-buttons">
                <button disabled={page === 1} onClick={() => setPage((p) => p - 1)}>
                  <FiChevronLeft /> Anterior
                </button>
                <button disabled={page === totalPages} onClick={() => setPage((p) => p + 1)}>
                  Siguiente <FiChevronRight />
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function RiskAnalysis() {
  const role = localStorage.getItem("role") || "superadmin";
  const token = localStorage.getItem("access_token");

  if (role === "adminlocal") return <RiskAdminLocal token={token} />;
  return <RiskSuperAdmin token={token} />;
}