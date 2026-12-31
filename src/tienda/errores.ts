import type { Fallos } from '../reglas/validacion.ts';

/** Algo que la tienda no puede hacer y que se explica a quien lo pide. `estado` es el código de HTTP. */
export class ErrorTienda extends Error {
  readonly estado: number;
  readonly codigo: string;
  readonly campos: Fallos | undefined;

  constructor(estado: number, codigo: string, mensaje: string, campos?: Fallos) {
    super(mensaje);
    this.estado = estado;
    this.codigo = codigo;
    this.campos = campos;
  }
}

export const datosNoValidos = (campos: Fallos) => new ErrorTienda(400, 'DATOS_NO_VALIDOS', 'Hay datos que revisar.', campos);
export const sinSesion = () => new ErrorTienda(401, 'SIN_SESION', 'Inicia sesión para continuar.');
export const sinPermiso = () => new ErrorTienda(403, 'SIN_PERMISO', 'Tu cuenta no puede hacer esto.');
export const noEncontrado = (que: string) => new ErrorTienda(404, 'NO_ENCONTRADO', `No encontramos ${que}.`);
export const conflicto = (codigo: string, mensaje: string) => new ErrorTienda(409, codigo, mensaje);

/** Lanza el error de validación si hay algún campo mal. */
export function exigir(campos: Fallos): void {
  if (Object.keys(campos).length > 0) throw datosNoValidos(campos);
}
