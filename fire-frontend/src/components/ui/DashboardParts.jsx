import { GrNext } from "react-icons/gr";

export function Panel({ title, right, children, footer, bodyStyle, style }) {
    return (
        <div className="db-panel" style={style}>
            {title && (
                <div className="db-panel-head">
                    <span>{title}</span>
                    {right}
                </div>
            )}
            <div className="db-panel-body" style={bodyStyle}>{children}</div>
            {footer && <div className="db-panel-foot">{footer}</div>}
        </div>
    );
}

export function HeroBanner({ fondo, icon, nombre, subtitulo, badge, accion, metricas = [] }) {
    const acento = "#2be606";
    return (
        <>
            <div className="db-hero">
                <div className="db-hero-bg" style={{ backgroundImage: `url(${fondo})` }} />
                <div className="db-hero-glow" style={{ background: `radial-gradient(ellipse at 50% 35%, ${acento}26 0%, transparent 60%)` }} />

                {accion && (
                    <button className="db-hero-action" onClick={accion.onClick}>
                        {accion.label} <GrNext size={10} />
                    </button>
                )}

                <div className="db-hero-content">
                    <img src={icon} alt="" className="db-hero-icon" />

                    <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 8, flexWrap: "wrap" }}>
                        <span style={{
                            fontSize: 9, fontWeight: 800, letterSpacing: "0.06em", textTransform: "uppercase",
                            padding: "3px 9px", borderRadius: 99, color: "#fff",
                            background: `${acento}99`, border: `1px solid ${acento}`,
                        }}>{badge}</span>
                        <span style={{ fontSize: 13, fontWeight: 700, color: acento }}>{subtitulo}</span>
                    </div>

                    <h1 className="db-hero-title">{nombre}</h1>

                    {metricas.length > 0 && (
                        <div style={{
                            display: "flex", alignItems: "center", justifyContent: "center",
                            flexWrap: "wrap", rowGap: 12, marginTop: 6, maxWidth: "100%",
                        }}>
                            {metricas.map((m, i) => (
                                <div key={m.label} style={{
                                    display: "flex", alignItems: "center", gap: 7, padding: "0 16px",
                                    borderLeft: i > 0 ? "1px solid rgba(255,255,255,0.15)" : "none",
                                }}>
                                    {m.Icon && <m.Icon size={17} color="#8593b3" />}
                                    <span style={{ fontSize: 16, fontWeight: 800, color: "#fff" }}>{m.val}</span>
                                    {m.sub && <span style={{ fontSize: 11, color: "#8f9399", marginLeft: -3 }}>{m.sub}</span>}
                                    <span style={{ fontSize: 12, color: "#9aa8c7", fontWeight: 500 }}>{m.label}</span>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            </div>
            <div className="db-divider" />
        </>
    );
}