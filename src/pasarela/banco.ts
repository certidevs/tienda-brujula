/** El banco de mentira. Contesta según las últimas cifras de la tarjeta de prueba, siempre igual. */
export interface PeticionCobro {
  referencia: string;
  pedido: number;
  /** En euros. */
  importe: number;
  tarjeta: { numero: string; titular: string; caducidad: string; cvc: string };
}

export type Decision = { estado: 'aceptado' } | { estado: 'rechazado'; motivo: string } | { estado: 'averiado' };

export interface TarjetaDePrueba {
  numero: string;
  que: string;
}

export const TARJETAS_DE_PRUEBA: TarjetaDePrueba[] = [
  { numero: '9999 0000 0000 0001', que: 'El pago se acepta' },
  { numero: '9999 0000 0000 0002', que: 'Rechazada: no hay saldo' },
  { numero: '9999 0000 0000 0003', que: 'Rechazada: tarjeta bloqueada' },
  { numero: '9999 0000 0000 0004', que: 'El banco tarda 10 segundos en contestar' },
  { numero: '9999 0000 0000 0005', que: 'El banco está averiado' },
];

const TARDANZA_MS = 10_000;

const DECISIONES: Record<string, Decision> = {
  '0002': { estado: 'rechazado', motivo: 'La tarjeta no tiene saldo suficiente.' },
  '0003': { estado: 'rechazado', motivo: 'El banco ha bloqueado la tarjeta.' },
  '0005': { estado: 'averiado' },
};

export function crearBanco(esperar = (ms: number) => new Promise<void>((seguir) => setTimeout(seguir, ms))) {
  const cobros = new Map<string, Promise<Decision>>();

  async function decidir({ tarjeta }: PeticionCobro): Promise<Decision> {
    const final = tarjeta.numero.slice(-4);
    if (final === '0004') await esperar(TARDANZA_MS);
    return DECISIONES[final] ?? { estado: 'aceptado' };
  }

  return {
    /** Una referencia se cobra una sola vez: si se repite, contesta lo mismo que la primera. */
    async cobrar(cobro: PeticionCobro): Promise<Decision> {
      const anterior = cobros.get(cobro.referencia);
      if (anterior) return anterior;
      const decision = decidir(cobro);
      cobros.set(cobro.referencia, decision);
      if ((await decision).estado === 'averiado') cobros.delete(cobro.referencia);
      return decision;
    },
  };
}
