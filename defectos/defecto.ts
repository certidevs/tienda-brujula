/** Un cambio en un fichero de `src`: donde pone `busca`, pasa a poner `pon`. `busca` tiene que aparecer una sola vez. */
export interface Cambio {
  fichero: string;
  busca: string;
  pon: string;
}

export interface Defecto {
  id: string;
  cambios: Cambio[];
}
