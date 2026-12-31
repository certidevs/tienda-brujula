import type { Defecto } from './defecto.ts';

export default {
  id: 'D10',
  cambios: [
    { fichero: 'reglas/estados.ts', busca: "pago_rechazado: { pago_aceptado: 'preparando', pago_rechazado: 'pago_rechazado', cancelar: 'cancelado' }", pon: "pago_rechazado: { pago_rechazado: 'pago_rechazado', cancelar: 'cancelado' }" },
    { fichero: 'tienda/pedidos.ts', busca: 'const { guardado, pedido } = await', pon: 'const { pedido } = await' },
    {
      fichero: 'tienda/pedidos.ts',
      busca: "  if (!guardado) {\n    await pasarela.reembolsar({ referencia, pedido: numero, importe: antes.total }, idPeticion);\n    throw noSePuede(pedido, 'pagar');\n  }\n",
      pon: '',
    },
  ],
} satisfies Defecto;
