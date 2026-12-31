import type { Defecto } from './defecto.ts';

export default {
  id: 'D08',
  cambios: [
    { fichero: 'reglas/precio.ts', busca: 'Number.isInteger(unidades) && (unidades as number) >= 1 && (unidades as number) <= UNIDADES_MAXIMAS', pon: 'Number.isInteger(unidades) && (unidades as number) <= UNIDADES_MAXIMAS' },
    { fichero: 'servidor/esquema.sql', busca: 'unidades     integer NOT NULL CHECK (unidades > 0),\n  PRIMARY KEY (carrito_id', pon: 'unidades     integer NOT NULL,\n  PRIMARY KEY (carrito_id' },
    { fichero: 'servidor/esquema.sql', busca: 'unidades       integer NOT NULL CHECK (unidades > 0),\n  precio', pon: 'unidades       integer NOT NULL,\n  precio' },
  ],
} satisfies Defecto;
