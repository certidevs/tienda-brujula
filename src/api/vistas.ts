import { ultimoDiaDevolucion, type Reembolso } from '../reglas/devolucion.ts';
import { aEuros } from '../reglas/dinero.ts';
import { PLAZOS, type Zona } from '../reglas/envio.ts';
import type { Resumen } from '../reglas/resumen.ts';
import type { CarritoCalculado } from '../tienda/carritos.ts';
import { quedan } from '../tienda/catalogo.ts';
import type { Cliente, Cupon, Pedido, Producto, Sesion } from '../tienda/tipos.ts';

/** Lo que sale por la API: importes en euros, fechas en ISO 8601 y nada que no haga falta enseñar. */
const verResumen = (r: Resumen) => ({ subtotal: aEuros(r.subtotal), descuento: aEuros(r.descuento), envio: aEuros(r.envio), total: aEuros(r.total), iva: aEuros(r.iva) });

export const verReembolso = (r: Reembolso) => ({ productos: aEuros(r.productos), descuento: aEuros(r.descuento), envio: aEuros(r.envio), recogida: aEuros(r.recogida), total: aEuros(r.total) });

export const verProducto = (p: Producto) => ({
  id: p.id,
  nombre: p.nombre,
  categoria: p.categoria,
  descripcion: p.descripcion,
  precio: aEuros(p.precio),
  precintado: p.precintado,
  disponible: quedan(p) > 0,
  tallas: p.tallas,
});

export const verCliente = (c: Cliente) => ({ id: c.id, nombre: c.nombre, correo: c.correo, rol: c.rol });

export const verSesion = (cliente: Cliente, sesion: Sesion) => ({ token: sesion.token, caduca: sesion.caduca.toISOString(), cliente: verCliente(cliente) });

export const verCupon = (c: Cupon) => ({ codigo: c.codigo, tipo: c.tipo, valor: c.tipo === 'importe' ? aEuros(c.valor) : c.valor, minimo: aEuros(c.minimo), caduca: c.caduca });

export const verCarrito = (c: CarritoCalculado, zona: Zona) => ({
  id: c.id,
  lineas: c.lineas.map((l) => ({
    productoId: l.productoId,
    nombre: l.nombre,
    categoria: l.categoria,
    talla: l.talla,
    unidades: l.unidades,
    precio: aEuros(l.precio),
    importe: aEuros(l.precio * l.unidades),
    quedan: l.quedan,
  })),
  cupon: c.cupon,
  avisoCupon: c.avisoCupon,
  zona,
  plazo: PLAZOS[zona],
  ...verResumen(c.resumen),
});

export function verPedido(p: Pedido, conFoto = false) {
  return {
    numero: p.numero,
    clienteId: p.clienteId,
    fecha: p.fecha.toISOString(),
    estado: p.estado,
    lineas: p.lineas.map((l, i) => ({ linea: i + 1, productoId: l.productoId, nombre: l.nombre, talla: l.talla, unidades: l.unidades, precio: aEuros(l.precio), importe: aEuros(l.precio * l.unidades) })),
    cupon: p.cupon,
    ...verResumen(p),
    tipoEnvio: p.tipoEnvio,
    zona: p.zona,
    entrega: p.entrega,
    entregado: p.entregado?.toISOString() ?? null,
    devolucionHasta: p.entregado ? ultimoDiaDevolucion(p.fecha, p.entregado) : null,
    historia: p.historia.map((h) => ({ estado: h.estado, fecha: h.fecha.toISOString() })),
    pagos: p.pagos.map((pago) => ({ referencia: pago.referencia, fecha: pago.fecha.toISOString(), importe: aEuros(pago.importe), estado: pago.estado, tarjeta: pago.tarjeta, motivo: pago.motivo })),
    devolucion: p.devolucion && {
      fecha: p.devolucion.fecha.toISOString(),
      motivo: p.devolucion.motivo,
      comentario: p.devolucion.comentario,
      lineas: p.devolucion.unidades.flatMap((unidades, i) => (unidades > 0 ? [{ linea: i + 1, unidades }] : [])),
      foto: p.devolucion.foto && (conFoto ? p.devolucion.foto : { nombre: p.devolucion.foto.nombre }),
      reembolso: verReembolso(p.devolucion.reembolso),
    },
  };
}

export type VistaProducto = ReturnType<typeof verProducto>;
export type VistaCliente = ReturnType<typeof verCliente>;
export type VistaSesion = ReturnType<typeof verSesion>;
export type VistaCarrito = ReturnType<typeof verCarrito>;
export type VistaPedido = ReturnType<typeof verPedido>;
export type VistaReembolso = ReturnType<typeof verReembolso>;
export interface VistaCatalogo {
  total: number;
  pagina: number;
  paginas: number;
  productos: VistaProducto[];
}
