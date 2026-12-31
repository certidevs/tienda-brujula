import { codigoPostalValido, zonaDe, type TipoEnvio } from '../reglas/envio.ts';
import { NOMBRE_ESTADO, type EstadoPedido } from '../reglas/estados.ts';
import { aCentimos, aEuros } from '../reglas/dinero.ts';
import * as carritos from '../tienda/carritos.ts';
import * as catalogo from '../tienda/catalogo.ts';
import * as cuentas from '../tienda/cuentas.ts';
import { exigir, noEncontrado } from '../tienda/errores.ts';
import * as pedidos from '../tienda/pedidos.ts';
import type { Datos, Entorno } from '../tienda/puertos.ts';
import type { Carrito, Cliente, Rol } from '../tienda/tipos.ts';
import { verCarrito, verCliente, verCupon, verPedido, verProducto, verReembolso, verSesion } from './vistas.ts';

export interface Contexto {
  entorno: Entorno;
  parametros: Record<string, string>;
  consulta: URLSearchParams;
  cuerpo: Record<string, unknown>;
  cabeceras: Headers;
  token: string | null;
  /** Solo en las rutas que piden sesión. */
  quien: Cliente;
  idPeticion: string;
}

export interface Resultado {
  estado: number;
  cuerpo?: unknown;
}

/** Cada módulo puede atenderlo un proceso distinto: todos usan la misma base de datos y ninguno llama a otro. */
export type Modulo = 'catalogo' | 'cuentas' | 'carrito' | 'pedidos';

export interface Ruta {
  modulo: Modulo;
  metodo: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  ruta: string;
  /** Quién puede usarla. `todos` no necesita sesión y `sesion` vale para cualquier cuenta. */
  permiso: 'todos' | 'sesion' | Rol[];
  hacer(contexto: Contexto): Promise<Resultado>;
}

const bien = (cuerpo: unknown): Resultado => ({ estado: 200, cuerpo });
const creado = (cuerpo: unknown): Resultado => ({ estado: 201, cuerpo });

const entero = (valor: string | undefined, que: string): number => {
  if (!valor || !/^\d{1,9}$/.test(valor)) throw noEncontrado(que);
  return Number(valor);
};

const numeroDe = ({ parametros }: Contexto): number => entero(parametros.numero, 'ese pedido');

const TIENDA: Rol[] = ['almacen', 'administracion'];

/** Hace el cambio en el carrito y contesta con el carrito ya calculado. */
async function conCarrito(contexto: Contexto, cambio?: (datos: Datos, carrito: Carrito, ahora: Date) => Promise<void>): Promise<unknown> {
  const { entorno, parametros, consulta } = contexto;
  const codigoPostal = consulta.get('codigoPostal') ?? '';
  const zona = codigoPostalValido(codigoPostal) ? zonaDe(codigoPostal) : 'peninsula';
  const tipo: TipoEnvio = consulta.get('tipoEnvio') === 'urgente' && zona === 'peninsula' ? 'urgente' : 'normal';
  return entorno.almacen.transaccion(async (datos) => {
    const ahora = entorno.reloj();
    const carrito = await carritos.buscarCarrito(datos, parametros.carrito ?? '');
    await cambio?.(datos, carrito, ahora);
    return verCarrito(await carritos.calcularCarrito(datos, carrito, zona, tipo, ahora), zona);
  });
}

const lineaDe = ({ parametros }: Contexto): [number, string] => [entero(parametros.producto, 'ese producto en el carrito'), parametros.talla ?? ''];

export const RUTAS: Ruta[] = [
  {
    modulo: 'catalogo',
    metodo: 'GET',
    ruta: '/api/productos',
    permiso: 'todos',
    async hacer({ entorno, consulta }) {
      const pedido = catalogo.leerConsulta(consulta);
      const pagina = await entorno.almacen.transaccion((datos) => catalogo.buscarProductos(datos, pedido));
      return bien({ ...pagina, productos: pagina.productos.map(verProducto) });
    },
  },
  {
    modulo: 'catalogo',
    metodo: 'GET',
    ruta: '/api/productos/:producto',
    permiso: 'todos',
    hacer: async ({ entorno, parametros }) => bien(verProducto(await entorno.almacen.transaccion((datos) => catalogo.verProducto(datos, entero(parametros.producto, 'ese producto'))))),
  },
  {
    modulo: 'catalogo',
    metodo: 'PATCH',
    ruta: '/api/productos/:producto',
    permiso: ['administracion'],
    async hacer({ entorno, parametros, cuerpo, quien, idPeticion }) {
      const id = entero(parametros.producto, 'ese producto');
      exigir({
        ...(cuerpo.precio !== undefined && typeof cuerpo.precio !== 'number' && { precio: 'El precio es un número en euros.' }),
        ...(cuerpo.tallas !== undefined && !Array.isArray(cuerpo.tallas) && { tallas: 'Las tallas son una lista.' }),
      });
      const cambio = {
        ...(cuerpo.precio !== undefined && { precio: aCentimos(cuerpo.precio as number) }),
        ...(cuerpo.tallas !== undefined && { tallas: (cuerpo.tallas as { talla: string; unidades: number }[]).map((t) => ({ talla: t?.talla, unidades: t?.unidades })) }),
      };
      const producto = await entorno.almacen.transaccion((datos) => catalogo.cambiarProducto(datos, id, cambio));
      entorno.registro.info('producto cambiado', { peticion: idPeticion, producto: id, cuenta: quien.id });
      return bien(verProducto(producto));
    },
  },

  {
    modulo: 'cuentas',
    metodo: 'POST',
    ruta: '/api/cuentas',
    permiso: 'todos',
    async hacer({ entorno, cuerpo, idPeticion }) {
      const { cliente, sesion } = await cuentas.registrar(entorno, cuerpo, idPeticion);
      return creado(verSesion(cliente, sesion));
    },
  },
  { modulo: 'cuentas', metodo: 'GET', ruta: '/api/cuentas/yo', permiso: 'sesion', hacer: async ({ quien }) => bien(verCliente(quien)) },
  {
    modulo: 'cuentas',
    metodo: 'POST',
    ruta: '/api/sesiones',
    permiso: 'todos',
    async hacer({ entorno, cuerpo }) {
      const { cliente, sesion } = await cuentas.entrar(entorno, cuerpo);
      return creado(verSesion(cliente, sesion));
    },
  },
  {
    modulo: 'cuentas',
    metodo: 'DELETE',
    ruta: '/api/sesiones/actual',
    permiso: 'sesion',
    async hacer({ entorno, token }) {
      await entorno.almacen.transaccion((datos) => datos.borrarSesion(token!));
      return { estado: 204 };
    },
  },

  {
    modulo: 'carrito',
    metodo: 'POST',
    ruta: '/api/carritos',
    permiso: 'todos',
    async hacer(contexto) {
      const { id } = await contexto.entorno.almacen.transaccion((datos) => carritos.crearCarrito(datos));
      return creado(await conCarrito({ ...contexto, parametros: { carrito: id } }));
    },
  },
  { modulo: 'carrito', metodo: 'GET', ruta: '/api/carritos/:carrito', permiso: 'todos', hacer: async (contexto) => bien(await conCarrito(contexto)) },
  {
    modulo: 'carrito',
    metodo: 'POST',
    ruta: '/api/carritos/:carrito/lineas',
    permiso: 'todos',
    hacer: async (contexto) => creado(await conCarrito(contexto, (datos, carrito) => carritos.anadirAlCarrito(datos, carrito, contexto.cuerpo))),
  },
  {
    modulo: 'carrito',
    metodo: 'PATCH',
    ruta: '/api/carritos/:carrito/lineas/:producto/:talla',
    permiso: 'todos',
    hacer: async (contexto) => bien(await conCarrito(contexto, (datos, carrito) => carritos.cambiarUnidades(datos, carrito, ...lineaDe(contexto), contexto.cuerpo.unidades))),
  },
  {
    modulo: 'carrito',
    metodo: 'DELETE',
    ruta: '/api/carritos/:carrito/lineas/:producto/:talla',
    permiso: 'todos',
    hacer: async (contexto) => bien(await conCarrito(contexto, (datos, carrito) => carritos.quitarDelCarrito(datos, carrito, ...lineaDe(contexto)))),
  },
  {
    modulo: 'carrito',
    metodo: 'PUT',
    ruta: '/api/carritos/:carrito/cupon',
    permiso: 'todos',
    hacer: async (contexto) => bien(await conCarrito(contexto, (datos, carrito, ahora) => carritos.ponerCupon(datos, carrito, contexto.cuerpo.codigo, ahora))),
  },
  {
    modulo: 'carrito',
    metodo: 'DELETE',
    ruta: '/api/carritos/:carrito/cupon',
    permiso: 'todos',
    hacer: async (contexto) => bien(await conCarrito(contexto, (datos, carrito) => carritos.quitarCupon(datos, carrito))),
  },
  {
    modulo: 'carrito',
    metodo: 'GET',
    ruta: '/api/cupones',
    permiso: ['administracion'],
    hacer: async ({ entorno }) => bien({ cupones: (await entorno.almacen.transaccion((datos) => datos.cupones())).map(verCupon) }),
  },

  {
    modulo: 'pedidos',
    metodo: 'POST',
    ruta: '/api/pedidos',
    permiso: ['cliente'],
    async hacer({ entorno, quien, cuerpo, cabeceras, idPeticion }) {
      const { pedido, nuevo } = await pedidos.crearPedido(entorno, quien, cuerpo, cabeceras.get('Idempotency-Key'), idPeticion);
      return nuevo ? creado(verPedido(pedido)) : bien(verPedido(pedido));
    },
  },
  {
    modulo: 'pedidos',
    metodo: 'GET',
    ruta: '/api/pedidos',
    permiso: 'sesion',
    async hacer({ entorno, quien, consulta }) {
      const estado = consulta.get('estado');
      exigir(estado !== null && !Object.hasOwn(NOMBRE_ESTADO, estado) ? { estado: `El estado tiene que ser uno de estos: ${Object.keys(NOMBRE_ESTADO).join(', ')}.` } : {});
      return bien({ pedidos: (await pedidos.listarPedidos(entorno, quien, (estado as EstadoPedido | null) ?? undefined)).map((p) => verPedido(p)) });
    },
  },
  { modulo: 'pedidos', metodo: 'GET', ruta: '/api/pedidos/:numero', permiso: 'sesion', hacer: async (c) => bien(verPedido(await pedidos.consultarPedido(c.entorno, c.quien, numeroDe(c)), true)) },
  {
    modulo: 'pedidos',
    metodo: 'POST',
    ruta: '/api/pedidos/:numero/pagos',
    permiso: ['cliente'],
    async hacer(c) {
      const { referencia, importe } = await pedidos.pagarPedido(c.entorno, c.quien, numeroDe(c), c.cuerpo, c.idPeticion);
      return creado({ pedido: numeroDe(c), referencia, importe: aEuros(importe), estado: 'aceptado' });
    },
  },
  { modulo: 'pedidos', metodo: 'POST', ruta: '/api/pedidos/:numero/cancelacion', permiso: ['cliente'], hacer: async (c) => bien(verPedido(await pedidos.cancelarPedido(c.entorno, c.quien, numeroDe(c), c.idPeticion))) },
  { modulo: 'pedidos', metodo: 'POST', ruta: '/api/pedidos/:numero/envio', permiso: TIENDA, hacer: async (c) => bien(verPedido(await pedidos.enviarPedido(c.entorno, numeroDe(c), c.idPeticion))) },
  { modulo: 'pedidos', metodo: 'POST', ruta: '/api/pedidos/:numero/entrega', permiso: TIENDA, hacer: async (c) => bien(verPedido(await pedidos.entregarPedido(c.entorno, numeroDe(c), c.idPeticion))) },
  {
    modulo: 'pedidos',
    metodo: 'POST',
    ruta: '/api/pedidos/:numero/devolucion/calculo',
    permiso: ['cliente'],
    hacer: async (c) => bien(verReembolso(await pedidos.calcularDevolucion(c.entorno, c.quien, numeroDe(c), c.cuerpo))),
  },
  { modulo: 'pedidos', metodo: 'POST', ruta: '/api/pedidos/:numero/devolucion', permiso: ['cliente'], hacer: async (c) => creado(verPedido(await pedidos.pedirDevolucion(c.entorno, c.quien, numeroDe(c), c.cuerpo, c.idPeticion))) },
  {
    modulo: 'pedidos',
    metodo: 'POST',
    ruta: '/api/pedidos/:numero/devolucion/resolucion',
    permiso: TIENDA,
    async hacer(c) {
      exigir(typeof c.cuerpo.aceptada === 'boolean' ? {} : { aceptada: 'Di si se acepta: true o false.' });
      return bien(verPedido(await pedidos.resolverDevolucion(c.entorno, numeroDe(c), c.cuerpo.aceptada as boolean, c.idPeticion)));
    },
  },
];
