export const urlSnapshotProxy = (ip) => {
    if (!ip || !ip.trim()) return null;
    try {
        const limpio = ip.trim();
        const u = new URL(/^https?:\/\//i.test(limpio) ? limpio : `http://${limpio}`);
        const base = (import.meta.env.VITE_CAM_PROXY_URL || import.meta.env.VITE_API_URL || "").replace(/\/+$/, "");
        return `${base}/cam/${u.hostname}/shot.jpg?port=${u.port || 8080}`;
    } catch {
        return null;
    }
};

export const urlStreamProxy = (ip) => {
    if (!ip || !ip.trim()) return null;
    try {
        const limpio = ip.trim();
        const u = new URL(/^https?:\/\//i.test(limpio) ? limpio : `http://${limpio}`);
        const base = (import.meta.env.VITE_CAM_PROXY_URL || import.meta.env.VITE_API_URL || "").replace(/\/+$/, "");
        return `${base}/cam/${u.hostname}/video?port=${u.port || 8080}`;
    } catch {
        return null;
    }
};