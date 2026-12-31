import pg from 'pg';
import { aCentimos, aEuros } from '../reglas/dinero.ts';
import type { Estado } from '../tienda/almacen-memoria.ts';
import type { Almacen, Datos } from '../tienda/puertos.ts';
import type { Cupon, Devolucion, Pago, Pedido, Producto } from '../tienda/tipos.ts';

// Los importes llegan como texto para no perder decimales, y las fechas sin hora se dejan como AAAA-MM-DD.
pg.types.setTypeParser(pg.types.builtins.DATE, (valor) => valor);

type Fila = Record<string, any>;
type Conexion = pg.PoolClient;

const centimos = (valor: string): number => aCentimos(Number(valor));

const filas = async (conexion: Conexion, sql: string, valores: unknown[] = []): Promise<Fila[]> => (await conexion.query(sql, valores)).rows;

const agrupar = (todas: Fila[], clave: string): Map<number, Fila[]> => {
  const grupos = new Map<number, Fila[]>();
  for (const fila of todas) grupos.set(fila[clave], [...(grupos.get(fila[clave]) ?? []), fila]);
  return grupos;
};

async function leerProductos(conexion: Conexion, id?: number): Promise<Producto[]> {
  const productos = await filas(conexion, `SELECT * FROM productos ${id === undefined ? '' : 'WHERE id = $1'} ORDER BY id`, id === undefined ? [] : [id]);
  const tallas = agrupar(await filas(conexion, `SELECT * FROM existencias ${id === undefined ? '' : 'WHERE producto_id = $1'} ORDER BY orden`, id === undefined ? [] : [id]), 'producto_id');
  return productos.map((p) => ({
    id: p.id,
    nombre: p.nombre,
    categoria: p.categoria,
    descripcion: p.descripcion,
    precio: centimos(p.precio),
    precintado: p.precintado,
    tallas: (tallas.get(p.id) ?? []).map((t) => ({ talla: t.talla, unidades: t.unidades })),
  }));
}

const leerCupon = (c: Fila): Cupon => ({ codigo: c.codigo, tipo: c.tipo, valor: c.tipo === 'importe' ? centimos(c.valor) : Number(c.valor), minimo: centimos(c.minimo), caduca: c.caduca });

async function leerPedidos(conexion: Conexion, cabeceras: Fila[]): Promise<Pedido[]> {
  if (cabeceras.length === 0) return [];
  const numeros = [cabeceras.map((p) => p.numero)];
  const lineas = agrupar(await filas(conexion, 'SELECT * FROM lineas_pedido WHERE pedido_numero = ANY($1) ORDER BY linea', numeros), 'pedido_numero');
  const historia = agrupar(await filas(conexion, 'SELECT * FROM cambios_estado WHERE pedido_numero = ANY($1) ORDER BY id', numeros), 'pedido_numero');
  const pagos = agrupar(await filas(conexion, 'SELECT * FROM pagos WHERE pedido_numero = ANY($1) ORDER BY id', numeros), 'pedido_numero');
  const devoluciones = agrupar(await filas(conexion, 'SELECT * FROM devoluciones WHERE pedido_numero = ANY($1)', numeros), 'pedido_numero');
  const devueltas = agrupar(await filas(conexion, 'SELECT * FROM lineas_devolucion WHERE pedido_numero = ANY($1)', numeros), 'pedido_numero');

  return cabeceras.map((p) => {
    const suyas = lineas.get(p.numero) ?? [];
    const d = devoluciones.get(p.numero)?.[0];
    return {
      numero: p.numero,
      clienteId: p.cliente_id,
      fecha: p.fecha,
      estado: p.estado,
      lineas: suyas.map((l) => ({ productoId: l.producto_id, nombre: l.nombre, talla: l.talla, unidades: l.unidades, precio: centimos(l.precio) })),
      cupon: p.cupon,
      subtotal: centimos(p.subtotal),
      descuento: centimos(p.descuento),
      envio: centimos(p.envio),
      total: centimos(p.total),
      iva: centimos(p.iva),
      tipoEnvio: p.tipo_envio,
      zona: p.zona,
      entrega: { destinatario: p.destinatario, direccion: p.direccion, codigoPostal: p.codigo_postal, ciudad: p.ciudad },
      entregado: p.entregado,
      claveRepeticion: p.clave_repeticion,
      historia: (historia.get(p.numero) ?? []).map((h) => ({ estado: h.estado, fecha: h.fecha })),
      pagos: (pagos.get(p.numero) ?? []).map((x) => ({ referencia: x.referencia, fecha: x.fecha, importe: centimos(x.importe), estado: x.estado, tarjeta: x.tarjeta, motivo: x.motivo })),
      devolucion: d
        ? {
            fecha: d.fecha,
            motivo: d.motivo,
            comentario: d.comentario,
            unidades: suyas.map((l) => devueltas.get(p.numero)?.find((x) => x.linea === l.linea)?.unidades ?? 0),
            foto: d.foto ? { nombre: d.foto_nombre, contenido: d.foto } : null,
            reembolso: { productos: centimos(d.productos), descuento: centimos(d.descuento), envio: centimos(d.envio), recogida: centimos(d.recogida), total: centimos(d.total) },
          }
        : null,
    };
  });
}

const cambiarEstado = (c: Conexion, numero: number, estado: string, fecha: Date) =>
  filas(c, 'INSERT INTO cambios_estado (pedido_numero, estado, fecha) VALUES ($1, $2, $3)', [numero, estado, fecha]);

const anotarPago = (c: Conexion, numero: number, p: Pago) =>
  filas(c, 'INSERT INTO pagos (pedido_numero, referencia, fecha, importe, estado, tarjeta, motivo) VALUES ($1, $2, $3, $4, $5, $6, $7)', [numero, p.referencia, p.fecha, aEuros(p.importe), p.estado, p.tarjeta, p.motivo]);

async function guardarDevolucion(c: Conexion, numero: number, d: Devolucion): Promise<void> {
  const r = d.reembolso;
  await filas(
    c,
    'INSERT INTO devoluciones (pedido_numero, fecha, motivo, comentario, productos, descuento, envio, recogida, total, foto_nombre, foto) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)',
    [numero, d.fecha, d.motivo, d.comentario, aEuros(r.productos), aEuros(r.descuento), aEuros(r.envio), aEuros(r.recogida), aEuros(r.total), d.foto?.nombre ?? null, d.foto?.contenido ?? null],
  );
  for (const [i, unidades] of d.unidades.entries()) {
    if (unidades > 0) await filas(c, 'INSERT INTO lineas_devolucion (pedido_numero, linea, unidades) VALUES ($1, $2, $3)', [numero, i + 1, unidades]);
  }
}

async function insertarPedido(c: Conexion, p: Omit<Pedido, 'numero' | 'historia' | 'pagos' | 'devolucion'>, numero?: number): Promise<number> {
  const columnas = {
    cliente_id: p.clienteId,
    fecha: p.fecha,
    estado: p.estado,
    cupon: p.cupon,
    subtotal: aEuros(p.subtotal),
    descuento: aEuros(p.descuento),
    envio: aEuros(p.envio),
    total: aEuros(p.total),
    iva: aEuros(p.iva),
    tipo_envio: p.tipoEnvio,
    zona: p.zona,
    destinatario: p.entrega.destinatario,
    direccion: p.entrega.direccion,
    codigo_postal: p.entrega.codigoPostal,
    ciudad: p.entrega.ciudad,
    entregado: p.entregado,
    clave_repeticion: p.claveRepeticion,
    ...(numero !== undefined && { numero }),
  };
  const nombres = Object.keys(columnas);
  const [creada] = await filas(c, `INSERT INTO pedidos (${nombres.join(', ')}) VALUES (${nombres.map((_, i) => `$${i + 1}`).join(', ')}) RETURNING numero`, Object.values(columnas));
  for (const [i, l] of p.lineas.entries()) {
    await filas(c, 'INSERT INTO lineas_pedido (pedido_numero, linea, producto_id, nombre, talla, unidades, precio) VALUES ($1, $2, $3, $4, $5, $6, $7)', [creada!.numero, i + 1, l.productoId, l.nombre, l.talla, l.unidades, aEuros(l.precio)]);
  }
  return creada!.numero;
}

function datosDe(c: Conexion): Datos {
  const leerCliente = (fila: Fila | undefined) => (fila ? { id: fila.id, nombre: fila.nombre, correo: fila.correo, claveCifrada: fila.clave_cifrada, rol: fila.rol } : null);
  return {
    productos: () => leerProductos(c),
    producto: async (id) => (await leerProductos(c, id))[0] ?? null,
    async cambiarProducto(id, { precio, tallas }) {
      if (precio !== undefined) await filas(c, 'UPDATE productos SET precio = $2 WHERE id = $1', [id, aEuros(precio)]);
      for (const t of tallas ?? []) await filas(c, 'UPDATE existencias SET unidades = $3 WHERE producto_id = $1 AND talla = $2', [id, t.talla, t.unidades]);
    },
    moverExistencias: async (id, talla, diferencia) => (await filas(c, 'UPDATE existencias SET unidades = unidades + $3 WHERE producto_id = $1 AND talla = $2 AND unidades + $3 >= 0 RETURNING unidades', [id, talla, diferencia])).length === 1,

    clientePorCorreo: async (correo) => leerCliente((await filas(c, 'SELECT * FROM clientes WHERE correo = $1', [correo]))[0]),
    cliente: async (id) => leerCliente((await filas(c, 'SELECT * FROM clientes WHERE id = $1', [id]))[0]),
    crearCliente: async (d) => leerCliente((await filas(c, 'INSERT INTO clientes (nombre, correo, clave_cifrada, rol) VALUES ($1, $2, $3, $4) ON CONFLICT (correo) DO NOTHING RETURNING *', [d.nombre, d.correo, d.claveCifrada, d.rol]))[0]),
    async crearSesion(s) {
      await filas(c, 'INSERT INTO sesiones (token, cliente_id, caduca) VALUES ($1, $2, $3)', [s.token, s.clienteId, s.caduca]);
    },
    async sesion(token) {
      const [s] = await filas(c, 'SELECT * FROM sesiones WHERE token = $1', [token]);
      return s ? { token: s.token, clienteId: s.cliente_id, caduca: s.caduca } : null;
    },
    async borrarSesion(token) {
      await filas(c, 'DELETE FROM sesiones WHERE token = $1', [token]);
    },

    async cupon(codigo) {
      const [cupon] = await filas(c, 'SELECT * FROM cupones WHERE codigo = $1', [codigo]);
      return cupon ? leerCupon(cupon) : null;
    },
    cupones: async () => (await filas(c, 'SELECT * FROM cupones ORDER BY codigo')).map(leerCupon),

    async carrito(id) {
      const [carrito] = await filas(c, 'SELECT * FROM carritos WHERE id = $1 FOR UPDATE', [id]);
      if (!carrito) return null;
      const lineas = await filas(c, 'SELECT * FROM lineas_carrito WHERE carrito_id = $1 ORDER BY posicion', [id]);
      return { id: carrito.id, cupon: carrito.cupon, lineas: lineas.map((l) => ({ productoId: l.producto_id, talla: l.talla, unidades: l.unidades })) };
    },
    async guardarCarrito({ id, cupon, lineas }) {
      await filas(c, 'INSERT INTO carritos (id, cupon) VALUES ($1, $2) ON CONFLICT (id) DO UPDATE SET cupon = excluded.cupon', [id, cupon]);
      await filas(c, 'DELETE FROM lineas_carrito WHERE carrito_id = $1', [id]);
      for (const [i, l] of lineas.entries()) await filas(c, 'INSERT INTO lineas_carrito (carrito_id, posicion, producto_id, talla, unidades) VALUES ($1, $2, $3, $4, $5)', [id, i + 1, l.productoId, l.talla, l.unidades]);
    },

    async crearPedido(p) {
      const numero = await insertarPedido(c, { ...p, entregado: null });
      await cambiarEstado(c, numero, p.estado, p.fecha);
      return numero;
    },
    pedido: async (numero) => (await leerPedidos(c, await filas(c, 'SELECT * FROM pedidos WHERE numero = $1 FOR UPDATE', [numero])))[0] ?? null,
    pedidoRepetido: async (clienteId, clave) => (await filas(c, 'SELECT numero FROM pedidos WHERE cliente_id = $1 AND clave_repeticion = $2', [clienteId, clave]))[0]?.numero ?? null,
    pedidos: async ({ clienteId, estado }) =>
      leerPedidos(c, await filas(c, 'SELECT * FROM pedidos WHERE ($1::integer IS NULL OR cliente_id = $1) AND ($2::text IS NULL OR estado = $2) ORDER BY fecha DESC, numero DESC', [clienteId ?? null, estado ?? null])),
    async cambiarEstado(numero, estado, fecha) {
      await filas(c, "UPDATE pedidos SET estado = $2, entregado = CASE WHEN $2 = 'entregado' THEN coalesce(entregado, $3) ELSE entregado END WHERE numero = $1", [numero, estado, fecha]);
      await cambiarEstado(c, numero, estado, fecha);
    },
    async anotarPago(numero, pago) {
      await anotarPago(c, numero, pago);
    },
    guardarDevolucion: (numero, devolucion) => guardarDevolucion(c, numero, devolucion),
  };
}

async function sembrar(c: Conexion, estado: Estado): Promise<void> {
  // Una consulta por tabla: con una por fila, empezar de nuevo tarda segundos en un ordenador ocupado.
  const meter = (tabla: string, columnas: string, datos: Fila[]) => filas(c, `INSERT INTO ${tabla} (${columnas}) SELECT ${columnas} FROM json_populate_recordset(NULL::${tabla}, $1)`, [JSON.stringify(datos)]);
  await meter('productos', 'id, nombre, categoria, descripcion, precio, precintado', estado.productos.map((p) => ({ ...p, precio: aEuros(p.precio) })));
  await meter('existencias', 'producto_id, talla, orden, unidades', estado.productos.flatMap((p) => p.tallas.map((t, i) => ({ ...t, producto_id: p.id, orden: i + 1 }))));
  await meter('clientes', 'id, nombre, correo, clave_cifrada, rol', estado.clientes.map((x) => ({ ...x, clave_cifrada: x.claveCifrada })));
  await meter('cupones', 'codigo, tipo, valor, minimo, caduca', estado.cupones.map((x) => ({ ...x, valor: x.tipo === 'importe' ? aEuros(x.valor) : x.valor, minimo: aEuros(x.minimo) })));
  for (const p of estado.pedidos) {
    await insertarPedido(c, p, p.numero);
    for (const h of p.historia) await cambiarEstado(c, p.numero, h.estado, h.fecha);
    for (const pago of p.pagos) await anotarPago(c, p.numero, pago);
    if (p.devolucion) await guardarDevolucion(c, p.numero, p.devolucion);
  }
  // Los números siguientes continúan donde acaban los datos iniciales.
  await filas(c, "SELECT setval(pg_get_serial_sequence('clientes', 'id'), (SELECT max(id) FROM clientes)), setval(pg_get_serial_sequence('pedidos', 'numero'), (SELECT max(numero) FROM pedidos))");
}

const CANDADO = 6_0001;

export function almacenPostgres(opciones: { url: string; esquema: string; conexiones: number; datosIniciales: () => Promise<Estado> }) {
  const pool = new pg.Pool({ connectionString: opciones.url, max: opciones.conexiones });

  /** Las tareas normales comparten el candado. Crear las tablas lo pide entero: espera a que acaben las que hay y para las que llegan. */
  async function transaccion<T>(candado: 'pg_advisory_xact_lock' | 'pg_advisory_xact_lock_shared', tarea: (conexion: Conexion) => Promise<T>): Promise<T> {
    const conexion = await pool.connect();
    try {
      await conexion.query(`BEGIN; SELECT ${candado}(${CANDADO})`);
      const resultado = await tarea(conexion);
      await conexion.query('COMMIT');
      return resultado;
    } catch (fallo) {
      await conexion.query('ROLLBACK').catch(() => undefined);
      throw fallo;
    } finally {
      conexion.release();
    }
  }

  async function crearDesdeCero(conexion: Conexion): Promise<void> {
    await conexion.query('DROP SCHEMA public CASCADE; CREATE SCHEMA public;');
    await conexion.query(opciones.esquema);
    await sembrar(conexion, await opciones.datosIniciales());
  }

  const almacen: Almacen = {
    transaccion: (tarea) => transaccion('pg_advisory_xact_lock_shared', (conexion) => tarea(datosDe(conexion))),
    reiniciar: () => transaccion('pg_advisory_xact_lock', crearDesdeCero),
  };

  return {
    ...almacen,
    /** Crea las tablas y los datos la primera vez. Si ya están, no toca nada. */
    async preparar(): Promise<void> {
      await transaccion('pg_advisory_xact_lock', async (conexion) => {
        const [hay] = await filas(conexion, "SELECT to_regclass('public.pedidos') AS tabla");
        if (!hay!.tabla) await crearDesdeCero(conexion);
      });
    },
    cerrar: () => pool.end(),
  };
}
