import { crearCorreo, type CorreoRecibido } from '../correo/servicio.ts';
import { escuchar, variable } from './http.ts';
import { crearRegistro } from './registro.ts';

const registro = crearRegistro('correo');
let correos: CorreoRecibido[] = [];
const cajon = {
  leer: async () => correos,
  escribir: async (nuevos: CorreoRecibido[]) => {
    correos = nuevos;
  },
};
escuchar(Number(variable('PUERTO', '3002')), registro, crearCorreo({ cajon, registro, reloj: () => new Date() }));
