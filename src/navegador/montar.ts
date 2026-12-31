import type { Servicio } from '../servicio.ts';
import type { Registro } from '../tienda/puertos.ts';
import { VERSION } from '../version.ts';
import { abrirDisco } from './disco.ts';
import { crearTienda } from './tienda.ts';

const nada = () => undefined;
/** En el navegador solo se escriben los errores: lo demás ensuciaría la consola. */
const registro: Registro = { info: nada, aviso: nada, error: (suceso, datos) => console.error(suceso, datos) };

export function montarTienda(carpeta: string): Servicio {
  const disco = abrirDisco(`brujula-${VERSION}-${carpeta}`);
  return crearTienda({ version: VERSION, disco: disco.estado, cajon: disco.cajon, registro });
}
