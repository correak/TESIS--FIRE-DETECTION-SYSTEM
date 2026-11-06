let caido = false;
let fallosSeguidos = 0;
let verificando = false;
let pingTimer = null;
const UMBRAL = 3;

export const servidorCaido = () => caido;

function iniciarPingRecuperacion() {
  if (pingTimer) return;
  pingTimer = setInterval(async () => {
    try {
      await fetch(`${import.meta.env.VITE_API_URL}/health`, { cache: "no-store" });
      detenerPing();
      reportarExito();
    } catch {
    }
  }, 10000);
}

function detenerPing() {
  clearInterval(pingTimer);
  pingTimer = null;
}

export async function reportarFalloRed() {
  if (caido || verificando || document.hidden) return;
  fallosSeguidos += 1;
  if (fallosSeguidos < UMBRAL) return;

  verificando = true;
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), 4000);
  try {
    await fetch(`${import.meta.env.VITE_API_URL}/health`, {
      signal: ctrl.signal,
      cache: "no-store",
    });
    fallosSeguidos = 0; 
  } catch {
    caido = true;
    window.dispatchEvent(new Event("firesy:server-down"));
    iniciarPingRecuperacion();
  } finally {
    clearTimeout(t);
    verificando = false;
  }
}

export function reportarExito() {
  fallosSeguidos = 0;
  if (caido) {
    caido = false;
    window.dispatchEvent(new Event("firesy:server-up"));
  }
}