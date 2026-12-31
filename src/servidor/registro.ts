import type { Registro } from '../tienda/puertos.ts';

/** Una línea de JSON por suceso, en la salida del proceso: se lee con `docker compose logs`. */
export function crearRegistro(servicio: string): Registro {
  const escribir = (nivel: string) => (suceso: string, datos: Record<string, unknown> = {}) => {
    process.stdout.write(`${JSON.stringify({ fecha: new Date().toISOString(), nivel, servicio, suceso, ...datos })}\n`);
  };
  return { info: escribir('info'), aviso: escribir('aviso'), error: escribir('error') };
}
