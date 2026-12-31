import type { Defecto } from './defecto.ts';

export default {
  id: 'D12',
  cambios: [
    {
      fichero: 'reglas/envio.ts',
      busca: '  if (esLejana(zona)) return ENVIO_LEJANO;\n  return importe >= ENVIO_GRATIS_DESDE ? 0 : ENVIO_NORMAL;',
      pon: '  if (importe >= ENVIO_GRATIS_DESDE) return 0;\n  return esLejana(zona) ? ENVIO_LEJANO : ENVIO_NORMAL;',
    },
  ],
} satisfies Defecto;
