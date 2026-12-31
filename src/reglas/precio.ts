import type { Centimos } from './dinero.ts';

export interface LineaPrecio {
  precio: Centimos;
  unidades: number;
}

export const UNIDADES_MAXIMAS = 10;

/** De cada producto y talla se piden entre 1 y 10 unidades, sin decimales. */
export function unidadesValidas(unidades: unknown): unidades is number {
  return Number.isInteger(unidades) && (unidades as number) >= 1 && (unidades as number) <= UNIDADES_MAXIMAS;
}

export const importeLinea = (linea: LineaPrecio): Centimos => linea.precio * linea.unidades;

export const sumarLineas = (lineas: LineaPrecio[]): Centimos => lineas.reduce((suma, linea) => suma + importeLinea(linea), 0);
