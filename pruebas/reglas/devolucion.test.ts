import { describe, expect, test } from 'vitest';
import { calcularReembolso, estaEnPlazo, ultimoDiaDevolucion } from '@tienda/reglas/devolucion.ts';

const madrid = (dia: string, hora = '12:00', zona = '+02:00') => new Date(`${dia}T${hora}:00${zona}`);

describe('plazo (DEV-01 y DEV-02)', () => {
  test('el día 30 desde la entrega entra y el 31 no', () => {
    const comprado = madrid('2026-05-28');
    const entregado = madrid('2026-06-01', '20:00');
    expect(ultimoDiaDevolucion(comprado, entregado)).toBe('2026-07-01');
    expect(estaEnPlazo(comprado, entregado, madrid('2026-07-01', '23:59'))).toBe(true);
    expect(estaEnPlazo(comprado, entregado, madrid('2026-07-02', '00:00'))).toBe(false);
  });
  test.each([
    ['2026-11-14', '2026-12-18'],
    ['2026-11-15', '2027-01-31'],
    ['2026-12-24', '2027-01-31'],
    ['2026-12-25', '2027-01-28'],
  ])('comprado el %s y entregado a los pocos días, hasta el %s', (compra, limite) => {
    const entregado = compra === '2026-11-14' ? '2026-11-18' : compra === '2026-11-15' ? '2026-11-18' : '2026-12-29';
    expect(ultimoDiaDevolucion(madrid(compra, '12:00', '+01:00'), madrid(entregado, '12:00', '+01:00'))).toBe(limite);
  });
  test('en Navidad, si 30 días desde la entrega llegan más lejos, valen los 30 días', () => {
    expect(ultimoDiaDevolucion(madrid('2026-12-24', '12:00', '+01:00'), madrid('2027-01-08', '12:00', '+01:00'))).toBe('2027-02-07');
  });
});

describe('reembolso', () => {
  // El pedido 60005: dos camisetas y una cantimplora con un 10 % de descuento.
  const pedido = { lineas: [{ precio: 2750, unidades: 2 }, { precio: 2990, unidades: 1 }], descuento: 849, envio: 0 };

  test('entero y porque no convence: se descuentan el cupón y la recogida (DEV-05 y DEV-06)', () => {
    expect(calcularReembolso(pedido, [2, 1], 'no_convence')).toEqual({ productos: 8490, descuento: 849, envio: 0, recogida: 495, total: 7146 });
  });
  test('en parte: del cupón se quita solo lo que toca', () => {
    expect(calcularReembolso(pedido, [1, 0], 'talla')).toEqual({ productos: 2750, descuento: 275, envio: 0, recogida: 495, total: 1980 });
  });
  test.each(['defectuoso', 'equivocado'] as const)('%s: la recogida no se cobra (DEV-06)', (motivo) => expect(calcularReembolso(pedido, [2, 1], motivo).total).toBe(7641));
  test('el envío solo vuelve si se devuelve el pedido entero (DEV-07)', () => {
    const conEnvio = { lineas: [{ precio: 1000, unidades: 2 }], descuento: 0, envio: 495 };
    expect(calcularReembolso(conEnvio, [2], 'defectuoso').total).toBe(2495);
    expect(calcularReembolso(conEnvio, [1], 'defectuoso').total).toBe(1000);
  });
  test('nunca sale a pagar', () => expect(calcularReembolso({ lineas: [{ precio: 300, unidades: 1 }], descuento: 0, envio: 0 }, [1], 'talla').total).toBe(0));
});
