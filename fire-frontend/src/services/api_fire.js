import axios from "axios";
import { reportarFalloRed, reportarExito } from "../utils/serverStatus";

const API = axios.create({
  baseURL: import.meta.env.VITE_API_URL,
});

API.interceptors.request.use((config) => {
  const token = localStorage.getItem("access_token");
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

API.interceptors.response.use(
  (response) => {
    reportarExito();
    return response;
  },
  (error) => {
    const status = error.response?.status;
    const sinRespuesta = !error.response && !axios.isCancel(error);
    const servidorMalo = [502, 503, 504].includes(status);

    if (sinRespuesta || error.code === "ERR_NETWORK" || servidorMalo) {
      reportarFalloRed();
    }
    return Promise.reject(error);
  }
);

export default API;