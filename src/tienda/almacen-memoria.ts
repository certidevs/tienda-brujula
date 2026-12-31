import type { Almacen, Datos } from './puertos.ts';
import type { Carrito, Cliente, Cupon, Pedido, Producto, Sesion } from './tipos.ts';

/** Todo lo que guarda la tienda, en un solo objeto que se puede copiar y escribir en el navegador. */
export interface Estado {
  productos: Producto[];
  clientes: Cliente[];
  sesiones: Sesion[];
  cupones: Cupon[];
  carritos: Carrito[];
  pedidos: Pedido[];
}

const copiar = <T>(valor: T): T => structuredClone(valor);

function datosDe(estado: Estado): Datos {
  const pedidoGuardado = (numero: number): Pedido => {
    const pedido = estado.pedidos.find((p) => p.numero === numero);
    if (!pedido) throw new Error(`El pedido ${numero} no existe`);
    return pedido;
  };
  const uno = <T>(valor: T | undefined): Promise<T | null> => Promise.resolve(valor === undefined ? null : copiar(valor));

  return {
    productos: async () => copiar(estado.productos),
    producto: (id) => uno(estado.productos.find((p) => p.id === id)),
    async cambiarProducto(id, { precio, tallas }) {
      const producto = estado.productos.find((p) => p.id === id)!;
      if (precio !== undefined) producto.precio = precio;
      for (const { talla, unidades } of tallas ?? []) producto.tallas.find((t) => t.talla === talla)!.unidades = unidades;
    },
    async moverExistencias(productoId, talla, diferencia) {
      const fila = estado.productos.find((p) => p.id === productoId)?.tallas.find((t) => t.talla === talla);
      if (!fila || fila.unidades + diferencia < 0) return false;
      fila.unidades += diferencia;
      return true;
    },

    clientePorCorreo: (correo) => uno(estado.clientes.find((c) => c.correo === correo)),
    cliente: (id) => uno(estado.clientes.find((c) => c.id === id)),
    async crearCliente(datos) {
      if (estado.clientes.some((c) => c.correo === datos.correo)) return null;
      const cliente = { id: Math.max(0, ...estado.clientes.map((c) => c.id)) + 1, ...datos };
      estado.clientes.push(cliente);
      return copiar(cliente);
    },
    async crearSesion(sesion) {
      estado.sesiones.push(copiar(sesion));
    },
    sesion: (token) => uno(estado.sesiones.find((s) => s.token === token)),
    async borrarSesion(token) {
      estado.sesiones = estado.sesiones.filter((s) => s.token !== token);
    },

    cupon: (codigo) => uno(estado.cupones.find((c) => c.codigo === codigo)),
    cupones: async () => copiar(estado.cupones),

    carrito: (id) => uno(estado.carritos.find((c) => c.id === id)),
    async guardarCarrito(carrito) {
      estado.carritos = [...estado.carritos.filter((c) => c.id !== carrito.id), copiar(carrito)];
    },

    async crearPedido(pedido) {
      const numero = Math.max(...estado.pedidos.map((p) => p.numero)) + 1;
      estado.pedidos.push({ ...copiar(pedido), numero, entregado: null, historia: [{ estado: pedido.estado, fecha: pedido.fecha }], pagos: [], devolucion: null });
      return numero;
    },
    pedido: (numero) => uno(estado.pedidos.find((p) => p.numero === numero)),
    pedidoRepetido: (clienteId, clave) => uno(estado.pedidos.find((p) => p.clienteId === clienteId && p.claveRepeticion === clave)?.numero),
    async pedidos({ clienteId, estado: buscado }) {
      const elegidos = estado.pedidos.filter((p) => (clienteId === undefined || p.clienteId === clienteId) && (buscado === undefined || p.estado === buscado));
      return copiar(elegidos.sort((a, b) => b.fecha.getTime() - a.fecha.getTime() || b.numero - a.numero));
    },
    async cambiarEstado(numero, nuevo, fecha) {
      const pedido = pedidoGuardado(numero);
      if (nuevo === 'entregado' && !pedido.entregado) pedido.entregado = fecha;
      pedido.estado = nuevo;
      pedido.historia.push({ estado: nuevo, fecha });
    },
    async anotarPago(numero, pago) {
      pedidoGuardado(numero).pagos.push(copiar(pago));
    },
    async guardarDevolucion(numero, devolucion) {
      pedidoGuardado(numero).devolucion = copiar(devolucion);
    },
  };
}

export interface Disco {
  leer(): Promise<Estado | null>;
  escribir(estado: Estado): Promise<void>;
}

/** Guarda la tienda en un objeto y, si se le da un disco, la escribe después de cada cambio. Las tareas van de una en una. */
export function almacenEnMemoria(estadoInicial: () => Promise<Estado>, disco?: Disco): Almacen {
  let turno: Promise<unknown> = Promise.resolve();
  let memoria: Estado | null = null;

  const enTurno = <T>(tarea: () => Promise<T>): Promise<T> => {
    const resultado = turno.then(tarea);
    turno = resultado.catch(() => undefined);
    return resultado;
  };

  return {
    transaccion: (tarea) =>
      enTurno(async () => {
        const guardado = (await disco?.leer()) ?? memoria;
        const estado = guardado ? copiar(guardado) : await estadoInicial();
        const antes = guardado ? JSON.stringify(guardado) : null;
        const resultado = await tarea(datosDe(estado));
        if (JSON.stringify(estado) !== antes) {
          memoria = estado;
          await disco?.escribir(estado);
        }
        return resultado;
      }),
    reiniciar: () =>
      enTurno(async () => {
        memoria = await estadoInicial();
        await disco?.escribir(memoria);
      }),
  };
}
