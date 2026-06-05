import React, { useState, useEffect } from 'react';
import API from "../services/api_fire";
import "../styles/alerta.css";

const ITEMS_POR_PAGINA = 4;

const AlertaPanel = () => {
  const [notificaciones, setNotificaciones] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [paginaActual, setPaginaActual] = useState(1);
  const [mostrarFiltros, setMostrarFiltros] = useState(false);
  const [filtroNivel, setFiltroNivel] = useState('todos');

  const obtenerAlertas = async () => {
    setCargando(true);
    try {
      const response = await API.get("auth/alertas/historial");
      setNotificaciones(response.data);
    } catch (error) {
      console.error("Error:", error.response?.data || error.message);
    } finally {
      setCargando(false);
    }
  };

  useEffect(() => { obtenerAlertas(); }, []);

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
      `🚨 Alerta FireSy\nTipo: ${alerta.tipo} - ${alerta.nivel?.toUpperCase()}\nValor: ${alerta.valor}\nFecha: ${alerta.fecha}`
    );
    window.open(`https://wa.me/?text=${texto}`, '_blank');
  };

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
      <div className="alerta-header">
        <h1 className="alerta-titulo">Alertas</h1>
        <div className="alerta-header-divider"></div>
        <div className="alerta-header-actions">
          <button className="btn-campana" onClick={obtenerAlertas} title="Actualizar alertas">
            <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24"
              fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/>
              <path d="M13.73 21a2 2 0 0 1-3.46 0"/>
            </svg>
            {notificaciones.filter(a => a.nivel?.toLowerCase() === 'critico').length > 0 && (
              <span className="campana-badge">
                {notificaciones.filter(a => a.nivel?.toLowerCase() === 'critico').length}
              </span>
            )}
          </button>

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
            return (
              <div key={alerta._id} className={`alerta-card ${nivel}`}>
                <div className="alerta-info">
                  <h3 className="alerta-tipo">
                    {alerta.tipo} : <span>{alerta.nivel?.toUpperCase()}</span>
                  </h3>
                  <p className="alerta-valor">Valor : {alerta.valor}</p>
                  <div className="alerta-fecha-row">
                    <span className="alerta-fecha">{dia}</span>
                    <span className="alerta-hora">{hora}</span>
                  </div>
                </div>
                <div className="alerta-acciones">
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