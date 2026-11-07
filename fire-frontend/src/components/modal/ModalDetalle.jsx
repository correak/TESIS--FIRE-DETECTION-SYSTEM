import { useEffect } from "react";
import { createPortal } from "react-dom";
import { BiX } from "react-icons/bi";

const TONOS = { ok: "#22c55e", off: "#ef4444" };

export default function ModalDetalle({ isOpen, onClose, titulo, subtitulo, icono, secciones = [] }) {
    useEffect(() => {
        if (!isOpen) return;
        const onKey = (e) => e.key === "Escape" && onClose?.();
        window.addEventListener("keydown", onKey);
        return () => window.removeEventListener("keydown", onKey);
    }, [isOpen, onClose]);

    if (!isOpen) return null;

    return createPortal(
        <div
            onClick={onClose}
            style={{
                position: "fixed", inset: 0, zIndex: 99999,
                display: "flex", alignItems: "center", justifyContent: "center",
                background: "rgba(0, 0, 0, 0.76)", backdropFilter: "blur(4px)",
                fontFamily: "Inter, sans-serif",
            }}
        >
            <div
                onClick={(e) => e.stopPropagation()}
                style={{
                    width: "90%", maxWidth: 640, background: "#0b0f19",
                    borderRadius: 1, boxShadow: "0 20px 50px rgba(0,0,0,0.5)",
                    color: "#d2d4d6", display: "flex", flexDirection: "column",
                    maxHeight: "90vh", overflowY: "auto", overflowX: "hidden",
                }}
            >
                {/* Header */}
                <div style={{
                    position: "relative", overflow: "hidden", padding: "20px 28px",
                    display: "flex", alignItems: "center", justifyContent: "space-between",
                    borderBottom: "1px solid rgba(124, 58, 237, 0.2)",
                }}>
                    {icono && (
                        <div style={{
                            position: "absolute", inset: 0,
                            backgroundImage: `url(${icono})`,
                            backgroundSize: "cover", backgroundPosition: "center",
                            filter: "blur(16px) brightness(0.28) saturate(1.4)",
                            transform: "scale(1.5)", zIndex: 0,
                        }} />
                    )}
                    <div style={{
                        position: "absolute", inset: 0, zIndex: 1,
                        background: "linear-gradient(90deg, rgba(165,85,211,0.45) 0%, rgba(29,26,46,0.3) 50%, rgba(41,38,63,0.6) 100%)",
                    }} />

                    <div style={{ display: "flex", alignItems: "center", gap: 16, position: "relative", zIndex: 2 }}>
                        {icono && (
                            <div style={{
                                width: 52, height: 52, flexShrink: 0, background: "rgba(0,0,0,0.3)",
                                borderRadius: "50%", padding: 6, display: "flex",
                                alignItems: "center", justifyContent: "center",
                            }}>
                                <img src={icono} alt="" style={{ width: "100%", height: "100%", objectFit: "contain" }} />
                            </div>
                        )}
                        <div>
                            <h2 style={{ margin: 0, fontSize: 18, fontWeight: 700, lineHeight: 1.2 }}>{titulo}</h2>
                            {subtitulo && (
                                <p style={{ margin: "3px 0 0", fontSize: 12, color: "#cbd5e1", fontWeight: 500 }}>
                                    {subtitulo}
                                </p>
                            )}
                        </div>
                    </div>

                    <button
                        onClick={onClose}
                        style={{
                            background: "rgba(0,0,0,0.3)", border: "none", color: "#94a3b8",
                            cursor: "pointer", fontSize: 18, width: 32, height: 32,
                            borderRadius: "50%", display: "flex", alignItems: "center",
                            justifyContent: "center", position: "relative", zIndex: 2,
                        }}
                    >
                        <BiX />
                    </button>
                </div>

                {/* Secciones con cuadros */}
                <div style={{ padding: "24px 28px 28px" }}>
                    {secciones.map((sec) => (
                        <div key={sec.titulo} style={{ marginBottom: 22 }}>
                            <h3 style={{
                                margin: "0 0 10px", fontSize: 14, fontWeight: 700, color: "#f8fafc",
                            }}>
                                {sec.titulo}
                            </h3>

                            <div style={{
                                display: "grid",
                                gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))",
                                gap: 10,
                            }}>
                                {sec.campos.map((c) => (
                                    <div
                                        key={c.label}
                                        style={{
                                            gridColumn: c.full ? "1 / -1" : "auto",
                                            minWidth: 0,
                                            background: "#0f1424",
                                            border: "1px solid #1a223600",
                                            borderRadius: 8,
                                            padding: "10px 14px",
                                        }}
                                    >
                                        <p style={{ margin: "0 0 3px", fontSize: 11, color: "#64748b", fontWeight: 500 }}>
                                            {c.label}
                                        </p>
                                        <p style={{
                                            margin: 0, fontSize: 13, fontWeight: 600,
                                            wordBreak: "break-word",
                                            fontFamily: c.mono ? "monospace" : "inherit",
                                            color: TONOS[c.tone] || "#cdd1d4",
                                        }}>
                                            {c.value || "—"}
                                        </p>
                                    </div>
                                ))}
                            </div>
                        </div>
                    ))}

                    <div style={{
                        display: "flex", justifyContent: "flex-end",
                        marginTop: 6, paddingTop: 16, borderTop: "1px solid #1e293b",
                    }}>
                        <button
                            type="button"
                            onClick={onClose}
                            style={{
                                background: "#9436f1", color: "#fff", border: "none",
                                padding: "10px 24px", borderRadius: 99, fontSize: 14,
                                fontWeight: 600, cursor: "pointer",
                            }}
                        >
                            Cerrar
                        </button>
                    </div>
                </div>
            </div>
        </div>,
        document.body
    );
}