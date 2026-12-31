import { useState } from 'preact/hooks';
import type { VistaCatalogo, VistaProducto } from '../../api/vistas.ts';
import { CATEGORIAS } from '../../tienda/catalogo.ts';
import { TALLA_UNICA } from '../../tienda/tipos.ts';
import { Dibujo } from '../dibujos.tsx';
import { anadir, usarAccion, usarDatos } from '../estado.ts';
import { Aviso, Espera, euros, Fallo, Titulo, Unidades } from '../piezas.tsx';
import relieve from '../relieve.svg';
import { ir, type Direccion } from '../ruta.ts';

const Ficha = ({ producto, titulo: Nombre }: { producto: VistaProducto; titulo: 'h2' | 'h3' }) => (
  <li class="ficha">
    <Dibujo producto={producto.id} />
    <Nombre>
      <a href={`#/producto/${producto.id}`}>{producto.nombre}</a>
    </Nombre>
    <p class="ficha-pie">
      <span class="precio">{euros(producto.precio)}</span>
      {!producto.disponible && <span class="agotado">Agotado</span>}
    </p>
  </li>
);

const PORTADA: Record<(typeof CATEGORIAS)[number], number> = { Calzado: 101, Ropa: 107, Mochilas: 116, Acampada: 122, Electrónica: 128, Accesorios: 135 };

export function Inicio() {
  const { datos, fallo } = usarDatos<VistaCatalogo>('api/productos?categoria=Mochilas');
  return (
    <>
      <section class="portada" style={{ '--relieve': `url("${relieve}")` }}>
        <div>
          <Titulo pestana="Material de montaña">Material de montaña para caminar, acampar y volver a casa</Titulo>
          <p>Botas, mochilas, tiendas y lo que cabe dentro. Llega en 2 o 3 días laborables.</p>
          <a class="boton" href="#/catalogo">
            Ver el catálogo
          </a>
        </div>
      </section>

      <section>
        <h2>Categorías</h2>
        <ul class="categorias">
          {CATEGORIAS.map((categoria) => (
            <li key={categoria}>
              <a href={`#/catalogo?categoria=${encodeURIComponent(categoria)}`}>
                <Dibujo producto={PORTADA[categoria]} />
                {categoria}
              </a>
            </li>
          ))}
        </ul>
      </section>

      <section>
        <h2>Mochilas para cada salida</h2>
        {datos ? (
          <ul class="fichas">
            {datos.productos.slice(0, 4).map((p) => (
              <Ficha key={p.id} producto={p} titulo="h3" />
            ))}
          </ul>
        ) : (
          <Espera fallo={fallo} />
        )}
      </section>

      <section class="datos">
        <div>
          <h2>Envío gratis desde 60 €</h2>
          <p>
            A la península y Baleares. Por debajo cuesta 4,95 €. <a href="#/ayuda/envios">Cómo enviamos</a>
          </p>
        </div>
        <div>
          <h2>30 días para devolver</h2>
          <p>
            Cuentan desde que recibes el pedido. <a href="#/ayuda/devoluciones">Cómo devolver</a>
          </p>
        </div>
        <div>
          <h2>10 % con BRUJULA10</h2>
          <p>
            Escribe el cupón en el carrito. <a href="#/ayuda/cupones">Todos los cupones</a>
          </p>
        </div>
      </section>
    </>
  );
}

const ORDENES = [
  ['relevancia', 'Orden del catálogo'],
  ['precio', 'Precio: de menor a mayor'],
  ['-precio', 'Precio: de mayor a menor'],
  ['nombre', 'Nombre: de la A a la Z'],
];

export function Catalogo({ consulta }: Direccion) {
  const { datos, fallo } = usarDatos<VistaCatalogo>(`api/productos?${consulta}`);
  const cambiar = (cambios: Record<string, string>) => {
    const nueva = new URLSearchParams(consulta);
    for (const [campo, valor] of Object.entries({ pagina: '', ...cambios })) valor ? nueva.set(campo, valor) : nueva.delete(campo);
    ir(`/catalogo?${nueva}`);
  };
  const busca = consulta.get('busca')?.trim() ?? '';
  const categoria = consulta.get('categoria');
  const pagina = Number(consulta.get('pagina') ?? 1);
  const titulo = busca ? `Resultados para "${busca}"` : (categoria ?? 'Catálogo');

  return (
    <>
      <Titulo>{titulo}</Titulo>
      <div class="filtros">
        <label>
          Categoría
          <select value={categoria ?? ''} onChange={(suceso) => cambiar({ categoria: suceso.currentTarget.value })}>
            <option value="">Todas</option>
            {CATEGORIAS.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </label>
        <label>
          Orden
          <select value={consulta.get('orden') ?? 'relevancia'} onChange={(suceso) => cambiar({ orden: suceso.currentTarget.value === 'relevancia' ? '' : suceso.currentTarget.value })}>
            {ORDENES.map(([valor, texto]) => (
              <option key={valor} value={valor}>
                {texto}
              </option>
            ))}
          </select>
        </label>
        <label class="marca">
          <input type="checkbox" checked={consulta.get('disponibles') === 'si'} onChange={(suceso) => cambiar({ disponibles: suceso.currentTarget.checked ? 'si' : '' })} />
          Solo lo que hay en el almacén
        </label>
      </div>
      {!datos && <Espera fallo={fallo} />}
      {datos && (
        <>
          <p class="cuantos" role="status">
            {datos.total === 0 ? 'No hay ningún producto' : datos.total === 1 ? '1 producto' : `${datos.total} productos`}
          </p>
          {datos.total === 0 && (
            <div class="vacio">
              <p>{busca ? 'Prueba con otra palabra o busca en todo el catálogo.' : 'Cambia los filtros para ver más productos.'}</p>
              <a class="boton-claro" href="#/catalogo">
                Ver todo el catálogo
              </a>
            </div>
          )}
          <ul class="fichas">
            {datos.productos.map((p) => (
              <Ficha key={p.id} producto={p} titulo="h2" />
            ))}
          </ul>
          {datos.paginas > 1 && (
            <nav class="paginas" aria-label="Páginas del catálogo">
              {pagina > 1 && (
                <button type="button" class="boton-claro" onClick={() => cambiar({ pagina: pagina > 2 ? String(pagina - 1) : '' })}>
                  Anterior
                </button>
              )}
              <span>
                Página {pagina} de {datos.paginas}
              </span>
              {pagina < datos.paginas && (
                <button type="button" class="boton-claro" onClick={() => cambiar({ pagina: String(pagina + 1) })}>
                  Siguiente
                </button>
              )}
            </nav>
          )}
        </>
      )}
    </>
  );
}

const POCAS = 5;

export function Producto({ id }: { id: string }) {
  const { datos: producto, fallo, releer } = usarDatos<VistaProducto>(`api/productos/${id}`);
  const [talla, elegir] = useState<string | null>(null);
  const [unidades, contar] = useState(1);
  const [falta, avisar] = useState<string | null>(null);
  const [puesto, confirmar] = useState<string | null>(null);
  const accion = usarAccion();
  if (!producto) return <Espera fallo={fallo} />;

  const unica = producto.tallas.length === 1 && producto.tallas[0]!.talla === TALLA_UNICA;
  const elegida = unica ? TALLA_UNICA : talla;
  const quedan = producto.tallas.find((t) => t.talla === elegida)?.unidades;

  const meter = async () => {
    confirmar(null);
    avisar(null);
    if (!elegida) {
      avisar('Elige una talla.');
      return;
    }
    if (await accion.hacer(() => anadir(producto.id, elegida, unidades))) confirmar(unidades === 1 ? '1 unidad en el carrito.' : `${unidades} unidades en el carrito.`);
    void releer();
  };

  return (
    <article class="producto">
      <Dibujo producto={producto.id} />
      <div>
        <p class="migas">
          <a href={`#/catalogo?categoria=${encodeURIComponent(producto.categoria)}`}>{producto.categoria}</a>
        </p>
        <Titulo>{producto.nombre}</Titulo>
        <p class="precio-grande">
          {euros(producto.precio)} <small>IVA incluido</small>
        </p>
        <p>{producto.descripcion}</p>
        {producto.precintado && <p class="nota">Va precintado por higiene. Si lo abres, no se puede devolver.</p>}
        {producto.disponible ? (
          <>
            {!unica && (
              <fieldset class="tallas" data-mal={falta ? '' : undefined}>
                <legend>Talla</legend>
                {producto.tallas.map((t) => (
                  <label key={t.talla} class={t.unidades === 0 ? 'sin' : ''}>
                    <input
                      type="radio"
                      name="talla"
                      value={t.talla}
                      disabled={t.unidades === 0}
                      checked={talla === t.talla}
                      onChange={() => {
                        elegir(t.talla);
                        avisar(null);
                      }}
                    />
                    <span>{t.talla}</span>
                  </label>
                ))}
              </fieldset>
            )}
            {quedan !== undefined && quedan <= POCAS && <p class="pocas">{quedan === 0 ? 'No quedan unidades' : quedan === 1 ? 'Queda 1 unidad' : `Quedan ${quedan} unidades`}</p>}
            <div class="comprar">
              <Unidades valor={unidades} etiqueta={producto.nombre} alCambiar={(n) => (contar(n), avisar(null))} alFallar={avisar} />
              <button type="button" class="boton" disabled={accion.ocupado} onClick={meter}>
                Añadir al carrito
              </button>
            </div>
          </>
        ) : (
          <p class="agotado grande">Agotado</p>
        )}
        {falta && <Aviso>{falta}</Aviso>}
        {accion.fallo && <Aviso>{Object.values(accion.fallo.campos)[0] ?? accion.fallo.message}</Aviso>}
        <Fallo de={fallo} />
        {puesto && (
          <Aviso tipo="bien">
            {puesto} <a href="#/carrito">Ver el carrito</a>
          </Aviso>
        )}
      </div>
    </article>
  );
}
