/**
 * El trabajador de la página estática. Contesta a `api/` y `correo/` con la tienda que lleva dentro, y así las peticiones
 * se ven en la pestaña Red del navegador como si hubiera un servidor. También guarda la página para abrirla sin conexión.
 */
import { VERSION } from '../version.ts';
import { montarTienda } from './montar.ts';

/** Lo que se usa aquí de un trabajador de servicio. TypeScript no lo trae junto a los tipos de una página. */
interface Trabajador {
  registration: ServiceWorkerRegistration;
  location: Location;
  clients: { claim(): Promise<void> };
  skipWaiting(): Promise<void>;
  addEventListener(suceso: 'install' | 'activate', hacer: (suceso: { waitUntil(tarea: Promise<unknown>): void }) => void): void;
  addEventListener(suceso: 'fetch', hacer: (suceso: { request: Request; respondWith(respuesta: Promise<Response>): void }) => void): void;
}

const yo = self as unknown as Trabajador;
const carpeta = new URL(yo.registration.scope).pathname;
const CAJA = `brujula-${VERSION}`;
const PAGINA = ['./', 'tienda.js', 'tienda.css', 'icono.svg', 'relieve.svg', 'barlow-latin-400-normal.woff2', 'barlow-latin-600-normal.woff2', 'barlow-semi-condensed-latin-600-normal.woff2'];

const tienda = montarTienda(carpeta);

yo.addEventListener('install', (suceso) => {
  suceso.waitUntil(
    caches
      .open(CAJA)
      .then((caja) => caja.addAll(PAGINA))
      .then(() => yo.skipWaiting()),
  );
});

yo.addEventListener('activate', (suceso) => suceso.waitUntil(yo.clients.claim()));

async function deLaTienda(peticion: Request, ruta: string): Promise<Response> {
  const cuerpo = peticion.method === 'GET' ? null : await peticion.text();
  return tienda(new Request(`http://tienda/${ruta}`, { method: peticion.method, headers: peticion.headers, body: cuerpo || null }));
}

/** Primero la red, para no quedarse con una versión vieja; si no hay, lo guardado. */
async function deLaPagina(peticion: Request): Promise<Response> {
  const caja = await caches.open(CAJA);
  try {
    const respuesta = await fetch(peticion);
    if (respuesta.ok) await caja.put(peticion, respuesta.clone());
    return respuesta;
  } catch {
    return (await caja.match(peticion, { ignoreSearch: true })) ?? Response.error();
  }
}

yo.addEventListener('fetch', (suceso) => {
  const { origin, pathname, search } = new URL(suceso.request.url);
  if (origin !== yo.location.origin || !pathname.startsWith(carpeta)) return;
  const ruta = pathname.slice(carpeta.length);
  if (/^(api|correo)\//.test(ruta)) suceso.respondWith(deLaTienda(suceso.request, ruta + search));
  else if (suceso.request.method === 'GET') suceso.respondWith(deLaPagina(suceso.request));
});
