import { describe, expect, test } from 'vitest';
import { abrirTienda, ENCARGO, ENTREGA, TARJETA } from './tienda.ts';

describe('catálogo', () => {
  test('busca sin tildes, filtra, ordena y pagina', async () => {
    const { pedir } = abrirTienda();
    const buscar = async (consulta: string) => (await pedir('GET', `/api/productos?${consulta}`)).cuerpo;
    expect((await buscar('busca=penalara')).productos.map((p: any) => p.nombre)).toEqual(['Mochila Peñalara 20 L', 'Mochila Peñalara 35 L']);
    expect(await buscar('')).toMatchObject({ total: 36, pagina: 1, paginas: 3 });
    expect((await buscar('categoria=Acampada&disponibles=si')).total).toBe(3);
    const precios = (await buscar('orden=-precio')).productos.map((p: any) => p.precio);
    expect(precios).toEqual([...precios].sort((a, b) => b - a));
    expect((await pedir('GET', '/api/productos?orden=raro&pagina=0')).cuerpo.error.campos).toHaveProperty('orden');
  });
});

describe('cuentas', () => {
  test('registrarse abre sesión y manda un correo; repetir el correo, no (CTA-01)', async () => {
    const tienda = abrirTienda();
    const datos = { nombre: 'Elena Prieto', correo: 'Elena@correo.example', clave: 'montaña8' };
    const alta = await tienda.pedir('POST', '/api/cuentas', datos);
    expect([alta.estado, alta.cuerpo.cliente.rol, alta.cuerpo.cliente.correo]).toEqual([201, 'cliente', 'elena@correo.example']);
    expect(tienda.correos()[0]).toMatchObject({ para: 'elena@correo.example', asunto: 'Tu cuenta de Brújula' });
    const otra = await tienda.pedir('POST', '/api/cuentas', { ...datos, correo: 'elena@correo.example ' });
    expect([otra.estado, otra.cuerpo.error.codigo]).toEqual([409, 'CORREO_EN_USO']);
  });
  test('entrar mal contesta lo mismo con o sin cuenta (CTA-04)', async () => {
    const { pedir } = abrirTienda();
    const sin = await pedir('POST', '/api/sesiones', { correo: 'nadie@brujula.example', clave: 'brujula123' });
    const mal = await pedir('POST', '/api/sesiones', { correo: 'lucia@brujula.example', clave: 'otra12345' });
    expect([sin.estado, sin.cuerpo.error.mensaje]).toEqual([mal.estado, mal.cuerpo.error.mensaje]);
    expect(sin.estado).toBe(401);
  });
  test('la sesión caduca a los 7 días y se cierra al salir', async () => {
    const tienda = abrirTienda();
    const lucia = await tienda.entrar('lucia');
    expect((await lucia.pedir('GET', '/api/cuentas/yo')).estado).toBe(200);
    expect((await lucia.pedir('DELETE', '/api/sesiones/actual')).estado).toBe(204);
    expect((await lucia.pedir('GET', '/api/cuentas/yo')).estado).toBe(401);
    const hugo = await tienda.entrar('hugo');
    tienda.pasar(7);
    expect((await hugo.pedir('GET', '/api/cuentas/yo')).estado).toBe(401);
  });
});

describe('carrito', () => {
  test('junta las unidades de la misma talla y no pasa de 10 (CAR-01)', async () => {
    const { pedir } = abrirTienda();
    const { id } = (await pedir('POST', '/api/carritos')).cuerpo;
    const poner = (unidades: number, talla = 'M') => pedir('POST', `/api/carritos/${id}/lineas`, { productoId: 112, talla, unidades });
    await poner(6);
    expect((await poner(4)).cuerpo.lineas).toMatchObject([{ unidades: 10, importe: 275 }]);
    expect((await poner(1)).cuerpo.error.campos).toHaveProperty('unidades');
    expect((await poner(0, 'S')).estado).toBe(400);
    expect((await poner(-1, 'S')).estado).toBe(400);
    expect((await poner(1, 'XXL')).cuerpo.error.campos).toHaveProperty('talla');
    expect((await pedir('PATCH', `/api/carritos/${id}/lineas/112/M`, { unidades: 0 })).estado).toBe(400);
    expect((await pedir('PATCH', `/api/carritos/${id}/lineas/112/M`, { unidades: 3 })).cuerpo.subtotal).toBe(82.5);
    expect((await pedir('DELETE', `/api/carritos/${id}/lineas/112/M`)).cuerpo).toMatchObject({ lineas: [], total: 0 });
  });
  test('no deja pedir más de lo que hay (CAR-03)', async () => {
    const { pedir } = abrirTienda();
    const { id } = (await pedir('POST', '/api/carritos')).cuerpo;
    const mal = await pedir('POST', `/api/carritos/${id}/lineas`, { productoId: 120, talla: 'Única', unidades: 3 });
    expect([mal.estado, mal.cuerpo.error.mensaje]).toEqual([409, 'Solo quedan 2 unidades de Funda impermeable.']);
    expect((await pedir('POST', `/api/carritos/${id}/lineas`, { productoId: 123, talla: 'Única' })).cuerpo.error.mensaje).toBe('No quedan unidades de Saco Monte Perdido.');
  });
  test('la talla con tilde llega bien en la dirección', async () => {
    const { pedir } = abrirTienda();
    const { id } = (await pedir('POST', '/api/carritos')).cuerpo;
    await pedir('POST', `/api/carritos/${id}/lineas`, { productoId: 120, talla: 'Única' });
    expect((await pedir('PATCH', `/api/carritos/${id}/lineas/120/${encodeURIComponent('Única')}`, { unidades: 2 })).cuerpo.lineas[0].unidades).toBe(2);
  });
  test('cupones: se avisa de por qué no valen y dejan de aplicarse bajo el mínimo (CUP-03 a CUP-06)', async () => {
    const { pedir } = abrirTienda();
    const { id } = (await pedir('POST', '/api/carritos')).cuerpo;
    const poner = async (codigo: string) => (await pedir('PUT', `/api/carritos/${id}/cupon`, { codigo })).cuerpo;
    await pedir('POST', `/api/carritos/${id}/lineas`, { productoId: 112, talla: 'M', unidades: 2 });
    expect((await poner('NOHAY')).error.codigo).toBe('CUPON_NO_EXISTE');
    expect((await poner('verano20')).error.mensaje).toBe('El cupón VERANO20 caducó el 31 de agosto de 2025.');
    expect((await poner('CUMBRE15')).error.codigo).toBe('CUPON_SIN_MINIMO');
    expect(await poner(' brujula10 ')).toMatchObject({ cupon: 'BRUJULA10', descuento: 5.5 });
    expect(await poner('REFUGIO5')).toMatchObject({ cupon: 'REFUGIO5', descuento: 5 });
    const { cuerpo } = await pedir('PATCH', `/api/carritos/${id}/lineas/112/M`, { unidades: 1 });
    expect([cuerpo.descuento, cuerpo.avisoCupon]).toEqual([0, expect.stringContaining('compra mínima')]);
  });
  test('el envío cambia con el código postal y el tipo', async () => {
    const { pedir } = abrirTienda();
    const { id } = (await pedir('POST', '/api/carritos')).cuerpo;
    await pedir('POST', `/api/carritos/${id}/lineas`, { productoId: 101, talla: '39' });
    const envio = async (consulta: string) => (await pedir('GET', `/api/carritos/${id}?${consulta}`)).cuerpo.envio;
    expect([await envio(''), await envio('codigoPostal=35001'), await envio('codigoPostal=28001&tipoEnvio=urgente'), await envio('codigoPostal=07001&tipoEnvio=urgente')]).toEqual([0, 12.95, 8.95, 0]);
  });
});

describe('pedido', () => {
  test('aparta las unidades, vacía el carrito y repetir la clave no lo duplica (PED-03)', async () => {
    const tienda = abrirTienda();
    const lucia = await tienda.entrar('lucia');
    const { id } = (await tienda.pedir('POST', '/api/carritos')).cuerpo;
    await tienda.pedir('POST', `/api/carritos/${id}/lineas`, { productoId: 131, talla: 'Única', unidades: 2 });
    const crear = () => lucia.pedir('POST', '/api/pedidos', { carritoId: id, ...ENCARGO }, { 'Idempotency-Key': 'clave-1' });
    const primero = await crear();
    expect([primero.estado, primero.cuerpo.numero, primero.cuerpo.estado, primero.cuerpo.total]).toEqual([201, 60010, 'pendiente_pago', 93]);
    const repetido = await crear();
    expect([repetido.estado, repetido.cuerpo.numero]).toEqual([200, 60010]);
    expect(await tienda.quedan(131)).toBe(5);
    expect((await tienda.pedir('GET', `/api/carritos/${id}`)).cuerpo.lineas).toEqual([]);
    expect((await lucia.pedir('POST', '/api/pedidos', { carritoId: id, ...ENCARGO })).cuerpo.error.codigo).toBe('CARRITO_VACIO');
  });
  test('dos personas y una sola unidad: la segunda no compra (CAR-03)', async () => {
    const tienda = abrirTienda();
    const [lucia, hugo] = [await tienda.entrar('lucia'), await tienda.entrar('hugo')];
    const respuestas = await Promise.all([lucia, hugo].map((quien) => quien.comprar([[120, 'Única', 2]])));
    expect(respuestas.map((r) => r.numero ?? r.error.codigo).sort()).toEqual([60010, 'SIN_EXISTENCIAS'].sort());
    expect(await tienda.quedan(120)).toBe(0);
  });
  test('el urgente solo va a la península (ENV-04)', async () => {
    const lucia = await abrirTienda().entrar('lucia');
    const mal = await lucia.comprar([[131, 'Única', 1]], { tipoEnvio: 'urgente', entrega: { ...ENTREGA, codigoPostal: '35001' } });
    expect(mal.error.campos).toHaveProperty('tipoEnvio');
  });
  test('en Canarias paga su tarifa y no lleva IVA (ENV-03, IMP-02)', async () => {
    const lucia = await abrirTienda().entrar('lucia');
    expect(await lucia.comprar([[101, '39', 1]], { entrega: { ...ENTREGA, codigoPostal: '35001' } })).toMatchObject({ envio: 12.95, iva: 0, total: 142.85 });
  });
});

describe('pago', () => {
  test('aceptado: el pedido se prepara, llega el correo y pagar otra vez no cobra dos veces (PAG-02 y PAG-06)', async () => {
    const tienda = abrirTienda();
    const lucia = await tienda.entrar('lucia');
    const { numero, total } = await lucia.comprar([[131, 'Única', 1]]);
    const pagar = () => lucia.pedir('POST', `/api/pedidos/${numero}/pagos`, TARJETA);
    const primero = await pagar();
    expect([primero.estado, primero.cuerpo]).toEqual([201, { pedido: numero, referencia: expect.stringMatching(new RegExp(`^${numero}-.+-1$`)), importe: total, estado: 'aceptado' }]);
    expect((await pagar()).cuerpo).toEqual(primero.cuerpo);
    const { cuerpo: pedido } = await lucia.pedir('GET', `/api/pedidos/${numero}`);
    expect([pedido.estado, pedido.pagos.length, pedido.pagos[0].tarjeta]).toEqual(['preparando', 1, '0001']);
    expect(tienda.correos().map((c) => c.asunto)).toEqual([`Pedido ${numero} confirmado`]);
    expect(tienda.sucesos.filter((s) => s.suceso === 'cobro')).toHaveLength(1);
  });
  test('dos pagos a la vez son un solo cobro (PAG-06)', async () => {
    const tienda = abrirTienda();
    const lucia = await tienda.entrar('lucia');
    const { numero } = await lucia.comprar([[131, 'Única', 1]]);
    const respuestas = await Promise.all([1, 2].map(() => lucia.pedir('POST', `/api/pedidos/${numero}/pagos`, TARJETA)));
    expect(respuestas.map((r) => r.estado)).toEqual([201, 201]);
    expect((await lucia.pedir('GET', `/api/pedidos/${numero}`)).cuerpo.pagos).toHaveLength(1);
  });
  test('rechazado y después aceptado con otra tarjeta (PAG-03 y PAG-04)', async () => {
    const tienda = abrirTienda();
    const lucia = await tienda.entrar('lucia');
    const { numero } = await lucia.comprar([[131, 'Única', 1]]);
    const pagar = (final: string) => lucia.pedir('POST', `/api/pedidos/${numero}/pagos`, { ...TARJETA, numero: `999900000000${final}` });
    const estado = async () => (await lucia.pedir('GET', `/api/pedidos/${numero}`)).cuerpo.estado;
    const mal = await pagar('0002');
    expect([mal.estado, mal.cuerpo.error.codigo, await estado()]).toEqual([402, 'PAGO_RECHAZADO', 'pago_rechazado']);
    expect(mal.cuerpo.error.mensaje).toContain('saldo');
    expect([(await pagar('0001')).estado, await estado()]).toEqual([201, 'preparando']);
  });
  test.each(['0004', '0005'])('si el banco no contesta (tarjeta %s), el pedido sigue pendiente (PAG-05)', async (final) => {
    const tienda = abrirTienda();
    const lucia = await tienda.entrar('lucia');
    const { numero } = await lucia.comprar([[131, 'Única', 1]]);
    const mal = await lucia.pedir('POST', `/api/pedidos/${numero}/pagos`, { ...TARJETA, numero: `999900000000${final}` });
    expect([mal.estado, mal.cuerpo.error.codigo]).toEqual([504, 'PASARELA_SIN_RESPUESTA']);
    expect((await lucia.pedir('GET', `/api/pedidos/${numero}`)).cuerpo.estado).toBe('pendiente_pago');
    // El primer intento de la tarjeta lenta acaba cobrándose: repetirlo no cobra otra vez.
    tienda.contestaElBanco();
    expect((await lucia.pedir('POST', `/api/pedidos/${numero}/pagos`, TARJETA)).estado).toBe(201);
    expect(new Set(tienda.sucesos.filter((s) => s.datos.resultado === 'aceptado').map((s) => s.datos.referencia)).size).toBe(1);
  });
  test('ni el número entero de la tarjeta ni el correo salen en los registros', async () => {
    const tienda = abrirTienda();
    const lucia = await tienda.entrar('lucia');
    const { numero } = await lucia.comprar([[131, 'Única', 1]]);
    await lucia.pedir('POST', `/api/pedidos/${numero}/pagos`, TARJETA);
    expect(JSON.stringify(tienda.sucesos)).not.toMatch(/9999000000000001|9999 0000|@brujula/);
  });
});
