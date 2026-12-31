import type { Defecto } from './defecto.ts';

/** El arreglo a medias de la 1.1: quita las tildes de las vocales y se olvida de la eñe. */
export default {
  id: 'D04',
  cambios: [
    { fichero: 'reglas/busqueda.ts', busca: ".normalize('NFD')\n    .replace(/\\p{Diacritic}/gu, '');", pon: ".replace(/[áéíóúü]/g, (letra) => 'aeiouu'['áéíóúü'.indexOf(letra)]!);" },
    { fichero: 'reglas/busqueda.ts', busca: '/** Deja el texto en minúsculas y sin tildes ni eñes, para comparar Peñalara con penalara. */', pon: '/** Deja el texto en minúsculas y sin tildes, para comparar Nerín con nerin. */' },
  ],
} satisfies Defecto;
