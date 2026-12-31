import { crearApi } from '../api/api.ts';
import type { Modulo } from '../api/rutas.ts';
import { buzonRemoto, pasarelaRemota } from '../tienda/externos.ts';
import { datosIniciales } from '../tienda/datos-iniciales.ts';
import { VERSION } from '../version.ts';
import { almacenPostgres } from './almacen-postgres.ts';
import esquema from './esquema.sql';
import { escuchar, variable } from './http.ts';
import { crearRegistro } from './registro.ts';

const registro = crearRegistro('api');
const almacen = almacenPostgres({ url: variable('BASE_DE_DATOS'), esquema, conexiones: Number(variable('CONEXIONES', '10')), datosIniciales: () => datosIniciales(new Date()) });
await almacen.preparar();

const modulos = variable('MODULOS', '');
const api = crearApi(
  {
    almacen,
    pasarela: pasarelaRemota({ url: variable('PASARELA_URL'), clave: variable('PASARELA_CLAVE'), esperaMs: Number(variable('PASARELA_ESPERA_MS', '5000')), registro, llamar: fetch }),
    buzon: buzonRemoto({ url: variable('CORREO_URL'), llamar: fetch }),
    registro,
    reloj: () => new Date(),
  },
  { version: VERSION, conReinicio: variable('PERMITIR_REINICIO', 'no') === 'si', ...(modulos && { modulos: modulos.split(',') as Modulo[] }) },
);
escuchar(Number(variable('PUERTO', '3000')), registro, api, almacen.cerrar);
