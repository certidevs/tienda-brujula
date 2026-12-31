import { useEffect, useRef, useState } from 'preact/hooks';
import type { VistaCarrito, VistaPedido } from '../../api/vistas.ts';
import { admiteUrgente, codigoPostalValido, PLAZOS, zonaDe } from '../../reglas/envio.ts';
import { esTarjetaDePrueba, leerDireccion, leerTarjeta, validarDireccion, validarTarjeta, type Fallos } from '../../reglas/validacion.ts';
import { TALLA_UNICA } from '../../tienda/tipos.ts';
import { pedir } from '../api.ts';
import { Dibujo } from '../dibujos.tsx';
import { cambiarUnidades, ponerCupon, quitar, quitarCupon, releerCarrito, usarAccion, usarCompartido, usarDatos } from '../estado.ts';
import { Aviso, Campo, Cuentas, enfocarFallo, Espera, euros, Fallo, Titulo, Unidades } from '../piezas.tsx';
import { ir } from '../ruta.ts';

type LineaCarrito = VistaCarrito['lineas'][number];

function Linea({ linea }: { linea: LineaCarrito }) {
  const accion = usarAccion();
  const [falta, avisar] = useState<string | null>(null);
  const cual = linea.talla === TALLA_UNICA ? linea.nombre : `${linea.nombre}, talla ${linea.talla}`;
  const mensaje = falta ?? (accion.fallo && (Object.values(accion.fallo.campos)[0] ?? accion.fallo.message));
  return (
    <li class="linea">
      <Dibujo producto={linea.productoId} />
      <div class="linea-que">
        <h2>
          <a href={`#/producto/${linea.productoId}`}>{linea.nombre}</a>
        </h2>
        <p>
          {linea.talla !== TALLA_UNICA && <>Talla {linea.talla}. </>}
          {euros(linea.precio)} la unidad
        </p>
      </div>
      <Unidades
        valor={linea.unidades}
        etiqueta={cual}
        ocupado={accion.ocupado}
        alCambiar={(unidades) => {
          avisar(null);
          void accion.hacer(() => cambiarUnidades(linea.productoId, linea.talla, unidades));
        }}
        alFallar={avisar}
      />
      <p class="linea-importe">{euros(linea.importe)}</p>
      <button type="button" class="enlace" aria-label={`Quitar ${cual} del carrito`} disabled={accion.ocupado} onClick={() => accion.hacer(() => quitar(linea.productoId, linea.talla))}>
        Quitar
      </button>
      {mensaje && <Aviso>{mensaje}</Aviso>}
    </li>
  );
}

function Cupon({ carrito }: { carrito: VistaCarrito }) {
  const [codigo, escribir] = useState('');
  const accion = usarAccion();
  const id = 'codigo-cupon';
  const error = accion.fallo && (accion.fallo.campos.codigo ?? accion.fallo.message);
  if (carrito.cupon) {
    return (
      <div class="cupon">
        <p>
          Cupón <strong>{carrito.cupon}</strong>
        </p>
        <button type="button" class="enlace" disabled={accion.ocupado} onClick={() => accion.hacer(quitarCupon)}>
          Quitar cupón
        </button>
        {carrito.avisoCupon && <Aviso>{carrito.avisoCupon}</Aviso>}
      </div>
    );
  }
  return (
    <form
      class="cupon"
      noValidate
      onSubmit={async (suceso) => {
        suceso.preventDefault();
        if (await accion.hacer(() => ponerCupon(codigo))) escribir('');
      }}
    >
      <label for={id}>Cupón</label>
      <div>
        <input id={id} value={codigo} autoComplete="off" autoCapitalize="characters" spellcheck={false} aria-invalid={error ? 'true' : undefined} aria-describedby={error ? `${id}-error` : undefined} onInput={(suceso) => escribir(suceso.currentTarget.value)} />
        <button class="boton-claro" disabled={accion.ocupado}>
          Aplicar
        </button>
      </div>
      {error && (
        <p class="error" id={`${id}-error`} role="alert">
          {error}
        </p>
      )}
    </form>
  );
}

export function Carrito() {
  const { carrito } = usarCompartido();
  useEffect(() => void releerCarrito(), []);
  if (!carrito || carrito.lineas.length === 0) {
    return (
      <>
        <Titulo>Carrito</Titulo>
        <div class="vacio">
          <p>Tu carrito está vacío.</p>
          <a class="boton" href="#/catalogo">
            Ver el catálogo
          </a>
        </div>
      </>
    );
  }
  return (
    <>
      <Titulo>Carrito</Titulo>
      <div class="dos-columnas">
        <ul class="lineas">
          {carrito.lineas.map((linea) => (
            <Linea key={`${linea.productoId}-${linea.talla}`} linea={linea} />
          ))}
        </ul>
        <aside class="resumen" aria-label="Resumen del carrito">
          <Cupon carrito={carrito} />
          <Cuentas de={carrito} cupon={carrito.cupon} zona={carrito.zona} />
          <p class="nota">El envío es a la península. Si va a otro sitio, lo calculamos en el paso siguiente.</p>
          <a class="boton ancho solo-escritorio" href="#/tramitar">
            Tramitar pedido
          </a>
        </aside>
      </div>
      <div class="barra-compra">
        <p>
          Total <strong>{euros(carrito.total)}</strong>
        </p>
        <a class="boton" href="#/tramitar">
          Tramitar pedido
        </a>
      </div>
    </>
  );
}

export function Tramitar() {
  const { cliente, carrito } = usarCompartido();
  const [codigoPostal, cambiarCodigo] = useState('');
  const [urgente, elegirUrgente] = useState(false);
  const [mal, senalar] = useState<Fallos>({});
  const accion = usarAccion();
  const formulario = useRef<HTMLFormElement>(null);
  // Si la respuesta se pierde y se vuelve a pulsar, la misma clave evita crear dos pedidos.
  const clave = useRef(crypto.randomUUID?.() ?? `${Date.now()}-${Math.random()}`);

  const valido = codigoPostalValido(codigoPostal.trim());
  const zona = valido ? zonaDe(codigoPostal.trim()) : 'peninsula';
  const tipoEnvio = urgente && admiteUrgente(zona) ? 'urgente' : 'normal';
  const consulta = new URLSearchParams({ tipoEnvio, ...(valido && { codigoPostal: codigoPostal.trim() }) });
  const { datos: cuentas } = usarDatos<VistaCarrito>(carrito ? `api/carritos/${carrito.id}?${consulta}` : null);

  if (!carrito || carrito.lineas.length === 0) return <Carrito />;

  const enviar = async (suceso: SubmitEvent) => {
    suceso.preventDefault();
    const entrega = leerDireccion(Object.fromEntries(new FormData(formulario.current!)));
    const fallos = validarDireccion(entrega);
    senalar(fallos);
    if (Object.keys(fallos).length > 0) return enfocarFallo(formulario.current);
    await accion.hacer(async () => {
      const pedido = await pedir<VistaPedido>('POST', 'api/pedidos', { carritoId: carrito.id, entrega, tipoEnvio }, { 'Idempotency-Key': clave.current });
      ir(`/pago/${pedido.numero}`, { sinHistoria: true });
      await releerCarrito();
    });
  };
  const errores = { ...mal, ...accion.fallo?.campos };

  return (
    <>
      <Titulo>Entrega</Titulo>
      <p class="paso">Paso 1 de 2. Después pagas con una tarjeta de prueba.</p>
      <div class="dos-columnas">
        <form ref={formulario} noValidate onSubmit={enviar}>
          <Campo nombre="destinatario" etiqueta="Quién lo recibe" autoComplete="name" defaultValue={cliente?.nombre ?? ''} error={errores.destinatario} />
          <Campo nombre="direccion" etiqueta="Calle y número" autoComplete="street-address" error={errores.direccion} />
          <div class="campos-juntos">
            <Campo nombre="codigoPostal" etiqueta="Código postal" autoComplete="postal-code" inputMode="numeric" maxLength={5} error={errores.codigoPostal} onInput={(suceso) => cambiarCodigo(suceso.currentTarget.value)} />
            <Campo nombre="ciudad" etiqueta="Ciudad" autoComplete="address-level2" error={errores.ciudad} />
          </div>
          <fieldset class="opciones">
            <legend>Envío</legend>
            <label>
              <input type="radio" name="tipoEnvio" checked={tipoEnvio === 'normal'} onChange={() => elegirUrgente(false)} />
              <span>
                <strong>Normal</strong> {PLAZOS[zona]}
              </span>
            </label>
            <label class={admiteUrgente(zona) ? '' : 'sin'}>
              <input type="radio" name="tipoEnvio" checked={tipoEnvio === 'urgente'} disabled={!admiteUrgente(zona)} onChange={() => elegirUrgente(true)} />
              <span>
                <strong>Urgente</strong> {admiteUrgente(zona) ? 'En 24 horas laborables, por 8,95 €' : 'Solo llega a la península'}
              </span>
            </label>
            {errores.tipoEnvio && <p class="error">{errores.tipoEnvio}</p>}
          </fieldset>
          <Fallo de={accion.fallo} />
          <button class="boton" disabled={accion.ocupado}>
            Confirmar pedido
          </button>
        </form>
        <aside class="resumen" aria-label="Resumen del pedido">
          <ul class="resumen-lineas">
            {carrito.lineas.map((l) => (
              <li key={`${l.productoId}-${l.talla}`}>
                <span>
                  {l.unidades} x {l.nombre}
                  {l.talla !== TALLA_UNICA && `, talla ${l.talla}`}
                </span>
                <span>{euros(l.importe)}</span>
              </li>
            ))}
          </ul>
          <Cuentas de={cuentas ?? carrito} cupon={carrito.cupon} zona={cuentas?.zona ?? zona} />
        </aside>
      </div>
    </>
  );
}

const enGrupos = (numero: string) =>
  numero
    .replace(/\D/g, '')
    .slice(0, 16)
    .replace(/(\d{4})(?=\d)/g, '$1 ');

export function Pago({ numero }: { numero: string }) {
  const { datos: pedido, fallo } = usarDatos<VistaPedido>(`api/pedidos/${numero}`);
  const [mal, senalar] = useState<Fallos>({});
  const accion = usarAccion();
  const formulario = useRef<HTMLFormElement>(null);
  if (!pedido) return <Espera fallo={fallo} />;

  const pagar = async (suceso: SubmitEvent) => {
    suceso.preventDefault();
    const tarjeta = leerTarjeta(Object.fromEntries(new FormData(formulario.current!)));
    const fallos = validarTarjeta(tarjeta, new Date());
    senalar(fallos);
    // Un número que no es de prueba no sale del navegador.
    if (Object.keys(fallos).length > 0 || !esTarjetaDePrueba(tarjeta.numero)) return enfocarFallo(formulario.current);
    await accion.hacer(async () => {
      await pedir('POST', `api/pedidos/${numero}/pagos`, tarjeta);
      ir(`/pago/${numero}/hecho`, { sinHistoria: true });
    });
  };
  const errores = { ...mal, ...accion.fallo?.campos };

  return (
    <>
      <Titulo>Pago</Titulo>
      <p class="paso">
        Paso 2 de 2. Pedido {pedido.numero}, <strong>{euros(pedido.total)}</strong>.
      </p>
      <div class="dos-columnas">
        <form ref={formulario} noValidate onSubmit={pagar}>
          <Campo
            nombre="numero"
            etiqueta="Número de la tarjeta"
            inputMode="numeric"
            autoComplete="off"
            maxLength={19}
            error={errores.numero}
            onInput={(suceso) => {
              suceso.currentTarget.value = enGrupos(suceso.currentTarget.value);
            }}
          />
          <Campo nombre="titular" etiqueta="Nombre que aparece en la tarjeta" autoComplete="off" error={errores.titular} />
          <div class="campos-juntos">
            <Campo nombre="caducidad" etiqueta="Caducidad" ayuda="MM/AA" inputMode="numeric" autoComplete="off" maxLength={5} error={errores.caducidad} />
            <Campo nombre="cvc" etiqueta="Código de seguridad" ayuda="3 cifras" inputMode="numeric" autoComplete="off" maxLength={3} error={errores.cvc} />
          </div>
          <Fallo de={accion.fallo} />
          <button class="boton" disabled={accion.ocupado}>
            {accion.ocupado ? 'Esperando al banco' : `Pagar ${euros(pedido.total)}`}
          </button>
        </form>
        <aside class="resumen">
          <h2>Tarjeta para practicar</h2>
          <p>
            <code>9999 0000 0000 0001</code> siempre se acepta. Pon cualquier nombre, una caducidad que no haya pasado y tres cifras.
          </p>
          <p>
            Hay otras que se rechazan o tardan. Están en <a href="#/practicar">Cuentas y tarjetas de prueba</a>.
          </p>
          <p class="nota">No escribas nunca una tarjeta de verdad.</p>
        </aside>
      </div>
    </>
  );
}

export function PagoHecho({ numero }: { numero: string }) {
  const { cliente } = usarCompartido();
  return (
    <div class="hecho">
      <Titulo>Pago aceptado</Titulo>
      <p>
        Ya estamos preparando tu pedido {numero}. Te hemos escrito a {cliente?.correo}.
      </p>
      <div class="acciones">
        <a class="boton" href={`#/pedidos/${numero}`}>
          Ver el pedido
        </a>
        <a class="boton-claro" href="#/buzon">
          Abrir el buzón de pruebas
        </a>
      </div>
    </div>
  );
}
