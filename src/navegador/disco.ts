import type { CorreoRecibido } from '../correo/servicio.ts';
import type { Estado } from '../tienda/almacen-memoria.ts';

/** Guarda cosas en la base de datos del navegador. Cada carpeta de la página tiene la suya, y así cada versión va por su lado. */
export function abrirDisco(nombre: string) {
  let abierta: Promise<IDBDatabase> | null = null;
  const base = () =>
    (abierta ??= new Promise((bien, mal) => {
      const peticion = indexedDB.open(nombre, 1);
      peticion.onupgradeneeded = () => peticion.result.createObjectStore('tienda');
      peticion.onsuccess = () => bien(peticion.result);
      peticion.onerror = () => mal(peticion.error);
    }));

  const hacer = async <T>(modo: IDBTransactionMode, tarea: (caja: IDBObjectStore) => IDBRequest<T>): Promise<T> => {
    const transaccion = (await base()).transaction('tienda', modo);
    const peticion = tarea(transaccion.objectStore('tienda'));
    return new Promise((bien, mal) => {
      transaccion.oncomplete = () => bien(peticion.result);
      transaccion.onabort = transaccion.onerror = () => mal(transaccion.error);
    });
  };

  // Si el navegador no deja guardar, como en algunas ventanas privadas, dura lo que dure la página abierta.
  const memoria = new Map<string, unknown>();
  const guardado = <T>(clave: string) => ({
    leer: (): Promise<T | null> =>
      hacer<T | undefined>('readonly', (caja) => caja.get(clave)).then(
        (valor) => valor ?? null,
        () => (memoria.get(clave) as T | undefined) ?? null,
      ),
    escribir: (valor: T): Promise<void> =>
      hacer('readwrite', (caja) => caja.put(valor, clave)).then(
        () => undefined,
        () => void memoria.set(clave, valor),
      ),
  });

  const correos = guardado<CorreoRecibido[]>('correos');
  return { estado: guardado<Estado>('estado'), cajon: { leer: async () => (await correos.leer()) ?? [], escribir: correos.escribir } };
}
