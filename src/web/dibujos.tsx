import type { ComponentChildren } from 'preact';

// Los colores de los productos salen de un mapa de montaña: bosque, senda, tierra, roca, agua y papel.
const VERDE = '#2c6b4c';
const VERDE_CLARO = '#5f9474';
const ROJO = '#b3261e';
const ROJO_OSCURO = '#8c1c16';
const TIERRA = '#b9803a';
const TIERRA_CLARA = '#d9ae72';
const ROCA = '#7c867f';
const ROCA_CLARA = '#b4bcb4';
const AGUA = '#2f6f8f';
const AGUA_CLARA = '#79a8bd';
const TINTA = '#23312a';
const NIEVE = '#fbfaf5';

const linea = (color: string, grosor = 2) => ({ fill: 'none', stroke: color, 'stroke-width': grosor, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }) as const;

const suela = (color = TINTA) => (
  <>
    <path d="M33 87h72c2 0 3 2 3 4 0 5-3 8-8 8H41c-5 0-8-3-8-8z" fill={color} />
    <path d="M42 99v4h8v-4m6 0v4h8v-4m6 0v4h8v-4m6 0v4h8v-4" fill={color} />
  </>
);

const bota = (cuerpo: string, detalle: string, forro: string) => (
  <g transform="translate(-9)">
    <path d="M40 22h32l2 32c8 8 25 8 30 20 2 5 2 9 2 13H34c-1-11 4-20 5-32z" fill={cuerpo} />
    <path d="M84 63c9 3 17 5 20 11 2 5 2 9 2 13H82c-2-9-2-17 2-24z" fill={detalle} />
    <path d="M35 74c-1 4-2 8-1 13h20c1-7-6-13-19-13z" fill={detalle} />
    <rect x="37" y="17" width="38" height="9" rx="4" fill={forro} />
    <path d="M59 33h14M59 42h14M60 51h15m-9 9 13 2" {...linea(NIEVE, 2.5)} />
    {suela()}
  </g>
);

const zapatilla = (cuerpo: string, detalle: string, piso: string) => (
  <>
    <path d="M22 56c7 1 13-3 17-10 5 7 14 9 23 6 9 13 24 13 36 18 7 3 10 8 10 15H20c-2-10-2-20 2-29z" fill={cuerpo} />
    <path d="M90 67c9 3 18 8 18 18H84c0-8 2-14 6-18z" fill={detalle} />
    <path d="M20 66c10 2 15 9 16 19H20c-1-6-1-13 0-19z" fill={detalle} />
    <path d="m58 57 9-6m-3 13 9-6m-1 12 9-6" {...linea(NIEVE, 2.5)} />
    <path d="M17 85h92c1 8-4 13-11 13H28c-7 0-12-5-11-13z" fill={piso} />
    <path d="M24 98v4h9v-4m7 0v4h9v-4m7 0v4h9v-4m7 0v4h9v-4m7 0v3h8v-4" fill={piso} />
  </>
);

const TORSO = 'M46 30 30 37c-4 2-5 4-6 8l-9 38 13 4 9-29v44h46V58l9 29 13-4-9-38c-1-4-2-6-6-8l-16-7z';

const abrigo = (cuerpo: string, sombra: string, dentro: ComponentChildren) => (
  <>
    <path d={TORSO} fill={cuerpo} />
    <path d="M37 58v44h5V52zm46 0v44h-5V52z" fill={sombra} />
    {dentro}
  </>
);

const capucha = (color: string, sombra: string) => (
  <>
    <path d="M44 33c-2-22 34-22 32 0-4 8-28 8-32 0z" fill={color} />
    <path d="M50 32c0-13 20-13 20 0-4 5-16 5-20 0z" fill={sombra} />
  </>
);

const mochila = (cuerpo: string, detalle: string, alto: number, extra?: ComponentChildren) => {
  const arriba = 100 - alto;
  return (
    <>
      <path d={`M52 ${arriba + 2}c0-10 16-10 16 0`} {...linea(TINTA, 4)} />
      <rect x="26" y={arriba + alto * 0.45} width="10" height={alto * 0.36} rx="4" fill={detalle} />
      <rect x="84" y={arriba + alto * 0.45} width="10" height={alto * 0.36} rx="4" fill={detalle} />
      <rect x="32" y={arriba + 6} width="56" height={alto - 6} rx="13" fill={cuerpo} />
      <path d={`M32 ${arriba + 18}c0-20 56-20 56 0v${alto * 0.13}H32z`} fill={detalle} />
      <rect x="39" y={100 - alto * 0.42} width="42" height={alto * 0.34} rx="6" fill={detalle} />
      <path d={`M39 ${100 - alto * 0.3}h42M48 ${arriba + 18 + alto * 0.13}v9m24-9v9`} {...linea(TINTA, 2)} />
      {extra}
    </>
  );
};

const botella = (cuerpo: string, tapon: string, dentro?: ComponentChildren) => (
  <>
    <rect x="50" y="13" width="20" height="14" rx="3" fill={tapon} />
    <path d="M48 27h24v5c0 4 9 6 9 16v47c0 6-4 9-9 9H48c-5 0-9-3-9-9V48c0-10 9-12 9-16z" fill={cuerpo} />
    {dentro}
  </>
);

const DIBUJOS: Record<number, () => ComponentChildren> = {
  101: () => bota(TIERRA, '#8f5f26', TINTA),
  102: () => bota(VERDE, ROCA, ROJO),
  103: () => zapatilla(AGUA, TINTA, ROCA_CLARA),
  104: () => zapatilla(VERDE_CLARO, VERDE, TINTA),
  105: () => (
    <>
      <path d="M12 79c14 2 20-6 34-5s22 8 38 6c12-1 22 0 25 5 2 8-4 12-12 12H26C16 97 11 90 12 79z" fill={TINTA} />
      <path d="M14 74c13 2 20-6 33-5s22 8 38 6c10-1 19 0 22 5-10 6-26 5-40 3s-20-5-30-1c-9 3-19 3-23-8z" fill={TIERRA_CLARA} />
      <path d="M22 75c-3-16-2-29 4-39m-3 21c10-4 18-3 26 2M66 78c4-15 14-22 26-20 4 5 5 13 3 19M49 72c0-14 9-24 21-27" {...linea(ROJO, 8)} />
      <path d="M25 37c8-3 17 0 22 6" {...linea(ROJO, 8)} />
      <circle cx="80" cy="61" r="4" fill={NIEVE} />
      <circle cx="37" cy="55" r="4" fill={NIEVE} />
    </>
  ),
  106: () => (
    <>
      <path d="M38 24h36l1 30c8 8 24 8 29 20 2 5 2 9 2 13H34c-1-11 3-20 4-32z" fill={AGUA} />
      <path d="M34 72h42c6 0 24-3 28 2 2 5 2 9 2 13H34c-1-5-1-10 0-15z" fill={TINTA} />
      <path d="M35 27c-5-7 1-14 7-12 3-6 11-6 14-1 4-4 11-3 13 2 7-1 11 6 7 11-9 5-33 5-41 0z" fill={NIEVE} />
      <path d="M41 42h32M41 56h34" {...linea(AGUA_CLARA, 4)} />
      {suela(ROCA)}
    </>
  ),
  107: () =>
    abrigo(
      ROJO,
      ROJO_OSCURO,
      <>
        {capucha(ROJO_OSCURO, TINTA)}
        <path d="M60 39v63" {...linea(NIEVE, 2.5)} />
        <path d="m46 74 6 12m22-12-6 12M43 50h9" {...linea(TINTA, 2.5)} />
      </>,
    ),
  108: () =>
    abrigo(
      TIERRA,
      '#96642a',
      <>
        {capucha('#96642a', TINTA)}
        <path d="M38 49h44M37 60h46M37 71h46M37 82h46M37 93h46M27 48l9 4m-12 8 9 4m-12 8 9 4m63-28-9 4m12 8-9 4m12 8-9 4" {...linea('#96642a', 2.5)} />
        <path d="M60 38v64" {...linea(TINTA, 2.5)} />
      </>,
    ),
  109: () =>
    abrigo(
      VERDE_CLARO,
      VERDE,
      <>
        <path d="M47 21h26l3 13c-8 6-24 6-32 0z" fill={VERDE} />
        <path d="M60 23v37" {...linea(NIEVE, 2.5)} />
        <rect x="66" y="48" width="13" height="13" rx="2" fill={VERDE} />
      </>,
    ),
  110: () => (
    <>
      <path d="M40 16h40l7 86H67l-7-52-7 52H33z" fill={ROCA} />
      <path d="M40 16h40l1 9H39z" fill={TINTA} />
      <path d="m37 57 16 2-3 19-15-2zm46 0-16 2 3 19 15-2z" fill={TINTA} opacity=".55" />
      <path d="M60 25v24M41 34l9 9m29-9-9 9" {...linea(NIEVE, 2)} />
    </>
  ),
  111: () =>
    abrigo(
      TINTA,
      '#111a16',
      <>
        <path d="M48 28c3 9 21 9 24 0" {...linea(ROJO, 4)} />
        <path d="M18 80l11 3m73-3-11 3M38 97h44" {...linea(ROJO, 3)} />
      </>,
    ),
  112: () => (
    <>
      <path d="M46 26 28 33 14 55l15 11 8-9v45h46V57l8 9 15-11-14-22-18-7z" fill={AGUA} />
      <path d="M46 26c2 13 26 13 28 0z" fill={NIEVE} />
      <path d="M46 26c2 13 26 13 28 0" {...linea(TINTA, 3)} />
      <path d="m44 84 11-17 7 9 5-6 9 14z" fill={NIEVE} opacity=".9" />
    </>
  ),
  113: () => (
    <>
      <path d="M43 101V62L31 52c-6-5 1-14 8-9l9 7V27c0-7 10-7 10 0v18-25c0-7 10-7 10 0v25-21c0-7 10-7 10 0v24-15c0-7 9-7 9 0v34c0 9-4 13-5 19v15z" fill={TINTA} />
      <rect x="40" y="86" width="45" height="18" rx="4" fill={ROJO} />
      <path d="M51 67h26M53 75h22" {...linea(ROCA, 3)} />
    </>
  ),
  114: () => (
    <>
      <circle cx="60" cy="23" r="11" fill={NIEVE} />
      <path d="M24 78c0-34 16-48 36-48s36 14 36 48z" fill={ROJO} />
      <path d="M45 38c-5 10-7 24-7 40m22-46v46m15-40c5 10 7 24 7 40" {...linea(ROJO_OSCURO, 3)} />
      <rect x="18" y="74" width="84" height="22" rx="8" fill={ROJO_OSCURO} />
      <path d="M32 79v12m14-12v12m14-12v12m14-12v12m14-12v12" {...linea(ROJO, 3)} />
    </>
  ),
  115: () => (
    <>
      <path d="M62 18h26v38c0 8-3 11-8 16L63 90c-10 9-26-3-17-14l16-20z" fill={ROCA} />
      <path d="M36 14h26v42c0 8-3 12-8 17L38 91c-10 9-27-4-17-15l15-21z" fill={VERDE} />
      <path d="M36 14h26v9H36z" fill={NIEVE} />
      <path d="M36 28h26" {...linea(ROJO, 4)} />
      <path d="M36 55c10-2 18 2 22 13l4-6V48c-9-3-18-2-26 7zM21 76c-10 11 7 24 17 15l5-6c-4-10-12-14-22-9z" fill="#1f5038" />
    </>
  ),
  116: () => mochila(VERDE, '#1f5038', 66),
  117: () => mochila(AGUA, '#1f4f68', 78),
  118: () => mochila(ROJO, ROJO_OSCURO, 90, <path d="M34 100h52" {...linea(TINTA, 6)} />),
  119: () => (
    <>
      <path d="M8 46c20 8 84 8 104 0v11c-20 9-84 9-104 0z" fill={TINTA} />
      <path d="M25 50h70c5 0 7 3 6 8l-5 24c-1 6-5 9-11 9H35c-6 0-10-3-11-9l-5-24c-1-5 1-8 6-8z" fill={TIERRA} />
      <path d="M33 70h54l-3 13c-1 3-3 4-5 4H41c-2 0-4-1-5-4z" fill="#96642a" />
      <path d="M31 59h58" {...linea(TINTA, 3)} />
      <path d="M81 59v8" {...linea(ROJO, 4)} />
    </>
  ),
  120: () => (
    <>
      <path d="M60 24c26 0 34 22 34 46 0 20-12 32-34 32S26 90 26 70c0-24 8-46 34-46z" fill={TIERRA_CLARA} />
      <path d="M33 84c12 9 42 9 54 0M38 38c-4 12-5 26-2 40" {...linea(TIERRA, 3)} />
      <path d="M60 100v7m0 0-6 5m6-5 6 5" {...linea(TINTA, 2.5)} />
      <path d="M22 16v8m16-14v6m44-6v6m16 0v8M12 32v7m96-7v7" {...linea(AGUA, 3)} />
    </>
  ),
  121: () => (
    <>
      <path d="M60 26 14 92h92z" fill={VERDE} />
      <path d="M60 26 38 92h44z" fill="#1f5038" />
      <path d="M60 44 47 92h26z" fill={TINTA} />
      <path d="m60 44 13 48 9 0z" fill={TIERRA_CLARA} />
      <path d="M60 26v-8M14 92 6 98m100-6 8 6M8 92h104" {...linea(TINTA, 3)} />
    </>
  ),
  122: () => (
    <>
      <path d="M8 92c2-40 22-58 52-58s50 18 52 58z" fill={ROJO} />
      <path d="M34 92c0-32 10-52 26-58 16 6 26 26 26 58z" fill={ROJO_OSCURO} />
      <path d="M46 92c0-20 5-34 14-40 9 6 14 20 14 40z" fill={TINTA} />
      <path d="M60 52c9 6 14 20 14 40h9c0-22-8-36-23-40z" fill={TIERRA_CLARA} />
      <path d="M5 92h110M8 92l-4 6m108-6 4 6" {...linea(TINTA, 3)} />
      <path d="M18 70h9m66 0h9" {...linea(NIEVE, 3)} />
    </>
  ),
  123: () => (
    <>
      <path d="M42 34c0-24 36-24 36 0 12 8 12 24 9 38l-7 30c-2 7-38 7-40 0l-7-30c-3-14-3-30 9-38z" fill={AGUA} />
      <path d="M49 36c0-14 22-14 22 0s-22 14-22 0z" fill={NIEVE} />
      <path d="M32 58c18 7 38 7 56 0M33 74c18 7 36 7 54 0M37 90c15 6 31 6 46 0" {...linea('#1f4f68', 2.5)} />
      <path d="M72 46c4 18 4 36 1 58" {...linea(TIERRA_CLARA, 3)} />
    </>
  ),
  124: () => (
    <>
      <path d="M32 52h78c4 0 4 38 0 38H32z" fill={TIERRA} />
      <path d="M50 52v38m18-38v38m18-38v38" {...linea('#96642a', 3)} />
      <circle cx="32" cy="71" r="20" fill={TIERRA_CLARA} />
      <path d="M32 71c0-4 6-4 6 1 0 8-13 8-13-2 0-13 20-13 20 1 0 8-5 13-13 13" {...linea('#96642a', 3)} />
      <path d="M60 50v42m36-42v42" {...linea(TINTA, 5)} />
    </>
  ),
  125: () => (
    <>
      <path d="M60 20c10 10 12 17 6 25h-12c-6-8-3-14 6-25z" fill={TIERRA_CLARA} />
      <path d="M44 32c6 5 8 9 5 14h-9c-3-5-1-9 4-14zm32 0c6 5 8 9 5 14h-9c-3-5-1-9 4-14z" fill={ROJO} />
      <path d="M26 49h68M36 49l8 12h32l8-12" {...linea(TINTA, 5)} />
      <rect x="52" y="58" width="16" height="12" fill={ROCA} />
      <path d="M68 65h20" {...linea(ROCA, 4)} />
      <rect x="86" y="60" width="8" height="10" rx="2" fill={ROJO} />
      <path d="M32 82c0-8 8-12 28-12s28 4 28 12v14c0 5-4 8-10 8H42c-6 0-10-3-10-8z" fill={VERDE} />
      <path d="M32 86h56" {...linea(NIEVE, 4)} />
    </>
  ),
  126: () => (
    <>
      <rect x="18" y="66" width="62" height="34" rx="6" fill={ROCA} />
      <path d="M80 76h30" {...linea(TINTA, 6)} />
      <rect x="14" y="62" width="70" height="8" rx="4" fill={ROCA_CLARA} />
      <rect x="28" y="36" width="44" height="26" rx="5" fill={ROCA_CLARA} />
      <path d="M28 44H12m60 0h16" {...linea(TINTA, 5)} />
      <path d="M24 34h52c0-9-52-9-52 0z" fill={ROCA} />
      <circle cx="50" cy="24" r="4" fill={ROJO} />
      <path d="M26 80h30" {...linea(NIEVE, 3)} />
    </>
  ),
  127: () => (
    <>
      <path d="M22 62c-6-46 82-46 76 0" {...linea(ROJO, 11)} />
      <path d="M30 40c14-16 46-16 60 0" {...linea(ROJO_OSCURO, 3)} />
      <rect x="32" y="52" width="56" height="38" rx="12" fill={TINTA} />
      <circle cx="52" cy="71" r="13" fill={TIERRA_CLARA} />
      <circle cx="52" cy="71" r="7" fill={NIEVE} />
      <circle cx="76" cy="71" r="5" fill={ROJO} />
      <path d="M52 96v10M36 92l-6 8m38-8 6 8" {...linea(TIERRA_CLARA, 4)} />
    </>
  ),
  128: () => (
    <>
      <path d="M44 8h32l4 28H40zm0 104h32l4-28H40z" fill={VERDE} />
      <circle cx="60" cy="60" r="33" fill={TINTA} />
      <circle cx="60" cy="60" r="26" fill={NIEVE} />
      <path d="m40 70 12-18 8 11 6-8 14 15c-8 14-32 14-40 0z" fill={VERDE_CLARO} />
      <path d="m44 72 12-8 8 4 12-12" {...linea(ROJO, 3)} />
      <rect x="92" y="55" width="7" height="10" rx="3" fill={ROCA} />
    </>
  ),
  129: () => (
    <>
      <path d="m22 20 76-6v52l-76 4z" fill={TINTA} />
      <path d="m27 25 31-3v19l-31 2zm36-3 30-2v19l-30 2zM27 48l31-2v18l-31 2zm36-2 30-2v18l-30 2z" fill={AGUA} />
      <path d="m27 34 31-2m5 0 30-2M27 57l31-2m5 0 30-2M42 24v19m36-22v19M42 47v18m36-21v18" {...linea(AGUA_CLARA, 1.5)} />
      <rect x="30" y="76" width="60" height="26" rx="6" fill={ROJO} />
      <path d="M40 89h4m6 0h4m6 0h4" {...linea(NIEVE, 5)} />
      <rect x="76" y="84" width="8" height="10" rx="2" fill={TINTA} />
    </>
  ),
  130: () => (
    <>
      <rect x="34" y="28" width="52" height="76" rx="12" fill={ROJO} />
      <rect x="42" y="38" width="36" height="32" rx="4" fill={TINTA} />
      <path d="M60 64V48m-7 7 7-8 7 8" {...linea(NIEVE, 4)} />
      <circle cx="50" cy="86" r="6" fill={NIEVE} />
      <circle cx="70" cy="86" r="6" fill={TINTA} />
      <path d="M46 19c8-6 20-6 28 0M38 11c13-9 31-9 44 0" {...linea(ROCA, 3.5)} />
    </>
  ),
  131: () => (
    <>
      <path d="M38 34 24 106m58-72 14 72" {...linea(ROCA, 5)} />
      <path d="m34 56-3 14m55-14 3 14" {...linea(ROJO, 7)} />
      <path d="M42 12 38 36m36-24 8 24" {...linea(TIERRA, 10)} />
      <path d="M42 12c-14 2-16 18-6 22M74 12c14 0 20 14 10 22" {...linea(TINTA, 2.5)} />
      <path d="M17 95l16 3m54 0 16-3" {...linea(TINTA, 4)} />
    </>
  ),
  132: () =>
    botella(
      ROCA_CLARA,
      TINTA,
      <>
        <path d="M39 60h42v22H39z" fill={VERDE} />
        <path d="m46 78 9-12 6 7 4-4 8 9z" fill={NIEVE} />
        <path d="M70 18c14-4 20 8 12 17" {...linea(ROJO, 4)} />
      </>,
    ),
  133: () =>
    botella(
      VERDE,
      ROCA,
      <>
        <path d="M39 84h42v11c0 6-4 9-9 9H48c-5 0-9-3-9-9z" fill="#1f5038" />
        <path d="M52 27h16" {...linea(TINTA, 4)} />
        <path d="M48 48v28" {...linea(VERDE_CLARO, 4)} />
        <path d="M60 58v14m-6-10 12 6m0-6-12 6" {...linea(NIEVE, 2.5)} />
      </>,
    ),
  134: () => (
    <>
      <path d="M46 34v-8c0-3 2-5 5-5h18c3 0 5 2 5 5v8" {...linea(TINTA, 5)} />
      <rect x="18" y="33" width="84" height="66" rx="10" fill={VERDE} />
      <path d="M18 52h84" {...linea('#1f5038', 4)} />
      <circle cx="60" cy="67" r="20" fill={NIEVE} />
      <path d="M60 56v22M49 67h22" {...linea(VERDE, 7)} />
    </>
  ),
  135: () => (
    <>
      <path d="m16 30 22-9 22 9 22-9 22 9v66l-22-9-22 9-22-9-22 9z" fill={TIERRA_CLARA} />
      <path d="m38 21 22 9v66l-22-9zm44 0 22 9v66l-22-9z" fill={NIEVE} />
      <path d="M22 60c10-14 24-12 30-2s18 8 24-2 18-10 24 0M24 72c8-12 20-8 26 0s20 6 26-3 16-6 22 2M44 44c6-6 16-2 14 5s-20 4-14-5zm34-6c6-5 14 0 11 6s-17 2-11-6z" {...linea(VERDE_CLARO, 1.8)} />
      <path d="m24 86 14-12 16 5 14-20 16 3 14-24" {...linea(ROJO, 3)} stroke-dasharray="6 5" />
    </>
  ),
  136: () => (
    <>
      <path d="M36 14h48l-6 74H42z" fill={TIERRA_CLARA} />
      <path d="M34 10h52v9H34z" fill={TIERRA} />
      <rect x="44" y="88" width="32" height="18" rx="4" fill={TINTA} />
      <circle cx="60" cy="46" r="10" fill={ROJO} />
      <path d="M60 29v-3m0 40v-3M43 46h-3m40 0h-3M48 34l-2-2m28 28-2-2M48 58l-2 2m28-28-2 2" {...linea(ROJO, 3)} />
      <path d="M50 76h20" {...linea(TIERRA, 4)} />
    </>
  ),
};

/** El dibujo de cada producto. Es un adorno: el nombre siempre está escrito al lado. */
export const Dibujo = ({ producto, clase = '' }: { producto: number; clase?: string }) => (
  <svg class={`dibujo ${clase}`} viewBox="0 0 120 120" aria-hidden="true" focusable="false">
    {DIBUJOS[producto]?.()}
  </svg>
);
