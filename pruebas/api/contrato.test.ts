import { expect, test } from 'vitest';
import { OPERACIONES } from '@tienda/api/openapi.ts';
import { RUTAS } from '@tienda/api/rutas.ts';
import { abrirTienda } from './tienda.ts';

const AFUERA = ['GET /api/salud', 'GET /api/openapi.json', 'POST /api/reinicio', 'GET /correo/mensajes', 'DELETE /correo/mensajes'];

test('el contrato describe todas las rutas y ninguna que no exista', () => {
  const rutas = RUTAS.map((r) => `${r.metodo} ${r.ruta.replace(/:(\w+)/g, '{$1}')}`);
  expect(Object.keys(OPERACIONES).filter((o) => !AFUERA.includes(o)).sort()).toEqual(rutas.sort());
});

test('el contrato dice qué rutas piden sesión', () => {
  for (const r of RUTAS) expect(OPERACIONES[`${r.metodo} ${r.ruta.replace(/:(\w+)/g, '{$1}')}`]!.sesion ?? false, r.ruta).toBe(r.permiso !== 'todos');
});

test('la API sirve su propio contrato', async () => {
  const { cuerpo } = await abrirTienda().pedir('GET', '/api/openapi.json');
  expect(cuerpo.openapi).toBe('3.1.0');
});

test('direcciones, métodos y cuerpos que no valen', async () => {
  const { pedir } = abrirTienda();
  expect((await pedir('GET', '/api/nada')).estado).toBe(404);
  const mal = await pedir('DELETE', '/api/productos');
  expect([mal.estado, mal.cabeceras.get('Allow')]).toEqual([405, 'GET']);
  expect((await pedir('POST', '/api/sesiones', 'texto suelto')).cuerpo.error.codigo).toBe('JSON_NO_VALIDO');
});

test('la respuesta lleva el identificador que manda el cliente, o uno nuevo', async () => {
  const { pedir } = abrirTienda();
  expect((await pedir('GET', '/api/productos', undefined, { 'X-Peticion': 'prueba-1234' })).cabeceras.get('X-Peticion')).toBe('prueba-1234');
  expect((await pedir('GET', '/api/productos')).cabeceras.get('X-Peticion')).toMatch(/^[0-9a-f]{12}$/);
});
