import { crearApi } from '../api/api.ts';
import { crearCorreo, type Cajon } from '../correo/servicio.ts';
import { crearBanco } from '../pasarela/banco.ts';
import { crearPasarela } from '../pasarela/servicio.ts';
import type { Llamar, Servicio } from '../servicio.ts';
import { almacenEnMemoria, type Disco } from '../tienda/almacen-memoria.ts';
import { datosIniciales } from '../tienda/datos-iniciales.ts';
import { buzonRemoto, pasarelaRemota } from '../tienda/externos.ts';
import type { Almacen, Registro } from '../tienda/puertos.ts';

/** Llama a otra pieza sin pasar por la red, respetando lo que se está dispuesto a esperar. */
const llamarA =
  (servicio: Servicio): Llamar =>
  (url, opciones) => {
    const { signal, ...resto } = opciones;
    const tarde = new Promise<never>((_, fallar) => signal?.addEventListener('abort', () => fallar(signal.reason)));
    return Promise.race([servicio(new Request(url, resto)), tarde]);
  };

export interface OpcionesTienda {
  version: string;
  disco?: Disco;
  /** Si no se da, los datos se quedan en la memoria o en el disco. */
  almacen?: Almacen;
  cajon: Cajon;
  registro: Registro;
  reloj?: () => Date;
  esperar?: (ms: number) => Promise<void>;
  esperaMs?: number;
}

const DENTRO = 'http://tienda';
const CLAVE = 'dentro-del-navegador';

/** La tienda entera, con su pasarela y su correo, sin servidor. */
export function crearTienda({ version, disco, almacen, cajon, registro, reloj = () => new Date(), esperar, esperaMs = 5_000 }: OpcionesTienda): Servicio {
  const correo = crearCorreo({ cajon, registro, reloj });
  const api = crearApi(
    {
      almacen: almacen ?? almacenEnMemoria(() => datosIniciales(reloj()), disco),
      pasarela: pasarelaRemota({ url: DENTRO, clave: CLAVE, esperaMs, registro, llamar: llamarA(crearPasarela({ banco: crearBanco(esperar), clave: CLAVE, registro })) }),
      buzon: buzonRemoto({ url: DENTRO, llamar: llamarA(correo) }),
      registro,
      reloj,
    },
    { version, conReinicio: true },
  );
  return (peticion) => (new URL(peticion.url).pathname.startsWith('/correo/') ? correo(peticion) : api(peticion));
}
