import { useState } from "react";
import { FaTimes, FaVideo, FaVideoSlash } from "react-icons/fa";
import "../../styles/modalCamaras.css";

const CAMARAS_PRUEBA = [
    { id: "CAM-01", nodo: "Nodo S-01", ubicacion: "Zona Norte · Exterior", tipo: "RGB 4K", resolucion: "3840 × 2160", protocolo: "TCP/IP", estado: "Activa" },
    { id: "CAM-02", nodo: "Nodo S-02", ubicacion: "Zona Norte · Interior", tipo: "FLIR IR", resolucion: "320 × 240", protocolo: "TCP/IP", estado: "Activa" },
    { id: "CAM-03", nodo: "Nodo S-04", ubicacion: "Zona Sur · Exterior", tipo: "RGB 4K", resolucion: "3840 × 2160", protocolo: "TCP/IP", estado: "Activa" },
    { id: "CAM-06", nodo: "Nodo S-07", ubicacion: "Zona Oeste · Interior", tipo: "FLIR IR", resolucion: "320 × 240", protocolo: "TCP/IP", estado: "Activa" },
    { id: "CAM-04", nodo: "Nodo S-05", ubicacion: "Zona Oeste · Exterior", tipo: "FLIR IR", resolucion: "320 × 240", protocolo: "TCP/IP", estado: "Sin señal" },
    { id: "CAM-05", nodo: "Nodo S-06", ubicacion: "Zona Este · Interior", tipo: "RGB 4K", resolucion: "3840 × 2160", protocolo: "TCP/IP", estado: "Error HW" },
    { id: "CAM-07", nodo: "Nodo S-08", ubicacion: "Zona Central · Ext.", tipo: "RGB 4K", resolucion: "1920 × 1080", protocolo: "TCP/IP", estado: "Offline" },
];

const ITEMS_POR_PAGINA = 5;

const estadoBadgeClass = (estado) => {
    switch (estado) {
        case "Activa": return "badge-activa";
        case "Sin señal": return "badge-sin-senal";
        case "Error HW": return "badge-error";
        case "Offline": return "badge-offline";
        default: return "";
    }
};

const tipoBadgeClass = (tipo) => {
    return tipo === "FLIR IR" ? "badge-tipo-flir" : "badge-tipo-rgb";
};

export default function ModalCamaras({ isOpen, onClose }) {
    const [pagina, setPagina] = useState(1);

    if (!isOpen) return null;

    const activas = CAMARAS_PRUEBA.filter(c => c.estado === "Activa");
    const inactivas = CAMARAS_PRUEBA.filter(c => c.estado !== "Activa");
    const todas = [...activas, ...inactivas];
    const totalPaginas = Math.max(1, Math.ceil(todas.length / ITEMS_POR_PAGINA));
    const inicio = (pagina - 1) * ITEMS_POR_PAGINA;
    const camarasPagina = todas.slice(inicio, inicio + ITEMS_POR_PAGINA);

    const renderTabla = (lista, seccionActiva) => {
        const visibles = lista.filter(c => camarasPagina.find(p => p.id === c.id));
        if (visibles.length === 0) return null;
        return (
            <div className={`cam-seccion ${seccionActiva ? 'cam-seccion-activa' : 'cam-seccion-inactiva'}`}>
                <div className="cam-seccion-titulo">
                    {seccionActiva
                        ? <><FaVideo /> Cámaras Activas</>
                        : <><FaVideoSlash /> Cámaras Inactivas / Falla</>
                    }
                    <span className={`cam-badge ${seccionActiva ? 'cam-badge-verde' : 'cam-badge-naranja'}`}>
                        {lista.length}
                    </span>
                </div>
                <table className="cam-tabla">
                    <thead>
                        <tr>
                            <th>ID / NODO</th>
                            <th>UBICACIÓN</th>
                            <th>TIPO</th>
                            <th>RESOLUCIÓN</th>
                            <th>PROTOCOLO</th>
                            <th>ESTADO</th>
                            <th>ACC.</th>
                        </tr>
                    </thead>
                    <tbody>
                        {visibles.map(cam => (
                            <tr key={cam.id}>
                                <td>
                                    <strong className="cam-id">{cam.id}</strong>
                                    <br />
                                    <small className="cam-nodo">{cam.nodo}</small>
                                </td>
                                <td className="cam-ubicacion">{cam.ubicacion}</td>
                                <td>
                                    <span className={`cam-tipo-badge ${tipoBadgeClass(cam.tipo)}`}>
                                        {cam.tipo}
                                    </span>
                                </td>
                                <td className="cam-resolucion">{cam.resolucion}</td>
                                <td className="cam-protocolo">{cam.protocolo}</td>
                                <td>
                                    <span className={`cam-estado-badge ${estadoBadgeClass(cam.estado)}`}>
                                        {cam.estado}
                                    </span>
                                </td>
                                <td className="cam-acciones">
                                    <button className="cam-btn-edit" title="Editar">
                                        <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24"
                                            fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                            <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/>
                                            <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>
                                        </svg>
                                    </button>
                                    <button className="cam-btn-delete" title="Eliminar">
                                        <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24"
                                            fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                            <polyline points="3 6 5 6 21 6"/>
                                            <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/>
                                            <path d="M10 11v6M14 11v6"/>
                                            <path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/>
                                        </svg>
                                    </button>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        );
    };

    return (
        <div className="cam-overlay" onClick={onClose}>
            <div className="cam-modal" onClick={e => e.stopPropagation()}>
                <div className="cam-header">
                    <h2 className="cam-titulo">Reporte de cámaras</h2>
                    <button className="cam-close" onClick={onClose}>
                        <FaTimes />
                    </button>
                </div>
                <div className="cam-divider"></div>

                <div className="cam-contenido">
                    {renderTabla(activas, true)}
                    {renderTabla(inactivas, false)}
                </div>

                <div className="cam-paginacion">
                    <button className="pag-btn" onClick={() => setPagina(p => Math.max(1, p - 1))} disabled={pagina === 1}>
                        <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24"
                            fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <polyline points="15 18 9 12 15 6"/>
                        </svg>
                    </button>
                    <span className="pag-info">{pagina} / {totalPaginas}</span>
                    <button className="pag-btn" onClick={() => setPagina(p => Math.min(totalPaginas, p + 1))} disabled={pagina === totalPaginas}>
                        <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24"
                            fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <polyline points="9 18 15 12 9 6"/>
                        </svg>
                    </button>
                </div>
            </div>
        </div>
    );
}