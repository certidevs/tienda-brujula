import { describe, expect, test } from 'vitest';
import { calcularEnvio, codigoPostalValido, zonaDe } from '@tienda/reglas/envio.ts';
import { calcularResumen } from '@tienda/reglas/resumen.ts';

describe('zona según el código postal (ENV-01)', () => {
  test.each([
    ['28012', 'peninsula'],
    ['01001', 'peninsula'],
    ['07800', 'baleares'],
    ['35001', 'canarias'],
    ['38001', 'canarias'],
    ['51001', 'ceuta'],
    ['52001', 'melilla'],
  ])('%s es %s', (codigo, zona) => expect(zonaDe(codigo)).toBe(zona));
  test.each(['', '2801', '280123', '00100', '53000', 'A8012', ' 28012'])('"%s" no es un código postal', (codigo) => expect(codigoPostalValido(codigo)).toBe(false));
});

describe('coste del envío', () => {
  test.each([
    [5999, 'peninsula', 495],
    [6000, 'peninsula', 0],
    [6001, 'peninsula', 0],
    [5999, 'baleares', 495],
    [6000, 'baleares', 0],
    [1000, 'canarias', 1295],
    [6000, 'canarias', 1295],
    [30000, 'ceuta', 1295],
    [30000, 'melilla', 1295],
  ] as const)('normal, %i céntimos a %s: %i (ENV-02 y ENV-03)', (importe, zona, envio) => expect(calcularEnvio(importe, zona, 'normal')).toBe(envio));
  test('el urgente nunca es gratis (ENV-04)', () => expect(calcularEnvio(30000, 'peninsula', 'urgente')).toBe(895));
});

test('el mínimo para el envío gratis se mira después de aplicar el cupón (ENV-02)', () => {
  const cupon = { codigo: 'REFUGIO5', tipo: 'importe', valor: 500, minimo: 3000, caduca: null } as const;
  const resumen = calcularResumen([{ precio: 6000, unidades: 1 }], cupon, 'peninsula', 'normal', new Date('2026-06-15T10:00:00Z'));
  expect(resumen).toEqual({ subtotal: 6000, descuento: 500, envio: 495, total: 5995, iva: 1040 });
});

test('un carrito vacío no paga envío', () => expect(calcularResumen([], null, 'peninsula', 'normal', new Date()).total).toBe(0));
