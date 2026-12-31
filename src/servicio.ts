/** Cada pieza de la tienda (API, pasarela y correo) es una función de petición a respuesta. En el servidor va detrás de un puerto; en la página estática se llama directamente. */
export type Servicio = (peticion: Request) => Promise<Response>;

/** Lo mismo que hace `fetch`: por la red o dentro del navegador. */
export type Llamar = (url: string, opciones: RequestInit) => Promise<Response>;

export const json = (estado: number, cuerpo?: unknown): Response =>
  new Response(cuerpo === undefined ? null : JSON.stringify(cuerpo), { status: estado, headers: cuerpo === undefined ? {} : { 'Content-Type': 'application/json; charset=utf-8' } });
