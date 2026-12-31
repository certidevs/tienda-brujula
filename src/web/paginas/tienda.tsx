import { useState } from 'preact/hooks';
import type { VistaCatalogo, VistaPedido, VistaProducto } from '../../api/vistas.ts';
import { NOMBRE_ESTADO, type EstadoPedido } from '../../reglas/estados.ts';
import { TALLA_UNICA } from '../../tienda/tipos.ts';
import { pedir } from '../api.ts';
import { usarAccion, usarDatos } from '../estado.ts';
import { Aviso, Espera, Estado, Fallo, fechaYHora, Titulo } from '../piezas.tsx';
import { ir, type Direccion } from '../ruta.ts';
import { queEs } from './pedidos.tsx';

/** Lo que puede hacer el almacén con un pedido en cada estado. */
const TAREAS: Partial<Record<EstadoPedido, { texto: string; ruta: string; cuerpo?: unknown }[]>> = {
  preparando: [{ texto: 'Marcar como enviado', ruta: 'envio' }],
  en_camino: [{ texto: 'Marcar como entregado', ruta: 'entrega' }],
  devolucion_solicitada: [
    { texto: 'Aceptar devolución', ruta: 'devolucion/resolucion', cuerpo: { aceptada: true } },
    { texto: 'Rechazar devolución', ruta: 'devolucion/resolucion', cuerpo: { aceptada: false } },
  ],
};

function FilaPedido({ pedido, alCambiar }: { pedido: VistaPedido; alCambiar: (pedido: VistaPedido) => void }) {
  const accion = usarAccion();
  return (
    <li>
      <h2>
        <a href={`#/pedidos/${pedido.numero}`}>Pedido {pedido.numero}</a>
      </h2>
      <Estado de={pedido.estado} />
      <p>
        {pedido.lineas.map((l) => `${l.unidades} x ${queEs(l)}`).join(', ')}
        <br />
        <small>
          {pedido.entrega.destinatario}, {pedido.entrega.ciudad}. {fechaYHora(pedido.fecha)}
        </small>
      </p>
      <div class="acciones">
        {TAREAS[pedido.estado]?.map(({ texto, ruta, cuerpo }) => (
          <button key={texto} type="button" class="boton-claro" aria-label={`${texto}: pedido ${pedido.numero}`} disabled={accion.ocupado} onClick={() => accion.hacer(async () => alCambiar(await pedir<VistaPedido>('POST', `api/pedidos/${pedido.numero}/${ruta}`, cuerpo)))}>
            {texto}
          </button>
        ))}
      </div>
      <Fallo de={accion.fallo} />
    </li>
  );
}

export function Almacen({ consulta }: Direccion) {
  const estado = consulta.get('estado') ?? '';
  const { datos, fallo, poner } = usarDatos<{ pedidos: VistaPedido[] }>(`api/pedidos${estado && `?estado=${estado}`}`);
  return (
    <>
      <Titulo>Almacén</Titulo>
      <div class="filtros">
        <label>
          Estado
          <select value={estado} onChange={(suceso) => ir(suceso.currentTarget.value ? `/almacen?estado=${suceso.currentTarget.value}` : '/almacen')}>
            <option value="">Todos</option>
            {Object.entries(NOMBRE_ESTADO).map(([valor, texto]) => (
              <option key={valor} value={valor}>
                {texto}
              </option>
            ))}
          </select>
        </label>
      </div>
      {!datos && <Espera fallo={fallo} />}
      {datos?.pedidos.length === 0 && <p>No hay pedidos en ese estado.</p>}
      <ul class="pedidos">
        {datos?.pedidos.map((p) => (
          <FilaPedido key={p.numero} pedido={p} alCambiar={(nuevo) => poner({ pedidos: datos.pedidos.map((otro) => (otro.numero === nuevo.numero ? nuevo : otro)) })} />
        ))}
      </ul>
    </>
  );
}

function FilaProducto({ producto }: { producto: VistaProducto }) {
  const accion = usarAccion();
  const [guardado, avisar] = useState(false);
  const guardar = async (suceso: SubmitEvent) => {
    suceso.preventDefault();
    avisar(false);
    const campos = new FormData(suceso.currentTarget as HTMLFormElement);
    const cambio = {
      precio: Number(String(campos.get('precio')).replace(',', '.')),
      tallas: producto.tallas.map(({ talla }) => ({ talla, unidades: Number(campos.get(talla)) })),
    };
    avisar(await accion.hacer(() => pedir('PATCH', `api/productos/${producto.id}`, cambio)));
  };
  return (
    <li>
      <form noValidate onSubmit={guardar} aria-label={producto.nombre}>
        <h2>{producto.nombre}</h2>
        <label>
          Precio
          <input name="precio" inputMode="decimal" defaultValue={producto.precio.toFixed(2).replace('.', ',')} />
        </label>
        {producto.tallas.map((t) => (
          <label key={t.talla}>
            {t.talla === TALLA_UNICA ? 'Unidades' : t.talla}
            <input name={t.talla} inputMode="numeric" defaultValue={String(t.unidades)} />
          </label>
        ))}
        <button class="boton-claro" disabled={accion.ocupado}>
          Guardar
        </button>
      </form>
      {accion.fallo && <Aviso>{Object.values(accion.fallo.campos)[0] ?? accion.fallo.message}</Aviso>}
      {guardado && <Aviso tipo="bien">Guardado.</Aviso>}
    </li>
  );
}

export function Administracion({ consulta }: Direccion) {
  const pagina = Number(consulta.get('pagina') ?? 1);
  const { datos, fallo } = usarDatos<VistaCatalogo>(`api/productos?orden=nombre&pagina=${pagina}`);
  if (!datos) return <Espera fallo={fallo} />;
  return (
    <>
      <Titulo>Precios y existencias</Titulo>
      <p>Los pedidos ya hechos conservan el precio que tenían.</p>
      <ul class="existencias">
        {datos.productos.map((p) => (
          <FilaProducto key={p.id} producto={p} />
        ))}
      </ul>
      <nav class="paginas" aria-label="Páginas de productos">
        {Array.from({ length: datos.paginas }, (_, i) => (
          <a key={i} href={`#/administracion?pagina=${i + 1}`} aria-current={i + 1 === datos.pagina ? 'page' : undefined}>
            {i + 1}
          </a>
        ))}
      </nav>
    </>
  );
}
