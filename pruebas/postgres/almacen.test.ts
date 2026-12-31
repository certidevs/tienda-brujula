import pg from 'pg';
import { afterAll, beforeEach, expect, test } from 'vitest';
import { crearTienda } from '@tienda/navegador/tienda.ts';
import type { Datos } from '@tienda/tienda/puertos.ts';
import { abrirAlmacen, direccionDeLaBase } from '../api/base.ts';
import { ENCARGO } from '../api/tienda.ts';

// Lo que solo puede fallar con una base de datos de verdad: compras a la vez, bloqueos y datos que siguen ahí al volver.
const reloj = () => new Date('2026-06-15T10:00:00Z');
const errores: string[] = [];
const almacen = await abrirAlmacen(reloj, 10);
const callar = () => undefined;
const abrir = (elAlmacen = almacen) =>
  crearTienda({ version: 'limpia', almacen: elAlmacen, cajon: { leer: async () => [], escribir: async () => undefined }, registro: { info: callar, aviso: callar, error: (suceso, datos) => void errores.push(`${suceso} ${JSON.stringify(datos)}`) }, reloj });
const tienda = abrir();

async function pedir(metodo: string, ruta: string, { token, cuerpo, clave, en = tienda }: { token?: string; cuerpo?: unknown; clave?: string; en?: typeof tienda } = {}) {
  const respuesta = await en(new Request(`http://tienda${ruta}`, { method: metodo, headers: { ...(token && { Authorization: `Bearer ${token}` }), ...(clave && { 'Idempotency-Key': clave }) }, ...(cuerpo !== undefined && { body: JSON.stringify(cuerpo) }) }));
  const texto = await respuesta.text();
  return { estado: respuesta.status, cuerpo: texto ? JSON.parse(texto) : undefined };
}

const entrar = async (quien: string): Promise<string> => (await pedir('POST', '/api/sesiones', { cuerpo: { correo: `${quien}@brujula.example`, clave: 'brujula123' } })).cuerpo.token;

async function llenar(lineas: [number, string, number][]): Promise<string> {
  const { id } = (await pedir('POST', '/api/carritos')).cuerpo;
  for (const [productoId, talla, unidades] of lineas) await pedir('POST', `/api/carritos/${id}/lineas`, { cuerpo: { productoId, talla, unidades } });
  return id;
}

const quedan = async (id: number, talla: string) => (await pedir('GET', `/api/productos/${id}`)).cuerpo.tallas.find((t: { talla: string }) => t.talla === talla).unidades;

const vigia = new pg.Client({ connectionString: await direccionDeLaBase() });
await vigia.connect();
/** Cuántas consultas están paradas esperando a otra. */
const esperando = async () => Number((await vigia.query('SELECT count(*) FROM pg_stat_activity WHERE datname = current_database() AND cardinality(pg_blocking_pids(pid)) > 0')).rows[0].count);

beforeEach(async () => {
  errores.length = 0;
  await almacen.reiniciar();
});
afterAll(async () => {
  await vigia.end();
  await almacen.cerrar();
});

test('diez compras a la vez de las tres últimas botas: se venden tres (CAR-03)', async () => {
  const token = await entrar('noa');
  const carritos = await Promise.all(Array.from({ length: 10 }, () => llenar([[101, '42', 1]])));
  const respuestas = await Promise.all(carritos.map((carritoId) => pedir('POST', '/api/pedidos', { token, cuerpo: { carritoId, ...ENCARGO } })));
  expect(respuestas.map((r) => r.estado).sort()).toEqual([201, 201, 201, ...Array(7).fill(409)]);
  expect(await quedan(101, '42')).toBe(0);
});

test('el mismo pedido confirmado cinco veces a la vez se crea una sola vez (PED-03)', async () => {
  const token = await entrar('noa');
  const carritoId = await llenar([[131, 'Única', 1]]);
  const respuestas = await Promise.all(Array.from({ length: 5 }, () => pedir('POST', '/api/pedidos', { token, clave: 'la-misma', cuerpo: { carritoId, ...ENCARGO } })));
  expect(new Set(respuestas.map((r) => r.cuerpo.numero)).size).toBe(1);
  expect(respuestas.map((r) => r.estado).sort()).toEqual([200, 200, 200, 200, 201]);
});

test('dos compras con los mismos productos en distinto orden no se bloquean entre ellas', async () => {
  const una: [number, string, number][] = [[131, 'Única', 1], [135, 'Única', 1], [134, 'Única', 1]];
  for (let vuelta = 0; vuelta < 5; vuelta++) {
    await almacen.reiniciar();
    const token = await entrar('noa');
    const carritos = await Promise.all([una, una.toReversed(), una, una.toReversed()].map(llenar));
    const respuestas = await Promise.all(carritos.map((carritoId) => pedir('POST', '/api/pedidos', { token, cuerpo: { carritoId, ...ENCARGO } })));
    expect(respuestas.map((r) => r.estado)).toEqual([201, 201, 201, 201]);
  }
  expect(errores).toEqual([]);
});

test.each([
  ['productos y luego pedidos', ['productos', 'pedidos']],
  ['pedidos y luego productos', ['pedidos', 'productos']],
] as const)('empezar de nuevo espera a quien está leyendo %s', async (_, [primero, segundo]) => {
  const leer = (datos: Datos, que: 'productos' | 'pedidos') => (que === 'productos' ? datos.productos() : datos.pedidos({}));
  let reinicio: Promise<void> | undefined;
  const leidos = await almacen.transaccion(async (datos) => {
    await leer(datos, primero);
    reinicio = almacen.reiniciar();
    await expect.poll(esperando, { interval: 20, timeout: 20_000 }).toBeGreaterThan(0);
    return leer(datos, segundo);
  });
  await reinicio;
  expect(leidos.length).toBeGreaterThan(0);
  expect((await pedir('GET', '/api/productos')).estado).toBe(200);
});

test('al arrancar otra vez, los pedidos siguen ahí', async () => {
  const token = await entrar('noa');
  const { numero } = (await pedir('POST', '/api/pedidos', { token, cuerpo: { carritoId: await llenar([[131, 'Única', 2]]), ...ENCARGO } })).cuerpo;
  const otro = await abrirAlmacen(reloj);
  await Promise.all([otro.preparar(), otro.preparar()]);
  const leido = await pedir('GET', `/api/pedidos/${numero}`, { token, en: abrir(otro) });
  await otro.cerrar();
  expect(leido.estado).toBe(200);
  expect(leido.cuerpo.lineas).toMatchObject([{ productoId: 131, unidades: 2 }]);
});
