import type { Defecto } from './defecto.ts';

export default {
  id: 'D04',
  cambios: [
    { fichero: 'reglas/busqueda.ts', busca: "\n    .normalize('NFD')\n    .replace(/\\p{Diacritic}/gu, '');", pon: ';' },
    { fichero: 'reglas/busqueda.ts', busca: '/** Deja el texto en minúsculas y sin tildes ni eñes, para comparar Peñalara con penalara. */', pon: '/** Deja el texto en minúsculas para comparar. */' },
  ],
} satisfies Defecto;
