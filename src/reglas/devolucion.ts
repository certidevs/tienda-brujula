import type { Centimos } from './dinero.ts';
import { diaEnMadrid, sumarDias, type Dia } from './fechas.ts';
import { importeLinea, sumarLineas, type LineaPrecio } from './precio.ts';

export const DIAS_DEVOLUCION = 30;
export const COSTE_RECOGIDA: Centimos = 495;

export type MotivoDevolucion = 'talla' | 'no_convence' | 'defectuoso' | 'equivocado';

export const MOTIVOS: Record<MotivoDevolucion, string> = {
  talla: 'La talla no es la mía',
  no_convence: 'No me convence',
  defectuoso: 'Ha llegado defectuoso',
  equivocado: 'No es lo que pedí',
};

export const esMotivo = (motivo: unknown): motivo is MotivoDevolucion => typeof motivo === 'string' && Object.hasOwn(MOTIVOS, motivo);

/** Si el fallo es de la tienda, la recogida la paga la tienda. */
export const esFalloDeLaTienda = (motivo: MotivoDevolucion): boolean => motivo === 'defectuoso' || motivo === 'equivocado';

/** Último día para pedir la devolución: 30 días desde la entrega, o el 31 de enero en las compras del 15 de noviembre al 24 de diciembre. */
export function ultimoDiaDevolucion(comprado: Date, entregado: Date): Dia {
  const normal = sumarDias(diaEnMadrid(entregado), DIAS_DEVOLUCION);
  const compra = diaEnMadrid(comprado);
  const diaDelAno = compra.slice(5);
  if (diaDelAno < '11-15' || diaDelAno > '12-24') return normal;
  const navidad = `${Number(compra.slice(0, 4)) + 1}-01-31`;
  return navidad > normal ? navidad : normal;
}

export const estaEnPlazo = (comprado: Date, entregado: Date, ahora: Date): boolean => diaEnMadrid(ahora) <= ultimoDiaDevolucion(comprado, entregado);

export interface PedidoDevuelto {
  /** Todo lo que se compró. */
  lineas: LineaPrecio[];
  descuento: Centimos;
  envio: Centimos;
}

export interface Reembolso {
  productos: Centimos;
  /** La parte del cupón que corresponde a lo que se devuelve. */
  descuento: Centimos;
  /** Solo si se devuelve el pedido entero. */
  envio: Centimos;
  recogida: Centimos;
  total: Centimos;
}

/** `devueltas` lleva, en el mismo orden que el pedido, las unidades que se devuelven de cada línea. */
export function calcularReembolso(pedido: PedidoDevuelto, devueltas: number[], motivo: MotivoDevolucion): Reembolso {
  const productos = pedido.lineas.reduce((suma, linea, i) => suma + importeLinea({ precio: linea.precio, unidades: devueltas[i] ?? 0 }), 0);
  const subtotal = sumarLineas(pedido.lineas);
  const descuento = subtotal === 0 ? 0 : Math.round((pedido.descuento * productos) / subtotal);
  const entero = pedido.lineas.every((linea, i) => devueltas[i] === linea.unidades);
  const envio = entero ? pedido.envio : 0;
  const recogida = esFalloDeLaTienda(motivo) ? 0 : COSTE_RECOGIDA;
  return { productos, descuento, envio, recogida, total: Math.max(0, productos - descuento + envio - recogida) };
}
