import { expect, test as base, type Page } from '@playwright/test';
import { mkdirSync } from 'node:fs';

export interface Opciones {
  tienda: string;
  version: string;
  pantalla: 'escritorio' | 'movil';
  conServidor: boolean;
}

export const CLAVE = 'brujula123';
export const ACEPTADA = '9999 0000 0000 0001';
export const SIN_SALDO = '9999 0000 0000 0002';
export const AVERIADO = '9999 0000 0000 0005';

/** Lo que hace una persona en la tienda, con los nombres que ve en la pantalla. */
export class Tienda {
  readonly page: Page;
  readonly direccion: string;
  readonly carpeta: string | null;
  fotos = 0;

  constructor(page: Page, direccion: string, carpeta: string | null) {
    this.page = page;
    this.direccion = direccion;
    this.carpeta = carpeta;
  }

  /** Guarda una captura si se han pedido con CAPTURAS. */
  async foto(nombre: string): Promise<void> {
    if (!this.carpeta) return;
    mkdirSync(this.carpeta, { recursive: true });
    await this.page.screenshot({ path: `${this.carpeta}/${String(++this.fotos).padStart(2, '0')}-${nombre}.png`, fullPage: true });
  }

  /** Abre una página como quien escribe la dirección en una pestaña nueva. */
  async ir(ruta = '/'): Promise<void> {
    await this.page.goto('about:blank');
    await this.page.goto(`${this.direccion}#${ruta}`);
    await expect(this.page.getByRole('heading', { level: 1 })).toBeVisible();
  }

  titulo(texto: string | RegExp) {
    return this.page.getByRole('heading', { level: 1, name: texto });
  }

  async anadir(producto: number, { talla, unidades = 1 }: { talla?: string; unidades?: number } = {}): Promise<void> {
    await this.ir(`/producto/${producto}`);
    if (talla) await this.page.getByRole('radio', { name: talla, exact: true }).check({ force: true });
    if (unidades !== 1) {
      await this.page.getByRole('spinbutton').fill(String(unidades));
      await this.page.getByRole('spinbutton').press('Tab');
    }
    await this.page.getByRole('button', { name: 'Añadir al carrito' }).click();
    await expect(this.page.getByText(unidades === 1 ? '1 unidad en el carrito.' : `${unidades} unidades en el carrito.`)).toBeVisible();
  }

  async ponerCupon(codigo: string): Promise<void> {
    await this.page.getByLabel('Cupón').fill(codigo);
    await this.page.getByRole('button', { name: 'Aplicar' }).click();
  }

  async entrar(quien: string, clave = CLAVE): Promise<void> {
    await this.ir('/entrar');
    await this.rellenarEntrada(quien, clave);
  }

  async rellenarEntrada(quien: string, clave = CLAVE): Promise<void> {
    await this.page.getByLabel('Correo').fill(quien.includes('@') ? quien : `${quien}@brujula.example`);
    await this.page.getByLabel('Contraseña').fill(clave);
    await this.page.getByRole('main').getByRole('button', { name: 'Entrar' }).click();
    await expect(this.page.locator('.sesion')).toBeVisible();
  }

  async salir(): Promise<void> {
    await this.page.getByRole('button', { name: 'Salir' }).click();
    await expect(this.page.locator('.sesion')).toBeHidden();
  }

  async rellenarEntrega({ codigoPostal = '28012', ciudad = 'Madrid' } = {}): Promise<void> {
    await this.page.getByLabel('Quién lo recibe').fill('Alba Prieto');
    await this.page.getByLabel('Calle y número').fill('Calle del Refugio, 8');
    await this.page.getByLabel('Código postal').fill(codigoPostal);
    await this.page.getByLabel('Ciudad').fill(ciudad);
  }

  /** Confirma el pedido y devuelve su número. */
  async confirmar(): Promise<string> {
    await this.page.getByRole('button', { name: 'Confirmar pedido' }).click();
    await expect(this.titulo('Pago')).toBeVisible();
    return /\/pago\/(\d+)/.exec(this.page.url())![1]!;
  }

  async pagar(numero: string): Promise<void> {
    const dentroDeDosAnos = String((new Date().getFullYear() + 2) % 100);
    await this.page.getByLabel('Número de la tarjeta').fill(numero);
    await this.page.getByLabel('Nombre que aparece en la tarjeta').fill('Alba Prieto');
    await this.page.getByLabel('Caducidad').fill(`12/${dentroDeDosAnos}`);
    await this.page.getByLabel('Código de seguridad').fill('123');
    await this.page.getByRole('button', { name: /^Pagar/ }).click();
  }

  /** El importe que hay junto a un concepto: Envío, Total, Reembolso... */
  importe(concepto: string) {
    return this.page.locator('dl > div').filter({ has: this.page.getByRole('term').filter({ hasText: new RegExp(`^${concepto}`) }) }).getByRole('definition');
  }

  /** El estado del pedido, que está junto al título. */
  get estado() {
    return this.page.locator('.titulo-estado .estado');
  }
}

export const test = base.extend<Opciones & { comprador: Tienda }>({
  tienda: ['', { option: true }],
  version: ['', { option: true }],
  pantalla: ['escritorio', { option: true }],
  conServidor: [false, { option: true }],
  comprador: async ({ page, request, tienda, version, pantalla, conServidor }, usar) => {
    // Sin servidor cada prueba estrena navegador, y con él, tienda. Con servidor hay que dejarla como el primer día.
    if (conServidor) expect((await request.post(`${tienda}api/reinicio`)).status()).toBe(204);
    const { CAPTURAS } = process.env;
    await usar(new Tienda(page, tienda, CAPTURAS ? `${CAPTURAS}/${conServidor ? 'docker' : 'estatica'}-${version}-${pantalla}` : null));
  },
});

export { expect };
