import { useEffect, useState } from "react";
import ModalMessage from "./ModalMessage";

export default function ServerDownModal() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const handler = () => setOpen(true);
    window.addEventListener("firesy:server-down", handler);
    return () => window.removeEventListener("firesy:server-down", handler);
  }, []);

  return (
    <ModalMessage
      isOpen={open}
      onClose={() => setOpen(false)}
      title="Servidor no disponible"
      icon={<span style={{ fontSize: 64 }}>🔌</span>}
      description={
        <>
          Perdimos la conexión con el servidor. Está disponible de{" "}
          <b>lunes a sábado, de 11:00 am a 10:00 pm</b>.
          <br />
          <br />
          Si necesitas que se reactive, escríbenos por correo{" "}
          
        </>
      }
      buttonText="Entendido"
    />
  );
}