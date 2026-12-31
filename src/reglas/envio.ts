import type { Centimos } from './dinero.ts';

export type Zona = 'peninsula' | 'baleares' | 'canarias' | 'ceuta' | 'melilla';
export type TipoEnvio = 'normal' | 'urgente';

export const ENVIO_NORMAL: Centimos = 495;
export const ENVIO_URGENTE: Centimos = 895;
export const ENVIO_LEJANO: Centimos = 1295;
export const ENVIO_GRATIS_DESDE: Centimos = 6000;

const ZONAS: Record<string, Zona> = { '07': 'baleares', '35': 'canarias', '38': 'canarias', '51': 'ceuta', '52': 'melilla' };

/** Cinco cifras, y las dos primeras son una provincia: de 01 a 52. */
export function codigoPostalValido(codigo: string): boolean {
  if (!/^\d{5}$/.test(codigo)) return false;
  const provincia = Number(codigo.slice(0, 2));
  return provincia >= 1 && provincia <= 52;
}

export const zonaDe = (codigoPostal: string): Zona => ZONAS[codigoPostal.slice(0, 2)] ?? 'peninsula';

/** Canarias, Ceuta y Melilla tienen otra tarifa y otros impuestos. */
export const esLejana = (zona: Zona): boolean => zona === 'canarias' || zona === 'ceuta' || zona === 'melilla';

export const admiteUrgente = (zona: Zona): boolean => zona === 'peninsula';

/** `importe` es lo que cuestan los productos con el cupón ya descontado. */
export function calcularEnvio(importe: Centimos, zona: Zona, tipo: TipoEnvio): Centimos {
  if (tipo === 'urgente') return ENVIO_URGENTE;
  if (esLejana(zona)) return ENVIO_LEJANO;
  return importe >= ENVIO_GRATIS_DESDE ? 0 : ENVIO_NORMAL;
}

export const PLAZOS: Record<Zona, string> = {
  peninsula: 'De 2 a 3 días laborables',
  baleares: 'De 3 a 5 días laborables',
  canarias: 'De 5 a 8 días laborables',
  ceuta: 'De 5 a 8 días laborables',
  melilla: 'De 5 a 8 días laborables',
};
