import type { Cupon } from '../reglas/cupon.ts';
import type { MotivoDevolucion, Reembolso } from '../reglas/devolucion.ts';
import type { Centimos } from '../reglas/dinero.ts';
import type { TipoEnvio, Zona } from '../reglas/envio.ts';
import type { EstadoPedido } from '../reglas/estados.ts';
import type { Resumen } from '../reglas/resumen.ts';
import type { Direccion, Foto } from '../reglas/validacion.ts';

export type Rol = 'cliente' | 'almacen' | 'administracion';

/** La talla de lo que no tiene tallas. */
export const TALLA_UNICA = 'Única';

export interface Producto {
  id: number;
  nombre: string;
  categoria: string;
  descripcion: string;
  precio: Centimos;
  /** Va precintado por higiene: abierto no se puede devolver. */
  precintado: boolean;
  /** En el orden en que se enseñan. */
  tallas: { talla: string; unidades: number }[];
}

export interface Cliente {
  id: number;
  nombre: string;
  correo: string;
  claveCifrada: string;
  rol: Rol;
}

export interface Sesion {
  token: string;
  clienteId: number;
  caduca: Date;
}

export interface LineaCarrito {
  productoId: number;
  talla: string;
  unidades: number;
}

export interface Carrito {
  id: string;
  cupon: string | null;
  lineas: LineaCarrito[];
}

export interface LineaPedido {
  productoId: number;
  nombre: string;
  talla: string;
  unidades: number;
  precio: Centimos;
}

export interface Pago {
  referencia: string;
  fecha: Date;
  importe: Centimos;
  estado: 'aceptado' | 'rechazado' | 'sin_respuesta' | 'reembolsado';
  /** Las cuatro últimas cifras: el número entero no se guarda nunca. */
  tarjeta: string;
  motivo: string | null;
}

export interface Devolucion {
  fecha: Date;
  motivo: MotivoDevolucion;
  comentario: string;
  /** Unidades que se devuelven de cada línea, en el orden del pedido. */
  unidades: number[];
  foto: Foto | null;
  reembolso: Reembolso;
}

export interface Pedido extends Resumen {
  numero: number;
  clienteId: number;
  fecha: Date;
  estado: EstadoPedido;
  lineas: LineaPedido[];
  cupon: string | null;
  tipoEnvio: TipoEnvio;
  zona: Zona;
  entrega: Direccion;
  entregado: Date | null;
  claveRepeticion: string | null;
  historia: { estado: EstadoPedido; fecha: Date }[];
  pagos: Pago[];
  devolucion: Devolucion | null;
}

export type PedidoNuevo = Omit<Pedido, 'numero' | 'historia' | 'pagos' | 'devolucion' | 'entregado'>;

export interface Correo {
  para: string;
  asunto: string;
  texto: string;
  pedido: number | null;
}

export type { Cupon };
