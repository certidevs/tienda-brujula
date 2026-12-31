import { calcularDescuento, revisarCupon, type Cupon } from './cupon.ts';
import type { Centimos } from './dinero.ts';
import { calcularEnvio, type TipoEnvio, type Zona } from './envio.ts';
import { calcularIva } from './impuestos.ts';
import { sumarLineas, type LineaPrecio } from './precio.ts';

export interface Resumen {
  subtotal: Centimos;
  descuento: Centimos;
  envio: Centimos;
  total: Centimos;
  iva: Centimos;
}

/** El único sitio en el que se juntan productos, cupón, envío e impuestos. */
export function calcularResumen(lineas: LineaPrecio[], cupon: Cupon | null, zona: Zona, tipo: TipoEnvio, ahora: Date): Resumen {
  const subtotal = sumarLineas(lineas);
  const descuento = cupon && !revisarCupon(cupon, lineas, ahora) ? calcularDescuento(cupon, lineas) : 0;
  const envio = lineas.length === 0 ? 0 : calcularEnvio(subtotal - descuento, zona, tipo);
  const total = subtotal - descuento + envio;
  return { subtotal, descuento, envio, total, iva: calcularIva(total, zona) };
}
