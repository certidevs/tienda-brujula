import type { Defecto } from './defecto.ts';

export default {
  id: 'D02',
  cambios: [
    { fichero: 'reglas/cupon.ts', busca: 'suma + importeLinea(linea), 0);', pon: 'suma + linea.precio, 0);' },
    { fichero: 'reglas/cupon.ts', busca: "import { importeLinea, sumarLineas, type LineaPrecio } from './precio.ts';", pon: "import { sumarLineas, type LineaPrecio } from './precio.ts';" },
  ],
} satisfies Defecto;
