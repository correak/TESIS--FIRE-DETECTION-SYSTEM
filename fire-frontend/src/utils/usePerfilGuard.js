import { useEffect } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { getUser } from "./auth";
import { useToastGlobal } from "../components/ui/ToastContext";

const RUTAS_LIBRES = ["/configuracion-perfil", "/login", "/registro"];

export function usePerfilGuard() {
    const navigate = useNavigate();
    const location = useLocation();
    const { showToast } = useToastGlobal();

    useEffect(() => {
        const user = getUser();
        if (!user) return;

        const perfilIncompleto = !user.dni || !user.telefono || !user.vivienda?.location_id;
        const enRutaLibre = RUTAS_LIBRES.includes(location.pathname);

        if (perfilIncompleto && !enRutaLibre) {
            showToast(
                "Perfil incompleto",
                "Debes completar tus datos antes de continuar",
                "warning"
            );
            navigate("/configuracion-perfil");
        }
    }, [location.pathname]);
}