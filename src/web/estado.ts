import { useCallback, useEffect, useLayoutEffect, useReducer, useRef, useState } from 'preact/hooks';
import type { VistaCarrito, VistaCliente, VistaSesion } from '../api/vistas.ts';
import { avisarSinSesion, ErrorApi, pedir, usarToken } from './api.ts';

// Cada versión de la página guarda lo suyo aunque compartan dirección, por eso la carpeta va en el nombre.
const PREFIJO = `brujula:${new URL('.', document.baseURI).pathname}`;
const guardar = (nombre: string, valor: string | null) => {
  try {
    if (valor === null) localStorage.removeItem(PREFIJO + nombre);
    else localStorage.setItem(PREFIJO + nombre, valor);
  } catch {
    // Sin almacenamiento, la sesión y el carrito duran lo que dure la página abierta.
  }
};
const recordar = (nombre: string): string | null => {
  try {
    return localStorage.getItem(PREFIJO + nombre);
  } catch {
    return null;
  }
};

interface Compartido {
  cliente: VistaCliente | null;
  carrito: VistaCarrito | null;
}

let compartido: Compartido = { cliente: null, carrito: null };
const pendientes = new Set<() => void>();
const cambiar = (cambio: Partial<Compartido>) => {
  compartido = { ...compartido, ...cambio };
  for (const avisar of pendientes) avisar();
};

/** La cuenta con la que se ha entrado y el carrito, iguales en todas las páginas. */
export function usarCompartido(): Compartido {
  const [, repintar] = useReducer((veces: number) => veces + 1, 0);
  useLayoutEffect(() => {
    const avisar = () => repintar(undefined);
    pendientes.add(avisar);
    return () => void pendientes.delete(avisar);
  }, []);
  return compartido;
}

function abrir(sesion: VistaSesion): void {
  usarToken(sesion.token);
  guardar('token', sesion.token);
  cambiar({ cliente: sesion.cliente });
}

function cerrar(): void {
  usarToken(null);
  guardar('token', null);
  cambiar({ cliente: null });
}

/** La página de cada cuenta. */
const INICIO: Record<VistaCliente['rol'], string> = { cliente: '/pedidos', almacen: '/almacen', administracion: '/administracion' };

/** Abre la sesión y dice cuál es la página de esa cuenta. */
export async function entrar(correo: string, clave: string): Promise<string> {
  const sesion = await pedir<VistaSesion>('POST', 'api/sesiones', { correo, clave });
  abrir(sesion);
  return INICIO[sesion.cliente.rol];
}
export const registrarse = async (datos: { nombre: string; correo: string; clave: string }): Promise<void> => abrir(await pedir<VistaSesion>('POST', 'api/cuentas', datos));
export async function salir(): Promise<void> {
  await pedir('DELETE', 'api/sesiones/actual').catch(() => undefined);
  cerrar();
}

const usarCarrito = (carrito: VistaCarrito | null): void => {
  guardar('carrito', carrito?.id ?? null);
  cambiar({ carrito });
};

async function idCarrito(): Promise<string> {
  if (!compartido.carrito) usarCarrito(await pedir<VistaCarrito>('POST', 'api/carritos'));
  return compartido.carrito!.id;
}

const lineaDe = (producto: number, talla: string) => `lineas/${producto}/${encodeURIComponent(talla)}`;
const enCarrito = async (metodo: string, ruta: string, cuerpo?: unknown): Promise<void> => usarCarrito(await pedir<VistaCarrito>(metodo, `api/carritos/${await idCarrito()}/${ruta}`, cuerpo));

export const anadir = (productoId: number, talla: string, unidades: number) => enCarrito('POST', 'lineas', { productoId, talla, unidades });
export const cambiarUnidades = (producto: number, talla: string, unidades: number) => enCarrito('PATCH', lineaDe(producto, talla), { unidades });
export const quitar = (producto: number, talla: string) => enCarrito('DELETE', lineaDe(producto, talla));
export const ponerCupon = (codigo: string) => enCarrito('PUT', 'cupon', { codigo });
export const quitarCupon = () => enCarrito('DELETE', 'cupon');

export async function releerCarrito(): Promise<void> {
  const id = compartido.carrito?.id ?? recordar('carrito');
  if (!id) return;
  try {
    usarCarrito(await pedir<VistaCarrito>('GET', `api/carritos/${id}`));
  } catch (fallo) {
    // Si la tienda ha vuelto a empezar, ese carrito ya no existe.
    if (fallo instanceof ErrorApi && fallo.estado === 404) usarCarrito(null);
  }
}

/** Recupera la sesión y el carrito de la última visita. */
export async function recuperar(): Promise<void> {
  avisarSinSesion(cerrar);
  const token = recordar('token');
  if (token) {
    usarToken(token);
    await pedir<VistaCliente>('GET', 'api/cuentas/yo').then(
      (cliente) => cambiar({ cliente }),
      () => undefined,
    );
  }
  await releerCarrito();
}

export async function volverAEmpezar(): Promise<void> {
  await pedir('POST', 'api/reinicio');
  cerrar();
  usarCarrito(null);
}

/** Lee algo de la API al abrir la página y cada vez que cambia la ruta. */
export function usarDatos<T>(ruta: string | null): { datos: T | null; fallo: ErrorApi | null; releer: () => Promise<void>; poner: (datos: T) => void } {
  const [estado, poner] = useState<{ datos: T | null; fallo: ErrorApi | null }>({ datos: null, fallo: null });
  const ultima = useRef(ruta);
  ultima.current = ruta;
  const releer = useCallback(async () => {
    if (ruta === null) return;
    const [datos, fallo] = await pedir<T>('GET', ruta).then(
      (leido) => [leido, null] as const,
      (error: ErrorApi) => [null, error] as const,
    );
    // Si mientras tanto se ha pedido otra cosa, esta respuesta llega tarde.
    if (ultima.current === ruta) poner({ datos, fallo });
  }, [ruta]);
  useEffect(() => void releer(), [releer]);
  return { ...estado, releer, poner: (datos) => poner({ datos, fallo: null }) };
}

/** Ejecuta algo al pulsar un botón, sin dejar pulsarlo otra vez hasta que termina. */
export function usarAccion(): { ocupado: boolean; fallo: ErrorApi | null; hacer: (tarea: () => Promise<unknown>) => Promise<boolean>; limpiar: () => void } {
  const [estado, poner] = useState<{ ocupado: boolean; fallo: ErrorApi | null }>({ ocupado: false, fallo: null });
  const enMarcha = useRef(false);
  return {
    ...estado,
    limpiar: () => poner({ ocupado: false, fallo: null }),
    async hacer(tarea) {
      if (enMarcha.current) return false;
      enMarcha.current = true;
      poner({ ocupado: true, fallo: null });
      try {
        await tarea();
        poner({ ocupado: false, fallo: null });
        return true;
      } catch (error) {
        poner({ ocupado: false, fallo: error instanceof ErrorApi ? error : new ErrorApi(0, 'ERROR', 'Algo ha fallado. Vuelve a intentarlo.') });
        if (!(error instanceof ErrorApi)) console.error(error);
        return false;
      } finally {
        enMarcha.current = false;
      }
    },
  };
}
