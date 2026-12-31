import { expect, test } from 'vitest';
import { RUTAS } from '@tienda/api/rutas.ts';
import { abrirTienda } from './tienda.ts';

const CUENTAS = ['lucia', 'almacen', 'administracion'] as const;
const ROLES = { lucia: 'cliente', almacen: 'almacen', administracion: 'administracion' } as const;

const protegidas = RUTAS.filter((r) => r.permiso !== 'todos');
const concreta = (ruta: string) => ruta.replace(':numero', '99999').replace(':producto', '99999');

test.each(protegidas.map((r) => [r.metodo, r.ruta] as const))('%s %s pide sesión (401)', async (metodo, ruta) => {
  const { pedir } = abrirTienda();
  expect((await pedir(metodo, concreta(ruta), metodo === 'GET' ? undefined : {})).estado).toBe(401);
  expect((await pedir(metodo, concreta(ruta), metodo === 'GET' ? undefined : {}, { Authorization: 'Bearer inventado' })).estado).toBe(401);
});

test('cada ruta contesta 403 a los roles que no pueden usarla y a ninguno más (CTA-05)', async () => {
  const tienda = abrirTienda();
  for (const cuenta of CUENTAS) {
    for (const r of protegidas) {
      const quien = await tienda.entrar(cuenta);
      const { estado } = await quien.pedir(r.metodo, concreta(r.ruta), r.metodo === 'GET' ? undefined : {});
      const puede = r.permiso === 'sesion' || (r.permiso as string[]).includes(ROLES[cuenta]);
      expect(estado === 403, `${cuenta} en ${r.metodo} ${r.ruta} contesta ${estado}`).toBe(!puede);
    }
  }
});

test('un pedido ajeno contesta igual que uno que no existe (PED-05)', async () => {
  const tienda = abrirTienda();
  const lucia = await tienda.entrar('lucia');
  const sinPeticion = ({ estado, cuerpo }: { estado: number; cuerpo: { error: { codigo: string; mensaje: string } } }) => [estado, cuerpo.error.codigo, cuerpo.error.mensaje];
  const inexistente = sinPeticion(await lucia.pedir('GET', '/api/pedidos/99999'));
  expect(inexistente[0]).toBe(404);
  expect(sinPeticion(await lucia.pedir('GET', '/api/pedidos/60004'))).toEqual(inexistente);
  for (const accion of ['pagos', 'cancelacion', 'devolucion', 'devolucion/calculo']) {
    expect((await lucia.pedir('POST', `/api/pedidos/60009/${accion}`, {})).estado, accion).toBe(404);
  }
});

test('cada cliente ve solo sus pedidos y el almacén, todos', async () => {
  const tienda = abrirTienda();
  const numeros = async (quien: string) => (await (await tienda.entrar(quien)).pedir('GET', '/api/pedidos')).cuerpo.pedidos.map((p: { numero: number }) => p.numero).sort();
  expect(await numeros('lucia')).toEqual([60001, 60003, 60005, 60007]);
  expect(await numeros('almacen')).toHaveLength(9);
});
