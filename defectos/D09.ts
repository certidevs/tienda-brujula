import type { Defecto } from './defecto.ts';

export default {
  id: 'D09',
  cambios: [{ fichero: 'tienda/pedidos.ts', busca: "(quien.rol === 'cliente' ? pedidoDe(datos, quien, numero) : buscarPedido(datos, numero))", pon: 'buscarPedido(datos, numero)' }],
} satisfies Defecto;
