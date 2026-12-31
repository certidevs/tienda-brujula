import type { Centimos } from './dinero.ts';
import { esLejana, type Zona } from './envio.ts';

export const IVA = 21;

/** Los precios llevan el IVA dentro: aquí se calcula qué parte del total es IVA. En Canarias, Ceuta y Melilla no se aplica. */
export function calcularIva(total: Centimos, zona: Zona): Centimos {
  if (esLejana(zona)) return 0;
  return total - Math.round((total * 100) / (100 + IVA));
}
