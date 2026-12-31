import { CATEGORIAS, ORDENES } from '../tienda/catalogo.ts';
import { MOTIVOS } from '../reglas/devolucion.ts';
import { NOMBRE_ESTADO } from '../reglas/estados.ts';
import { UNIDADES_MAXIMAS } from '../reglas/precio.ts';

type Esquema = Record<string, unknown>;

const texto: Esquema = { type: 'string' };
const entero: Esquema = { type: 'integer' };
const euros: Esquema = { type: 'number', description: 'Importe en euros, con dos decimales como mucho', multipleOf: 0.01 };
const fecha: Esquema = { type: 'string', format: 'date-time' };
const dia: Esquema = { type: 'string', format: 'date' };
const siNo: Esquema = { type: 'boolean' };
const lista = (items: Esquema): Esquema => ({ type: 'array', items });
const oNulo = (esquema: Esquema): Esquema => ({ anyOf: [esquema, { type: 'null' }] });
const uno = (valores: readonly string[]): Esquema => ({ type: 'string', enum: valores });
const ref = (nombre: string): Esquema => ({ $ref: `#/components/schemas/${nombre}` });

/** Un objeto con todos los campos obligatorios, salvo los que se digan. */
const objeto = (properties: Record<string, Esquema>, opcionales: string[] = []): Esquema => ({
  type: 'object',
  properties,
  required: Object.keys(properties).filter((campo) => !opcionales.includes(campo)),
  additionalProperties: false,
});

const importes = { subtotal: euros, descuento: euros, envio: euros, total: euros, iva: { ...euros, description: 'Parte del total que es IVA' } };
const unidades: Esquema = { type: 'integer', minimum: 1, maximum: UNIDADES_MAXIMAS };
const estadoPedido = uno(Object.keys(NOMBRE_ESTADO));

const ESQUEMAS: Record<string, Esquema> = {
  Error: objeto({
    error: objeto(
      { codigo: { type: 'string', examples: ['CUPON_CADUCADO'] }, mensaje: texto, campos: { type: 'object', additionalProperties: texto, description: 'Un mensaje por cada campo mal rellenado' }, peticion: { type: 'string', description: 'Identificador para buscar la petición en los registros' } },
      ['campos'],
    ),
  }),
  Producto: objeto({ id: entero, nombre: texto, categoria: uno(CATEGORIAS), descripcion: texto, precio: euros, precintado: siNo, disponible: siNo, tallas: lista(objeto({ talla: texto, unidades: { type: 'integer', minimum: 0 } })) }),
  Catalogo: objeto({ total: entero, pagina: entero, paginas: entero, productos: lista(ref('Producto')) }),
  CambioProducto: objeto({ precio: euros, tallas: lista(objeto({ talla: texto, unidades: { type: 'integer', minimum: 0, maximum: 999 } })) }, ['precio', 'tallas']),
  Cliente: objeto({ id: entero, nombre: texto, correo: { type: 'string', format: 'email' }, rol: uno(['cliente', 'almacen', 'administracion']) }),
  CuentaNueva: objeto({ nombre: { type: 'string', minLength: 2, maxLength: 60 }, correo: { type: 'string', format: 'email' }, clave: { type: 'string', minLength: 8, maxLength: 72, description: 'Con al menos una letra y un número' } }),
  Acceso: objeto({ correo: { type: 'string', examples: ['lucia@brujula.example'] }, clave: { type: 'string', examples: ['brujula123'] } }),
  Sesion: objeto({ token: { type: 'string', description: 'Se envía en la cabecera Authorization: Bearer' }, caduca: fecha, cliente: ref('Cliente') }),
  LineaNueva: objeto({ productoId: { type: 'integer', examples: [133] }, talla: { type: 'string', examples: ['Única'] }, unidades }, ['unidades']),
  Unidades: objeto({ unidades }),
  CodigoCupon: objeto({ codigo: { type: 'string', examples: ['BRUJULA10'] } }),
  Cupon: objeto({ codigo: texto, tipo: uno(['porcentaje', 'importe']), valor: { type: 'number' }, minimo: euros, caduca: oNulo(dia) }),
  Carrito: objeto({
    id: texto,
    lineas: lista(objeto({ productoId: entero, nombre: texto, categoria: uno(CATEGORIAS), talla: texto, unidades, precio: euros, importe: euros, quedan: entero })),
    cupon: oNulo(texto),
    avisoCupon: oNulo(texto),
    zona: uno(['peninsula', 'baleares', 'canarias', 'ceuta', 'melilla']),
    plazo: texto,
    ...importes,
  }),
  Direccion: objeto({ destinatario: texto, direccion: texto, codigoPostal: { type: 'string', pattern: '^\\d{5}$' }, ciudad: texto }),
  PedidoNuevo: objeto({ carritoId: texto, entrega: ref('Direccion'), tipoEnvio: uno(['normal', 'urgente']) }, ['tipoEnvio']),
  Tarjeta: objeto({ numero: { type: 'string', examples: ['9999000000000001'] }, titular: texto, caducidad: { type: 'string', pattern: '^\\d{2}/\\d{2}$', examples: ['12/39'] }, cvc: { type: 'string', pattern: '^\\d{3}$' } }),
  PagoHecho: objeto({ pedido: entero, referencia: texto, importe: euros, estado: uno(['aceptado']) }),
  Reembolso: objeto({ productos: euros, descuento: euros, envio: euros, recogida: euros, total: euros }),
  SolicitudDevolucion: objeto(
    {
      lineas: { ...lista(objeto({ linea: { type: 'integer', description: 'Posición de la línea en el pedido, desde 1' }, unidades: { type: 'integer', minimum: 1 } })), minItems: 1 },
      motivo: uno(Object.keys(MOTIVOS)),
      comentario: { type: 'string', maxLength: 300 },
      precintoIntacto: { type: 'boolean', description: 'Obligatorio, y con valor true, si se devuelve un producto precintado' },
      foto: objeto({ nombre: texto, contenido: { type: 'string', description: 'JPG o PNG de 2 MB como mucho, escrito como data:image/jpeg;base64,...' } }),
    },
    ['comentario', 'precintoIntacto', 'foto'],
  ),
  Resolucion: objeto({ aceptada: siNo }),
  Pedido: objeto({
    numero: entero,
    clienteId: entero,
    fecha,
    estado: estadoPedido,
    lineas: lista(objeto({ linea: entero, productoId: entero, nombre: texto, talla: texto, unidades: { type: 'integer', minimum: 1 }, precio: euros, importe: euros })),
    cupon: oNulo(texto),
    ...importes,
    tipoEnvio: uno(['normal', 'urgente']),
    zona: uno(['peninsula', 'baleares', 'canarias', 'ceuta', 'melilla']),
    entrega: ref('Direccion'),
    entregado: oNulo(fecha),
    devolucionHasta: oNulo({ ...dia, description: 'Último día para pedir la devolución' }),
    historia: lista(objeto({ estado: estadoPedido, fecha })),
    pagos: lista(objeto({ referencia: texto, fecha, importe: euros, estado: uno(['aceptado', 'rechazado', 'sin_respuesta', 'reembolsado']), tarjeta: { type: 'string', description: 'Las cuatro últimas cifras' }, motivo: oNulo(texto) })),
    devolucion: oNulo(
      objeto({ fecha, motivo: uno(Object.keys(MOTIVOS)), comentario: texto, lineas: lista(objeto({ linea: entero, unidades: entero })), foto: oNulo(objeto({ nombre: texto, contenido: texto }, ['contenido'])), reembolso: ref('Reembolso') }),
    ),
  }),
  Salud: objeto({ estado: uno(['ok']), version: texto }),
};

interface Operacion {
  etiqueta: string;
  resumen: string;
  cuerpo?: string;
  /** Código y esquema de cada respuesta buena. */
  bien: Record<number, string | Esquema | null>;
  /** Códigos de error que puede dar, además de los comunes. */
  mal?: number[];
  consulta?: Record<string, { esquema: Esquema; explicacion: string }>;
  sesion?: boolean;
  cabeceras?: Record<string, string>;
}

const entregaPrevista = {
  codigoPostal: { esquema: texto, explicacion: 'Para calcular el envío a otro sitio que no sea la península' },
  tipoEnvio: { esquema: uno(['normal', 'urgente']), explicacion: 'El urgente solo llega a la península' },
};

export const OPERACIONES: Record<string, Operacion> = {
  'GET /api/salud': { etiqueta: 'Tienda', resumen: 'Saber si la API responde y qué versión es', bien: { 200: 'Salud' } },
  'POST /api/reinicio': { etiqueta: 'Tienda', resumen: 'Borrar todo y volver a los datos del primer día', bien: { 204: null } },
  'GET /api/productos': {
    etiqueta: 'Catálogo',
    resumen: 'Buscar productos',
    bien: { 200: 'Catalogo' },
    mal: [400],
    consulta: {
      busca: { esquema: texto, explicacion: 'Palabras del nombre o de la categoría, sin distinguir mayúsculas ni tildes' },
      categoria: { esquema: uno(CATEGORIAS), explicacion: 'Una categoría' },
      orden: { esquema: uno(ORDENES), explicacion: 'Con -precio, de más caro a más barato' },
      disponibles: { esquema: uno(['si']), explicacion: 'Solo lo que se puede comprar hoy' },
      pagina: { esquema: { type: 'integer', minimum: 1 }, explicacion: 'De 12 en 12 productos' },
    },
  },
  'GET /api/productos/{producto}': { etiqueta: 'Catálogo', resumen: 'Ver un producto', bien: { 200: 'Producto' }, mal: [404] },
  'PATCH /api/productos/{producto}': { etiqueta: 'Catálogo', resumen: 'Cambiar el precio o las existencias (administración)', cuerpo: 'CambioProducto', bien: { 200: 'Producto' }, mal: [400, 403, 404], sesion: true },
  'POST /api/cuentas': { etiqueta: 'Cuentas', resumen: 'Crear una cuenta y entrar', cuerpo: 'CuentaNueva', bien: { 201: 'Sesion' }, mal: [400, 409] },
  'GET /api/cuentas/yo': { etiqueta: 'Cuentas', resumen: 'Ver de quién es la sesión', bien: { 200: 'Cliente' }, sesion: true },
  'POST /api/sesiones': { etiqueta: 'Cuentas', resumen: 'Entrar', cuerpo: 'Acceso', bien: { 201: 'Sesion' }, mal: [400, 401] },
  'DELETE /api/sesiones/actual': { etiqueta: 'Cuentas', resumen: 'Salir', bien: { 204: null }, sesion: true },
  'POST /api/carritos': { etiqueta: 'Carrito', resumen: 'Crear un carrito vacío', bien: { 201: 'Carrito' } },
  'GET /api/carritos/{carrito}': { etiqueta: 'Carrito', resumen: 'Ver un carrito con su total', bien: { 200: 'Carrito' }, mal: [404], consulta: entregaPrevista },
  'POST /api/carritos/{carrito}/lineas': { etiqueta: 'Carrito', resumen: 'Añadir un producto', cuerpo: 'LineaNueva', bien: { 201: 'Carrito' }, mal: [400, 404, 409] },
  'PATCH /api/carritos/{carrito}/lineas/{producto}/{talla}': { etiqueta: 'Carrito', resumen: 'Cambiar las unidades', cuerpo: 'Unidades', bien: { 200: 'Carrito' }, mal: [400, 404, 409] },
  'DELETE /api/carritos/{carrito}/lineas/{producto}/{talla}': { etiqueta: 'Carrito', resumen: 'Quitar un producto', bien: { 200: 'Carrito' }, mal: [404] },
  'PUT /api/carritos/{carrito}/cupon': { etiqueta: 'Carrito', resumen: 'Usar un cupón', cuerpo: 'CodigoCupon', bien: { 200: 'Carrito' }, mal: [400, 404, 409] },
  'DELETE /api/carritos/{carrito}/cupon': { etiqueta: 'Carrito', resumen: 'Quitar el cupón', bien: { 200: 'Carrito' }, mal: [404] },
  'GET /api/cupones': { etiqueta: 'Carrito', resumen: 'Ver los cupones (administración)', bien: { 200: objeto({ cupones: lista(ref('Cupon')) }) }, mal: [403], sesion: true },
  'POST /api/pedidos': {
    etiqueta: 'Pedidos',
    resumen: 'Convertir el carrito en un pedido pendiente de pago',
    cuerpo: 'PedidoNuevo',
    bien: { 201: 'Pedido', 200: 'Pedido' },
    mal: [400, 403, 404, 409],
    sesion: true,
    cabeceras: { 'Idempotency-Key': 'Una clave distinta para cada compra. Si se repite, contesta 200 con el pedido que ya se creó' },
  },
  'GET /api/pedidos': { etiqueta: 'Pedidos', resumen: 'Ver mis pedidos. El almacén y la administración ven los de todos', bien: { 200: objeto({ pedidos: lista(ref('Pedido')) }) }, mal: [400], sesion: true, consulta: { estado: { esquema: estadoPedido, explicacion: 'Solo los que están en ese estado' } } },
  'GET /api/pedidos/{numero}': { etiqueta: 'Pedidos', resumen: 'Ver un pedido', bien: { 200: 'Pedido' }, mal: [404], sesion: true },
  'POST /api/pedidos/{numero}/pagos': { etiqueta: 'Pedidos', resumen: 'Pagar con una tarjeta de prueba', cuerpo: 'Tarjeta', bien: { 201: 'PagoHecho' }, mal: [400, 402, 403, 404, 409, 504], sesion: true },
  'POST /api/pedidos/{numero}/cancelacion': { etiqueta: 'Pedidos', resumen: 'Cancelar un pedido que aún no ha salido', bien: { 200: 'Pedido' }, mal: [403, 404, 409], sesion: true },
  'POST /api/pedidos/{numero}/envio': { etiqueta: 'Almacén', resumen: 'Marcar el pedido como enviado (almacén y administración)', bien: { 200: 'Pedido' }, mal: [403, 404, 409], sesion: true },
  'POST /api/pedidos/{numero}/entrega': { etiqueta: 'Almacén', resumen: 'Marcar el pedido como entregado (almacén y administración)', bien: { 200: 'Pedido' }, mal: [403, 404, 409], sesion: true },
  'POST /api/pedidos/{numero}/devolucion/calculo': { etiqueta: 'Devoluciones', resumen: 'Saber cuánto se devolvería, sin pedirlo', cuerpo: 'SolicitudDevolucion', bien: { 200: 'Reembolso' }, mal: [400, 403, 404, 409], sesion: true },
  'POST /api/pedidos/{numero}/devolucion': { etiqueta: 'Devoluciones', resumen: 'Pedir la devolución', cuerpo: 'SolicitudDevolucion', bien: { 201: 'Pedido' }, mal: [400, 403, 404, 409], sesion: true },
  'POST /api/pedidos/{numero}/devolucion/resolucion': { etiqueta: 'Almacén', resumen: 'Aceptar o rechazar la devolución recibida (almacén y administración)', cuerpo: 'Resolucion', bien: { 200: 'Pedido' }, mal: [400, 403, 404, 409], sesion: true },
};

const ERRORES: Record<number, string> = {
  400: 'Hay datos mal escritos o que faltan',
  401: 'Falta la sesión o no es correcta',
  402: 'El banco ha rechazado el pago',
  403: 'La cuenta no puede hacer esto',
  404: 'No existe, o es de otra persona',
  409: 'Ahora mismo no se puede: ya existe, no quedan unidades o el estado no lo permite',
  504: 'La pasarela de pago no contesta',
};

const json = (schema: Esquema) => ({ 'application/json': { schema } });

/** La descripción de la API que se importa en Postman, Bruno o cualquier otra herramienta. */
export function openapi(version: string) {
  const paths: Record<string, Record<string, unknown>> = {};
  for (const [clave, op] of Object.entries(OPERACIONES)) {
    const [metodo, ruta] = clave.split(' ') as [string, string];
    const errores = [...(op.mal ?? []), ...(op.sesion ? [401] : [])].sort();
    (paths[ruta] ??= {})[metodo.toLowerCase()] = {
      tags: [op.etiqueta],
      summary: op.resumen,
      operationId: `${metodo.toLowerCase()}${ruta.replace('/api', '').replace(/[/{}.-]+(\w?)/g, (_, letra: string) => letra.toUpperCase())}`,
      ...(op.sesion && { security: [{ sesion: [] }] }),
      parameters: [
        ...[...ruta.matchAll(/\{(\w+)\}/g)].map(([, name]) => ({ name, in: 'path', required: true, schema: name === 'producto' || name === 'numero' ? entero : texto })),
        ...Object.entries(op.consulta ?? {}).map(([name, { esquema, explicacion }]) => ({ name, in: 'query', description: explicacion, schema: esquema })),
        ...Object.entries(op.cabeceras ?? {}).map(([name, description]) => ({ name, in: 'header', description, schema: texto })),
      ],
      ...(op.cuerpo && { requestBody: { required: true, content: json(ref(op.cuerpo)) } }),
      responses: Object.fromEntries([
        ...Object.entries(op.bien).map(([codigo, esquema]) => [codigo, { description: 'Hecho', ...(esquema && { content: json(typeof esquema === 'string' ? ref(esquema) : esquema) }) }]),
        ...errores.map((codigo) => [codigo, { description: ERRORES[codigo], content: json(ref('Error')) }]),
      ]),
    };
  }
  return {
    openapi: '3.1.0',
    info: { title: 'API de la tienda Brújula', version, description: 'Tienda ficticia de material de montaña para aprender a probar software. Los datos son inventados.' },
    servers: [{ url: '/', description: 'La misma dirección en la que se abre la tienda' }],
    paths,
    components: { securitySchemes: { sesion: { type: 'http', scheme: 'bearer', description: 'El token que devuelve POST /api/sesiones' } }, schemas: ESQUEMAS },
  };
}
