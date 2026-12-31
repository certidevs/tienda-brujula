import type { Centimos } from '../reglas/dinero.ts';
import type { EstadoPedido } from '../reglas/estados.ts';
import type { Tarjeta } from '../reglas/validacion.ts';
import type { Carrito, Cliente, Correo, Cupon, Devolucion, Pago, Pedido, PedidoNuevo, Producto, Rol, Sesion } from './tipos.ts';

/** Lo que la tienda necesita guardar. Hay dos formas de hacerlo: PostgreSQL en el servidor y el propio navegador en la página estática. */
export interface Datos {
  productos(): Promise<Producto[]>;
  producto(id: number): Promise<Producto | null>;
  cambiarProducto(id: number, cambio: { precio?: Centimos; tallas?: { talla: string; unidades: number }[] }): Promise<void>;
  /** Suma o resta unidades. Devuelve false, sin tocar nada, si no quedan bastantes. */
  moverExistencias(productoId: number, talla: string, diferencia: number): Promise<boolean>;

  clientePorCorreo(correo: string): Promise<Cliente | null>;
  cliente(id: number): Promise<Cliente | null>;
  /** Devuelve null si ese correo ya tiene cuenta. */
  crearCliente(datos: { nombre: string; correo: string; claveCifrada: string; rol: Rol }): Promise<Cliente | null>;
  crearSesion(sesion: Sesion): Promise<void>;
  sesion(token: string): Promise<Sesion | null>;
  borrarSesion(token: string): Promise<void>;

  cupon(codigo: string): Promise<Cupon | null>;
  cupones(): Promise<Cupon[]>;

  carrito(id: string): Promise<Carrito | null>;
  guardarCarrito(carrito: Carrito): Promise<void>;

  crearPedido(pedido: PedidoNuevo): Promise<number>;
  /** Dentro de una transacción, nadie más puede cambiar el pedido hasta que termine. */
  pedido(numero: number): Promise<Pedido | null>;
  pedidoRepetido(clienteId: number, claveRepeticion: string): Promise<number | null>;
  /** Del más reciente al más antiguo. Sin cliente, los de todos. */
  pedidos(filtro: { clienteId?: number; estado?: EstadoPedido }): Promise<Pedido[]>;
  cambiarEstado(numero: number, estado: EstadoPedido, fecha: Date): Promise<void>;
  anotarPago(numero: number, pago: Pago): Promise<void>;
  guardarDevolucion(numero: number, devolucion: Devolucion): Promise<void>;
}

export interface Almacen {
  /** O se guarda todo lo que hace la tarea o no se guarda nada. */
  transaccion<T>(tarea: (datos: Datos) => Promise<T>): Promise<T>;
  /** Borra todo y deja los datos del primer día. */
  reiniciar(): Promise<void>;
}

export interface Cobro {
  /** Repetir la misma referencia no cobra otra vez: devuelve el resultado anterior. */
  referencia: string;
  pedido: number;
  importe: Centimos;
  tarjeta: Tarjeta;
}

export type ResultadoCobro = { estado: 'aceptado' } | { estado: 'rechazado'; motivo: string } | { estado: 'sin_respuesta' };

export interface Pasarela {
  cobrar(cobro: Cobro, idPeticion: string): Promise<ResultadoCobro>;
  reembolsar(datos: { referencia: string; pedido: number; importe: Centimos }, idPeticion: string): Promise<void>;
}

export interface Buzon {
  enviar(correo: Correo, idPeticion: string): Promise<void>;
  vaciar(): Promise<void>;
}

/** Una línea por suceso, con los datos que permiten seguir una petición o un pedido de una pieza a otra. */
export interface Registro {
  info(suceso: string, datos?: Record<string, unknown>): void;
  aviso(suceso: string, datos?: Record<string, unknown>): void;
  error(suceso: string, datos?: Record<string, unknown>): void;
}

export interface Entorno {
  almacen: Almacen;
  pasarela: Pasarela;
  buzon: Buzon;
  registro: Registro;
  reloj: () => Date;
}
