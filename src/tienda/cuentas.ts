import { validarCuenta } from '../reglas/validacion.ts';
import { alAzar, cifrarClave, claveCorrecta } from './claves.ts';
import { ErrorTienda, conflicto, exigir } from './errores.ts';
import type { Datos, Entorno } from './puertos.ts';
import type { Cliente, Sesion } from './tipos.ts';

const DIAS_DE_SESION = 7;

const normalizarCorreo = (correo: unknown): string => (typeof correo === 'string' ? correo.trim().toLowerCase() : '');

export async function abrirSesion(datos: Datos, cliente: Cliente, ahora: Date): Promise<Sesion> {
  const sesion = { token: alAzar(24), clienteId: cliente.id, caduca: new Date(ahora.getTime() + DIAS_DE_SESION * 86_400_000) };
  await datos.crearSesion(sesion);
  return sesion;
}

export async function registrar(entorno: Entorno, cuerpo: { nombre?: unknown; correo?: unknown; clave?: unknown }, idPeticion: string) {
  exigir(validarCuenta(cuerpo));
  const claveCifrada = await cifrarClave(cuerpo.clave as string);
  const resultado = await entorno.almacen.transaccion(async (datos) => {
    const cliente = await datos.crearCliente({ nombre: (cuerpo.nombre as string).trim(), correo: normalizarCorreo(cuerpo.correo), claveCifrada, rol: 'cliente' });
    if (!cliente) throw conflicto('CORREO_EN_USO', 'Ya hay una cuenta con ese correo. Inicia sesión o usa otro.');
    return { cliente, sesion: await abrirSesion(datos, cliente, entorno.reloj()) };
  });
  entorno.registro.info('cuenta creada', { peticion: idPeticion, cliente: resultado.cliente.id });
  await entorno.buzon.enviar(
    { para: resultado.cliente.correo, asunto: 'Tu cuenta de Brújula', texto: `Hola, ${resultado.cliente.nombre}:\n\nTu cuenta ya está lista. Desde ella puedes ver tus pedidos y pedir devoluciones.`, pedido: null },
    idPeticion,
  );
  return resultado;
}

export async function entrar(entorno: Entorno, cuerpo: { correo?: unknown; clave?: unknown }) {
  const cliente = await entorno.almacen.transaccion((datos) => datos.clientePorCorreo(normalizarCorreo(cuerpo.correo)));
  // Se dice lo mismo si falla el correo o la contraseña: así nadie averigua quién tiene cuenta.
  if (!cliente || !(await claveCorrecta(typeof cuerpo.clave === 'string' ? cuerpo.clave : '', cliente.claveCifrada))) {
    throw new ErrorTienda(401, 'ACCESO_INCORRECTO', 'El correo o la contraseña no son correctos.');
  }
  return { cliente, sesion: await entorno.almacen.transaccion((datos) => abrirSesion(datos, cliente, entorno.reloj())) };
}

/** Quién hace la petición, o null si no hay sesión o ha caducado. */
export async function quienEs(entorno: Entorno, token: string | null): Promise<Cliente | null> {
  if (!token) return null;
  return entorno.almacen.transaccion(async (datos) => {
    const sesion = await datos.sesion(token);
    if (!sesion || sesion.caduca <= entorno.reloj()) return null;
    return datos.cliente(sesion.clienteId);
  });
}
