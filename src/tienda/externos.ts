import { aEuros } from '../reglas/dinero.ts';
import type { Llamar } from '../servicio.ts';
import type { Buzon, Pasarela, Registro } from './puertos.ts';

const publicar = (cuerpo: unknown, esperaMs: number, cabeceras: Record<string, string>): RequestInit => ({
  method: 'POST',
  headers: { 'Content-Type': 'application/json', ...cabeceras },
  body: JSON.stringify(cuerpo),
  signal: AbortSignal.timeout(esperaMs),
});

export interface OpcionesPasarela {
  url: string;
  clave: string;
  /** Cuánto se espera al banco antes de darlo por perdido. */
  esperaMs: number;
  registro: Registro;
  llamar: Llamar;
}

export function pasarelaRemota({ url, clave, esperaMs, registro, llamar }: OpcionesPasarela): Pasarela {
  const cabeceras = (idPeticion: string) => ({ 'X-Clave-Api': clave, 'X-Peticion': idPeticion });
  return {
    async cobrar({ importe, ...cobro }, idPeticion) {
      try {
        const respuesta = await llamar(`${url}/cobros`, publicar({ ...cobro, importe: aEuros(importe) }, esperaMs, cabeceras(idPeticion)));
        if (respuesta.status === 201) {
          const { estado, motivo } = (await respuesta.json()) as { estado: string; motivo?: string };
          return estado === 'aceptado' ? { estado } : { estado: 'rechazado', motivo: motivo ?? 'El banco no ha aceptado el pago.' };
        }
        registro.error('la pasarela ha contestado con un error', { peticion: idPeticion, pedido: cobro.pedido, estado: respuesta.status });
      } catch (fallo) {
        registro.error('la pasarela no contesta', { peticion: idPeticion, pedido: cobro.pedido, espera_ms: esperaMs, motivo: String(fallo) });
      }
      return { estado: 'sin_respuesta' };
    },
    async reembolsar({ importe, ...reembolso }, idPeticion) {
      const respuesta = await llamar(`${url}/reembolsos`, publicar({ ...reembolso, importe: aEuros(importe) }, esperaMs, cabeceras(idPeticion)));
      if (!respuesta.ok) throw new Error(`La pasarela contesta ${respuesta.status}`);
    },
  };
}

const ESPERA_CORREO_MS = 3_000;

export const buzonRemoto = ({ url, llamar }: { url: string; llamar: Llamar }): Buzon => ({
  async enviar(correo, idPeticion) {
    const respuesta = await llamar(`${url}/correo/mensajes`, publicar(correo, ESPERA_CORREO_MS, { 'X-Peticion': idPeticion }));
    if (!respuesta.ok) throw new Error(`El correo contesta ${respuesta.status}`);
  },
  async vaciar() {
    await llamar(`${url}/correo/mensajes`, { method: 'DELETE', signal: AbortSignal.timeout(ESPERA_CORREO_MS) });
  },
});
