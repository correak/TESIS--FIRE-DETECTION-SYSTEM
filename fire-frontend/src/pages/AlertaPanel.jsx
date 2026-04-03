import React, { useState, useEffect } from 'react';
import API from "../services/api_fire"; 
import "../styles/alerta.css";

const AlertaPanel = () => {
  const [notificaciones, setNotificaciones] = useState([]);
  const [cargando, setCargando] = useState(true);

  const obtenerAlertas = async () => {
    try {
     
      const response = await API.get("auth/alertas/historial");
      
      setNotificaciones(response.data);
    } catch (error) {
      console.error("Error al traer el historial:", error.response?.data || error.message);
    } finally {
      setCargando(false);
    }
  };

  useEffect(() => {
    obtenerAlertas();
  }, []);

  if (cargando) return <div className="alerta-container"><h1>Cargando historial...</h1></div>;

  return (
    <div className="alerta-container">
      <div className="alerta-header">
        <h1>Historial de Notificaciones</h1>
        <button onClick={obtenerAlertas} className="tag-canal" style={{cursor: 'pointer'}}>
          Actualizar
        </button>
      </div>

      <div className="alerta-list">
        {notificaciones.length > 0 ? (
          notificaciones.map((alerta) => (
            <div key={alerta._id} className={`alerta-card ${alerta.nivel}`}>
              <div className="alerta-info">
                <h3>{alerta.tipo}: {alerta.nivel?.toUpperCase()}</h3>
                <p>Valor: <strong>{alerta.valor}</strong></p>
                <span className="alerta-fecha">{alerta.fecha}</span>
              </div>
              <div className="alerta-tags">
                {alerta.canales?.map(canal => (
                  <span key={canal} className="tag-canal">{canal}</span>
                ))}
              </div>
            </div>
          ))
        ) : (
          <p className="text-gray-400">No hay registros en la base de datos.</p>
        )}
      </div>
    </div>
  );
};

export default AlertaPanel;