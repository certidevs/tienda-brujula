/**
 * Construye una versión de la tienda en `salida/<versión>`:
 *   src        el código con los defectos de esa versión ya puestos
 *   servicios  la API, la pasarela y el correo, cada uno en un fichero para Node
 *   web        la interfaz que habla con la API del servidor
 *   navegador  la misma interfaz con la tienda entera dentro del navegador
 *
 *   node herramientas/construir.ts 1.0
 *   node herramientas/construir.ts todas
 */
import { build, type BuildOptions } from 'esbuild';
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { VERSIONES } from '../defectos/versiones.ts';

const RAIZ = resolve(import.meta.dirname, '..');

export const SALIDA = join(RAIZ, 'salida');

export const carpetaDe = (version: string): string => join(SALIDA, version);

/** Copia `src` y pone los defectos. Falla si algún cambio no encaja: así un defecto no desaparece sin que nadie se entere. */
export function prepararFuentes(version: string): string {
  const defectos = VERSIONES[version];
  if (!defectos) throw new Error(`No hay ninguna versión ${version}. Están: ${Object.keys(VERSIONES).join(', ')}.`);
  const carpeta = carpetaDe(version);
  rmSync(carpeta, { recursive: true, force: true });
  mkdirSync(carpeta, { recursive: true });
  cpSync(join(RAIZ, 'src'), join(carpeta, 'src'), { recursive: true });
  writeFileSync(join(carpeta, 'tsconfig.json'), JSON.stringify({ extends: '../../tsconfig.json', include: ['src'] }));

  for (const { id, cambios } of defectos) {
    for (const { fichero, busca, pon } of cambios) {
      const ruta = join(carpeta, 'src', fichero);
      const partes = readFileSync(ruta, 'utf8').split(busca);
      if (partes.length !== 2) throw new Error(`${id}: el texto que busca aparece ${partes.length - 1} veces en src/${fichero}, y tiene que aparecer una.\n\n${busca}`);
      writeFileSync(ruta, partes.join(pon));
    }
  }
  return carpeta;
}

export async function construir(version: string): Promise<void> {
  const carpeta = prepararFuentes(version);
  const src = (ruta: string) => join(carpeta, 'src', ruta);
  const comun: BuildOptions = { bundle: true, define: { __VERSION__: JSON.stringify(version) }, logLevel: 'warning', legalComments: 'none' };
  const pagina: BuildOptions = {
    ...comun,
    format: 'iife',
    target: ['chrome120', 'firefox121', 'safari17'],
    minify: true,
    sourcemap: false,
    loader: { '.woff2': 'file', '.svg': 'file' },
    assetNames: '[name]',
  };

  await Promise.all([
    build({
      ...comun,
      entryPoints: { api: src('servidor/api.ts'), pasarela: src('servidor/pasarela.ts'), correo: src('servidor/correo.ts') },
      outdir: join(carpeta, 'servicios'),
      outExtension: { '.js': '.mjs' },
      platform: 'node',
      format: 'esm',
      target: 'node24',
      loader: { '.sql': 'text' },
      external: ['pg-native'],
      // `pg` se carga con require, que no existe en los módulos de JavaScript.
      banner: { js: "import { createRequire } from 'node:module';\nconst require = createRequire(import.meta.url);" },
    }),
    build({ ...pagina, entryPoints: { tienda: src('web/principal.tsx') }, outdir: join(carpeta, 'web') }),
    build({ ...pagina, entryPoints: { tienda: src('navegador/principal.tsx'), trabajador: src('navegador/trabajador.ts') }, outdir: join(carpeta, 'navegador') }),
  ]);
  for (const destino of ['web', 'navegador']) {
    for (const fichero of ['index.html', 'icono.svg']) cpSync(src(`web/${fichero}`), join(carpeta, destino, fichero));
  }
}

if (import.meta.main) {
  const pedida = process.argv[2] ?? '1.0';
  const versiones = pedida === 'todas' ? Object.keys(VERSIONES) : [pedida];
  await Promise.all(versiones.map(construir));
  for (const version of versiones) console.log(`Versión ${version}: salida/${version}`);
}
