import type { MotivoDevolucion } from '../reglas/devolucion.ts';
import type { EstadoPedido } from '../reglas/estados.ts';
import { catalogoInicial } from './catalogo-inicial.ts';
import { cifrarClave } from './claves.ts';
import { CLAVE_DE_PRUEBA } from './cuentas-de-prueba.ts';
import type { Estado } from './almacen-memoria.ts';
import type { Cliente, Cupon, LineaPedido, Pago, Pedido } from './tipos.ts';

// Personas inventadas. El dominio .example está reservado y no llega a ningún buzón.
const CLIENTES: Omit<Cliente, 'claveCifrada'>[] = [
  { id: 1, nombre: 'Lucía Serrano', correo: 'lucia@brujula.example', rol: 'cliente' },
  { id: 2, nombre: 'Hugo Romero', correo: 'hugo@brujula.example', rol: 'cliente' },
  { id: 3, nombre: 'Noa Delgado', correo: 'noa@brujula.example', rol: 'cliente' },
  { id: 4, nombre: 'Almacén', correo: 'almacen@brujula.example', rol: 'almacen' },
  { id: 5, nombre: 'Administración', correo: 'administracion@brujula.example', rol: 'administracion' },
];

const CUPONES: Cupon[] = [
  { codigo: 'BRUJULA10', tipo: 'porcentaje', valor: 10, minimo: 0, caduca: null },
  { codigo: 'CUMBRE15', tipo: 'porcentaje', valor: 15, minimo: 10000, caduca: null },
  { codigo: 'REFUGIO5', tipo: 'importe', valor: 500, minimo: 3000, caduca: null },
  { codigo: 'VERANO20', tipo: 'porcentaje', valor: 20, minimo: 0, caduca: '2025-08-31' },
];

const DIRECCIONES: Record<number, Pedido['entrega']> = {
  1: { destinatario: 'Lucía Serrano', direccion: 'Calle del Refugio, 8', codigoPostal: '28012', ciudad: 'Madrid' },
  2: { destinatario: 'Hugo Romero', direccion: 'Avenida de la Cumbre, 21', codigoPostal: '50004', ciudad: 'Zaragoza' },
  3: { destinatario: 'Noa Delgado', direccion: 'Camino del Valle, 3', codigoPostal: '18009', ciudad: 'Granada' },
};

interface Muestra {
  clienteId: number;
  /** Hace cuántos días se compró. */
  dias: number;
  lineas: [productoId: number, talla: string, unidades: number][];
  cupon?: string;
  /** Subtotal, descuento, envío e IVA, en céntimos. Van escritos porque son pedidos ya cerrados. */
  importes: [subtotal: number, descuento: number, envio: number, iva: number];
  estados: EstadoPedido[];
  devolucion?: { motivo: MotivoDevolucion; comentario: string; reembolso: number };
}

const HASTA_ENTREGADO: EstadoPedido[] = ['pendiente_pago', 'preparando', 'en_camino', 'entregado'];

const MUESTRAS: Muestra[] = [
  { clienteId: 1, dias: 100, lineas: [[101, '39', 1]], importes: [12990, 0, 0, 2254], estados: HASTA_ENTREGADO },
  { clienteId: 3, dias: 40, lineas: [[107, 'M', 1]], importes: [17900, 0, 0, 3107], estados: [...HASTA_ENTREGADO, 'devolucion_solicitada', 'devuelto'], devolucion: { motivo: 'talla', comentario: 'Me queda grande de hombros.', reembolso: 17405 } },
  { clienteId: 1, dias: 20, lineas: [[136, 'Única', 1]], importes: [1590, 0, 495, 362], estados: ['pendiente_pago', 'cancelado'] },
  { clienteId: 2, dias: 9, lineas: [[127, 'Única', 1]], importes: [4290, 0, 495, 830], estados: HASTA_ENTREGADO },
  { clienteId: 1, dias: 8, lineas: [[112, 'M', 2], [133, 'Única', 1]], cupon: 'BRUJULA10', importes: [8490, 849, 0, 1326], estados: HASTA_ENTREGADO },
  { clienteId: 2, dias: 8, lineas: [[117, 'Única', 1], [135, 'Única', 1]], importes: [9840, 0, 0, 1708], estados: [...HASTA_ENTREGADO, 'devolucion_solicitada'], devolucion: { motivo: 'no_convence', comentario: '', reembolso: 9345 } },
  { clienteId: 1, dias: 3, lineas: [[116, 'Única', 1], [135, 'Única', 1]], importes: [7340, 0, 0, 1274], estados: HASTA_ENTREGADO.slice(0, 3) },
  { clienteId: 2, dias: 1, lineas: [[108, 'L', 1]], importes: [21900, 0, 0, 3801], estados: HASTA_ENTREGADO.slice(0, 2) },
  { clienteId: 3, dias: 0, lineas: [[131, 'Única', 1]], importes: [4650, 0, 495, 893], estados: ['pendiente_pago'] },
];

const PRIMER_PEDIDO = 60001;

function montarPedido(muestra: Muestra, i: number, productos: Estado['productos'], ahora: Date): Pedido {
  const comprado = new Date(ahora.getTime() - muestra.dias * 86_400_000 - 3_600_000);
  // Un cambio de estado al día, y el pago a los diez minutos.
  const fechas = muestra.estados.map((_, paso) => new Date(comprado.getTime() + (paso === 0 ? 0 : (paso - 1) * 86_400_000 + 600_000)));
  const lineas: LineaPedido[] = muestra.lineas.map(([productoId, talla, unidades]) => {
    const producto = productos.find((p) => p.id === productoId)!;
    return { productoId, nombre: producto.nombre, talla, unidades, precio: producto.precio };
  });
  const [subtotal, descuento, envio, iva] = muestra.importes;
  const total = subtotal - descuento + envio;
  const numero = PRIMER_PEDIDO + i;
  const cobro: Pago = { referencia: `${numero}-1`, fecha: fechas[1] ?? comprado, importe: total, estado: 'aceptado', tarjeta: '0001', motivo: null };
  const pagos = muestra.estados.includes('preparando') ? [cobro] : [];
  const pedida = muestra.estados.indexOf('devolucion_solicitada');
  if (muestra.estados.includes('devuelto')) pagos.push({ ...cobro, referencia: `${numero}-1-R`, fecha: fechas.at(-1)!, importe: muestra.devolucion!.reembolso, estado: 'reembolsado' });
  return {
    numero,
    clienteId: muestra.clienteId,
    fecha: comprado,
    estado: muestra.estados.at(-1)!,
    lineas,
    cupon: muestra.cupon ?? null,
    tipoEnvio: 'normal',
    zona: 'peninsula',
    entrega: DIRECCIONES[muestra.clienteId]!,
    entregado: fechas[muestra.estados.indexOf('entregado')] ?? null,
    claveRepeticion: null,
    subtotal,
    descuento,
    envio,
    total,
    iva,
    historia: muestra.estados.map((estado, paso) => ({ estado, fecha: fechas[paso]! })),
    pagos,
    devolucion: muestra.devolucion
      ? {
          fecha: fechas[pedida]!,
          motivo: muestra.devolucion.motivo,
          comentario: muestra.devolucion.comentario,
          unidades: lineas.map((l) => l.unidades),
          foto: null,
          reembolso: { productos: subtotal, descuento, envio, recogida: total - muestra.devolucion.reembolso, total: muestra.devolucion.reembolso },
        }
      : null,
  };
}

/** Las fechas de los pedidos se cuentan desde hoy: siempre hay uno recién entregado y otro fuera de plazo. */
export async function datosIniciales(ahora: Date): Promise<Estado> {
  const productos = catalogoInicial();
  const claveCifrada = await cifrarClave(CLAVE_DE_PRUEBA, '6272756a756c61');
  return {
    productos,
    clientes: CLIENTES.map((c) => ({ ...c, claveCifrada })),
    sesiones: [],
    cupones: CUPONES,
    carritos: [],
    pedidos: MUESTRAS.map((muestra, i) => montarPedido(muestra, i, productos, ahora)),
  };
}
