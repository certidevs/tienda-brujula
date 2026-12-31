import Ajv from 'ajv/dist/2020.js';
import { crearTienda } from '@tienda/navegador/tienda.ts';
import { OPERACIONES, openapi } from '@tienda/api/openapi.ts';
import type { CorreoRecibido } from '@tienda/correo/servicio.ts';
import { almacenDePruebas } from './base.ts';

export const TARJETA = { numero: '9999 0000 0000 0001', titular: 'Lucía Serrano', caducidad: '12/30', cvc: '123' };
export const ENTREGA = { destinatario: 'Lucía Serrano', direccion: 'Calle del Refugio, 8', codigoPostal: '28012', ciudad: 'Madrid' };
export const ENCARGO = { entrega: ENTREGA, tipoEnvio: 'normal' };

const ajv = new Ajv({ strict: false, multipleOfPrecision: 6, validateFormats: false });
const contrato = openapi('limpia');
ajv.addSchema(contrato, 'api');

const enPuntero = (texto: string) => texto.replaceAll('~', '~0').replaceAll('/', '~1').replaceAll('{', '%7B').replaceAll('}', '%7D');

/** Comprueba que cada respuesta es una de las que promete el contrato OpenAPI, con su forma exacta. */
function comprobarContrato(metodo: string, ruta: string, estado: number, cuerpo: unknown): void {
  const camino = Object.keys(contrato.paths).find((p) => new RegExp(`^${p.replace(/\{\w+\}/g, '[^/]+')}$`).test(ruta));
  if (!camino || !OPERACIONES[`${metodo} ${camino}`]) return;
  const respuestas = (contrato.paths[camino]![metodo.toLowerCase()] as { responses: Record<string, { content?: unknown }> }).responses;
  const prometida = respuestas[String(estado)];
  if (!prometida) throw new Error(`${metodo} ${camino} contesta ${estado} y el contrato no lo dice`);
  if (!prometida.content) return;
  const validar = ajv.getSchema(`api#/paths/${enPuntero(camino)}/${metodo.toLowerCase()}/responses/${estado}/content/application~1json/schema`);
  if (!validar) throw new Error(`No se encuentra el esquema de ${metodo} ${camino} ${estado}`);
  if (!validar(cuerpo)) throw new Error(`${metodo} ${camino} ${estado} no cumple el contrato: ${ajv.errorsText(validar.errors)}\n${JSON.stringify(cuerpo)}`);
}

export interface Contestacion {
  estado: number;
  cuerpo: any;
  cabeceras: Headers;
}

/** Una tienda nueva para cada prueba, con el reloj parado en una fecha y un banco que contesta al momento. */
export function abrirTienda(fecha = '2026-06-15T10:00:00Z') {
  let ahora = new Date(fecha);
  let correos: CorreoRecibido[] = [];
  const sucesos: { nivel: string; suceso: string; datos: Record<string, unknown> }[] = [];
  const anotar = (nivel: string) => (suceso: string, datos: Record<string, unknown> = {}) => void sucesos.push({ nivel, suceso, datos });
  const lentos: (() => void)[] = [];
  const servicio = crearTienda({
    version: 'limpia',
    almacen: almacenDePruebas(() => ahora),
    cajon: { leer: async () => correos, escribir: async (nuevos) => void (correos = nuevos) },
    registro: { info: anotar('info'), aviso: anotar('aviso'), error: anotar('error') },
    reloj: () => ahora,
    esperar: () => new Promise((seguir) => lentos.push(seguir)),
    esperaMs: 50,
  });

  async function pedir(metodo: string, ruta: string, cuerpo?: unknown, cabeceras: Record<string, string> = {}): Promise<Contestacion> {
    const respuesta = await servicio(new Request(`http://tienda${ruta}`, { method: metodo, headers: cabeceras, ...(cuerpo !== undefined && { body: JSON.stringify(cuerpo) }) }));
    const texto = await respuesta.text();
    const leido = texto === '' ? undefined : JSON.parse(texto);
    comprobarContrato(metodo, ruta.split('?')[0]!, respuesta.status, leido);
    return { estado: respuesta.status, cuerpo: leido, cabeceras: respuesta.headers };
  }

  const persona = (token: string) => {
    const como = (metodo: string, ruta: string, cuerpo?: unknown, cabeceras: Record<string, string> = {}) => pedir(metodo, ruta, cuerpo, { Authorization: `Bearer ${token}`, ...cabeceras });
    return {
      token,
      pedir: como,
      /** Llena un carrito y lo convierte en pedido. */
      async comprar(lineas: [productoId: number, talla: string, unidades: number][], { cupon, ...encargo }: { cupon?: string; [campo: string]: unknown } = {}): Promise<any> {
        const carrito = (await pedir('POST', '/api/carritos')).cuerpo.id;
        for (const [productoId, talla, unidades] of lineas) await pedir('POST', `/api/carritos/${carrito}/lineas`, { productoId, talla, unidades });
        if (cupon) await pedir('PUT', `/api/carritos/${carrito}/cupon`, { codigo: cupon });
        return (await como('POST', '/api/pedidos', { carritoId: carrito, ...ENCARGO, ...encargo })).cuerpo;
      },
    };
  };

  return {
    pedir,
    entrar: async (quien: string) => persona((await pedir('POST', '/api/sesiones', { correo: `${quien}@brujula.example`, clave: 'brujula123' })).cuerpo.token),
    correos: () => correos,
    sucesos,
    /** El banco que tardaba contesta por fin. */
    contestaElBanco: () => lentos.splice(0).forEach((seguir) => seguir()),
    pasar: (dias: number) => void (ahora = new Date(ahora.getTime() + dias * 86_400_000)),
    quedan: async (productoId: number, talla = 'Única'): Promise<number> => (await pedir('GET', `/api/productos/${productoId}`)).cuerpo.tallas.find((t: { talla: string }) => t.talla === talla).unidades,
  };
}
