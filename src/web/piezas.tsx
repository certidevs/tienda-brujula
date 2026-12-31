import type { ComponentChildren, TargetedInputEvent } from 'preact';
import { useEffect, useId, useRef } from 'preact/hooks';
import type { VistaPedido } from '../api/vistas.ts';
import { aCentimos, escribirEuros } from '../reglas/dinero.ts';
import { NOMBRE_ESTADO, type EstadoPedido } from '../reglas/estados.ts';
import { UNIDADES_MAXIMAS } from '../reglas/precio.ts';
import type { ErrorApi } from './api.ts';

export const euros = (importe: number): string => escribirEuros(aCentimos(importe));

const conHora = new Intl.DateTimeFormat('es-ES', { timeZone: 'Europe/Madrid', day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' });
const sinHora = new Intl.DateTimeFormat('es-ES', { timeZone: 'Europe/Madrid', day: 'numeric', month: 'long', year: 'numeric' });
export const fechaYHora = (iso: string): string => conHora.format(new Date(iso));
export const fecha = (iso: string): string => sinHora.format(new Date(iso));

/** El título de la página, en la pestaña y en la cabecera. */
export function Titulo({ children, pestana }: { children: ComponentChildren; pestana?: string }) {
  const texto = pestana ?? String(children);
  useEffect(() => {
    document.title = `${texto} | Brújula`;
  }, [texto]);
  return <h1>{children}</h1>;
}

export const Aviso = ({ tipo = 'error', children }: { tipo?: 'error' | 'bien' | 'nota'; children: ComponentChildren }) => (
  <div class={`aviso aviso-${tipo}`} role={tipo === 'error' ? 'alert' : 'status'}>
    {children}
  </div>
);

export const Fallo = ({ de }: { de: ErrorApi | null }) => (de && Object.keys(de.campos).length === 0 ? <Aviso>{de.message}</Aviso> : null);

/** Lo que se ve mientras llegan los datos, o si no llegan. */
export const Espera = ({ fallo }: { fallo: ErrorApi | null }) => (fallo ? <Fallo de={fallo} /> : <p class="espera" role="status">Cargando</p>);

interface Entrada {
  type?: 'text' | 'email' | 'password';
  autoComplete?: string;
  inputMode?: 'numeric' | 'email';
  maxLength?: number;
  defaultValue?: string;
  onInput?: (suceso: TargetedInputEvent<HTMLInputElement>) => void;
}

export function Campo({ nombre, etiqueta, ayuda, error, type = 'text', ...entrada }: Entrada & { nombre: string; etiqueta: string; ayuda?: string; error?: string | undefined }) {
  const id = useId();
  const descripcion = [ayuda && `${id}-ayuda`, error && `${id}-error`].filter(Boolean).join(' ');
  return (
    <div class="campo">
      <label for={id}>{etiqueta}</label>
      {ayuda && (
        <p class="ayuda" id={`${id}-ayuda`}>
          {ayuda}
        </p>
      )}
      <input {...entrada} type={type as 'text'} id={id} name={nombre} aria-invalid={error ? 'true' : undefined} aria-describedby={descripcion || undefined} />
      {error && (
        <p class="error" id={`${id}-error`}>
          {error}
        </p>
      )}
    </div>
  );
}

/** Lleva el foco al primer campo mal rellenado. */
export const enfocarFallo = (formulario: HTMLFormElement | null): void =>
  void requestAnimationFrame(() => formulario?.querySelector<HTMLElement>('[aria-invalid="true"], fieldset[data-mal] input')?.focus());

/** Unidades: se escriben o se cambian con los botones. */
export function Unidades({ valor, etiqueta, alCambiar, alFallar, ocupado = false }: { valor: number; etiqueta: string; alCambiar: (unidades: number) => void; alFallar: (mensaje: string) => void; ocupado?: boolean }) {
  const entrada = useRef<HTMLInputElement>(null);
  const escribir = () => {
    const campo = entrada.current!;
    if (campo.value !== '' && campo.validity.valid) {
      if (Number(campo.value) !== valor) alCambiar(Number(campo.value));
      return;
    }
    campo.value = String(valor);
    alFallar(`Puedes pedir de 1 a ${UNIDADES_MAXIMAS} unidades de cada producto.`);
  };
  // Al terminar un cambio, haya salido bien o mal, el campo dice lo que hay de verdad.
  useEffect(() => {
    if (!ocupado) entrada.current!.value = String(valor);
  }, [valor, ocupado]);
  return (
    <div class="unidades">
      <button type="button" aria-label={`Quitar una unidad de ${etiqueta}`} disabled={ocupado || valor <= 1} onClick={() => alCambiar(valor - 1)}>
        <Signo menos />
      </button>
      <input ref={entrada} type="number" inputMode="numeric" min={1} max={UNIDADES_MAXIMAS} step={1} defaultValue={String(valor)} aria-label={`Unidades de ${etiqueta}`} onChange={escribir} />
      <button type="button" aria-label={`Añadir una unidad de ${etiqueta}`} disabled={ocupado || valor >= UNIDADES_MAXIMAS} onClick={() => alCambiar(valor + 1)}>
        <Signo />
      </button>
    </div>
  );
}

const Signo = ({ menos = false }: { menos?: boolean }) => (
  <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
    <path d={menos ? 'M3 8h10' : 'M3 8h10M8 3v10'} stroke="currentColor" stroke-width="2" stroke-linecap="round" />
  </svg>
);

const TONO: Record<EstadoPedido, string> = {
  pendiente_pago: 'espera',
  pago_rechazado: 'mal',
  preparando: 'marcha',
  en_camino: 'marcha',
  entregado: 'bien',
  cancelado: 'cerrado',
  devolucion_solicitada: 'espera',
  devuelto: 'cerrado',
};

export const Estado = ({ de }: { de: EstadoPedido }) => <span class={`estado estado-${TONO[de]}`}>{NOMBRE_ESTADO[de]}</span>;

interface Importes {
  subtotal: number;
  descuento: number;
  envio: number;
  total: number;
  iva: number;
}

/** Lo que se paga, con las mismas líneas en el carrito, en la entrega y en el pedido. */
export const Cuentas = ({ de, cupon, zona }: { de: Importes; cupon: string | null; zona: VistaPedido['zona'] }) => (
  <dl class="cuentas">
    <div>
      <dt>Productos</dt>
      <dd>{euros(de.subtotal)}</dd>
    </div>
    {de.descuento !== 0 && (
      <div>
        <dt>Cupón {cupon}</dt>
        <dd>{euros(-de.descuento)}</dd>
      </div>
    )}
    <div>
      <dt>Envío</dt>
      <dd>{de.envio === 0 ? 'Gratis' : euros(de.envio)}</dd>
    </div>
    <div class="total">
      <dt>Total</dt>
      <dd>{euros(de.total)}</dd>
    </div>
    <div class="iva">
      <dt>{zona === 'peninsula' || zona === 'baleares' ? 'IVA incluido' : 'En este destino no se aplica IVA'}</dt>
      {(zona === 'peninsula' || zona === 'baleares') && <dd>{euros(de.iva)}</dd>}
    </div>
  </dl>
);

/** Pregunta antes de hacer algo que no se puede deshacer. */
export function Pregunta({ abierta, titulo, children, si, no = 'No, volver', alResponder, ocupado = false }: { abierta: boolean; titulo: string; children: ComponentChildren; si: string; no?: string; alResponder: (respuesta: boolean) => void; ocupado?: boolean }) {
  const dialogo = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => {
    if (abierta && !dialogo.current!.open) dialogo.current!.showModal();
    if (!abierta) dialogo.current!.close();
  }, [abierta]);
  return (
    <dialog
      ref={dialogo}
      aria-labelledby={id}
      onCancel={(suceso) => {
        suceso.preventDefault();
        alResponder(false);
      }}
    >
      <h2 id={id}>{titulo}</h2>
      {children}
      <div class="acciones">
        <button type="button" class="boton" disabled={ocupado} onClick={() => alResponder(true)}>
          {si}
        </button>
        <button type="button" class="boton-claro" disabled={ocupado} onClick={() => alResponder(false)}>
          {no}
        </button>
      </div>
    </dialog>
  );
}
