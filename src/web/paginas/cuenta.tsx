import { useRef, useState } from 'preact/hooks';
import { validarCuenta, type Fallos } from '../../reglas/validacion.ts';
import { entrar, registrarse, usarAccion, usarCompartido } from '../estado.ts';
import { Campo, enfocarFallo, Fallo, Titulo } from '../piezas.tsx';
import { ir, type Direccion } from '../ruta.ts';

/** Se vuelve a la página que pedía entrar, si es de la tienda. */
const destino = (consulta: URLSearchParams, inicio: string): string => {
  const volver = consulta.get('volver') ?? '';
  return volver.startsWith('/') ? volver : inicio;
};

const conVolver = (ruta: string, consulta: URLSearchParams): string => (consulta.has('volver') ? `#${ruta}?volver=${encodeURIComponent(consulta.get('volver')!)}` : `#${ruta}`);

export function Entrar({ consulta }: Direccion) {
  const { cliente } = usarCompartido();
  const accion = usarAccion();
  const formulario = useRef<HTMLFormElement>(null);
  const [mal, senalar] = useState<Fallos>({});
  const enviar = async (suceso: SubmitEvent) => {
    suceso.preventDefault();
    const { correo = '', clave = '' } = Object.fromEntries(new FormData(formulario.current!)) as Record<string, string>;
    const fallos = { ...(!correo.trim() && { correo: 'Escribe tu correo.' }), ...(!clave && { clave: 'Escribe tu contraseña.' }) };
    senalar(fallos);
    if (Object.keys(fallos).length > 0) return enfocarFallo(formulario.current);
    await accion.hacer(async () => ir(destino(consulta, await entrar(correo, clave)), { sinHistoria: true }));
  };
  return (
    <div class="estrecho">
      <Titulo>Entrar</Titulo>
      {consulta.has('volver') && !cliente && <p>Entra en tu cuenta para continuar.</p>}
      <form ref={formulario} noValidate onSubmit={enviar}>
        <Campo nombre="correo" etiqueta="Correo" type="email" autoComplete="username" error={mal.correo} />
        <Campo nombre="clave" etiqueta="Contraseña" type="password" autoComplete="current-password" error={mal.clave} />
        <Fallo de={accion.fallo} />
        <button class="boton" disabled={accion.ocupado}>
          Entrar
        </button>
      </form>
      <p>
        ¿No tienes cuenta? <a href={conVolver('/registro', consulta)}>Crea una</a>. También puedes usar una de las <a href="#/practicar">cuentas de prueba</a>.
      </p>
    </div>
  );
}

export function Registro({ consulta }: Direccion) {
  const accion = usarAccion();
  const formulario = useRef<HTMLFormElement>(null);
  const [mal, senalar] = useState<Fallos>({});
  const enviar = async (suceso: SubmitEvent) => {
    suceso.preventDefault();
    const { nombre = '', correo = '', clave = '' } = Object.fromEntries(new FormData(formulario.current!)) as Record<string, string>;
    const fallos = validarCuenta({ nombre, correo, clave });
    senalar(fallos);
    if (Object.keys(fallos).length > 0) return enfocarFallo(formulario.current);
    if (await accion.hacer(() => registrarse({ nombre, correo, clave }))) ir(destino(consulta, '/pedidos'), { sinHistoria: true });
  };
  const errores = { ...mal, ...accion.fallo?.campos };
  return (
    <div class="estrecho">
      <Titulo>Crear cuenta</Titulo>
      <p>Puedes inventarte los datos. Los correos de la tienda no salen a ningún sitio: se leen en el buzón de pruebas.</p>
      <form ref={formulario} noValidate onSubmit={enviar}>
        <Campo nombre="nombre" etiqueta="Nombre" autoComplete="name" error={errores.nombre} />
        <Campo nombre="correo" etiqueta="Correo" type="email" autoComplete="email" error={errores.correo} />
        <Campo nombre="clave" etiqueta="Contraseña" ayuda="8 caracteres o más, con al menos una letra y un número. No uses una que ya tengas en otro sitio." type="password" autoComplete="new-password" error={errores.clave} />
        <Fallo de={accion.fallo} />
        <button class="boton" disabled={accion.ocupado}>
          Crear cuenta
        </button>
      </form>
      <p>
        ¿Ya tienes una? <a href={conVolver('/entrar', consulta)}>Entra</a>.
      </p>
    </div>
  );
}
