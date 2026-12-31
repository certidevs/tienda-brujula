import type { Defecto } from './defecto.ts';

export default {
  id: 'D05',
  cambios: [
    {
      fichero: 'tienda/cuentas.ts',
      busca: "if (!cliente) throw conflicto('CORREO_EN_USO', 'Ya hay una cuenta con ese correo. Inicia sesión o usa otro.');",
      pon: "if (!cliente) throw new Error('clave duplicada: viola la restricción de unicidad clientes_correo_unico');",
    },
    { fichero: 'tienda/cuentas.ts', busca: "import { ErrorTienda, conflicto, exigir } from './errores.ts';", pon: "import { ErrorTienda, exigir } from './errores.ts';" },
  ],
} satisfies Defecto;
