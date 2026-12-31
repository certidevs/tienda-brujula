import { describe, expect, test } from 'vitest';
import { coincide } from '@tienda/reglas/busqueda.ts';
import { leerTarjeta, validarCuenta, validarDireccion, validarFoto, validarTarjeta } from '@tienda/reglas/validacion.ts';

const cuenta = { nombre: 'Elena Prieto', correo: 'elena@correo.example', clave: 'montaña8' };
const mal = (fallos: Record<string, string>) => Object.keys(fallos);

describe('cuenta (CTA-02 y CTA-03)', () => {
  test('una bien escrita', () => expect(validarCuenta(cuenta)).toEqual({}));
  test.each(['siete77', 'sinnumeros', '12345678', ''])('la contraseña "%s" no vale', (clave) => expect(mal(validarCuenta({ ...cuenta, clave }))).toEqual(['clave']));
  test.each(['elena', 'elena@', 'elena@correo', '@correo.example', 'elena @correo.example'])('el correo "%s" no vale', (correo) => expect(mal(validarCuenta({ ...cuenta, correo }))).toEqual(['correo']));
  test('sin datos se señalan los tres campos', () => expect(mal(validarCuenta({}))).toEqual(['nombre', 'correo', 'clave']));
});

test('la dirección señala cada campo que falta (PED-01)', () => {
  expect(mal(validarDireccion({ destinatario: '', direccion: '', codigoPostal: '99999', ciudad: '' }))).toEqual(['destinatario', 'direccion', 'codigoPostal', 'ciudad']);
});

describe('tarjeta (PAG-01)', () => {
  const hoy = new Date('2026-06-15T10:00:00Z');
  const tarjeta = (cambios = {}) => leerTarjeta({ numero: '9999 0000 0000 0001', titular: 'Elena Prieto', caducidad: '06/26', cvc: '123', ...cambios });
  test('una de prueba que caduca este mes vale', () => expect(validarTarjeta(tarjeta(), hoy)).toEqual({}));
  test('una de verdad no se admite', () => expect(validarTarjeta(tarjeta({ numero: '4111111111111111' }), hoy).numero).toMatch(/tarjetas de prueba/));
  test.each([
    [{ numero: '9999' }, 'numero'],
    [{ caducidad: '05/26' }, 'caducidad'],
    [{ caducidad: '13/27' }, 'caducidad'],
    [{ cvc: '12' }, 'cvc'],
    [{ titular: '' }, 'titular'],
  ])('%o', (cambio, campo) => expect(mal(validarTarjeta(tarjeta(cambio), hoy))).toEqual([campo]));
});

describe('foto (DEV-04)', () => {
  const foto = (bytes: number, tipo = 'image/png') => ({ nombre: 'foto.png', contenido: `data:${tipo};base64,${Buffer.alloc(bytes).toString('base64')}` });
  test('JPG o PNG de hasta 2 MB', () => {
    expect(validarFoto(foto(10))).toBeNull();
    expect(validarFoto(foto(2 * 1024 * 1024, 'image/jpeg'))).toBeNull();
  });
  test('más grande, no', () => expect(validarFoto(foto(2 * 1024 * 1024 + 3))).toBe('La foto no puede pasar de 2 MB.'));
  test('otro tipo de fichero, tampoco', () => expect(validarFoto(foto(10, 'application/pdf'))).toBe('La foto tiene que ser JPG o PNG.'));
});

describe('búsqueda (CAT-02)', () => {
  test.each(['Mochila Peñalara', 'penalara', 'PEÑALARA', 'peñalara mochila', ' mochila  20 '])('"%s" encuentra la Mochila Peñalara 20 L', (busca) => expect(coincide('Mochila Peñalara 20 L Mochilas', busca)).toBe(true));
  test('todas las palabras tienen que estar', () => expect(coincide('Mochila Peñalara 20 L', 'mochila aneto')).toBe(false));
});
