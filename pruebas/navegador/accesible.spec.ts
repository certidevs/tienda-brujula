import AxeBuilder from '@axe-core/playwright';
import { expect, SIN_SALDO, test } from './tienda.ts';

const PAGINAS: [ruta: string, quien?: string][] = [
  ['/'],
  ['/catalogo'],
  ['/producto/101'],
  ['/carrito'],
  ['/entrar'],
  ['/registro'],
  ['/ayuda/envios'],
  ['/ayuda/devoluciones'],
  ['/ayuda/cupones'],
  ['/practicar'],
  ['/buzon'],
  ['/no-existe'],
  ['/tramitar', 'noa'],
  ['/pago/60009', 'noa'],
  ['/pedidos', 'lucia'],
  ['/pedidos/60005', 'lucia'],
  ['/pedidos/60005/devolucion', 'lucia'],
  ['/almacen', 'almacen'],
  ['/administracion', 'administracion'],
];

test('ninguna página tiene fallos de accesibilidad que se puedan detectar solos', async ({ comprador, page, pantalla }) => {
  test.slow();
  await comprador.anadir(131);
  let dentro: string | undefined;
  for (const [ruta, quien] of PAGINAS) {
    if (quien && quien !== dentro) {
      if (dentro) await comprador.salir();
      await comprador.entrar(quien);
      dentro = quien;
    }
    await comprador.ir(ruta);
    await expect(page.getByText('Cargando')).toHaveCount(0);
    const { violations } = await new AxeBuilder({ page }).analyze();
    expect.soft(violations.map(({ id, nodes }) => `${id}: ${nodes.map((nodo) => nodo.html).join(' | ')}`), ruta).toEqual([]);
    const { width, height } = page.viewportSize()!;
    for (const ancho of pantalla === 'movil' ? [width, 360] : [width]) {
      await page.setViewportSize({ width: ancho, height });
      const sobra = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      expect.soft(sobra, `${ruta} se sale a lo ancho con ${ancho} píxeles`).toBeLessThanOrEqual(0);
    }
    await page.setViewportSize({ width, height });
  }
});

test('se compra y se cancela usando solo el teclado', async ({ comprador, page, browserName }) => {
  await comprador.ir('/producto/131');
  // Safari, si no se cambia en sus ajustes, solo pasa por los enlaces con la tecla Opción.
  await page.keyboard.press(browserName === 'webkit' ? 'Alt+Tab' : 'Tab');
  await expect(page.getByRole('link', { name: 'Ir al contenido' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('main')).toBeFocused();
  await page.getByRole('button', { name: 'Añadir al carrito' }).focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('main').getByRole('status')).toContainText('1 unidad en el carrito.');
  await comprador.entrar('noa');
  await comprador.ir('/pago/60009');
  await comprador.pagar(SIN_SALDO);
  await expect(page.getByRole('alert')).toBeVisible();
  await comprador.ir('/pedidos/60009');
  const cancelar = page.getByRole('button', { name: 'Cancelar pedido' });
  await cancelar.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(cancelar).toBeFocused();
});
