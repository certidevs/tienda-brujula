/** Deja el texto en minúsculas y sin tildes ni eñes, para comparar Peñalara con penalara. */
export const simplificar = (texto: string): string =>
  texto
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '');

/** Un producto sale si contiene todas las palabras, en cualquier orden. */
export function coincide(texto: string, busqueda: string): boolean {
  const donde = simplificar(texto);
  return simplificar(busqueda)
    .split(/\s+/)
    .every((palabra) => donde.includes(palabra));
}
