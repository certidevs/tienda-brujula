export type EstadoPedido =
  | 'pendiente_pago'
  | 'pago_rechazado'
  | 'preparando'
  | 'en_camino'
  | 'entregado'
  | 'cancelado'
  | 'devolucion_solicitada'
  | 'devuelto';

export type Suceso =
  | 'pago_aceptado'
  | 'pago_rechazado'
  | 'cancelar'
  | 'enviar'
  | 'entregar'
  | 'pedir_devolucion'
  | 'recibir_devolucion'
  | 'rechazar_devolucion';

/** A qué estado pasa un pedido con cada suceso. Lo que no está en la tabla no se puede hacer. */
const TABLA: Record<EstadoPedido, Partial<Record<Suceso, EstadoPedido>>> = {
  pendiente_pago: { pago_aceptado: 'preparando', pago_rechazado: 'pago_rechazado', cancelar: 'cancelado' },
  pago_rechazado: { pago_aceptado: 'preparando', pago_rechazado: 'pago_rechazado', cancelar: 'cancelado' },
  preparando: { enviar: 'en_camino', cancelar: 'cancelado' },
  en_camino: { entregar: 'entregado' },
  entregado: { pedir_devolucion: 'devolucion_solicitada' },
  cancelado: {},
  devolucion_solicitada: { recibir_devolucion: 'devuelto', rechazar_devolucion: 'entregado' },
  devuelto: {},
};

export const siguienteEstado = (estado: EstadoPedido, suceso: Suceso): EstadoPedido | null => TABLA[estado][suceso] ?? null;

export const admitePago = (estado: EstadoPedido): boolean => estado === 'pendiente_pago' || estado === 'pago_rechazado';

export const NOMBRE_ESTADO: Record<EstadoPedido, string> = {
  pendiente_pago: 'Pendiente de pago',
  pago_rechazado: 'Pago rechazado',
  preparando: 'Preparando',
  en_camino: 'En camino',
  entregado: 'Entregado',
  cancelado: 'Cancelado',
  devolucion_solicitada: 'Devolución solicitada',
  devuelto: 'Devuelto',
};
