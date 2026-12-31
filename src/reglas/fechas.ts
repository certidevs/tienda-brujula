/** Las fechas de la tienda se cuentan en días de calendario de Madrid, estén donde estén el servidor y la persona. */
const enMadrid = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Madrid', year: 'numeric', month: '2-digit', day: '2-digit' });

/** Un día sin hora, escrito AAAA-MM-DD. */
export type Dia = string;

export const diaEnMadrid = (momento: Date): Dia => enMadrid.format(momento);

export function sumarDias(dia: Dia, dias: number): Dia {
  const fecha = new Date(`${dia}T12:00:00Z`);
  fecha.setUTCDate(fecha.getUTCDate() + dias);
  return fecha.toISOString().slice(0, 10);
}

const largo = new Intl.DateTimeFormat('es-ES', { timeZone: 'UTC', day: 'numeric', month: 'long', year: 'numeric' });

/** 2025-08-31 se lee 31 de agosto de 2025. */
export const escribirDia = (dia: Dia): string => largo.format(new Date(`${dia}T12:00:00Z`));
