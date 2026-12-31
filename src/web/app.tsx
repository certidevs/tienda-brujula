import { render, type ComponentChildren } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { CATEGORIAS } from '../tienda/catalogo.ts';
import { VERSION } from '../version.ts';
import { recuperar, salir, usarAccion, usarCompartido, volverAEmpezar } from './estado.ts';
import icono from './icono.svg';
import { AYUDAS, Buzon, Practicar } from './paginas/ayuda.tsx';
import { Carrito, Pago, PagoHecho, Tramitar } from './paginas/carrito.tsx';
import { Catalogo, Inicio, Producto } from './paginas/catalogo.tsx';
import { Entrar, Registro } from './paginas/cuenta.tsx';
import { Devolucion, Pedido, Pedidos } from './paginas/pedidos.tsx';
import { Administracion, Almacen } from './paginas/tienda.tsx';
import { Aviso, Fallo, Pregunta, Titulo } from './piezas.tsx';
import { ir, usarDireccion, type Direccion } from './ruta.ts';

type Quien = 'todos' | 'cliente' | 'sesion' | 'tienda' | 'administracion';

/** Cada página, con quién puede verla. La última parte de la ruta llega como parámetro. */
const PAGINAS: [patron: RegExp, quien: Quien, pagina: (direccion: Direccion, parte: string) => ComponentChildren][] = [
  [/^\/$/, 'todos', () => <Inicio />],
  [/^\/catalogo$/, 'todos', (d) => <Catalogo {...d} />],
  [/^\/producto\/(\d+)$/, 'todos', (_, id) => <Producto key={id} id={id} />],
  [/^\/carrito$/, 'todos', () => <Carrito />],
  [/^\/entrar$/, 'todos', (d) => <Entrar {...d} />],
  [/^\/registro$/, 'todos', (d) => <Registro {...d} />],
  [/^\/tramitar$/, 'cliente', () => <Tramitar />],
  [/^\/pago\/(\d+)$/, 'cliente', (_, numero) => <Pago key={numero} numero={numero} />],
  [/^\/pago\/(\d+)\/hecho$/, 'cliente', (_, numero) => <PagoHecho numero={numero} />],
  [/^\/pedidos$/, 'cliente', () => <Pedidos />],
  [/^\/pedidos\/(\d+)$/, 'sesion', (_, numero) => <Pedido key={numero} numero={numero} />],
  [/^\/pedidos\/(\d+)\/devolucion$/, 'cliente', (_, numero) => <Devolucion key={numero} numero={numero} />],
  [/^\/almacen$/, 'tienda', (d) => <Almacen {...d} />],
  [/^\/administracion$/, 'administracion', (d) => <Administracion {...d} />],
  [/^\/ayuda\/(envios|devoluciones|cupones)$/, 'todos', (_, cual) => AYUDAS[cual as keyof typeof AYUDAS]()],
  [/^\/practicar$/, 'todos', () => <Practicar />],
  [/^\/buzon$/, 'todos', () => <Buzon />],
];

const PUEDEN: Record<Quien, string[]> = { todos: [], sesion: ['cliente', 'almacen', 'administracion'], cliente: ['cliente'], tienda: ['almacen', 'administracion'], administracion: ['administracion'] };

function Pagina({ direccion }: { direccion: Direccion }) {
  const { cliente } = usarCompartido();
  const { camino, consulta } = direccion;
  const elegida = PAGINAS.map(([patron, quien, pagina]) => ({ parte: patron.exec(camino), quien, pagina })).find(({ parte }) => parte);
  const faltaEntrar = elegida && elegida.quien !== 'todos' && !cliente;
  useEffect(() => {
    if (faltaEntrar) ir(`/entrar?volver=${encodeURIComponent(camino)}`, { sinHistoria: true });
  }, [faltaEntrar, camino]);

  if (!elegida) {
    return (
      <>
        <Titulo>Esta página no existe</Titulo>
        <p>
          <a href="#/">Ir al inicio</a>
        </p>
      </>
    );
  }
  if (faltaEntrar) return null;
  if (cliente && elegida.quien !== 'todos' && !PUEDEN[elegida.quien].includes(cliente.rol)) {
    return (
      <>
        <Titulo>Tu cuenta no puede ver esta página</Titulo>
        <p>
          Has entrado como {cliente.nombre}. <a href="#/practicar">Ver otras cuentas de prueba</a>
        </p>
      </>
    );
  }
  return elegida.pagina({ camino, consulta }, elegida.parte![1] ?? '');
}

const IconoCarrito = () => (
  <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
    <path d="M6 9V7a6 6 0 0 1 12 0v2M4 9h16l1 12H3z" />
  </svg>
);

const IconoCuenta = () => (
  <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
    <circle cx="12" cy="8" r="4" />
    <path d="M4 21c0-9 16-9 16 0" />
  </svg>
);

const IconoLupa = () => (
  <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round">
    <circle cx="10" cy="10" r="6" />
    <path d="m15 15 6 6" />
  </svg>
);

function Cabecera({ direccion }: { direccion: Direccion }) {
  const { cliente, carrito } = usarCompartido();
  const unidades = carrito?.lineas.reduce((suma, l) => suma + l.unidades, 0) ?? 0;
  const enCatalogo = direccion.camino === '/catalogo';
  const buscado = enCatalogo ? (direccion.consulta.get('busca') ?? '') : '';
  const cuenta = !cliente ? { ruta: '#/entrar', texto: 'Entrar' } : cliente.rol === 'cliente' ? { ruta: '#/pedidos', texto: 'Mis pedidos' } : cliente.rol === 'almacen' ? { ruta: '#/almacen', texto: 'Almacén' } : { ruta: '#/administracion', texto: 'Precios' };
  return (
    <header class="cabecera">
      <a class="saltar" href="#contenido" onClick={(suceso) => (suceso.preventDefault(), document.getElementById('contenido')?.focus())}>
        Ir al contenido
      </a>
      <div class="cabecera-fila">
        <a class="marca-tienda" href="#/">
          <img src={icono} alt="" width="36" height="36" />
          Brújula
        </a>
        <form
          class="buscador"
          role="search"
          onSubmit={(suceso) => {
            suceso.preventDefault();
            const busca = String(new FormData(suceso.currentTarget as HTMLFormElement).get('busca')).trim();
            ir(busca ? `/catalogo?busca=${encodeURIComponent(busca)}` : '/catalogo');
          }}
        >
          <input key={buscado} type="search" name="busca" defaultValue={buscado} aria-label="Buscar productos" placeholder="Buscar botas, mochilas..." autoComplete="off" />
          <button aria-label="Buscar">
            <IconoLupa />
          </button>
        </form>
        <nav class="accesos" aria-label="Tu cuenta">
          <a href={cuenta.ruta}>
            <IconoCuenta />
            <span>{cuenta.texto}</span>
          </a>
          <a href="#/carrito">
            <IconoCarrito />
            <span class="palabra">Carrito</span>
            {unidades !== 0 && (
              <b>
                {unidades}
                <span class="oculto">{unidades === 1 ? ' unidad' : ' unidades'}</span>
              </b>
            )}
          </a>
        </nav>
      </div>
      <nav class="secciones" aria-label="Categorías">
        <ul>
          {CATEGORIAS.map((categoria) => (
            <li key={categoria}>
              <a href={`#/catalogo?categoria=${encodeURIComponent(categoria)}`} aria-current={enCatalogo && direccion.consulta.get('categoria') === categoria ? 'page' : undefined}>
                {categoria}
              </a>
            </li>
          ))}
        </ul>
      </nav>
      {cliente && (
        <div class="sesion">
          <span>
            Has entrado como <strong>{cliente.nombre}</strong>
          </span>
          {cliente.rol === 'administracion' && <a href="#/almacen">Almacén</a>}
          <button type="button" class="enlace" onClick={() => salir().then(() => ir('/'))}>
            Salir
          </button>
        </div>
      )}
    </header>
  );
}

function Pie() {
  const [preguntando, preguntar] = useState(false);
  const accion = usarAccion();
  const responder = async (si: boolean) => {
    if (si && (await accion.hacer(volverAEmpezar))) ir('/');
    preguntar(false);
  };
  return (
    <footer class="pie">
      <div class="pie-columnas">
        <nav aria-label="Ayuda">
          <h2>Ayuda</h2>
          <ul>
            <li>
              <a href="#/ayuda/envios">Envíos</a>
            </li>
            <li>
              <a href="#/ayuda/devoluciones">Devoluciones</a>
            </li>
            <li>
              <a href="#/ayuda/cupones">Cupones</a>
            </li>
          </ul>
        </nav>
        <nav aria-label="Para practicar">
          <h2>Para practicar</h2>
          <ul>
            <li>
              <a href="#/practicar">Cuentas y tarjetas de prueba</a>
            </li>
            <li>
              <a href="#/buzon">Buzón de pruebas</a>
            </li>
            <li>
              <button type="button" class="enlace" onClick={() => preguntar(true)}>
                Volver a empezar
              </button>
            </li>
          </ul>
        </nav>
        <p>
          Brújula es una tienda inventada para aprender a probar software. No vende nada ni cobra a nadie.
          <br />
          {VERSION === 'limpia' ? 'Versión de referencia' : `Versión ${VERSION}`}
        </p>
      </div>
      <Fallo de={accion.fallo} />
      <Pregunta abierta={preguntando} titulo="¿Volver a empezar?" si="Sí, borrar todo" ocupado={accion.ocupado} alResponder={responder}>
        <p>Se borran los pedidos, las cuentas y los carritos, y la tienda queda como el primer día.</p>
      </Pregunta>
    </footer>
  );
}

function Tienda({ aviso }: { aviso: string | null }) {
  const direccion = usarDireccion();
  const contenido = useRef<HTMLElement>(null);
  const primera = useRef(true);
  const pagina = `${direccion.camino}?${direccion.consulta.get('pagina') ?? ''}`;
  // Al cambiar de página se vuelve arriba, y quien usa un lector de pantalla empieza por el contenido.
  useEffect(() => {
    if (primera.current) {
      primera.current = false;
      return;
    }
    scrollTo(0, 0);
    contenido.current?.focus({ preventScroll: true });
  }, [pagina]);
  return (
    <>
      <Cabecera direccion={direccion} />
      <main id="contenido" ref={contenido} tabIndex={-1}>
        {aviso && <Aviso tipo="nota">{aviso}</Aviso>}
        <Pagina direccion={direccion} />
      </main>
      <Pie />
    </>
  );
}

export async function abrirTienda(aviso: string | null = null): Promise<void> {
  await recuperar();
  render(<Tienda aviso={aviso} />, document.getElementById('tienda')!);
}
