import type { Servicio } from '../servicio.ts';
import { alAzar } from '../tienda/claves.ts';
import { quienEs } from '../tienda/cuentas.ts';
import { ErrorTienda, sinPermiso, sinSesion } from '../tienda/errores.ts';
import type { Entorno } from '../tienda/puertos.ts';
import { openapi } from './openapi.ts';
import { RUTAS, type Modulo, type Resultado, type Ruta } from './rutas.ts';

export interface Opciones {
  version: string;
  /** Los módulos que atiende este proceso. Sin decir nada, todos. */
  modulos?: Modulo[];
  /** Si se admite POST /api/reinicio, que borra todo y deja los datos del primer día. */
  conReinicio: boolean;
}

const responder = (estado: number, cuerpo: unknown, idPeticion: string, cabeceras: Record<string, string> = {}): Response =>
  new Response(estado === 204 ? null : JSON.stringify(cuerpo), {
    status: estado,
    headers: {
      ...(estado !== 204 && { 'Content-Type': 'application/json; charset=utf-8' }),
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      'X-Peticion': idPeticion,
      ...cabeceras,
    },
  });

const error = (codigo: string, mensaje: string, idPeticion: string, campos?: Record<string, string>) => ({ error: { codigo, mensaje, ...(campos && { campos }), peticion: idPeticion } });

async function leerCuerpo(peticion: Request): Promise<Record<string, unknown>> {
  const texto = await peticion.text();
  if (texto === '') return {};
  try {
    const cuerpo: unknown = JSON.parse(texto);
    if (cuerpo !== null && typeof cuerpo === 'object' && !Array.isArray(cuerpo)) return cuerpo as Record<string, unknown>;
  } catch {
    // Se contesta abajo, igual que si el JSON no es un objeto.
  }
  throw new ErrorTienda(400, 'JSON_NO_VALIDO', 'El cuerpo de la petición no es un objeto JSON bien escrito.');
}

/** La API entera es una función de petición a respuesta. La misma contesta en Node y dentro del navegador. */
export function crearApi(entorno: Entorno, opciones: Opciones): Servicio {
  const rutas = RUTAS.filter((ruta) => !opciones.modulos || opciones.modulos.includes(ruta.modulo)).map((ruta) => ({
    ...ruta,
    patron: new RegExp(`^${ruta.ruta.replace(/:(\w+)/g, '(?<$1>[^/]+)')}$`),
  }));

  async function atender(peticion: Request, url: URL, idPeticion: string): Promise<Resultado & { cabeceras?: Record<string, string> }> {
    if (url.pathname === '/api/salud') return { estado: 200, cuerpo: { estado: 'ok', version: opciones.version } };
    if (url.pathname === '/api/openapi.json') return { estado: 200, cuerpo: openapi(opciones.version) };
    if (url.pathname === '/api/reinicio' && peticion.method === 'POST' && opciones.conReinicio) {
      await entorno.almacen.reiniciar();
      await entorno.buzon.vaciar();
      entorno.registro.info('tienda reiniciada', { peticion: idPeticion });
      return { estado: 204 };
    }

    const candidatas = rutas.flatMap((ruta) => {
      const encontrado = ruta.patron.exec(url.pathname);
      return encontrado ? [{ ruta, parametros: encontrado.groups ?? {} }] : [];
    });
    if (candidatas.length === 0) throw new ErrorTienda(404, 'NO_ENCONTRADO', 'Esa dirección no existe en la API.');
    const elegida = candidatas.find(({ ruta }) => ruta.metodo === peticion.method);
    if (!elegida) {
      return {
        estado: 405,
        cuerpo: error('METODO_NO_PERMITIDO', `Esta dirección no admite ${peticion.method}.`, idPeticion),
        cabeceras: { Allow: candidatas.map(({ ruta }) => ruta.metodo).join(', ') },
      };
    }

    const { ruta, parametros } = elegida;
    const token = /^Bearer (\S+)$/.exec(peticion.headers.get('Authorization') ?? '')?.[1] ?? null;
    const quien = await autorizar(ruta, token);
    return ruta.hacer({
      entorno,
      parametros: Object.fromEntries(Object.entries(parametros).map(([nombre, valor]) => [nombre, descifrar(valor)])),
      consulta: url.searchParams,
      cuerpo: peticion.method === 'GET' ? {} : await leerCuerpo(peticion),
      cabeceras: peticion.headers,
      token,
      quien: quien!,
      idPeticion,
    });
  }

  async function autorizar(ruta: Ruta, token: string | null) {
    if (ruta.permiso === 'todos') return null;
    const quien = await quienEs(entorno, token);
    if (!quien) throw sinSesion();
    if (ruta.permiso !== 'sesion' && !ruta.permiso.includes(quien.rol)) throw sinPermiso();
    return quien;
  }

  return async (peticion) => {
    const empezo = performance.now();
    const url = new URL(peticion.url);
    const recibido = peticion.headers.get('X-Peticion');
    const idPeticion = recibido && /^[\w-]{4,64}$/.test(recibido) ? recibido : alAzar(6);
    let respuesta: Response;
    try {
      const { estado, cuerpo, cabeceras } = await atender(peticion, url, idPeticion);
      respuesta = responder(estado, cuerpo, idPeticion, cabeceras);
    } catch (fallo) {
      if (fallo instanceof ErrorTienda) {
        respuesta = responder(fallo.estado, error(fallo.codigo, fallo.message, idPeticion, fallo.campos), idPeticion, fallo.estado === 401 ? { 'WWW-Authenticate': 'Bearer' } : {});
      } else {
        entorno.registro.error('error sin tratar', { peticion: idPeticion, motivo: String(fallo), pila: fallo instanceof Error ? fallo.stack : undefined });
        respuesta = responder(500, error('ERROR_INTERNO', 'Algo ha fallado en la tienda. Inténtalo dentro de un rato.', idPeticion), idPeticion);
      }
    }
    // La salud se pregunta cada pocos segundos: anotarla taparía lo demás.
    if (url.pathname !== '/api/salud') {
      entorno.registro.info('petición', { peticion: idPeticion, metodo: peticion.method, ruta: url.pathname, estado: respuesta.status, ms: Math.round(performance.now() - empezo) });
    }
    return respuesta;
  };
}

/** Los parámetros de la dirección llegan con las tildes y los espacios escritos con %. */
function descifrar(valor: string): string {
  try {
    return decodeURIComponent(valor);
  } catch {
    return valor;
  }
}
