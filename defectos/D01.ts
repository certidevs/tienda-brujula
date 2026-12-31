import type { Defecto } from './defecto.ts';

export default {
  id: 'D01',
  cambios: [
    {
      fichero: 'reglas/cupon.ts',
      busca: "return { codigo: 'CUPON_CADUCADO', mensaje: `El cupón ${cupon.codigo} caducó el ${escribirDia(cupon.caduca)}.` };",
      pon: 'return cuponInexistente(cupon.codigo);',
    },
    { fichero: 'reglas/cupon.ts', busca: "import { diaEnMadrid, escribirDia, type Dia } from './fechas.ts';", pon: "import { diaEnMadrid, type Dia } from './fechas.ts';" },
  ],
} satisfies Defecto;
