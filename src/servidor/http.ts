import { createServer, type IncomingMessage } from 'node:http';
import type { Servicio } from '../servicio.ts';
import type { Registro } from '../tienda/puertos.ts';

const CUERPO_MAXIMO = 4 * 1024 * 1024;

class DemasiadoGrande extends Error {}

async function leer(entrada: IncomingMessage): Promise<Buffer> {
  const trozos: Buffer[] = [];
  let bytes = 0;
  for await (const trozo of entrada as AsyncIterable<Buffer>) {
    bytes += trozo.length;
    if (bytes > CUERPO_MAXIMO) throw new DemasiadoGrande();
    trozos.push(trozo);
  }
  return Buffer.concat(trozos);
}

/** Pone una función de petición a respuesta detrás de un puerto, y lo cierra bien cuando Docker manda parar. */
export function escuchar(puerto: number, registro: Registro, atender: Servicio, alCerrar?: () => Promise<void>): void {
  const servidor = createServer(async (entrada, salida) => {
    try {
      const conCuerpo = entrada.method !== 'GET' && entrada.method !== 'HEAD';
      const cuerpo = conCuerpo ? await leer(entrada) : null;
      const cabeceras = new Headers();
      for (const [nombre, valor] of Object.entries(entrada.headers)) if (valor !== undefined) cabeceras.set(nombre, String(valor));
      const respuesta = await atender(new Request(new URL(entrada.url ?? '/', 'http://tienda'), { method: entrada.method ?? 'GET', headers: cabeceras, body: cuerpo && cuerpo.length > 0 ? new Uint8Array(cuerpo) : null }));
      salida.writeHead(respuesta.status, Object.fromEntries(respuesta.headers));
      salida.end(Buffer.from(await respuesta.arrayBuffer()));
    } catch (fallo) {
      const grande = fallo instanceof DemasiadoGrande;
      if (!grande) registro.error('petición sin atender', { motivo: String(fallo) });
      salida.writeHead(grande ? 413 : 400, { 'Content-Type': 'application/json; charset=utf-8', Connection: 'close' });
      salida.end(JSON.stringify({ error: { codigo: grande ? 'DEMASIADO_GRANDE' : 'PETICION_NO_VALIDA', mensaje: grande ? 'La petición pasa de 4 MB.' : 'La petición no se entiende.', peticion: '' } }));
    }
  });
  servidor.listen(puerto, () => registro.info('escuchando', { puerto }));
  for (const orden of ['SIGTERM', 'SIGINT'] as const) {
    process.once(orden, () => {
      servidor.close(() => void (alCerrar?.() ?? Promise.resolve()).finally(() => process.exit(0)));
      servidor.closeIdleConnections();
    });
  }
}

export function variable(nombre: string, valor?: string): string {
  const leida = process.env[nombre] ?? valor;
  if (leida === undefined) throw new Error(`Falta la variable ${nombre}`);
  return leida;
}
