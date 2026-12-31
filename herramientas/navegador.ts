/**
 * Construye las versiones y las sirve como páginas estáticas, con la tienda entera dentro del navegador.
 *
 *   npm run navegador               abre http://localhost:4815/1.0/ y /1.1/
 *   PUERTO=5000 npm run navegador   en otro puerto
 *
 * Aquí el servidor solo entrega ficheros: vale cualquier otro, o un alojamiento de páginas estáticas.
 */
import { readFile } from 'node:fs/promises';
import { createServer, type Server } from 'node:http';
import { extname, join, normalize } from 'node:path';
import { construir, SALIDA } from './construir.ts';

const TIPOS: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
};

const indice = (versiones: string[]): string =>
  `<!doctype html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Tienda Brújula</title>
<h1>Tienda Brújula</h1><ul>${versiones.map((version) => `<li><a href="${version}/">Versión ${version}</a></li>`).join('')}</ul></html>`;

export function servir(puerto: number, versiones: string[]): Promise<Server> {
  const servidor = createServer(async (peticion, respuesta) => {
    const camino = decodeURIComponent(new URL(peticion.url ?? '/', 'http://localhost').pathname);
    const responder = (estado: number, tipo: string, cuerpo: string | Buffer) => respuesta.writeHead(estado, { 'content-type': tipo, 'cache-control': 'no-cache' }).end(cuerpo);
    if (camino === '/') return responder(200, TIPOS['.html']!, indice(versiones));
    const [, version = '', ...resto] = normalize(camino).split('/');
    if (!versiones.includes(version)) return responder(404, 'text/plain; charset=utf-8', 'No existe.');
    if (!resto.length) return respuesta.writeHead(308, { location: `/${version}/` }).end();
    const fichero = resto.join('/') || 'index.html';
    try {
      responder(200, TIPOS[extname(fichero)] ?? 'application/octet-stream', await readFile(join(SALIDA, version, 'navegador', fichero)));
    } catch {
      responder(404, 'text/plain; charset=utf-8', 'No existe.');
    }
  });
  return new Promise((listo, mal) => servidor.once('error', mal).listen(puerto, '127.0.0.1', () => listo(servidor)));
}

if (import.meta.main) {
  const puerto = Number(process.env.PUERTO ?? 4815);
  const versiones = process.argv.slice(2);
  if (!versiones.length) versiones.push('1.0', '1.1');
  await Promise.all(versiones.map(construir));
  await servir(puerto, versiones);
  for (const version of versiones) console.log(`Versión ${version}: http://localhost:${puerto}/${version}/`);
  console.log('Para parar, Control y C.');
}
