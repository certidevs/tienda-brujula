import '../web/estilos.css';
import { cambiarLlamada } from '../web/api.ts';
import { abrirTienda } from '../web/app.tsx';
import { montarTienda } from './montar.ts';

const carpeta = new URL('.', document.baseURI).pathname;

/** Espera a que el trabajador atienda esta página. Devuelve false si el navegador no lo permite, como al abrir el fichero con doble clic. */
async function hayTrabajador(): Promise<boolean> {
  if (!('serviceWorker' in navigator) || !location.protocol.startsWith('http')) return false;
  try {
    const registro = await navigator.serviceWorker.register('trabajador.js');
    if (navigator.serviceWorker.controller) return true;
    await navigator.serviceWorker.ready;
    if (navigator.serviceWorker.controller) return true;
    // Al recargar a la fuerza (Mayús y Recargar) el trabajador se queda fuera hasta la siguiente carga.
    const pronto = new Promise<boolean>((decir) => {
      navigator.serviceWorker.addEventListener('controllerchange', () => decir(true), { once: true });
      if (registro.active?.state === 'activated') setTimeout(() => decir(navigator.serviceWorker.controller !== null), 1_000);
    });
    return await pronto;
  } catch {
    return false;
  }
}

async function arrancar(): Promise<void> {
  if (await hayTrabajador()) return abrirTienda();
  const tienda = montarTienda(carpeta);
  cambiarLlamada((ruta, opciones) => tienda(new Request(`http://tienda/${ruta}`, opciones)));
  await abrirTienda('La tienda funciona, pero en este modo sus peticiones no salen en la pestaña Red. Para verlas, ábrela desde una dirección http y recarga la página.');
}

void arrancar();
