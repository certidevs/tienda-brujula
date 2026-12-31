import { cuponInexistente, normalizarCodigo, revisarCupon } from '../reglas/cupon.ts';
import type { TipoEnvio, Zona } from '../reglas/envio.ts';
import { UNIDADES_MAXIMAS, unidadesValidas, type LineaPrecio } from '../reglas/precio.ts';
import { calcularResumen, type Resumen } from '../reglas/resumen.ts';
import { alAzar } from './claves.ts';
import { ErrorTienda, conflicto, exigir, noEncontrado } from './errores.ts';
import type { Datos } from './puertos.ts';
import { TALLA_UNICA, type Carrito, type Cupon, type Producto } from './tipos.ts';

export interface CarritoCalculado {
  id: string;
  lineas: (LineaPrecio & { productoId: number; nombre: string; categoria: string; talla: string; quedan: number })[];
  cupon: string | null;
  /** Por qué el cupón ha dejado de aplicarse, si es el caso. */
  avisoCupon: string | null;
  resumen: Resumen;
}

export async function crearCarrito(datos: Datos): Promise<Carrito> {
  const carrito = { id: alAzar(16), cupon: null, lineas: [] };
  await datos.guardarCarrito(carrito);
  return carrito;
}

export async function buscarCarrito(datos: Datos, id: string): Promise<Carrito> {
  const carrito = await datos.carrito(id);
  if (!carrito) throw noEncontrado('ese carrito');
  return carrito;
}

export async function calcularCarrito(datos: Datos, carrito: Carrito, zona: Zona, tipo: TipoEnvio, ahora: Date): Promise<CarritoCalculado> {
  const productos = new Map((await datos.productos()).map((p) => [p.id, p]));
  const lineas = carrito.lineas.flatMap((linea) => {
    const producto = productos.get(linea.productoId);
    if (!producto) return [];
    const quedan = producto.tallas.find((t) => t.talla === linea.talla)?.unidades ?? 0;
    return [{ ...linea, nombre: producto.nombre, categoria: producto.categoria, precio: producto.precio, quedan }];
  });
  const cupon: Cupon | null = carrito.cupon ? await datos.cupon(carrito.cupon) : null;
  const rechazo = cupon && revisarCupon(cupon, lineas, ahora);
  return { id: carrito.id, lineas, cupon: carrito.cupon, avisoCupon: rechazo ? rechazo.mensaje : null, resumen: calcularResumen(lineas, cupon, zona, tipo, ahora) };
}

function comprobarUnidades(unidades: unknown): number {
  exigir(unidadesValidas(unidades) ? {} : { unidades: `Puedes pedir de 1 a ${UNIDADES_MAXIMAS} unidades de cada producto.` });
  return unidades as number;
}

function comprobarExistencias(producto: Producto, talla: string, unidades: number): void {
  const disponible = producto.tallas.find((t) => t.talla === talla);
  if (!disponible) throw new ErrorTienda(400, 'DATOS_NO_VALIDOS', 'Hay datos que revisar.', { talla: 'Elige una talla de este producto.' });
  if (disponible.unidades < unidades) {
    const cual = talla === TALLA_UNICA ? producto.nombre : `${producto.nombre} en la talla ${talla}`;
    const cuantas = disponible.unidades === 0 ? 'No quedan unidades' : disponible.unidades === 1 ? 'Solo queda 1 unidad' : `Solo quedan ${disponible.unidades} unidades`;
    throw conflicto('SIN_EXISTENCIAS', `${cuantas} de ${cual}.`);
  }
}

export async function anadirAlCarrito(datos: Datos, carrito: Carrito, cuerpo: { productoId?: unknown; talla?: unknown; unidades?: unknown }): Promise<void> {
  const producto = typeof cuerpo.productoId === 'number' ? await datos.producto(cuerpo.productoId) : null;
  if (!producto) throw noEncontrado('ese producto');
  const talla = typeof cuerpo.talla === 'string' ? cuerpo.talla : '';
  const nuevas = comprobarUnidades(cuerpo.unidades ?? 1);
  const linea = carrito.lineas.find((l) => l.productoId === producto.id && l.talla === talla);
  const unidades = comprobarUnidades((linea?.unidades ?? 0) + nuevas);
  comprobarExistencias(producto, talla, unidades);
  if (linea) linea.unidades = unidades;
  else carrito.lineas.push({ productoId: producto.id, talla, unidades });
  await datos.guardarCarrito(carrito);
}

const buscarLinea = (carrito: Carrito, productoId: number, talla: string) => {
  const linea = carrito.lineas.find((l) => l.productoId === productoId && l.talla === talla);
  if (!linea) throw noEncontrado('ese producto en el carrito');
  return linea;
};

export async function cambiarUnidades(datos: Datos, carrito: Carrito, productoId: number, talla: string, unidades: unknown): Promise<void> {
  const linea = buscarLinea(carrito, productoId, talla);
  const nuevas = comprobarUnidades(unidades);
  const producto = await datos.producto(productoId);
  if (producto && nuevas > linea.unidades) comprobarExistencias(producto, talla, nuevas);
  linea.unidades = nuevas;
  await datos.guardarCarrito(carrito);
}

export async function quitarDelCarrito(datos: Datos, carrito: Carrito, productoId: number, talla: string): Promise<void> {
  const linea = buscarLinea(carrito, productoId, talla);
  carrito.lineas = carrito.lineas.filter((l) => l !== linea);
  await datos.guardarCarrito(carrito);
}

export async function ponerCupon(datos: Datos, carrito: Carrito, codigo: unknown, ahora: Date): Promise<void> {
  const escrito = typeof codigo === 'string' ? normalizarCodigo(codigo) : '';
  exigir(escrito === '' ? { codigo: 'Escribe el código del cupón.' } : {});
  const cupon = await datos.cupon(escrito);
  const { lineas } = await calcularCarrito(datos, carrito, 'peninsula', 'normal', ahora);
  const rechazo = cupon ? revisarCupon(cupon, lineas, ahora) : cuponInexistente(escrito);
  if (rechazo) throw conflicto(rechazo.codigo, rechazo.mensaje);
  carrito.cupon = escrito;
  await datos.guardarCarrito(carrito);
}

export async function quitarCupon(datos: Datos, carrito: Carrito): Promise<void> {
  carrito.cupon = null;
  await datos.guardarCarrito(carrito);
}
