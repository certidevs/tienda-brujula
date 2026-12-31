import type { Defecto } from './defecto.ts';

export default {
  id: 'D07',
  cambios: [{ fichero: 'tienda/pedidos.ts', busca: '    for (const linea of enOrden(actual.lineas)) await datos.moverExistencias(linea.productoId, linea.talla, linea.unidades);\n', pon: '' }],
} satisfies Defecto;
