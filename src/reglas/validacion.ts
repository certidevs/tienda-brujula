import { codigoPostalValido } from './envio.ts';
import { diaEnMadrid } from './fechas.ts';

/** Un mensaje por campo mal rellenado. Vacío si todo está bien. */
export type Fallos = Record<string, string>;

const texto = (valor: unknown): string => (typeof valor === 'string' ? valor.trim() : '');

export const correoValido = (correo: string): boolean => /^[^\s@]+@[^\s@.]+(\.[^\s@.]+)+$/.test(correo) && correo.length <= 120;

/** Ocho caracteres o más, con al menos una letra y un número. */
export const claveValida = (clave: string): boolean => clave.length >= 8 && clave.length <= 72 && /\p{L}/u.test(clave) && /\d/.test(clave);

export function validarCuenta(datos: { nombre?: unknown; correo?: unknown; clave?: unknown }): Fallos {
  const fallos: Fallos = {};
  const nombre = texto(datos.nombre);
  if (nombre.length < 2 || nombre.length > 60) fallos.nombre = 'Escribe tu nombre, con entre 2 y 60 letras.';
  if (!correoValido(texto(datos.correo))) fallos.correo = 'Escribe un correo completo, como nombre@correo.example.';
  if (typeof datos.clave !== 'string' || !claveValida(datos.clave)) fallos.clave = 'La contraseña necesita 8 caracteres o más, con al menos una letra y un número.';
  return fallos;
}

export interface Direccion {
  destinatario: string;
  direccion: string;
  codigoPostal: string;
  ciudad: string;
}

export function leerDireccion(datos: Partial<Record<keyof Direccion, unknown>>): Direccion {
  return {
    destinatario: texto(datos.destinatario),
    direccion: texto(datos.direccion),
    codigoPostal: texto(datos.codigoPostal),
    ciudad: texto(datos.ciudad),
  };
}

export function validarDireccion(datos: Direccion): Fallos {
  const fallos: Fallos = {};
  if (datos.destinatario.length < 2 || datos.destinatario.length > 60) fallos.destinatario = 'Escribe quién recibe el pedido.';
  if (datos.direccion.length < 5 || datos.direccion.length > 100) fallos.direccion = 'Escribe la calle y el número.';
  if (!codigoPostalValido(datos.codigoPostal)) fallos.codigoPostal = 'Escribe un código postal español, con cinco cifras.';
  if (datos.ciudad.length < 2 || datos.ciudad.length > 60) fallos.ciudad = 'Escribe la ciudad.';
  return fallos;
}

export interface Tarjeta {
  numero: string;
  titular: string;
  /** MM/AA */
  caducidad: string;
  cvc: string;
}

/** Los números de prueba empiezan todos igual. Ninguna tarjeta de verdad empieza así. */
export const esTarjetaDePrueba = (numero: string): boolean => /^999900000000\d{4}$/.test(numero);

export function leerTarjeta(datos: Partial<Record<keyof Tarjeta, unknown>>): Tarjeta {
  return {
    numero: texto(datos.numero).replace(/\s+/g, ''),
    titular: texto(datos.titular),
    caducidad: texto(datos.caducidad).replace(/\s+/g, ''),
    cvc: texto(datos.cvc),
  };
}

export function validarTarjeta(tarjeta: Tarjeta, ahora: Date): Fallos {
  const fallos: Fallos = {};
  if (!/^\d{16}$/.test(tarjeta.numero)) fallos.numero = 'El número de la tarjeta tiene 16 cifras.';
  else if (!esTarjetaDePrueba(tarjeta.numero)) fallos.numero = 'Esta tienda es de prácticas: usa una de las tarjetas de prueba, nunca una de verdad.';
  if (tarjeta.titular.length < 2) fallos.titular = 'Escribe el nombre que aparece en la tarjeta.';
  const caducidad = /^(0[1-9]|1[0-2])\/(\d{2})$/.exec(tarjeta.caducidad);
  if (!caducidad) fallos.caducidad = 'Escribe la caducidad como MM/AA.';
  else if (`20${caducidad[2]}-${caducidad[1]}` < diaEnMadrid(ahora).slice(0, 7)) fallos.caducidad = 'La tarjeta está caducada.';
  if (!/^\d{3}$/.test(tarjeta.cvc)) fallos.cvc = 'El código de seguridad tiene 3 cifras.';
  return fallos;
}

export interface Foto {
  nombre: string;
  /** La imagen escrita como data:image/...;base64,... */
  contenido: string;
}

export const FOTO_MAXIMA = 2 * 1024 * 1024;

export function validarFoto(foto: unknown): string | null {
  const { nombre, contenido } = (foto ?? {}) as Partial<Foto>;
  if (typeof nombre !== 'string' || typeof contenido !== 'string') return 'La foto no se ha podido leer.';
  const partes = /^data:image\/(?:jpeg|png);base64,([A-Za-z0-9+/]+={0,2})$/.exec(contenido);
  if (!partes) return 'La foto tiene que ser JPG o PNG.';
  // Cada cuatro letras son tres bytes. Los signos = del final son relleno.
  const bytes = (partes[1]!.length * 3) / 4 - (partes[1]!.match(/=/g)?.length ?? 0);
  return bytes > FOTO_MAXIMA ? 'La foto no puede pasar de 2 MB.' : null;
}
