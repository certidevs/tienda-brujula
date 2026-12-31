import { join } from 'node:path';
import { defineConfig } from 'vitest/config';

// Con VERSION se prueba el código de esa versión, ya construida, en lugar del de src.
// Con BASE_DE_DATOS, las pruebas de la API guardan en PostgreSQL y se añaden las que solo tienen sentido ahí.
const { VERSION, BASE_DE_DATOS } = process.env;
const fuentes = VERSION ? join(import.meta.dirname, 'salida', VERSION, 'src') : join(import.meta.dirname, 'src');

export default defineConfig({
  resolve: { alias: { '@tienda': fuentes } },
  test: {
    include: BASE_DE_DATOS ? ['pruebas/{api,postgres}/**/*.test.ts'] : ['pruebas/{reglas,api}/**/*.test.ts'],
    // Contra una base de datos en un contenedor, cada paso depende de lo ocupado que esté el ordenador.
    ...(BASE_DE_DATOS && { testTimeout: 30_000, hookTimeout: 30_000 }),
    env: { TZ: 'America/Bogota' },
  },
});
