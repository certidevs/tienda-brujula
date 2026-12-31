import { defineConfig, devices } from '@playwright/test';
import { VERSIONES } from './defectos/versiones.ts';
import type { Opciones } from './pruebas/navegador/tienda.ts';

// Con TIENDA se prueba una tienda ya arrancada, como la de Docker: TIENDA=http://localhost:8080/ VERSION=1.0
const { TIENDA, VERSION = '1.0', PUERTO_PRUEBAS = '48155', INFORME, NOMBRE = 'navegador' } = process.env;
// Chromium si no se dice otro: NAVEGADOR=firefox o NAVEGADOR=webkit
const navegador = (process.env.NAVEGADOR ?? 'chromium') as 'chromium' | 'firefox' | 'webkit';
const versiones = TIENDA ? [VERSION] : Object.keys(VERSIONES);
const direccion = (version: string) => TIENDA ?? `http://localhost:${PUERTO_PRUEBAS}/${version}/`;

// Los defectos se prueban en una pantalla, y lo que depende del navegador, solo sin servidor.
const soloEnEscritorio = ['defectos.spec.ts', 'sin-red.spec.ts'];
// Solo se promete que es accesible la versión sin defectos.
const accesible = (version: string) => (version === 'limpia' ? [] : ['accesible.spec.ts']);

export default defineConfig<Opciones>({
  testDir: 'pruebas/navegador',
  outputDir: `informes/${NOMBRE}`,
  forbidOnly: true,
  fullyParallel: true,
  // Con Docker los datos son de todas las pruebas, así que van de una en una.
  workers: TIENDA ? 1 : 4,
  timeout: 30_000,
  expect: { timeout: 7_000 },
  reporter: INFORME ? [['json', { outputFile: INFORME }]] : [['list']],
  use: { locale: 'es-ES', timezoneId: 'Europe/Madrid', trace: 'retain-on-failure', browserName: navegador, conServidor: Boolean(TIENDA) },
  projects: versiones.flatMap((version) => [
    {
      name: `${version}-escritorio`,
      use: { ...devices['Desktop Chrome'], version, tienda: direccion(version), pantalla: 'escritorio' as const },
      testIgnore: [...accesible(version), ...(TIENDA ? ['sin-red.spec.ts'] : [])],
    },
    {
      name: `${version}-movil`,
      use: { ...devices['Pixel 7'], viewport: { width: 390, height: 844 }, isMobile: navegador !== 'firefox', version, tienda: direccion(version), pantalla: 'movil' as const },
      testIgnore: [...accesible(version), ...soloEnEscritorio],
    },
  ]),
  ...(!TIENDA && {
    webServer: { command: `node herramientas/navegador.ts ${versiones.join(' ')}`, env: { PUERTO: PUERTO_PRUEBAS }, url: `http://localhost:${PUERTO_PRUEBAS}/`, reuseExistingServer: false },
  }),
});
