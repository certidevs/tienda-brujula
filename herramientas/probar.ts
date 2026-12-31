/**
 * Comprueba la tienda entera con una sola orden:
 *   npm test               todo, también con Docker
 *   npm run test:rapido    lo que no necesita Docker
 *
 * La versión limpia tiene que pasar todo. Las demás tienen que fallar solo en las pruebas de sus defectos,
 * y cada fallo tiene que enseñar lo que está anotado en pruebas/navegador/casos.ts.
 * La salida completa de cada paso queda en `informes`.
 */
import type { JSONReport, JSONReportSuite, JSONReportTest } from '@playwright/test/reporter';
import { spawn } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { totalmem } from 'node:os';
import { join, resolve } from 'node:path';
import { stripVTControlCharacters } from 'node:util';
import { VERSIONES } from '../defectos/versiones.ts';
import { CASOS } from '../pruebas/navegador/casos.ts';
import { carpetaDe, construir } from './construir.ts';

const RAIZ = resolve(import.meta.dirname, '..');
const INFORMES = join(RAIZ, 'informes');
const PREFIJO = process.env.PREFIJO ?? 'tienda-brujula-pruebas';
const conDocker = !process.argv.includes('--sin-docker');
const versiones = Object.keys(VERSIONES);

type Variables = Record<string, string>;
interface Salida {
  codigo: number | null;
  texto: string;
}

let interrumpido = false;
process.on('SIGINT', () => {
  interrumpido = true;
  console.log('Parando. Espera a que se borre lo que se ha creado.');
});

function ejecutar(orden: string, argumentos: string[], variables: Variables = {}): Promise<Salida> {
  return new Promise((listo) => {
    const proceso = spawn(orden, argumentos, { cwd: RAIZ, env: { ...process.env, ...variables }, stdio: ['ignore', 'pipe', 'pipe'] });
    let texto = '';
    proceso.stdout.on('data', (trozo) => (texto += trozo));
    proceso.stderr.on('data', (trozo) => (texto += trozo));
    proceso.on('error', (fallo) => listo({ codigo: null, texto: String(fallo) }));
    proceso.on('close', (codigo) => listo({ codigo, texto: stripVTControlCharacters(texto) }));
  });
}

/** Ejecuta y falla con el final de la salida si algo va mal. */
async function exigir(orden: string, argumentos: string[], variables: Variables = {}): Promise<string> {
  const { codigo, texto } = await ejecutar(orden, argumentos, variables);
  if (codigo !== 0) throw new Error(texto.trim().split('\n').slice(-25).join('\n'));
  return texto.trim();
}

const fallos: string[] = [];

async function paso(nombre: string, tarea: () => Promise<string>): Promise<boolean> {
  const inicio = Date.now();
  const contar = (resultado: string, detalle: string) => console.log(`${resultado}  ${nombre}: ${detalle} (${Math.round((Date.now() - inicio) / 1000)} s)`);
  if (interrumpido) return false;
  try {
    contar('bien ', await tarea());
    return true;
  } catch (fallo) {
    if (interrumpido) return false;
    fallos.push(nombre);
    contar('FALLA', fallo instanceof Error ? fallo.message : String(fallo));
    return false;
  }
}

const herramienta = (nombre: string) => join(RAIZ, 'node_modules/.bin', nombre);

async function tipos(): Promise<string> {
  await Promise.all([RAIZ, ...versiones.map(carpetaDe)].map((carpeta) => exigir(herramienta('tsc'), ['--noEmit', '-p', carpeta])));
  return `el código y las ${versiones.length} versiones`;
}

async function unitarias(nombre: string, variables: Variables = {}): Promise<string> {
  const { codigo, texto } = await ejecutar(herramienta('vitest'), ['run'], variables);
  writeFileSync(join(INFORMES, `${nombre}.log`), texto);
  const pasadas = /Tests\s+(\d+) passed \(\1\)/.exec(texto);
  if (codigo !== 0 || !pasadas) throw new Error(`mira informes/${nombre}.log\n${texto.split('\n').filter((linea) => /^\s*(×|FAIL|\S*Error:)/.test(linea)).slice(0, 20).join('\n')}`);
  return `${pasadas[1]} pruebas pasan`;
}

const pruebasDe = (suites: JSONReportSuite[]): { titulo: string; prueba: JSONReportTest }[] =>
  suites.flatMap((s) => [...s.specs.flatMap(({ title, tests }) => tests.map((prueba) => ({ titulo: title, prueba }))), ...pruebasDe(s.suites ?? [])]);

const normal = (texto = '') => texto.replaceAll('\u00a0', ' ');

/** Compara lo que ha pasado con lo que está anotado en los casos. Devuelve cada diferencia. */
function diferencias(informe: JSONReport, probadas: string[]): string[] {
  const pruebas = pruebasDe(informe.suites);
  const malas = informe.errors.map((e) => e.message ?? 'Error de Playwright');
  for (const { titulo, prueba } of pruebas) {
    if (CASOS.some(({ id }) => titulo.startsWith(`${id} `))) continue;
    if (prueba.status !== 'expected') malas.push(`${prueba.projectName}, ${titulo}: ${prueba.status === 'unexpected' ? 'falla' : prueba.status}`);
  }
  for (const version of probadas) {
    for (const { id } of VERSIONES[version]!) if (!CASOS.some((caso) => caso.id === id)) malas.push(`${version}, ${id}: el defecto no tiene ninguna prueba`);
    for (const caso of CASOS) {
      const donde = `${version}, ${caso.id}`;
      const prueba = pruebas.find(({ titulo, prueba }) => prueba.projectName === `${version}-escritorio` && titulo.startsWith(`${caso.id} `))?.prueba;
      if (!prueba) {
        malas.push(`${donde}: no se ha ejecutado`);
        continue;
      }
      const lleva = VERSIONES[version]!.some(({ id }) => id === caso.id);
      const leido = normal(prueba.annotations.find(({ type }) => type === 'leido')?.description);
      const anotado = lleva ? caso.observado[version] : caso.esperado;
      if (anotado === undefined) malas.push(`${donde}: falta anotar qué se observa`);
      else if (leido !== anotado) malas.push(`${donde}: se lee "${leido || 'nada, la prueba no llega al final'}" y está anotado "${anotado}"`);
      if (prueba.status !== (lleva ? 'unexpected' : 'expected')) malas.push(`${donde}: ${lleva ? 'pasa y la versión lleva el defecto' : 'falla y la versión no lleva el defecto'}`);
    }
  }
  return malas;
}

async function navegador(nombre: string, probadas: string[], variables: Variables = {}): Promise<string> {
  const fichero = join(INFORMES, `${nombre}.json`);
  const { texto } = await ejecutar(herramienta('playwright'), ['test'], { ...variables, INFORME: fichero, NOMBRE: nombre });
  writeFileSync(join(INFORMES, `${nombre}.log`), texto);
  let informe: JSONReport;
  try {
    informe = JSON.parse(readFileSync(fichero, 'utf8'));
  } catch {
    throw new Error(`Playwright no ha dejado informe\n${texto.trim().split('\n').slice(-15).join('\n')}`);
  }
  const malas = diferencias(informe, probadas);
  if (malas.length) throw new Error(`mira informes/${nombre}.log\n${malas.join('\n')}`);
  const defectos = probadas.map((version) => `${version} ${VERSIONES[version]!.length}`).join(', ');
  return `${informe.stats.expected} pruebas pasan y fallan justo las de los defectos (${defectos})`;
}

/** Las pruebas de la API otra vez, guardando en PostgreSQL. */
async function conPostgres(): Promise<string> {
  const nombre = `${PREFIJO}-base`;
  await exigir('docker', ['run', '-d', '--rm', '--name', nombre, '--memory', '512m', '-e', 'POSTGRES_PASSWORD=pruebas', '-p', '127.0.0.1::5432', '--tmpfs', '/var/lib/postgresql', '--health-cmd', 'pg_isready -h 127.0.0.1 -U postgres', '--health-interval', '1s', '--health-retries', '60', 'postgres:18-alpine', '-c', 'fsync=off', '-c', 'max_wal_size=64MB']);
  try {
    for (let salud = ''; salud !== 'healthy'; ) {
      salud = await exigir('docker', ['inspect', '-f', '{{.State.Health.Status}}', nombre]);
      if (salud === 'unhealthy' || interrumpido) throw new Error('PostgreSQL no arranca');
    }
    const puerto = (await exigir('docker', ['port', nombre, '5432'])).split(':').at(-1);
    return await unitarias('postgres', { BASE_DE_DATOS: `postgres://postgres:pruebas@127.0.0.1:${puerto}/postgres` });
  } finally {
    await ejecutar('docker', ['rm', '-f', '-v', nombre]);
  }
}

/** Construye las imágenes de una versión, la arranca desde cero, la prueba y borra todo lo que ha creado. */
async function enDocker(version: string): Promise<string> {
  const variables = { COMPOSE_PROJECT_NAME: `${PREFIJO}-${version.replace('.', '')}`, VERSION: version, PUERTO: '0', PUERTO_BASE: '0' };
  try {
    await exigir('docker', ['compose', 'build', '--quiet'], variables);
    await exigir('docker', ['compose', 'up', '-d', '--wait', '--wait-timeout', '120'], variables);
    const direccion = await exigir('docker', ['compose', 'port', 'web', '80'], variables);
    return await navegador(`docker-${version}`, [version], { VERSION: version, TIENDA: `http://${direccion}/` });
  } catch (fallo) {
    writeFileSync(join(INFORMES, `docker-${version}-servicios.log`), (await ejecutar('docker', ['compose', 'logs', '--no-color'], variables)).texto);
    throw fallo;
  } finally {
    await ejecutar('docker', ['compose', 'down', '-v', '--rmi', 'local'], variables);
  }
}

const inicio = Date.now();
if (conDocker && (await ejecutar('docker', ['info'])).codigo !== 0) {
  console.log('Docker no contesta. Arráncalo, o comprueba lo demás con: npm run test:rapido');
  process.exit(1);
}
rmSync(INFORMES, { recursive: true, force: true });
mkdirSync(INFORMES, { recursive: true });

const construidas = await paso('Construir', async () => {
  await Promise.all(versiones.map(construir));
  return versiones.join(', ');
});
if (construidas) {
  await Promise.all([paso('Tipos', tipos), paso('Reglas y API', () => unitarias('reglas-y-api')), paso('Navegador sin servidor', () => navegador('sin-servidor', versiones))]);
  if (conDocker) {
    const pendientes = [() => paso('API con PostgreSQL', conPostgres), ...versiones.map((version) => () => paso(`Docker ${version}`, () => enDocker(version)))];
    // Con poca memoria, de una en una.
    const aLaVez = totalmem() < 12 * 2 ** 30 ? 1 : 2;
    await Promise.all(
      Array.from({ length: aLaVez }, async () => {
        for (let siguiente = pendientes.shift(); siguiente && !interrumpido; siguiente = pendientes.shift()) await siguiente();
      }),
    );
  }
}

const tiempo = `${Math.round((Date.now() - inicio) / 1000)} s`;
if (interrumpido) console.log(`\nInterrumpido a los ${tiempo}.`);
else console.log(fallos.length ? `\nFalla: ${fallos.join(', ')}. Tiempo: ${tiempo}.` : `\nTodo bien${conDocker ? '' : ', sin probar Docker'}. Tiempo: ${tiempo}.`);
process.exitCode = fallos.length || interrumpido ? 1 : 0;
