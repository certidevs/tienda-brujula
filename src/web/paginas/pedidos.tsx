import { useEffect, useRef, useState } from 'preact/hooks';
import type { VistaPedido, VistaReembolso } from '../../api/vistas.ts';
import { MOTIVOS, type MotivoDevolucion } from '../../reglas/devolucion.ts';
import { NOMBRE_ESTADO } from '../../reglas/estados.ts';
import { escribirDia } from '../../reglas/fechas.ts';
import { validarFoto, type Foto } from '../../reglas/validacion.ts';
import { TALLA_UNICA } from '../../tienda/tipos.ts';
import { ErrorApi, pedir } from '../api.ts';
import { usarAccion, usarCompartido, usarDatos } from '../estado.ts';
import { Cuentas, enfocarFallo, Espera, Estado, euros, Fallo, fecha, fechaYHora, Pregunta, Titulo } from '../piezas.tsx';
import { ir } from '../ruta.ts';

type LineaPedido = VistaPedido['lineas'][number];

export const queEs = (l: LineaPedido): string => (l.talla === TALLA_UNICA ? l.nombre : `${l.nombre}, talla ${l.talla}`);

export function Pedidos() {
  const { datos, fallo } = usarDatos<{ pedidos: VistaPedido[] }>('api/pedidos');
  return (
    <>
      <Titulo>Mis pedidos</Titulo>
      {!datos && <Espera fallo={fallo} />}
      {datos?.pedidos.length === 0 && (
        <div class="vacio">
          <p>Todavía no has comprado nada.</p>
          <a class="boton" href="#/catalogo">
            Ver el catálogo
          </a>
        </div>
      )}
      <ul class="pedidos">
        {datos?.pedidos.map((p) => (
          <li key={p.numero}>
            <h2>
              <a href={`#/pedidos/${p.numero}`}>Pedido {p.numero}</a>
            </h2>
            <Estado de={p.estado} />
            <p>{p.lineas.map((l) => `${l.unidades} x ${l.nombre}`).join(', ')}</p>
            <p class="pedido-pie">
              {fecha(p.fecha)} <strong>{euros(p.total)}</strong>
            </p>
          </li>
        ))}
      </ul>
    </>
  );
}

const PAGOS: Record<VistaPedido['pagos'][number]['estado'], string> = { aceptado: 'Pago aceptado', rechazado: 'Pago rechazado', sin_respuesta: 'El banco no contestó', reembolsado: 'Reembolso' };

const ZONAS: Record<VistaPedido['zona'], string> = { peninsula: 'Península', baleares: 'Baleares', canarias: 'Canarias', ceuta: 'Ceuta', melilla: 'Melilla' };

export function Pedido({ numero }: { numero: string }) {
  const { cliente } = usarCompartido();
  const { datos: pedido, fallo, poner } = usarDatos<VistaPedido>(`api/pedidos/${numero}`);
  const [preguntando, preguntar] = useState(false);
  const accion = usarAccion();
  if (!pedido) return <Espera fallo={fallo} />;

  const propio = cliente?.rol === 'cliente';
  const sePaga = pedido.estado === 'pendiente_pago' || pedido.estado === 'pago_rechazado';
  const seCancela = sePaga || pedido.estado === 'preparando';
  const enPlazo = pedido.devolucionHasta !== null && new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Madrid' }).format(new Date()) <= pedido.devolucionHasta;

  const responder = async (si: boolean) => {
    if (si) await accion.hacer(async () => poner(await pedir<VistaPedido>('POST', `api/pedidos/${numero}/cancelacion`)));
    preguntar(false);
  };

  return (
    <>
      <p class="migas">{propio ? <a href="#/pedidos">Mis pedidos</a> : <a href="#/almacen">Almacén</a>}</p>
      <div class="titulo-estado">
        <Titulo>{`Pedido ${pedido.numero}`}</Titulo>
        <Estado de={pedido.estado} />
      </div>
      <p class="paso">Hecho el {fechaYHora(pedido.fecha)}</p>
      <Fallo de={accion.fallo} />

      <div class="dos-columnas">
        <div>
          <ul class="pedido-lineas">
            {pedido.lineas.map((l) => (
              <li key={l.linea}>
                <span>
                  <a href={`#/producto/${l.productoId}`}>{l.nombre}</a>
                  {l.talla !== TALLA_UNICA && `, talla ${l.talla}`}
                </span>
                <span>
                  {l.unidades} x {euros(l.precio)}
                </span>
                <span>{euros(l.importe)}</span>
              </li>
            ))}
          </ul>

          {pedido.devolucion && (
            <section>
              <h2>Devolución</h2>
              <p>
                Pedida el {fecha(pedido.devolucion.fecha)}. Motivo: {MOTIVOS[pedido.devolucion.motivo].toLowerCase()}.
              </p>
              {pedido.devolucion.comentario && <blockquote>{pedido.devolucion.comentario}</blockquote>}
              <ul>
                {pedido.devolucion.lineas.map(({ linea, unidades }) => (
                  <li key={linea}>
                    {unidades} x {queEs(pedido.lineas[linea - 1]!)}
                  </li>
                ))}
              </ul>
              {pedido.devolucion.foto && 'contenido' in pedido.devolucion.foto && <img class="foto" src={pedido.devolucion.foto.contenido} alt="Foto que acompaña a la devolución" />}
              <Reembolso de={pedido.devolucion.reembolso} />
            </section>
          )}

          <section>
            <h2>Historia</h2>
            <ol class="historia">
              {pedido.historia.map((h, i) => (
                <li key={i}>
                  <strong>{NOMBRE_ESTADO[h.estado]}</strong> <time dateTime={h.fecha}>{fechaYHora(h.fecha)}</time>
                </li>
              ))}
            </ol>
          </section>
        </div>

        <aside class="resumen" aria-label="Importes y entrega">
          <Cuentas de={pedido} cupon={pedido.cupon} zona={pedido.zona} />
          {propio && (
            <div class="acciones vertical">
              {sePaga && (
                <a class="boton ancho" href={`#/pago/${pedido.numero}`}>
                  Pagar
                </a>
              )}
              {pedido.estado === 'entregado' && !pedido.devolucion && enPlazo && (
                <a class="boton-claro ancho" href={`#/pedidos/${pedido.numero}/devolucion`}>
                  Devolver productos
                </a>
              )}
              {seCancela && (
                <button type="button" class="boton-claro ancho" onClick={() => preguntar(true)}>
                  Cancelar pedido
                </button>
              )}
            </div>
          )}
          {pedido.estado === 'entregado' && !pedido.devolucion && pedido.devolucionHasta && (
            <p class="nota">{enPlazo ? `Puedes devolverlo hasta el ${escribirDia(pedido.devolucionHasta)}.` : `El plazo para devolverlo acabó el ${escribirDia(pedido.devolucionHasta)}.`}</p>
          )}
          <h2>Entrega</h2>
          <address>
            {pedido.entrega.destinatario}
            <br />
            {pedido.entrega.direccion}
            <br />
            {pedido.entrega.codigoPostal} {pedido.entrega.ciudad}
            <br />
            {ZONAS[pedido.zona]}, envío {pedido.tipoEnvio}
          </address>
          {pedido.pagos.length > 0 && (
            <>
              <h2>Pagos</h2>
              <ul class="pagos">
                {pedido.pagos.map((pago, i) => (
                  <li key={i}>
                    {PAGOS[pago.estado]}: {euros(pago.importe)}
                    <br />
                    <small>
                      Tarjeta acabada en {pago.tarjeta}. {fecha(pago.fecha)}
                    </small>
                  </li>
                ))}
              </ul>
            </>
          )}
        </aside>
      </div>

      <Pregunta abierta={preguntando} titulo="¿Cancelar el pedido?" si="Sí, cancelar" ocupado={accion.ocupado} alResponder={responder}>
        <p>{pedido.estado === 'preparando' ? `Te devolvemos ${euros(pedido.total)} a la misma tarjeta.` : 'No se te ha cobrado nada.'} No se puede deshacer.</p>
      </Pregunta>
    </>
  );
}

const Reembolso = ({ de }: { de: VistaReembolso }) => (
  <dl class="cuentas">
    <div>
      <dt>Productos que devuelves</dt>
      <dd>{euros(de.productos)}</dd>
    </div>
    {de.descuento > 0 && (
      <div>
        <dt>Su parte del cupón</dt>
        <dd>{euros(-de.descuento)}</dd>
      </div>
    )}
    {de.envio > 0 && (
      <div>
        <dt>Envío</dt>
        <dd>{euros(de.envio)}</dd>
      </div>
    )}
    {de.recogida > 0 && (
      <div>
        <dt>Recogida</dt>
        <dd>{euros(-de.recogida)}</dd>
      </div>
    )}
    <div class="total">
      <dt>Reembolso</dt>
      <dd>{euros(de.total)}</dd>
    </div>
  </dl>
);

const leerFoto = (fichero: File): Promise<Foto> =>
  new Promise((bien, mal) => {
    const lector = new FileReader();
    lector.onload = () => bien({ nombre: fichero.name.slice(0, 100), contenido: String(lector.result) });
    lector.onerror = () => mal(new ErrorApi(0, 'FOTO', 'La foto no se ha podido leer.'));
    lector.readAsDataURL(fichero);
  });

export function Devolucion({ numero }: { numero: string }) {
  const { datos: pedido, fallo } = usarDatos<VistaPedido>(`api/pedidos/${numero}`);
  const [unidades, contar] = useState<Record<number, number>>({});
  const [motivo, elegir] = useState<MotivoDevolucion | null>(null);
  const [comentario, comentar] = useState('');
  const [precintoIntacto, prometer] = useState(false);
  const [foto, ponerFoto] = useState<Foto | null>(null);
  const [mal, senalar] = useState<Record<string, string>>({});
  const [calculo, calcular] = useState<VistaReembolso | null>(null);
  const accion = usarAccion();
  const formulario = useRef<HTMLFormElement>(null);

  const lineas = Object.entries(unidades).flatMap(([linea, n]) => (n > 0 ? [{ linea: Number(linea), unidades: n }] : []));
  const solicitud = { lineas, motivo, comentario, precintoIntacto, ...(foto && { foto }) };
  const loQueSePide = JSON.stringify({ lineas, motivo, precintoIntacto });

  useEffect(() => {
    let vigente = true;
    calcular(null);
    if (lineas.length > 0 && motivo) {
      pedir<VistaReembolso>('POST', `api/pedidos/${numero}/devolucion/calculo`, { lineas, motivo, precintoIntacto }).then(
        (leido) => vigente && calcular(leido),
        () => undefined,
      );
    }
    return () => void (vigente = false);
  }, [loQueSePide]);

  if (!pedido) return <Espera fallo={fallo} />;

  const enviar = async (suceso: SubmitEvent) => {
    suceso.preventDefault();
    const fallos = {
      ...(lineas.length === 0 && { lineas: 'Di cuántas unidades devuelves.' }),
      ...(!motivo && { motivo: 'Elige un motivo.' }),
      ...(motivo === 'defectuoso' && !foto && { foto: mal.foto ?? 'Añade una foto del defecto.' }),
    };
    senalar(fallos);
    if (Object.keys(fallos).length > 0) return enfocarFallo(formulario.current);
    if (await accion.hacer(() => pedir('POST', `api/pedidos/${numero}/devolucion`, solicitud))) ir(`/pedidos/${numero}`, { sinHistoria: true });
  };
  const errores: Record<string, string> = { ...mal, ...accion.fallo?.campos };

  return (
    <>
      <p class="migas">
        <a href={`#/pedidos/${numero}`}>Pedido {numero}</a>
      </p>
      <Titulo>Devolver productos</Titulo>
      <div class="dos-columnas">
        <form ref={formulario} noValidate onSubmit={enviar}>
          <fieldset data-mal={errores.lineas ? '' : undefined}>
            <legend>Qué devuelves</legend>
            {pedido.lineas.map((l) => (
              <label class="cuanto" key={l.linea}>
                <span>{queEs(l)}</span>
                <select value={String(unidades[l.linea] ?? 0)} aria-label={`Unidades de ${queEs(l)} que devuelves`} aria-invalid={errores.lineas ? 'true' : undefined} onChange={(suceso) => contar({ ...unidades, [l.linea]: Number(suceso.currentTarget.value) })}>
                  {Array.from({ length: Math.max(0, l.unidades) + 1 }, (_, n) => (
                    <option key={n} value={String(n)}>
                      {n === 0 ? 'Ninguna' : n}
                    </option>
                  ))}
                </select>
              </label>
            ))}
            {errores.lineas && <p class="error">{errores.lineas}</p>}
          </fieldset>
          <fieldset class="opciones" data-mal={errores.motivo ? '' : undefined}>
            <legend>Por qué</legend>
            {Object.entries(MOTIVOS).map(([valor, texto]) => (
              <label key={valor}>
                <input type="radio" name="motivo" value={valor} checked={motivo === valor} onChange={() => elegir(valor as MotivoDevolucion)} />
                <span>{texto}</span>
              </label>
            ))}
            {errores.motivo && <p class="error">{errores.motivo}</p>}
          </fieldset>
          <div class="campo">
            <label for="foto">Foto del producto{motivo === 'defectuoso' ? '' : ' (opcional)'}</label>
            <p class="ayuda" id="foto-ayuda">
              JPG o PNG, de 2 MB como mucho.
            </p>
            <input
              id="foto"
              type="file"
              accept="image/jpeg,image/png"
              aria-invalid={errores.foto ? 'true' : undefined}
              aria-describedby={errores.foto ? 'foto-ayuda foto-error' : 'foto-ayuda'}
              onChange={async (suceso) => {
                const fichero = suceso.currentTarget.files?.[0];
                const leida = fichero ? await leerFoto(fichero).catch(() => ({})) : null;
                const error = leida && validarFoto(leida);
                ponerFoto(error ? null : (leida as Foto | null));
                senalar(({ foto: _, ...otros }) => (error ? { ...otros, foto: error } : otros));
              }}
            />
            {errores.foto && (
              <p class="error" id="foto-error">
                {errores.foto}
              </p>
            )}
          </div>
          <div class="campo">
            <label for="comentario">Comentario (opcional)</label>
            <textarea id="comentario" rows={3} maxLength={300} value={comentario} aria-invalid={errores.comentario ? 'true' : undefined} onInput={(suceso) => comentar(suceso.currentTarget.value)} />
            {errores.comentario && <p class="error">{errores.comentario}</p>}
          </div>
          <label class="marca">
            <input type="checkbox" checked={precintoIntacto} onChange={(suceso) => prometer(suceso.currentTarget.checked)} />
            Si hay calcetines, camisetas térmicas o cremas solares, están sin abrir
          </label>
          {errores.precintoIntacto && <p class="error">{errores.precintoIntacto}</p>}
          <Fallo de={accion.fallo} />
          <button class="boton" disabled={accion.ocupado}>
            Pedir la devolución
          </button>
        </form>
        <aside class="resumen" aria-label="Reembolso" aria-live="polite">
          <h2>Lo que te devolvemos</h2>
          {calculo ? <Reembolso de={calculo} /> : <p>Elige qué devuelves y por qué, y verás aquí el importe.</p>}
          <p class="nota">Pagaste {euros(pedido.total)}.</p>
        </aside>
      </div>
    </>
  );
}
