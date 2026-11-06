import { getRole } from "./auth";

const clave = () => {
    const u = JSON.parse(localStorage.getItem("userData") || "{}");
    return `ultima_visita_alertas_${u._id || u.id || u.email || getRole()}`;
};

export const marcarAlertasVistas = () =>
    localStorage.setItem(clave(), new Date().toISOString());

export const getUltimaVisita = () => {
    const v = localStorage.getItem(clave());
    return v ? new Date(v) : new Date(0);
};

export const parseTs = (ts) => {
    if (!ts) return null;
    if (ts.includes("T")) {
        const d = new Date(/(Z|[+-]\d{2}:?\d{2})$/.test(ts) ? ts : `${ts}Z`);
        return isNaN(d.getTime()) ? null : d;
    }
    const [fecha, hora = "0:0:0"] = ts.split(" ");
    const [dd, mm, yyyy] = fecha.split("/").map(Number);
    const [h, mi, s] = hora.split(":").map(Number);
    if (!dd || !mm || !yyyy) return null;
    return new Date(Date.UTC(yyyy, mm - 1, dd, h + 5, mi || 0, s || 0));
};