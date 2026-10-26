import { useState, useEffect } from "react";
import { BiWifiOff } from "react-icons/bi";

export default function CameraImage({
    src, alt = "", style = {}, fallbackText = "Cámara inactiva", refreshMs = 2000,
}) {
    const [error, setError] = useState(false);
    const [tick, setTick] = useState(() => Date.now());

    // Refresca el snapshot y reintenta automáticamente tras un fallo
    useEffect(() => {
        if (!src) return;
        const id = setInterval(() => setTick(Date.now()), refreshMs);
        return () => clearInterval(id);
    }, [src, refreshMs]);

    useEffect(() => { setError(false); }, [src]);

    const fallback = (
        <div style={{
            width: "100%", height: "100%",
            display: "flex", flexDirection: "column",
            alignItems: "center", justifyContent: "center",
            gap: 6, color: "#64748b", background: "#0b1120",
            position: "absolute", inset: 0,
        }}>
            {fallbackText && <BiWifiOff size={22} />}
            {fallbackText && <span style={{ fontSize: 11 }}>{fallbackText}</span>}
        </div>
    );

    if (!src) return fallback;

    const sep = src.includes("?") ? "&" : "?";

    return (
        <>
            <img
                src={`${src}${sep}t=${tick}`}
                alt={alt}
                style={{ ...style, visibility: error ? "hidden" : "visible" }}
                onLoad={() => setError(false)}
                onError={() => setError(true)}
            />
            {error && fallback}
        </>
    );
}