import type { Fallos } from '../reglas/validacion.ts';

/** Un error que ha explicado la API, o que no haya contestado nadie. */
export class ErrorApi extends Error {
  readonly estado: number;
  readonly codigo: string;
  readonly campos: Fallos;

  constructor(estado: number, codigo: string, mensaje: string, campos: Fallos = {}) {
    super(mensaje);
    this.estado = estado;
    this.codigo = codigo;
    this.campos = campos;
  }
}

/** Con servidor, las peticiones van por la red. La página estática puede poner aquí la tienda que lleva dentro. */
let llamar = (ruta: string, opciones: RequestInit): Promise<Response> => fetch(ruta, opciones);

export const cambiarLlamada = (nueva: typeof llamar): void => {
  llamar = nueva;
};

let token: string | null = null;
let alPerderSesion: () => void = () => undefined;

export const usarToken = (nuevo: string | null): void => {
  token = nuevo;
};
export const avisarSinSesion = (hacer: () => void): void => {
  alPerderSesion = hacer;
};

const sinConexion = () => new ErrorApi(0, 'SIN_CONEXION', 'No hemos podido hablar con la tienda. Comprueba la conexión y vuelve a intentarlo.');

export async function pedir<T>(metodo: string, ruta: string, cuerpo?: unknown, cabeceras: Record<string, string> = {}): Promise<T> {
  let respuesta: Response;
  try {
    respuesta = await llamar(ruta, {
      method: metodo,
      headers: { ...(token && { Authorization: `Bearer ${token}` }), ...(cuerpo !== undefined && { 'Content-Type': 'application/json' }), ...cabeceras },
      ...(cuerpo !== undefined && { body: JSON.stringify(cuerpo) }),
    });
  } catch {
    throw sinConexion();
  }
  const texto = await respuesta.text();
  let leido: any;
  try {
    leido = texto === '' ? undefined : JSON.parse(texto);
  } catch {
    leido = undefined;
  }
  if (respuesta.ok) return leido as T;

  const { codigo = 'SIN_CONEXION', mensaje, campos, peticion } = leido?.error ?? {};
  if (respuesta.status >= 500) console.error(`${metodo} ${ruta} ha contestado ${respuesta.status} ${codigo}. Petición ${peticion ?? 'sin identificador'}`);
  if (codigo === 'SIN_SESION') alPerderSesion();
  throw mensaje ? new ErrorApi(respuesta.status, codigo, mensaje, campos) : sinConexion();
}
