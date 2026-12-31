import type { Defecto } from './defecto.ts';
import D01 from './D01.ts';
import D02 from './D02.ts';
import D03 from './D03.ts';
import D04 from './D04.ts';
import D04B from './D04B.ts';
import D05 from './D05.ts';
import D06 from './D06.ts';
import D07 from './D07.ts';
import D08 from './D08.ts';
import D09 from './D09.ts';
import D10 from './D10.ts';
import D11 from './D11.ts';
import D12 from './D12.ts';

/** Qué defectos lleva cada versión. El código de `src` no tiene ninguno: se añaden al construir. */
export const VERSIONES: Record<string, Defecto[]> = {
  limpia: [],
  '1.0': [D01, D02, D03, D04, D05, D06, D07, D08, D09, D10, D11],
  '1.1': [D01, D02, D04B, D05, D06, D07, D08, D09, D10, D11, D12],
};
