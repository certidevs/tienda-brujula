import { describe, expect, test } from 'vitest';
import { escribirEuros } from '@tienda/reglas/dinero.ts';
import { calcularIva } from '@tienda/reglas/impuestos.ts';
import { sumarLineas, unidadesValidas } from '@tienda/reglas/precio.ts';

describe('unidades (CAR-01)', () => {
  test.each([1, 2, 9, 10])('%s vale', (unidades) => expect(unidadesValidas(unidades)).toBe(true));
  test.each([0, -1, -10, 11, 1.5, '2', null, undefined, Number.NaN])('%s no vale', (unidades) => expect(unidadesValidas(unidades)).toBe(false));
});

test('el subtotal multiplica el precio por las unidades de cada línea (CAR-02)', () => {
  expect(sumarLineas([{ precio: 2750, unidades: 2 }, { precio: 2990, unidades: 1 }])).toBe(8490);
  expect(sumarLineas([])).toBe(0);
});

test('los importes se escriben con coma y dos decimales', () => {
  expect(escribirEuros(12950).replace(/\s/g, ' ')).toBe('129,50 €');
  expect(escribirEuros(5).replace(/\s/g, ' ')).toBe('0,05 €');
});

describe('IVA incluido (IMP-01 e IMP-02)', () => {
  test.each([
    [12100, 2100],
    [6000, 1041],
    [7641, 1326],
    [0, 0],
  ])('de %i céntimos, %i son IVA en la península', (total, iva) => expect(calcularIva(total, 'peninsula')).toBe(iva));
  test('en Baleares también lleva IVA', () => expect(calcularIva(12100, 'baleares')).toBe(2100));
  test.each(['canarias', 'ceuta', 'melilla'] as const)('en %s no se aplica', (zona) => expect(calcularIva(12100, zona)).toBe(0));
});
