/** Los importes se calculan en céntimos enteros. A euros se pasan solo para enseñarlos, enviarlos o guardarlos. */
export type Centimos = number;

export const aCentimos = (euros: number): Centimos => Math.round(euros * 100);

export const aEuros = (centimos: Centimos): number => centimos / 100;

const formato = new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR' });

/** 12950 se lee 129,50 €. */
export const escribirEuros = (centimos: Centimos): string => formato.format(aEuros(centimos));
