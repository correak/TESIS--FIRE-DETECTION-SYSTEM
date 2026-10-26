import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import alertaHumo from '../../assets/images/alerta_humo.png';
import firesyIcon from '../../assets/images/fireSy (9).png';

export default function ModalAviso({
  isOpen,
  onClose,
  message,
  buttonText = 'Entendido',
}) {
  const [hover, setHover] = useState(false);

  if (!isOpen) return null;

  return createPortal(
    <div
      onClick={onClose}
      style={{
        position: 'fixed', inset: 0, zIndex: 99999,
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(4px)',
        fontFamily: 'Inter, sans-serif',
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          width: '90%', maxWidth: 450, padding: 32, textAlign: 'center',
          background: '#ffffff', border: '1px solid #1e293b',
          borderRadius: 16, boxShadow: '0 20px 50px rgba(0,0,0,0.5)',
          display: 'flex', flexDirection: 'column', alignItems: 'center',
        }}
      >
        
        
        <div style={{ marginBottom: 16 }}>
          <img
            src={alertaHumo}
            alt="Aviso"
            style={{ width: 64, height: 64, objectFit: 'cover', borderRadius: '50%' }}
          />
        </div>

        <p style={{ color: '#1d2133', fontSize: 16, fontWeight: 800, margin: '0 0 28px', lineHeight: 1.4 }}>
          {message}
        </p>

        <button
          type="button"
          onClick={onClose}
          onMouseEnter={() => setHover(true)}
          onMouseLeave={() => setHover(false)}
          style={{
            background: hover ? '#7c2ae8' : '#9436f1',
            color: '#fff', fontWeight: 600, fontSize: 14,
            padding: '10px 32px', borderRadius: 8, border: 'none',
            cursor: 'pointer', transition: 'background 0.2s', minWidth: 110,
          }}
        >
          {buttonText}
        </button>
      </div>
    </div>,
    document.body
  );
}