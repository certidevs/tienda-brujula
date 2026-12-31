import type { Defecto } from './defecto.ts';

export default {
  id: 'D03',
  cambios: [{ fichero: 'reglas/envio.ts', busca: 'importe >= ENVIO_GRATIS_DESDE', pon: 'importe > ENVIO_GRATIS_DESDE' }],
} satisfies Defecto;
