/** Contraseñas y sesiones con la criptografía que comparten Node y los navegadores. */
const VUELTAS = 60_000;

const enHexadecimal = (bytes: Uint8Array): string => Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
const deHexadecimal = (texto: string) => Uint8Array.from(texto.match(/../g) ?? [], (par) => Number.parseInt(par, 16));

export const alAzar = (bytes: number): string => enHexadecimal(crypto.getRandomValues(new Uint8Array(bytes)));

async function derivar(clave: string, sal: string): Promise<string> {
  const material = await crypto.subtle.importKey('raw', new TextEncoder().encode(clave), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: deHexadecimal(sal), iterations: VUELTAS }, material, 256);
  return enHexadecimal(new Uint8Array(bits));
}

export async function cifrarClave(clave: string, sal = alAzar(16)): Promise<string> {
  return `${sal}:${await derivar(clave, sal)}`;
}

export async function claveCorrecta(clave: string, cifrada: string): Promise<boolean> {
  const [sal = '', resultado = ''] = cifrada.split(':');
  const probada = await derivar(clave, sal);
  let distintos = probada.length ^ resultado.length;
  for (let i = 0; i < probada.length; i++) distintos |= probada.charCodeAt(i) ^ resultado.charCodeAt(i);
  return distintos === 0;
}
