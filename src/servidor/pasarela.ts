import { crearBanco } from '../pasarela/banco.ts';
import { crearPasarela } from '../pasarela/servicio.ts';
import { escuchar, variable } from './http.ts';
import { crearRegistro } from './registro.ts';

const registro = crearRegistro('pasarela');
escuchar(Number(variable('PUERTO', '3001')), registro, crearPasarela({ banco: crearBanco(), clave: variable('PASARELA_CLAVE'), registro }));
