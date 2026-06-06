import React, { useState, useEffect } from 'react';
import { FaCheck, FaCheckCircle, FaTimes } from "react-icons/fa";
import API from "../services/api_fire";
import "../styles/alerta.css";
import { getRole } from "../utils/auth";

const ITEMS_POR_PAGINA = 4;

const SOLICITUDES_PRUEBA = [
    { _id: "1", usuario: "Usuario 1", tipo: "Soporte de atención", fecha: "2026-03-26T00:53:00", leida: false },
    { _id: "2", usuario: "Usuario 2", tipo: "Soporte de atención", fecha: "2026-04-01T10:20:00", leida: false },
    { _id: "3", usuario: "Usuario 3", tipo: "Soporte de atención", fecha: "2026-04-15T15:37:00", leida: false },
    { _id: "4", usuario: "Usuario 5", tipo: "Soporte de atención", fecha: "2026-05-06T20:20:00", leida: false },
];

const ALERTAS_PRUEBA = [
    { _id: "a1", tipo: "Humo", nivel: "CRITICO", valor: "77.89%", fecha: "2026-03-26T00:53:00" },
    { _id: "a2", tipo: "Temperatura", nivel: "ADVERTENCIA", valor: "45.2°C", fecha: "2026-04-01T10:20:00" },
    { _id: "a3", tipo: "Gas", nivel: "CRITICO", valor: "320 ppm", fecha: "2026-04-15T15:37:00" },
    { _id: "a4", tipo: "Humo", nivel: "INFORMATIVO", valor: "12.3%", fecha: "2026-05-06T20:20:00" },
    { _id: "a5", tipo: "CO", nivel: "CRITICO", valor: "45 ppm", fecha: "2026-05-20T08:15:00" },
    { _id: "a6", tipo: "Temperatura", nivel: "ADVERTENCIA", valor: "51.7°C", fecha: "2026-06-01T14:30:00" },
];

const tiempoRelativo = (fechaStr) => {
    if (!fechaStr) return '';
    const ahora = new Date();
    const fecha = new Date(fechaStr);
    const diff = Math.floor((ahora - fecha) / 1000);
    if (diff < 60) return `hace ${diff}s`;
    if (diff < 3600) return `hace ${Math.floor(diff / 60)} min`;
    if (diff < 86400) return `hace ${Math.floor(diff / 3600)}h`;
    return `hace ${Math.floor(diff / 86400)}d`;
};

function ModalBandeja({ onCerrar }) {
    const [solicitudes, setSolicitudes] = useState(SOLICITUDES_PRUEBA);

    const marcarLeida = (id) => {
        setSolicitudes(prev => prev.map(s => s._id === id ? { ...s, leida: true } : s));
    };

    const formatearFecha = (fechaStr) => {
        if (!fechaStr) return { dia: '', hora: '' };
        const fecha = new Date(fechaStr);
        const dia = fecha.toLocaleDateString('es-PE', { day: '2-digit', month: '2-digit', year: 'numeric' });
        const hora = fecha.toLocaleTimeString('es-PE', { hour: '2-digit', minute: '2-digit' });
        return { dia, hora };
    };

    const noLeidas = solicitudes.filter(s => !s.leida).length;

    return (
        <div className="bandeja-overlay" onClick={onCerrar}>
            <div className="bandeja-modal" onClick={e => e.stopPropagation()}>
                <div className="bandeja-header">
                    <div>
                        <h2 className="bandeja-titulo">Bandeja de solicitudes</h2>
                        {noLeidas > 0 && (
                            <p className="bandeja-subtitulo">{noLeidas} solicitud{noLeidas !== 1 ? 'es' : ''} sin atender</p>
                        )}
                    </div>
                    <button className="bandeja-close" onClick={onCerrar}>
                        <FaTimes />
                    </button>
                </div>
                <div className="bandeja-divider"></div>
                <div className="bandeja-lista">
                    {solicitudes.map(s => {
                        const { dia, hora } = formatearFecha(s.fecha);
                        return (
                            <div key={s._id} className={`bandeja-card ${s.leida ? 'leida' : ''}`}>
                                <div className="bandeja-card-info">
                                    <h3 className="bandeja-card-tipo">{s.tipo}</h3>
                                    <p className="bandeja-card-usuario">{s.usuario}</p>
                                    <div className="bandeja-card-fecha">
                                        <span>{dia}</span>
                                        <span>{hora}</span>
                                        <span className="bandeja-relativo">{tiempoRelativo(s.fecha)}</span>
                                    </div>
                                </div>
                                <button
                                    className={`bandeja-btn-recibido ${s.leida ? 'leida' : ''}`}
                                    onClick={() => marcarLeida(s._id)}
                                    disabled={s.leida}
                                >
                                    {s.leida && <FaCheck style={{ marginRight: '4px' }} />}
                                    {s.leida ? 'Atendido' : 'Recibido'}
                                </button>
                            </div>
                        );
                    })}
                </div>
            </div>
        </div>
    );
}

const AlertaPanel = () => {
    const role = getRole(); // ← aquí arriba, una sola vez
    const [notificaciones, setNotificaciones] = useState([]);
    const [cargando, setCargando] = useState(true);
    const [paginaActual, setPaginaActual] = useState(1);
    const [mostrarFiltros, setMostrarFiltros] = useState(false);
    const [filtroNivel, setFiltroNivel] = useState('todos');
    const [alertasLeidas, setAlertasLeidas] = useState(new Set());
    const [mostrarBandeja, setMostrarBandeja] = useState(false);

    const obtenerAlertas = async () => {
        setCargando(true);
        try {
            const response = await API.get("auth/alertas/historial");
            if (response.data && response.data.length > 0) {
                setNotificaciones(response.data);
            } else {
                setNotificaciones(ALERTAS_PRUEBA);
            }
        } catch (error) {
            console.error("Error:", error.response?.data || error.message);
            setNotificaciones(ALERTAS_PRUEBA);
        } finally {
            setCargando(false);
        }
    };

    useEffect(() => { obtenerAlertas(); }, []);

    const marcarLeida = (id) => {
        setAlertasLeidas(prev => new Set([...prev, id]));
    };

    const alertasFiltradas = filtroNivel === 'todos'
        ? notificaciones
        : notificaciones.filter(a => a.nivel?.toLowerCase() === filtroNivel);

    const totalPaginas = Math.max(1, Math.ceil(alertasFiltradas.length / ITEMS_POR_PAGINA));
    const inicio = (paginaActual - 1) * ITEMS_POR_PAGINA;
    const alertasPagina = alertasFiltradas.slice(inicio, inicio + ITEMS_POR_PAGINA);

    const cambiarPagina = (nueva) => {
        if (nueva >= 1 && nueva <= totalPaginas) setPaginaActual(nueva);
    };

    const formatearFecha = (fechaStr) => {
        if (!fechaStr) return { dia: '', hora: '' };
        const fecha = new Date(fechaStr);
        const dia = fecha.toLocaleDateString('es-PE', { day: '2-digit', month: '2-digit', year: 'numeric' });
        const hora = fecha.toLocaleTimeString('es-PE', { hour: '2-digit', minute: '2-digit' });
        return { dia, hora };
    };

    const abrirWhatsApp = (alerta) => {
        const texto = encodeURIComponent(
            `[ALERTA FireSy] Tipo: ${alerta.tipo} - ${alerta.nivel?.toUpperCase()}\nValor: ${alerta.valor}\nFecha: ${alerta.fecha}`
        );
        window.open(`https://wa.me/?text=${texto}`, '_blank');
    };

    const criticasNoLeidas = notificaciones.filter(a =>
        a.nivel?.toLowerCase() === 'critico' && !alertasLeidas.has(a._id)
    ).length;

    if (cargando) {
        return (
            <div className="alerta-container">
                <div className="alerta-loading">
                    <div className="alerta-spinner"></div>
                    <p>Cargando alertas...</p>
                </div>
            </div>
        );
    }

    return (
        <div className="alerta-container">
            {mostrarBandeja && <ModalBandeja onCerrar={() => setMostrarBandeja(false)} />}

            <div className="alerta-header">
                <h1 className="alerta-titulo">Alertas</h1>
                <div className="alerta-header-divider"></div>
                <div className="alerta-header-actions">
                    {role !== 'user' && (
                        <button className="btn-campana" onClick={() => setMostrarBandeja(true)} title="Bandeja de solicitudes">
                            <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24"
                                fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/>
                                <path d="M13.73 21a2 2 0 0 1-3.46 0"/>
                            </svg>
                            {criticasNoLeidas > 0 && (
                                <span className="campana-badge">{criticasNoLeidas}</span>
                            )}
                        </button>
                    )}

                    <div className="filtros-wrapper">
                        <button
                            className={`btn-filtros ${mostrarFiltros ? 'activo' : ''}`}
                            onClick={() => setMostrarFiltros(!mostrarFiltros)}
                        >
                            <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24"
                                fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                <polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3"/>
                            </svg>
                            Filtros
                            <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24"
                                fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
                                className={`chevron ${mostrarFiltros ? 'rotado' : ''}`}>
                                <polyline points="6 9 12 15 18 9"/>
                            </svg>
                        </button>

                        {mostrarFiltros && (
                            <div className="filtros-dropdown">
                                {['todos', 'critico', 'advertencia', 'informativo'].map(nivel => (
                                    <button
                                        key={nivel}
                                        className={`filtro-opcion ${filtroNivel === nivel ? 'activo' : ''} ${nivel}`}
                                        onClick={() => { setFiltroNivel(nivel); setPaginaActual(1); setMostrarFiltros(false); }}
                                    >
                                        {nivel.charAt(0).toUpperCase() + nivel.slice(1)}
                                    </button>
                                ))}
                            </div>
                        )}
                    </div>
                </div>
            </div>

            <div className="alerta-list">
                {alertasPagina.length > 0 ? (
                    alertasPagina.map((alerta) => {
                        const nivel = alerta.nivel?.toLowerCase() || 'informativo';
                        const { dia, hora } = formatearFecha(alerta.fecha);
                        const esCritico = nivel === 'critico';
                        const esLeida = alertasLeidas.has(alerta._id);
                        return (
                            <div
                                key={alerta._id}
                                className={`alerta-card ${nivel} ${esCritico && !esLeida ? 'pulso-critico' : ''} ${esLeida ? 'alerta-leida' : ''}`}
                            >
                                <div className="alerta-info">
                                    <h3 className="alerta-tipo">
                                        {alerta.tipo} : <span>{alerta.nivel?.toUpperCase()}</span>
                                    </h3>
                                    <p className="alerta-valor">Valor : {alerta.valor}</p>
                                    <div className="alerta-fecha-row">
                                        <span className="alerta-fecha">{dia}</span>
                                        <span className="alerta-hora">{hora}</span>
                                        <span className="alerta-relativo">{tiempoRelativo(alerta.fecha)}</span>
                                    </div>
                                </div>
                                <div className="alerta-acciones">
                                    {!esLeida && (
                                        <button
                                            className="btn-marcar-leida"
                                            onClick={() => marcarLeida(alerta._id)}
                                            title="Marcar como atendida"
                                        >
                                            <FaCheck />
                                        </button>
                                    )}
                                    {esLeida && (
                                        <span className="alerta-atendida-badge">
                                            <FaCheckCircle style={{ marginRight: '4px' }} /> Atendida
                                        </span>
                                    )}
                                    <button className="btn-whatsapp" onClick={() => abrirWhatsApp(alerta)}>
                                        WHATSAPP
                                    </button>
                                </div>
                            </div>
                        );
                    })
                ) : (
                    <div className="alerta-vacia">
                        <p>No hay alertas registradas.</p>
                    </div>
                )}
            </div>

            {alertasFiltradas.length > 0 && (
                <div className="alerta-paginacion">
                    <button className="pag-btn" onClick={() => cambiarPagina(paginaActual - 1)} disabled={paginaActual === 1}>
                        <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24"
                            fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <polyline points="15 18 9 12 15 6"/>
                        </svg>
                    </button>
                    <span className="pag-info">{paginaActual} / {totalPaginas}</span>
                    <button className="pag-btn" onClick={() => cambiarPagina(paginaActual + 1)} disabled={paginaActual === totalPaginas}>
                        <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24"
                            fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <polyline points="9 18 15 12 9 6"/>
                        </svg>
                    </button>
                </div>
            )}
        </div>
    );
};

export default AlertaPanel;