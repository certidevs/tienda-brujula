import type { Defecto } from './defecto.ts';

export default {
  id: 'D06',
  cambios: [{ fichero: 'web/estilos.css', busca: '  .barra-compra {\n    padding-block: 0.375rem;\n', pon: '  .barra-compra {\n    inset-block: 100vh auto;\n    padding-block: 0.375rem;\n' }],
} satisfies Defecto;
