import { describe, expect, test } from 'vitest';
import { abrirTienda, TARJETA } from './tienda.ts';

const FOTO = { nombre: 'costura.png', contenido: 'data:image/png;base64,iVBORw0KGgo=' };

async function pedidoPagado(tienda = abrirTienda(), lineas: [number, string, number][] = [[131, 'Única', 2]], opciones = {}) {
  const lucia = await tienda.entrar('lucia');
  const { numero } = await lucia.comprar(lineas, opciones);
  await lucia.pedir('POST', `/api/pedidos/${numero}/pagos`, TARJETA);
  return { tienda, lucia, almacen: await tienda.entrar('almacen'), numero };
}

describe('cancelar', () => {
  test('devuelve las unidades y el dinero, una sola vez (PED-04)', async () => {
    const { tienda, lucia, numero } = await pedidoPagado();
    expect(await tienda.quedan(131)).toBe(5);
    const { cuerpo } = await lucia.pedir('POST', `/api/pedidos/${numero}/cancelacion`);
    expect([cuerpo.estado, cuerpo.pagos.at(-1)]).toEqual(['cancelado', expect.objectContaining({ estado: 'reembolsado', importe: 93 })]);
    expect(await tienda.quedan(131)).toBe(7);
    expect(tienda.correos()[0]!.texto).toContain('Te devolvemos 93,00');
    expect((await lucia.pedir('POST', `/api/pedidos/${numero}/cancelacion`)).cuerpo.error.codigo).toBe('ESTADO_NO_PERMITE');
    expect(await tienda.quedan(131)).toBe(7);
  });
  test('un pedido que ya ha salido no se cancela', async () => {
    const { lucia, almacen, numero } = await pedidoPagado();
    await almacen.pedir('POST', `/api/pedidos/${numero}/envio`);
    expect((await lucia.pedir('POST', `/api/pedidos/${numero}/cancelacion`)).estado).toBe(409);
  });
});

describe('devolver', () => {
  test('el camino entero: se pide, llega y se reembolsa con el cupón descontado (DEV-05 y DEV-08)', async () => {
    const { tienda, lucia, almacen, numero } = await pedidoPagado(undefined, [[112, 'M', 2], [133, 'Única', 1]], { cupon: 'BRUJULA10' });
    await almacen.pedir('POST', `/api/pedidos/${numero}/envio`);
    await almacen.pedir('POST', `/api/pedidos/${numero}/entrega`);
    const solicitud = { lineas: [{ linea: 1, unidades: 1 }], motivo: 'talla', sinAbrir: true };
    expect((await lucia.pedir('POST', `/api/pedidos/${numero}/devolucion/calculo`, solicitud)).cuerpo).toEqual({ productos: 27.5, descuento: 2.75, envio: 0, recogida: 4.95, total: 19.8 });
    const pedida = await lucia.pedir('POST', `/api/pedidos/${numero}/devolucion`, solicitud);
    expect([pedida.estado, pedida.cuerpo.estado, pedida.cuerpo.devolucion.lineas]).toEqual([201, 'devolucion_solicitada', [{ linea: 1, unidades: 1 }]]);
    expect(await tienda.quedan(112, 'M')).toBe(16);
    const { cuerpo } = await almacen.pedir('POST', `/api/pedidos/${numero}/devolucion/resolucion`, { aceptada: true });
    expect([cuerpo.estado, cuerpo.pagos.at(-1).importe]).toEqual(['devuelto', 19.8]);
    expect(await tienda.quedan(112, 'M')).toBe(17);
    expect(tienda.correos()[0]!.asunto).toBe(`Reembolso del pedido ${numero}`);
  });
  test('defectuoso pide foto y lo que llega roto no vuelve a la venta (DEV-04 y DEV-08)', async () => {
    const tienda = abrirTienda();
    const [hugo, almacen] = [await tienda.entrar('hugo'), await tienda.entrar('almacen')];
    const solicitud = { lineas: [{ linea: 1, unidades: 1 }], motivo: 'defectuoso' };
    expect((await hugo.pedir('POST', '/api/pedidos/60004/devolucion', solicitud)).cuerpo.error.campos).toEqual({ foto: 'Añade una foto del defecto.' });
    const pedida = await hugo.pedir('POST', '/api/pedidos/60004/devolucion', { ...solicitud, foto: FOTO });
    expect(pedida.cuerpo.devolucion.reembolso).toMatchObject({ envio: 4.95, recogida: 0, total: 47.85 });
    expect((await hugo.pedir('GET', '/api/pedidos/60004')).cuerpo.devolucion.foto).toEqual(FOTO);
    await almacen.pedir('POST', '/api/pedidos/60004/devolucion/resolucion', { aceptada: true });
    expect(await tienda.quedan(127)).toBe(15);
  });
  test('rechazada, el pedido vuelve a Entregado y no se puede pedir otra (DEV-09)', async () => {
    const tienda = abrirTienda();
    const [hugo, almacen] = [await tienda.entrar('hugo'), await tienda.entrar('almacen')];
    expect((await almacen.pedir('POST', '/api/pedidos/60006/devolucion/resolucion', { aceptada: false })).cuerpo.estado).toBe('entregado');
    expect((await hugo.pedir('POST', '/api/pedidos/60006/devolucion', { lineas: [{ linea: 1, unidades: 1 }], motivo: 'talla' })).estado).toBe(409);
  });
  test('fuera de plazo no se puede (DEV-01)', async () => {
    const lucia = await abrirTienda().entrar('lucia');
    const mal = await lucia.pedir('POST', '/api/pedidos/60001/devolucion', { lineas: [{ linea: 1, unidades: 1 }], motivo: 'talla' });
    expect([mal.estado, mal.cuerpo.error.codigo]).toEqual([409, 'FUERA_DE_PLAZO']);
  });
  test('más unidades de las compradas, o ninguna, no vale (DEV-03)', async () => {
    const lucia = await abrirTienda().entrar('lucia');
    for (const lineas of [[], [{ linea: 1, unidades: 3 }], [{ linea: 1, unidades: -1 }], [{ linea: 9, unidades: 1 }]]) {
      expect((await lucia.pedir('POST', '/api/pedidos/60005/devolucion', { lineas, motivo: 'talla' })).estado, JSON.stringify(lineas)).toBe(400);
    }
  });
});

describe('administración', () => {
  test('cambia precio y existencias, y los pedidos antiguos no se enteran (CAT-05)', async () => {
    const tienda = abrirTienda();
    const jefa = await tienda.entrar('administracion');
    const { cuerpo } = await jefa.pedir('PATCH', '/api/productos/131', { precio: 50, tallas: [{ talla: 'Única', unidades: 1 }] });
    expect([cuerpo.precio, cuerpo.tallas]).toEqual([50, [{ talla: 'Única', unidades: 1 }]]);
    expect((await jefa.pedir('PATCH', '/api/productos/131', { precio: -1 })).estado).toBe(400);
    expect((await (await tienda.entrar('noa')).pedir('GET', '/api/pedidos/60009')).cuerpo.subtotal).toBe(46.5);
  });
  test('empezar de nuevo deja los datos del primer día', async () => {
    const { tienda, numero } = await pedidoPagado();
    expect((await tienda.pedir('POST', '/api/reinicio')).estado).toBe(204);
    const lucia = await tienda.entrar('lucia');
    expect((await lucia.pedir('GET', `/api/pedidos/${numero}`)).estado).toBe(404);
    expect(await tienda.quedan(131)).toBe(7);
    expect(tienda.correos()).toEqual([]);
  });
  test('al empezar de nuevo, el banco no contesta con los pagos de antes', async () => {
    const tienda = abrirTienda();
    const pagar = async (final: string) => (await (await tienda.entrar('noa')).pedir('POST', '/api/pedidos/60009/pagos', { ...TARJETA, numero: `999900000000${final}` })).estado;
    expect(await pagar('0002')).toBe(402);
    tienda.pasar(1);
    await tienda.pedir('POST', '/api/reinicio');
    expect(await pagar('0001')).toBe(201);
  });
});
