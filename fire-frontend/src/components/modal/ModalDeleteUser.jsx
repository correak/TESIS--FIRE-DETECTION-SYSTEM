import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import alertaHumo from '../../assets/images/alerta_humo.png';
import firesyIcon from '../../assets/images/fireSy (9).png';

// Sirve como confirmación genérica. Por defecto se comporta igual que antes
// (botón rojo "Eliminar"); con las props opcionales también sirve para otras
// confirmaciones, por ejemplo cambiar el rol de un usuario.
export default function ModalDeleteUser({
  isOpen,
  onClose,
  onDelete,
  userName,
  message,
  loading = false,
  confirmText = 'Eliminar',
  cancelText = 'Cancelar',
  confirmColor = '#ef4444',
  confirmHoverColor = '#f70505',
}) {
  const [hoverDelete, setHoverDelete] = useState(false);
  const [hoverCancel, setHoverCancel] = useState(false);

  if (!isOpen) return null;

  const texto =
    message ||
    (userName
      ? `¿Estás seguro de eliminar al usuario ${userName}?`
      : '¿Estás seguro de eliminar este usuario?');

  const baseBtn = {
    color: '#fff',
    fontWeight: 600,
    fontSize: 14,
    padding: '10px 24px',
    borderRadius: 8,
    border: 'none',
    cursor: loading ? 'not-allowed' : 'pointer',
    transition: 'background 0.2s',
    opacity: loading ? 0.7 : 1,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    minWidth: 110,
  };

  return createPortal(
    <>
      <style>
        {`
          @keyframes spin {
            0% { transform: rotate(0deg); }
            100% { transform: rotate(360deg); }
          }
        `}
      </style>
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          position: 'fixed', inset: 0, zIndex: 99999,
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(4px)',
          fontFamily: 'Inter, sans-serif',
        }}
      >
        <div
          style={{
            width: '90%', maxWidth: 450, padding: 32, textAlign: 'center',
            background: '#ffffff', border: '1px solid #1e293b',
            borderRadius: 16, boxShadow: '0 20px 50px rgba(0,0,0,0.5)',
            display: 'flex', flexDirection: 'column', alignItems: 'center',
          }}
        >
          {/* Logo FireSy */}
          <div style={{ marginBottom: 20 }}>
            <img
              src={firesyIcon}
              alt="FireSy"
              style={{ height: 58, objectFit: 'contain' }}
            />
          </div>

          {/* Icono de Alerta Redondo */}
          <div style={{ marginBottom: 16 }}>
            <img
              src={alertaHumo}
              alt="Alerta"
              style={{
                width: 64,
                height: 64,
                objectFit: 'cover',
                borderRadius: '50%'
              }}
            />
          </div>

          <p style={{ color: '#1d2133', fontSize: 16, fontWeight: 800, margin: '0 0 28px', lineHeight: 1.4 }}>
            {texto}
          </p>

          <div style={{ display: 'flex', justifyContent: 'center', gap: 16, width: '100%' }}>
            <button
              type="button"
              onClick={onDelete}
              disabled={loading}
              onMouseEnter={() => setHoverDelete(true)}
              onMouseLeave={() => setHoverDelete(false)}
              style={{ ...baseBtn, background: hoverDelete && !loading ? confirmHoverColor : confirmColor }}
            >
              {loading ? (
                <div
                  style={{
                    width: 18,
                    height: 18,
                    border: '3px solid rgba(255,255,255,0.3)',
                    borderTop: '3px solid #fff',
                    borderRadius: '50%',
                    animation: 'spin 0.8s linear infinite',
                  }}
                />
              ) : (
                confirmText
              )}
            </button>

            <button
              type="button"
              onClick={onClose}
              disabled={loading}
              onMouseEnter={() => setHoverCancel(true)}
              onMouseLeave={() => setHoverCancel(false)}
              style={{ ...baseBtn, background: hoverCancel && !loading ? '#374151' : '#4b5563' }}
            >
              {cancelText}
            </button>
          </div>
        </div>
      </div>
    </>,
    document.body
  );
}