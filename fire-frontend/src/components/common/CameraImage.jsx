import { useState, useEffect } from "react";
import { BiWifiOff } from "react-icons/bi";

export default function CameraImage({
    src, alt = "", style = {}, fallbackText = "Cámara inactiva",
    refreshMs = 2000, maxFails = 3,
}) {
    const [frame, setFrame] = useState(null);
    const [failed, setFailed] = useState(false);

    useEffect(() => {
        setFrame(null);
        setFailed(false);
        if (!src) return;

        let cancelado = false;
        let timer;
        let fails = 0;
        const sep = src.includes("?") ? "&" : "?";

        const cargar = () => {
            if (document.hidden) {
                timer = setTimeout(cargar, refreshMs);
                return;
            }
            const img = new Image();
            img.onload = () => {
                if (cancelado) return;
                fails = 0;
                setFailed(false);
                setFrame(img.src);
                timer = setTimeout(cargar, refreshMs);
            };
            img.onerror = () => {
                if (cancelado) return;
                fails += 1;
                if (fails >= maxFails) setFailed(true);
                timer = setTimeout(cargar, refreshMs);
            };
            img.src = `${src}${sep}t=${Date.now()}`;
        };

        cargar();
        return () => { cancelado = true; clearTimeout(timer); };
    }, [src, refreshMs, maxFails]);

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

    if (!src || failed) return fallback;
    if (!frame) return <div style={{ position: "absolute", inset: 0, background: "#0b1120" }} />;

    return <img src={frame} alt={alt} style={style} />;
}