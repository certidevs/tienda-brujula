import { json, type Servicio } from '../servicio.ts';
import type { Registro } from '../tienda/puertos.ts';
import type { Correo } from '../tienda/tipos.ts';

export interface CorreoRecibido extends Correo {
  id: number;
  fecha: string;
}

export interface Cajon {
  leer(): Promise<CorreoRecibido[]>;
  escribir(correos: CorreoRecibido[]): Promise<void>;
}

const MAXIMO = 200;

/** El correo simulado: los mensajes no salen a ningún sitio, se quedan aquí para leerlos. El más nuevo, primero. */
export const crearCorreo =
  ({ cajon, registro, reloj }: { cajon: Cajon; registro: Registro; reloj: () => Date }): Servicio =>
  async (peticion) => {
    const { pathname, searchParams } = new URL(peticion.url);
    if (pathname === '/correo/salud') return json(200, { estado: 'ok' });
    if (pathname !== '/correo/mensajes') return json(404, { error: 'Esa dirección no existe.' });
    if (peticion.method === 'GET') {
      const para = searchParams.get('para');
      return json(200, { mensajes: (await cajon.leer()).filter((c) => para === null || c.para === para) });
    }
    if (peticion.method === 'DELETE') {
      await cajon.escribir([]);
      return json(204);
    }
    if (peticion.method !== 'POST') return json(405, { error: 'Solo se admiten GET, POST y DELETE.' });
    const { para, asunto, texto, pedido = null } = (await peticion.json().catch(() => ({}))) as Partial<Correo>;
    if (!para || !asunto || !texto) return json(400, { error: 'Faltan el destinatario, el asunto o el texto.' });
    const correos = await cajon.leer();
    const nuevo: CorreoRecibido = { id: (correos[0]?.id ?? 0) + 1, fecha: reloj().toISOString(), para, asunto, texto, pedido };
    await cajon.escribir([nuevo, ...correos].slice(0, MAXIMO));
    // La dirección no se escribe en el registro: es un dato personal.
    registro.info('correo recibido', { peticion: peticion.headers.get('X-Peticion'), pedido, asunto });
    return json(201, nuevo);
  };
