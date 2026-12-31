import type { Defecto } from './defecto.ts';

export default {
  id: 'D11',
  cambios: [
    { fichero: 'reglas/devolucion.ts', busca: '  const subtotal = sumarLineas(pedido.lineas);\n  const descuento = subtotal === 0 ? 0 : Math.round((pedido.descuento * productos) / subtotal);\n', pon: '  const descuento = 0;\n' },
    { fichero: 'reglas/devolucion.ts', busca: "import { importeLinea, sumarLineas, type LineaPrecio } from './precio.ts';", pon: "import { importeLinea, type LineaPrecio } from './precio.ts';" },
  ],
} satisfies Defecto;
