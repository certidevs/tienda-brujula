import { useLayoutEffect, useState } from 'preact/hooks';

export interface Direccion {
  /** Sin la almohadilla: /pedidos/60001 */
  camino: string;
  consulta: URLSearchParams;
}

const leer = (): Direccion => {
  const [camino = '', consulta = ''] = location.hash.replace(/^#/, '').split('?');
  return { camino: camino || '/', consulta: new URLSearchParams(consulta) };
};

export function ir(camino: string, opciones: { sinHistoria?: boolean } = {}): void {
  if (opciones.sinHistoria) location.replace(`#${camino}`);
  else location.hash = camino;
}

export function usarDireccion(): Direccion {
  const [direccion, cambiar] = useState(leer);
  // Antes de que el navegador atienda otra cosa: si no, se perdería un cambio de ruta recién pintada la página.
  useLayoutEffect(() => {
    const alCambiar = () => cambiar(leer());
    addEventListener('hashchange', alCambiar);
    return () => removeEventListener('hashchange', alCambiar);
  }, []);
  return direccion;
}
