import { escribirEuros, type Centimos } from './dinero.ts';
import { diaEnMadrid, escribirDia, type Dia } from './fechas.ts';
import { importeLinea, sumarLineas, type LineaPrecio } from './precio.ts';

export interface Cupon {
  codigo: string;
  /** Un porcentaje de los productos o un importe fijo en céntimos. */
  tipo: 'porcentaje' | 'importe';
  valor: number;
  /** Compra mínima en productos, en céntimos. Cero si no la hay. */
  minimo: Centimos;
  /** Último día en que vale, incluido. */
  caduca: Dia | null;
}

export interface RechazoCupon {
  codigo: 'CUPON_NO_EXISTE' | 'CUPON_CADUCADO' | 'CUPON_SIN_MINIMO';
  mensaje: string;
}

/** Los cupones se escriben igual en mayúsculas o minúsculas y con espacios alrededor. */
export const normalizarCodigo = (codigo: string): string => codigo.trim().toUpperCase();

export const cuponInexistente = (codigo: string): RechazoCupon => ({
  codigo: 'CUPON_NO_EXISTE',
  mensaje: `El cupón ${codigo} no existe. Revisa cómo lo has escrito.`,
});

/** Devuelve por qué no se puede usar el cupón, o null si vale. */
export function revisarCupon(cupon: Cupon, lineas: LineaPrecio[], ahora: Date): RechazoCupon | null {
  if (cupon.caduca !== null && diaEnMadrid(ahora) > cupon.caduca) {
    return { codigo: 'CUPON_CADUCADO', mensaje: `El cupón ${cupon.codigo} caducó el ${escribirDia(cupon.caduca)}.` };
  }
  if (sumarLineas(lineas) < cupon.minimo) {
    return { codigo: 'CUPON_SIN_MINIMO', mensaje: `El cupón ${cupon.codigo} necesita una compra mínima de ${escribirEuros(cupon.minimo)} en productos.` };
  }
  return null;
}

/** Lo que se descuenta de los productos. Nunca más de lo que cuestan. */
export function calcularDescuento(cupon: Cupon, lineas: LineaPrecio[]): Centimos {
  if (cupon.tipo === 'importe') return Math.min(cupon.valor, sumarLineas(lineas));
  const base = lineas.reduce((suma, linea) => suma + importeLinea(linea), 0);
  return Math.round((base * cupon.valor) / 100);
}
