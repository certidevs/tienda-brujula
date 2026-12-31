import { coincide } from '../reglas/busqueda.ts';
import type { Centimos } from '../reglas/dinero.ts';
import { exigir, noEncontrado } from './errores.ts';
import type { Datos } from './puertos.ts';
import type { Producto } from './tipos.ts';

export const CATEGORIAS = ['Calzado', 'Ropa', 'Mochilas', 'Acampada', 'Electrónica', 'Accesorios'] as const;
export const ORDENES = ['relevancia', 'precio', '-precio', 'nombre'] as const;
export const POR_PAGINA = 12;

export type Orden = (typeof ORDENES)[number];

export interface Consulta {
  busca: string;
  categoria: string | null;
  orden: Orden;
  soloDisponibles: boolean;
  pagina: number;
}

export function leerConsulta(parametros: URLSearchParams): Consulta {
  const categoria = parametros.get('categoria');
  const orden = parametros.get('orden') ?? 'relevancia';
  const pagina = Number(parametros.get('pagina') ?? 1);
  exigir({
    ...(categoria !== null && !CATEGORIAS.some((c) => c === categoria) && { categoria: `La categoría tiene que ser una de estas: ${CATEGORIAS.join(', ')}.` }),
    ...(!ORDENES.some((o) => o === orden) && { orden: `El orden tiene que ser uno de estos: ${ORDENES.join(', ')}.` }),
    ...((!Number.isInteger(pagina) || pagina < 1) && { pagina: 'La página es un número entero a partir de 1.' }),
  });
  return { busca: parametros.get('busca') ?? '', categoria, orden: orden as Orden, soloDisponibles: parametros.get('disponibles') === 'si', pagina };
}

export const quedan = (producto: Producto): number => producto.tallas.reduce((suma, t) => suma + t.unidades, 0);

const comparar: Record<Orden, (a: Producto, b: Producto) => number> = {
  relevancia: (a, b) => a.id - b.id,
  precio: (a, b) => a.precio - b.precio || a.id - b.id,
  '-precio': (a, b) => b.precio - a.precio || a.id - b.id,
  nombre: (a, b) => a.nombre.localeCompare(b.nombre, 'es'),
};

export async function buscarProductos(datos: Datos, consulta: Consulta) {
  const encontrados = (await datos.productos())
    .filter((p) => consulta.categoria === null || p.categoria === consulta.categoria)
    .filter((p) => !consulta.soloDisponibles || quedan(p) > 0)
    .filter((p) => coincide(`${p.nombre} ${p.categoria}`, consulta.busca))
    .sort(comparar[consulta.orden]);
  const desde = (consulta.pagina - 1) * POR_PAGINA;
  return { total: encontrados.length, pagina: consulta.pagina, paginas: Math.ceil(encontrados.length / POR_PAGINA), productos: encontrados.slice(desde, desde + POR_PAGINA) };
}

export async function verProducto(datos: Datos, id: number): Promise<Producto> {
  const producto = await datos.producto(id);
  if (!producto) throw noEncontrado('ese producto');
  return producto;
}

export async function cambiarProducto(datos: Datos, id: number, cambio: { precio?: Centimos; tallas?: { talla: string; unidades: number }[] }): Promise<Producto> {
  const producto = await verProducto(datos, id);
  const { precio, tallas } = cambio;
  exigir({
    ...(precio !== undefined && (!Number.isInteger(precio) || precio < 1 || precio > 1_000_000) && { precio: 'El precio va de 0,01 a 10.000 euros.' }),
    ...(tallas?.some((t) => !producto.tallas.some((p) => p.talla === t.talla)) && { tallas: 'Alguna talla no es de este producto.' }),
    ...(tallas?.some((t) => !Number.isInteger(t.unidades) || t.unidades < 0 || t.unidades > 999) && { tallas: 'Las unidades van de 0 a 999.' }),
  });
  await datos.cambiarProducto(id, cambio);
  return verProducto(datos, id);
}
