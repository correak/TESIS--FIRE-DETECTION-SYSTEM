import API from "./api_fire";

// Cámaras
export const registrarCamara = (data) => API.post("/monitoreo/cameras", data);
export const obtenerCamaras = (locationId) => API.get(`/monitoreo/cameras/${locationId}`);
export const obtenerCamarasUsuario = () => API.get("/monitoreo/cameras/user/me");
export const actualizarCamara = (cameraId, data) => API.put(`/monitoreo/cameras/${cameraId}`, data);
export const eliminarCamara = (cameraId) => API.delete(`/monitoreo/cameras/${cameraId}`);

// Detección
export const detectarImagen = (formData) => API.post("/monitoreo/detect/image", formData, {
    headers: { "Content-Type": "multipart/form-data" }
});

export const detectarStream = (streamUrl, locationId, tipo = "rgb", cameraId = "") =>
    API.post(`/monitoreo/detect/stream?stream_url=${encodeURIComponent(streamUrl)}&location_id=${locationId}&tipo_camara=${tipo}&camera_id=${cameraId}`);

// Historial

export const obtenerHistorial = (params) =>
    api.get("/monitoreo/historial/tabla", { params });

// Monitor en vivo
export const obtenerMonitorLive = () => API.get("/monitoreo/monitor/live");

// Descargar video evidencia
export const descargarVideoEvidencia = (locationId) =>
    API.get(`/monitoreo/evidencia/video/${locationId}`, { responseType: "blob" });

export const obtenerAlertasRecientes = () => API.get("/monitoreo/alertas/recientes");

export const obtenerCamarasReporte = () => API.get("/auth/camaras/reportes");
export const obtenerDispositivosReporte = () => API.get("/auth/dispositivos/reportes");