import axios from "axios";

const API = axios.create({
  baseURL: import.meta.env.VITE_API_URL,
});

// Adjunta el token a cada petición
API.interceptors.request.use((config) => {
  const token = localStorage.getItem("access_token");
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// Detecta cuando el backend no responde y avisa a toda la app
let serverDownNotified = false;

API.interceptors.response.use(
  (response) => {
    // El servidor respondió: permitimos avisar de nuevo si se cae otra vez
    serverDownNotified = false;
    return response;
  },
  (error) => {
    const isServerDown =
      !error.response ||
      error.code === "ERR_NETWORK" ||
      error.response?.status >= 502;

    // Evita abrir el modal varias veces si fallan peticiones simultáneas
    if (isServerDown && !serverDownNotified) {
      serverDownNotified = true;
      window.dispatchEvent(new CustomEvent("firesy:server-down"));
    }
    return Promise.reject(error);
  }
);

export default API;