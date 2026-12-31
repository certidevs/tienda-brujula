import { describe, expect, test } from 'vitest';
import { NOMBRE_ESTADO, siguienteEstado, type EstadoPedido, type Suceso } from '@tienda/reglas/estados.ts';

/** La misma tabla que lee el alumno en los requisitos. Lo que no sale aquí tiene que estar prohibido. */
const PERMITIDOS: [EstadoPedido, Suceso, EstadoPedido][] = [
  ['pendiente_pago', 'pago_aceptado', 'preparando'],
  ['pendiente_pago', 'pago_rechazado', 'pago_rechazado'],
  ['pendiente_pago', 'cancelar', 'cancelado'],
  ['pago_rechazado', 'pago_aceptado', 'preparando'],
  ['pago_rechazado', 'pago_rechazado', 'pago_rechazado'],
  ['pago_rechazado', 'cancelar', 'cancelado'],
  ['preparando', 'enviar', 'en_camino'],
  ['preparando', 'cancelar', 'cancelado'],
  ['en_camino', 'entregar', 'entregado'],
  ['entregado', 'pedir_devolucion', 'devolucion_solicitada'],
  ['devolucion_solicitada', 'recibir_devolucion', 'devuelto'],
  ['devolucion_solicitada', 'rechazar_devolucion', 'entregado'],
];
const SUCESOS = [...new Set(PERMITIDOS.map(([, suceso]) => suceso))];

describe('cambios de estado (PED-02)', () => {
  test.each(PERMITIDOS)('%s con %s pasa a %s', (de, suceso, a) => expect(siguienteEstado(de, suceso)).toBe(a));
  const prohibidos = (Object.keys(NOMBRE_ESTADO) as EstadoPedido[]).flatMap((de) => SUCESOS.filter((s) => !PERMITIDOS.some(([d, x]) => d === de && x === s)).map((s) => [de, s] as const));
  test.each(prohibidos)('%s no admite %s', (de, suceso) => expect(siguienteEstado(de, suceso)).toBeNull());
});
