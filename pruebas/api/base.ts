import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import pg from 'pg';
import { almacenPostgres } from '@tienda/servidor/almacen-postgres.ts';
import { datosIniciales } from '@tienda/tienda/datos-iniciales.ts';
import type { Almacen } from '@tienda/tienda/puertos.ts';

// Con BASE_DE_DATOS, las mismas pruebas guardan en PostgreSQL. Sin ella, en la memoria.
const servidor = process.env.BASE_DE_DATOS;
const esquema = servidor ? readFileSync(join(import.meta.dirname, '../../src/servidor/esquema.sql'), 'utf8') : '';

/** Una base para cada proceso de pruebas, porque reiniciar la tienda borra todas las tablas. */
async function crearBase(): Promise<string> {
  const nombre = `pruebas_${process.env.VITEST_POOL_ID}`;
  const cliente = new pg.Client({ connectionString: servidor });
  await cliente.connect();
  const { rowCount } = await cliente.query('SELECT 1 FROM pg_database WHERE datname = $1', [nombre]);
  if (!rowCount) await cliente.query(`CREATE DATABASE ${nombre}`);
  await cliente.end();
  const url = new URL(servidor!);
  url.pathname = nombre;
  return url.href;
}

let base: Promise<string> | undefined;
export const direccionDeLaBase = (): Promise<string> => (base ??= crearBase());

export async function abrirAlmacen(reloj: () => Date, conexiones = 5) {
  return almacenPostgres({ url: await direccionDeLaBase(), esquema, conexiones, datosIniciales: () => datosIniciales(reloj()) });
}

let compartido: ReturnType<typeof abrirAlmacen> | undefined;
let hoy: () => Date;

/** El almacén de una tienda recién abierta. Las tablas se vacían antes de la primera petición. */
export function almacenDePruebas(reloj: () => Date): Almacen | undefined {
  if (!servidor) return undefined;
  hoy = reloj;
  let listo: Promise<Almacen> | undefined;
  const abrir = () =>
    (listo ??= (async () => {
      const almacen = await (compartido ??= abrirAlmacen(() => hoy()));
      await almacen.reiniciar();
      return almacen;
    })());
  return {
    transaccion: async (tarea) => (await abrir()).transaccion(tarea),
    reiniciar: async () => (await abrir()).reiniciar(),
  };
}
