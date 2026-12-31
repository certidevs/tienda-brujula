import { json, type Servicio } from '../servicio.ts';
import type { Registro } from '../tienda/puertos.ts';
import type { PeticionCobro, crearBanco } from './banco.ts';

const texto = (valor: unknown): valor is string => typeof valor === 'string' && valor !== '';
const importeValido = (valor: unknown): valor is number => typeof valor === 'number' && valor > 0;

/** La pasarela de pago simulada. Es de otra empresa: la tienda solo conoce su API y su clave. */
export const crearPasarela =
  ({ banco, clave, registro }: { banco: ReturnType<typeof crearBanco>; clave: string; registro: Registro }): Servicio =>
  async (peticion) => {
    const { pathname } = new URL(peticion.url);
    if (pathname === '/salud') return json(200, { estado: 'ok' });
    if (peticion.headers.get('X-Clave-Api') !== clave) return json(401, { error: 'La clave de la API falta o no es correcta.' });
    if (pathname !== '/cobros' && pathname !== '/reembolsos') return json(404, { error: 'Esa dirección no existe.' });
    if (peticion.method !== 'POST') return json(405, { error: 'Solo se admite POST.' });

    const datos = (await peticion.json().catch(() => ({}))) as Partial<PeticionCobro>;
    if (!texto(datos.referencia) || !importeValido(datos.importe)) return json(400, { error: 'Faltan la referencia o un importe mayor que cero.' });
    const anotar = (suceso: string, resto: Record<string, unknown> = {}) =>
      registro.info(suceso, { peticion: peticion.headers.get('X-Peticion'), pedido: datos.pedido, referencia: datos.referencia, importe: datos.importe, ...resto });

    if (pathname === '/reembolsos') {
      anotar('reembolso');
      return json(201, { referencia: datos.referencia, estado: 'reembolsado' });
    }
    if (!texto(datos.tarjeta?.numero)) return json(400, { error: 'Falta la tarjeta.' });
    const decision = await banco.cobrar(datos as PeticionCobro);
    anotar('cobro', { resultado: decision.estado });
    if (decision.estado === 'averiado') return json(503, { error: 'El banco no está disponible.' });
    return json(201, { referencia: datos.referencia, ...decision });
  };
