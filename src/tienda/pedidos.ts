import { estaEnPlazo, calcularReembolso, esFalloDeLaTienda, esMotivo, ultimoDiaDevolucion, type Reembolso } from '../reglas/devolucion.ts';
import { admiteUrgente, PLAZOS, zonaDe, type TipoEnvio } from '../reglas/envio.ts';
import { admitePago, siguienteEstado, type EstadoPedido, type Suceso } from '../reglas/estados.ts';
import { leerDireccion, leerTarjeta, validarDireccion, validarFoto, validarTarjeta, type Direccion, type Foto } from '../reglas/validacion.ts';
import { buscarCarrito, calcularCarrito } from './carritos.ts';
import * as correos from './correos.ts';
import { ErrorTienda, conflicto, exigir, noEncontrado } from './errores.ts';
import type { Datos, Entorno } from './puertos.ts';
import type { Cliente, Correo, Pedido } from './tipos.ts';

async function buscarPedido(datos: Datos, numero: number): Promise<Pedido> {
  const pedido = await datos.pedido(numero);
  if (!pedido) throw noEncontrado('ese pedido');
  return pedido;
}

/** Un pedido ajeno contesta lo mismo que uno que no existe: así nadie averigua qué números hay. */
async function pedidoDe(datos: Datos, cliente: Cliente, numero: number): Promise<Pedido> {
  const pedido = await buscarPedido(datos, numero);
  if (pedido.clienteId !== cliente.id) throw noEncontrado('ese pedido');
  return pedido;
}

export async function consultarPedido(entorno: Entorno, quien: Cliente, numero: number): Promise<Pedido> {
  return entorno.almacen.transaccion((datos) => (quien.rol === 'cliente' ? pedidoDe(datos, quien, numero) : buscarPedido(datos, numero)));
}

export const listarPedidos = (entorno: Entorno, quien: Cliente, estado?: EstadoPedido): Promise<Pedido[]> =>
  entorno.almacen.transaccion((datos) => datos.pedidos({ ...(quien.rol === 'cliente' && { clienteId: quien.id }), ...(estado && { estado }) }));

export interface Encargo {
  carritoId?: unknown;
  entrega?: Partial<Record<keyof Direccion, unknown>>;
  tipoEnvio?: unknown;
}

/** Las existencias se tocan siempre en el mismo orden: si no, dos compras con los mismos productos pueden quedarse esperando la una a la otra. */
const enOrden = <T extends { productoId: number; talla: string }>(lineas: T[]): T[] => lineas.toSorted((a, b) => a.productoId - b.productoId || (a.talla < b.talla ? -1 : 1));

/** Convierte el carrito en un pedido pendiente de pago y aparta las unidades. Repetir la misma clave devuelve el pedido que ya se creó. */
export async function crearPedido(entorno: Entorno, cliente: Cliente, cuerpo: Encargo, claveRepeticion: string | null, idPeticion: string): Promise<{ pedido: Pedido; nuevo: boolean }> {
  const entrega = leerDireccion(cuerpo.entrega ?? {});
  const tipoEnvio = (cuerpo.tipoEnvio ?? 'normal') as TipoEnvio;
  exigir({ ...validarDireccion(entrega), ...(tipoEnvio !== 'normal' && tipoEnvio !== 'urgente' && { tipoEnvio: 'El envío es normal o urgente.' }) });
  const zona = zonaDe(entrega.codigoPostal);
  exigir(tipoEnvio === 'urgente' && !admiteUrgente(zona) ? { tipoEnvio: 'El envío urgente solo llega a la península.' } : {});

  const resultado = await entorno.almacen.transaccion(async (datos) => {
    // Primero el carrito, que espera a quien lo esté usando: así la segunda de dos peticiones a la vez ya ve el pedido de la primera.
    const carrito = await buscarCarrito(datos, typeof cuerpo.carritoId === 'string' ? cuerpo.carritoId : '');
    const repetido = claveRepeticion ? await datos.pedidoRepetido(cliente.id, claveRepeticion) : null;
    if (repetido) return { pedido: await buscarPedido(datos, repetido), nuevo: false };

    const ahora = entorno.reloj();
    const { lineas, resumen, avisoCupon } = await calcularCarrito(datos, carrito, zona, tipoEnvio, ahora);
    if (lineas.length === 0) throw conflicto('CARRITO_VACIO', 'Tu carrito está vacío.');
    for (const linea of enOrden(lineas)) {
      if (!(await datos.moverExistencias(linea.productoId, linea.talla, -linea.unidades))) throw conflicto('SIN_EXISTENCIAS', `Ya no quedan bastantes unidades de ${linea.nombre}. Cambia el carrito para seguir.`);
    }
    const numero = await datos.crearPedido({
      clienteId: cliente.id,
      fecha: ahora,
      estado: 'pendiente_pago',
      lineas: lineas.map(({ productoId, nombre, talla, unidades, precio }) => ({ productoId, nombre, talla, unidades, precio })),
      cupon: avisoCupon ? null : carrito.cupon,
      tipoEnvio,
      zona,
      entrega,
      claveRepeticion,
      ...resumen,
    });
    await datos.guardarCarrito({ ...carrito, lineas: [], cupon: null });
    return { pedido: await buscarPedido(datos, numero), nuevo: true };
  });
  if (resultado.nuevo) entorno.registro.info('pedido creado', { peticion: idPeticion, pedido: resultado.pedido.numero, cliente: cliente.id, total: resultado.pedido.total / 100 });
  return resultado;
}

/** Aplica un suceso al pedido. Devuelve false si su estado no lo permite. */
async function aplicar(entorno: Entorno, datos: Datos, pedido: Pedido, suceso: Suceso, idPeticion: string): Promise<boolean> {
  const estado = siguienteEstado(pedido.estado, suceso);
  if (!estado) {
    entorno.registro.aviso('cambio de estado no permitido: el pedido no se guarda', { peticion: idPeticion, pedido: pedido.numero, estado: pedido.estado, suceso });
    return false;
  }
  await datos.cambiarEstado(pedido.numero, estado, entorno.reloj());
  entorno.registro.info('cambio de estado', { peticion: idPeticion, pedido: pedido.numero, de: pedido.estado, a: estado });
  return true;
}

const noSePuede = (pedido: Pedido, que: string) => conflicto('ESTADO_NO_PERMITE', `El pedido ${pedido.numero} ya no se puede ${que}.`);

/**
 * La referencia solo cambia después de un rechazo: si el banco no contestó, repetir el pago no cobra dos veces.
 * Lleva el momento de la compra porque, al empezar de nuevo, los números de pedido se repiten y el banco se acuerda de los de antes.
 */
const referenciaDe = (pedido: Pedido): string => `${pedido.numero}-${pedido.fecha.getTime().toString(36)}-${pedido.pagos.filter((p) => p.estado === 'rechazado').length + 1}`;

const cobroAceptado = (pedido: Pedido) => pedido.pagos.find((p) => p.estado === 'aceptado');

export async function pagarPedido(entorno: Entorno, cliente: Cliente, numero: number, cuerpo: Record<string, unknown>, idPeticion: string): Promise<{ referencia: string; importe: number }> {
  const { almacen, pasarela, registro, reloj } = entorno;
  const antes = await almacen.transaccion((datos) => pedidoDe(datos, cliente, numero));
  const hecho = cobroAceptado(antes);
  if (hecho && antes.estado === 'preparando') return hecho;
  if (!admitePago(antes.estado)) throw noSePuede(antes, 'pagar');
  const tarjeta = leerTarjeta(cuerpo);
  exigir(validarTarjeta(tarjeta, reloj()));

  const referencia = referenciaDe(antes);
  const resultado = await pasarela.cobrar({ referencia, pedido: numero, importe: antes.total, tarjeta }, idPeticion);
  const pago = { referencia, fecha: reloj(), importe: antes.total, estado: resultado.estado, tarjeta: tarjeta.numero.slice(-4), motivo: resultado.estado === 'rechazado' ? resultado.motivo : null };
  registro.info('respuesta de la pasarela', { peticion: idPeticion, pedido: numero, referencia, resultado: resultado.estado });

  // Mientras el banco contestaba, el pedido ha podido cambiar: se lee otra vez.
  const { guardado, pedido } = await almacen.transaccion(async (datos) => {
    const actual = await buscarPedido(datos, numero);
    // Dos peticiones a la vez comparten referencia: la segunda en llegar encuentra el pago hecho.
    if (actual.pagos.some((p) => p.referencia === referencia && p.estado === 'aceptado')) return { guardado: true, pedido: actual };
    await datos.anotarPago(numero, pago);
    const guardado = resultado.estado === 'sin_respuesta' || (await aplicar(entorno, datos, actual, resultado.estado === 'aceptado' ? 'pago_aceptado' : 'pago_rechazado', idPeticion));
    return { guardado, pedido: await buscarPedido(datos, numero) };
  });

  if (resultado.estado === 'sin_respuesta') {
    throw new ErrorTienda(504, 'PASARELA_SIN_RESPUESTA', 'La pasarela de pago no contesta. Tu pedido sigue pendiente: vuelve a intentarlo en unos minutos. Si este intento llegó a cobrarse, no se cobrará otra vez.');
  }
  if (resultado.estado === 'rechazado') throw new ErrorTienda(402, 'PAGO_RECHAZADO', `${resultado.motivo} No se ha cobrado nada: prueba con otra tarjeta.`);
  if (!guardado) {
    await pasarela.reembolsar({ referencia, pedido: numero, importe: antes.total }, idPeticion);
    throw noSePuede(pedido, 'pagar');
  }
  await avisar(entorno, correos.correoPagado(cliente, pedido), idPeticion);
  return pago;
}

/** Un correo que no sale no estropea el pedido: se anota y se sigue. */
async function avisar(entorno: Entorno, correo: Correo, idPeticion: string): Promise<void> {
  try {
    await entorno.buzon.enviar(correo, idPeticion);
  } catch (error) {
    entorno.registro.aviso('el correo no ha salido', { peticion: idPeticion, pedido: correo.pedido, motivo: String(error) });
  }
}

async function reembolsar(entorno: Entorno, pedido: Pedido, importe: number, idPeticion: string): Promise<boolean> {
  const cobro = cobroAceptado(pedido);
  if (!cobro) return false;
  const referencia = `${cobro.referencia}-R`;
  try {
    await entorno.pasarela.reembolsar({ referencia, pedido: pedido.numero, importe }, idPeticion);
  } catch (error) {
    entorno.registro.error('el reembolso no ha salido: hay que repetirlo a mano', { peticion: idPeticion, pedido: pedido.numero, importe: importe / 100, motivo: String(error) });
    return true;
  }
  await entorno.almacen.transaccion((datos) => datos.anotarPago(pedido.numero, { ...cobro, referencia, fecha: entorno.reloj(), importe, estado: 'reembolsado', motivo: null }));
  entorno.registro.info('reembolso hecho', { peticion: idPeticion, pedido: pedido.numero, importe: importe / 100 });
  return true;
}

export async function cancelarPedido(entorno: Entorno, cliente: Cliente, numero: number, idPeticion: string): Promise<Pedido> {
  const pedido = await entorno.almacen.transaccion(async (datos) => {
    const actual = await pedidoDe(datos, cliente, numero);
    if (!(await aplicar(entorno, datos, actual, 'cancelar', idPeticion))) throw noSePuede(actual, 'cancelar');
    for (const linea of enOrden(actual.lineas)) await datos.moverExistencias(linea.productoId, linea.talla, linea.unidades);
    return buscarPedido(datos, numero);
  });
  const reembolsado = await reembolsar(entorno, pedido, pedido.total, idPeticion);
  await avisar(entorno, correos.correoCancelado(cliente, pedido, reembolsado), idPeticion);
  return entorno.almacen.transaccion((datos) => buscarPedido(datos, numero));
}

async function avanzar(entorno: Entorno, numero: number, suceso: Suceso, que: string, idPeticion: string): Promise<{ pedido: Pedido; cliente: Cliente }> {
  return entorno.almacen.transaccion(async (datos) => {
    const actual = await buscarPedido(datos, numero);
    if (!(await aplicar(entorno, datos, actual, suceso, idPeticion))) throw noSePuede(actual, que);
    return { pedido: await buscarPedido(datos, numero), cliente: (await datos.cliente(actual.clienteId))! };
  });
}

export async function enviarPedido(entorno: Entorno, numero: number, idPeticion: string): Promise<Pedido> {
  const { pedido, cliente } = await avanzar(entorno, numero, 'enviar', 'enviar', idPeticion);
  await avisar(entorno, correos.correoEnviado(cliente, pedido, PLAZOS[pedido.zona]), idPeticion);
  return pedido;
}

export async function entregarPedido(entorno: Entorno, numero: number, idPeticion: string): Promise<Pedido> {
  const { pedido, cliente } = await avanzar(entorno, numero, 'entregar', 'entregar', idPeticion);
  await avisar(entorno, correos.correoEntregado(cliente, pedido, ultimoDiaDevolucion(pedido.fecha, pedido.entregado!)), idPeticion);
  return pedido;
}

export interface SolicitudDevolucion {
  lineas?: unknown;
  motivo?: unknown;
  comentario?: unknown;
  precintoIntacto?: unknown;
  foto?: unknown;
}

function leerUnidades(pedido: Pedido, lineas: unknown): number[] | null {
  if (!Array.isArray(lineas)) return null;
  const unidades = pedido.lineas.map(() => 0);
  for (const linea of lineas as { linea?: unknown; unidades?: unknown }[]) {
    const posicion = typeof linea?.linea === 'number' ? linea.linea - 1 : -1;
    const comprada = pedido.lineas[posicion];
    if (!comprada || unidades[posicion] !== 0 || !Number.isInteger(linea.unidades) || (linea.unidades as number) < 1 || (linea.unidades as number) > comprada.unidades) return null;
    unidades[posicion] = linea.unidades as number;
  }
  return unidades.some((u) => u > 0) ? unidades : null;
}

function comprobarQueAdmite(pedido: Pedido, ahora: Date): void {
  if (pedido.devolucion) throw conflicto('YA_DEVUELTO', 'Este pedido ya tiene una devolución. Solo se puede pedir una.');
  if (pedido.estado !== 'entregado' || !pedido.entregado) throw noSePuede(pedido, 'devolver');
  if (!estaEnPlazo(pedido.fecha, pedido.entregado, ahora)) throw conflicto('FUERA_DE_PLAZO', 'El plazo para devolver este pedido ha terminado.');
}

/** Valida la solicitud y calcula cuánto se devolverá, sin guardar nada. */
async function prepararDevolucion(datos: Datos, pedido: Pedido, solicitud: SolicitudDevolucion, ahora: Date): Promise<{ unidades: number[]; reembolso: Reembolso }> {
  comprobarQueAdmite(pedido, ahora);
  const unidades = leerUnidades(pedido, solicitud.lineas);
  const { motivo } = solicitud;
  if (!unidades || !esMotivo(motivo)) {
    exigir({ ...(!unidades && { lineas: 'Elige al menos un producto, sin pasar de las unidades que compraste.' }), ...(!esMotivo(motivo) && { motivo: 'Elige un motivo.' }) });
  }
  const elegidas = unidades!;
  const productos = await Promise.all(pedido.lineas.filter((_, i) => elegidas[i]! > 0).map((l) => datos.producto(l.productoId)));
  if (esMotivo(motivo) && !esFalloDeLaTienda(motivo) && productos.some((p) => p?.precintado)) {
    exigir(solicitud.precintoIntacto === true ? {} : { precintoIntacto: 'Los calcetines, las camisetas térmicas y las cremas solares solo se pueden devolver sin abrir.' });
  }
  return { unidades: elegidas, reembolso: calcularReembolso(pedido, elegidas, motivo as Parameters<typeof calcularReembolso>[2]) };
}

export async function calcularDevolucion(entorno: Entorno, cliente: Cliente, numero: number, solicitud: SolicitudDevolucion): Promise<Reembolso> {
  return entorno.almacen.transaccion(async (datos) => {
    const pedido = await pedidoDe(datos, cliente, numero);
    // El precinto y la foto se confirman al enviar la solicitud: el cálculo no los necesita.
    return (await prepararDevolucion(datos, pedido, { ...solicitud, precintoIntacto: true }, entorno.reloj())).reembolso;
  });
}

export async function pedirDevolucion(entorno: Entorno, cliente: Cliente, numero: number, solicitud: SolicitudDevolucion, idPeticion: string): Promise<Pedido> {
  const pedido = await entorno.almacen.transaccion(async (datos) => {
    const actual = await pedidoDe(datos, cliente, numero);
    const { unidades, reembolso } = await prepararDevolucion(datos, actual, solicitud, entorno.reloj());
    const motivo = solicitud.motivo as Parameters<typeof calcularReembolso>[2];
    const comentario = typeof solicitud.comentario === 'string' ? solicitud.comentario.trim() : '';
    const falloFoto = solicitud.foto ? validarFoto(solicitud.foto) : motivo === 'defectuoso' ? 'Añade una foto del defecto.' : null;
    exigir({ ...(comentario.length > 300 && { comentario: 'El comentario no puede pasar de 300 letras.' }), ...(falloFoto && { foto: falloFoto }) });
    await datos.guardarDevolucion(numero, { fecha: entorno.reloj(), motivo, comentario, unidades, foto: (solicitud.foto as Foto | undefined) ?? null, reembolso });
    await aplicar(entorno, datos, actual, 'pedir_devolucion', idPeticion);
    return buscarPedido(datos, numero);
  });
  await avisar(entorno, correos.correoDevolucionPedida(cliente, pedido), idPeticion);
  return pedido;
}

export async function resolverDevolucion(entorno: Entorno, numero: number, aceptada: boolean, idPeticion: string): Promise<Pedido> {
  const { pedido, cliente } = await avanzar(entorno, numero, aceptada ? 'recibir_devolucion' : 'rechazar_devolucion', 'resolver', idPeticion);
  const { motivo, unidades } = pedido.devolucion!;
  if (aceptada && motivo !== 'defectuoso') {
    await entorno.almacen.transaccion(async (datos) => {
      for (const linea of enOrden(pedido.lineas.map((l, i) => ({ ...l, unidades: unidades[i]! })))) if (linea.unidades > 0) await datos.moverExistencias(linea.productoId, linea.talla, linea.unidades);
    });
  }
  if (aceptada) await reembolsar(entorno, pedido, pedido.devolucion!.reembolso.total, idPeticion);
  await avisar(entorno, aceptada ? correos.correoReembolsado(cliente, pedido) : correos.correoDevolucionRechazada(cliente, pedido), idPeticion);
  return entorno.almacen.transaccion((datos) => buscarPedido(datos, numero));
}
