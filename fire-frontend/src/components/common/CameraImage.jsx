import { useState, useEffect } from "react";
import { BiWifiOff } from "react-icons/bi";

export default function CameraImage({ src, alt = "", style = {}, filtroTermico = false, fallbackText = "Cámara inactiva" }) {
    const [error, setError] = useState(false);

    // resetea el error cada vez que cambia la URL (nueva cámara, reconexión, etc.)
    useEffect(() => {
        setError(false);
    }, [src]);

    if (error) {
        return (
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
    }

    return (
        <img
            src={src}
            alt={alt}
            style={style}
            onError={() => setError(true)}
        />
    );
}