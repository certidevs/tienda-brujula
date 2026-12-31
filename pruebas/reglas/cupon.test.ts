import { describe, expect, test } from 'vitest';
import { calcularDescuento, normalizarCodigo, revisarCupon, type Cupon } from '@tienda/reglas/cupon.ts';

const BRUJULA10: Cupon = { codigo: 'BRUJULA10', tipo: 'porcentaje', valor: 10, minimo: 0, caduca: null };
const CUMBRE15: Cupon = { codigo: 'CUMBRE15', tipo: 'porcentaje', valor: 15, minimo: 10000, caduca: null };
const REFUGIO5: Cupon = { codigo: 'REFUGIO5', tipo: 'importe', valor: 500, minimo: 3000, caduca: null };
const VERANO20: Cupon = { codigo: 'VERANO20', tipo: 'porcentaje', valor: 20, minimo: 0, caduca: '2025-08-31' };

const HOY = new Date('2026-06-15T10:00:00Z');
const compra = (precio: number, unidades = 1) => [{ precio, unidades }];

test('el código se admite en minúsculas y con espacios (CUP-01)', () => expect(normalizarCodigo('  brujula10 ')).toBe('BRUJULA10'));

describe('descuento', () => {
  test('el porcentaje se aplica a todas las unidades (CUP-02)', () => {
    expect(calcularDescuento(BRUJULA10, compra(5990, 1))).toBe(599);
    expect(calcularDescuento(BRUJULA10, compra(2750, 2))).toBe(550);
    expect(calcularDescuento(BRUJULA10, [...compra(2750, 2), ...compra(2990)])).toBe(849);
  });
  test('se redondea al céntimo más cercano', () => {
    expect(calcularDescuento(BRUJULA10, compra(1295))).toBe(130);
    expect(calcularDescuento(BRUJULA10, compra(1294))).toBe(129);
  });
  test('el importe fijo no pasa de lo que cuesta la compra', () => {
    expect(calcularDescuento(REFUGIO5, compra(3000))).toBe(500);
    expect(calcularDescuento({ ...REFUGIO5, minimo: 0 }, compra(300))).toBe(300);
  });
});

describe('cuándo vale', () => {
  test.each([
    [REFUGIO5, 2999, 'CUPON_SIN_MINIMO'],
    [REFUGIO5, 3000, undefined],
    [CUMBRE15, 9999, 'CUPON_SIN_MINIMO'],
    [CUMBRE15, 10000, undefined],
  ])('$codigo con %i céntimos', (cupon, importe, codigo) => expect(revisarCupon(cupon, compra(importe), HOY)?.codigo).toBe(codigo));

  test('vale hasta las 23:59 de Madrid de su último día (CUP-05)', () => {
    expect(revisarCupon(VERANO20, compra(5000), new Date('2025-08-31T21:59:59Z'))).toBeNull();
    expect(revisarCupon(VERANO20, compra(5000), new Date('2025-08-31T22:00:00Z'))?.codigo).toBe('CUPON_CADUCADO');
  });
  test('uno caducado lo dice, con su fecha (CUP-06)', () => expect(revisarCupon(VERANO20, compra(5000), HOY)?.mensaje).toBe('El cupón VERANO20 caducó el 31 de agosto de 2025.'));
});
