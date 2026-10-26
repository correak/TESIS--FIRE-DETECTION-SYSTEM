import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import firesyIcon from '../../assets/images/fireSy (9).png';
import alertaHumo from '../../assets/images/check_n.png';

export default function ModalMessage({
  isOpen,
  onClose,
  title,
  subtitle,
  description,
  icon,
  buttonText = "Aceptar",
}) {
  const [hoverButton, setHoverButton] = useState(false);

  if (!isOpen) return null;

  return createPortal(
    <div
      onClick={(e) => e.stopPropagation()}
      style={{
        position: "fixed", inset: 0, zIndex: 99999,
        display: "flex", alignItems: "center", justifyContent: "center",
        background: "rgba(0,0,0,0.6)", backdropFilter: "blur(4px)",
        fontFamily: "Inter, sans-serif",
      }}
    >
      <div
        style={{
          width: "90%", maxWidth: 420, padding: 32, textAlign: "center",
          background: "#ffffff", border: "1px solid #1e293b", 
          borderRadius: 16, boxShadow: "0 20px 50px rgba(0,0,0,0.5)",
          display: "flex", flexDirection: "column", alignItems: "center",
        }}
      >
        {/* Logo FireSy Arriba */}
        <div style={{ marginBottom: 20 }}>
          <img 
            src={firesyIcon} 
            alt="FireSy" 
            style={{ height: 38, objectFit: 'contain' }} 
          />
        </div>

        {title && (
          <h2 style={{ margin: 0, fontSize: 20, fontWeight: 700, color: "#1e293b" }}>
            {title}
          </h2>
        )}

        <div style={{ margin: "20px auto", display: "flex", justifyContent: "center" }}>
          {icon || (
            <img 
              src={alertaHumo} 
              alt="Éxito" 
              style={{ 
                width: 94, 
                height: 94, 
                objectFit: 'cover', 
                borderRadius: '50%',
                border: '3px solid #0e152507',
                background: "#22223d", 
              }} 
            />
          )}
        </div>

        {description && (
          <p style={{ margin: "0 0 22px", fontSize: 14, fontWeight: 500, color: "#475569", lineHeight: 1.4 }}>
            {description}
          </p>
        )}

        {buttonText && (
          <button
            type="button"
            onClick={onClose}
            onMouseEnter={() => setHoverButton(true)}
            onMouseLeave={() => setHoverButton(false)}
            style={{
              background: hoverButton ? "#7c2ae8" : "#9436f1", 
              color: "#fff", 
              border: "none",
              padding: "10px 28px", 
              borderRadius: 99, 
              fontSize: 14,
              fontWeight: 600, 
              cursor: "pointer",
              transition: "background 0.2s",
            }}
          >
            {buttonText}
          </button>
        )}
      </div>
    </div>,
    document.body
  );
}