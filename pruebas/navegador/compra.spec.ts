import { ACEPTADA, AVERIADO, expect, SIN_SALDO, test } from './tienda.ts';

test('comprar, pagar, recibir y devolver un pedido', async ({ comprador, page }) => {
  test.slow();
  await comprador.ir('/');
  await comprador.foto('inicio');
  await page.getByRole('searchbox', { name: 'Buscar productos' }).fill('aneto');
  await page.getByRole('button', { name: 'Buscar' }).click();
  await expect(page.getByRole('main').getByRole('status')).toHaveText('1 producto');
  await comprador.foto('busqueda');
  await page.getByRole('link', { name: 'Botas Aneto' }).click();
  await page.getByRole('radio', { name: '43' }).check({ force: true });
  await page.getByRole('button', { name: 'Añadir al carrito' }).click();
  await comprador.foto('producto');
  await page.getByRole('link', { name: 'Ver el carrito' }).click();
  await expect(comprador.importe('Total')).toHaveText('129,90 €');
  await comprador.foto('carrito');

  await page.getByRole('link', { name: 'Tramitar pedido' }).click();
  await page.getByRole('link', { name: 'Crea una' }).click();
  await page.getByLabel('Nombre').fill('Alba Prieto');
  await page.getByLabel('Correo').fill('alba@brujula.example');
  await page.getByLabel('Contraseña').fill('sendero42');
  await comprador.foto('registro');
  await page.getByRole('button', { name: 'Crear cuenta' }).click();

  await expect(comprador.titulo('Entrega')).toBeVisible();
  await comprador.rellenarEntrega();
  await comprador.foto('entrega');
  const numero = await comprador.confirmar();
  await comprador.foto('pago');
  await comprador.pagar(ACEPTADA);
  await expect(comprador.titulo('Pago aceptado')).toBeVisible();
  await comprador.foto('pago-aceptado');
  await page.getByRole('link', { name: 'Ver el pedido' }).click();
  await expect(comprador.estado).toHaveText('Preparando');
  await comprador.foto('pedido-pagado');
  await comprador.salir();

  await comprador.entrar('almacen');
  await expect(comprador.titulo('Almacén')).toBeVisible();
  await page.getByRole('button', { name: `Marcar como enviado: pedido ${numero}` }).click();
  await page.getByRole('button', { name: `Marcar como entregado: pedido ${numero}` }).click();
  await expect(page.getByRole('button', { name: `Marcar como entregado: pedido ${numero}` })).toBeHidden();
  await comprador.foto('almacen');
  await comprador.salir();

  await comprador.entrar('alba', 'sendero42');
  await comprador.ir(`/pedidos/${numero}`);
  await expect(comprador.estado).toHaveText('Entregado');
  await page.getByRole('link', { name: 'Devolver productos' }).click();
  await page.getByLabel('Unidades de Botas Aneto, talla 43 que devuelves').selectOption('1');
  await page.getByRole('radio', { name: 'No me convence' }).check();
  await expect(comprador.importe('Reembolso')).toHaveText('124,95 €');
  await comprador.foto('devolucion');
  await page.getByRole('button', { name: 'Pedir la devolución' }).click();
  await expect(comprador.estado).toHaveText('Devolución solicitada');
  await comprador.salir();

  await comprador.entrar('almacen');
  await comprador.ir('/almacen?estado=devolucion_solicitada');
  await page.getByRole('button', { name: `Aceptar devolución: pedido ${numero}` }).click();
  await expect(page.getByRole('button', { name: `Aceptar devolución: pedido ${numero}` })).toBeHidden();
  await comprador.salir();

  await comprador.entrar('alba', 'sendero42');
  await comprador.ir(`/pedidos/${numero}`);
  await expect(comprador.estado).toHaveText('Devuelto');
  await expect(page.getByText('Reembolso: 124,95 €')).toBeVisible();
  await comprador.foto('pedido-devuelto');
  await comprador.ir('/buzon');
  await expect(page.getByRole('main').getByRole('listitem').filter({ hasText: 'alba@brujula.example' })).not.toHaveCount(0);
  await comprador.foto('buzon');
});

test('un pago que no sale bien deja el pedido sin pagar y lo explica', async ({ comprador, page }) => {
  await comprador.entrar('noa');
  await comprador.ir('/pago/60009');
  await comprador.pagar('4000 0000 0000 0002');
  await expect(page.getByLabel('Número de la tarjeta')).toBeFocused();
  await comprador.pagar(AVERIADO);
  await expect(page.getByRole('alert')).toContainText('no se cobrará otra vez');
  await comprador.pagar(SIN_SALDO);
  await expect(page.getByRole('alert')).toContainText('saldo');
  await comprador.foto('pago-rechazado');
  await comprador.ir('/pedidos/60009');
  await expect(comprador.estado).toHaveText('Pago rechazado');
});

test('los formularios dicen qué falta y llevan al primer campo', async ({ comprador, page }) => {
  await comprador.ir('/registro');
  await page.getByRole('button', { name: 'Crear cuenta' }).click();
  await expect(page.getByLabel('Nombre')).toBeFocused();
  await expect(page.getByLabel('Contraseña')).toHaveAttribute('aria-invalid', 'true');
  await comprador.foto('registro-incompleto');
  await comprador.anadir(135);
  await comprador.entrar('noa');
  await comprador.ir('/tramitar');
  await page.getByRole('button', { name: 'Confirmar pedido' }).click();
  await expect(page.getByLabel('Calle y número')).toBeFocused();
  await comprador.foto('entrega-incompleta');
});

test('el carrito no admite más unidades de las permitidas', async ({ comprador, page }) => {
  await comprador.anadir(135);
  await comprador.ir('/carrito');
  await page.getByRole('spinbutton', { name: 'Unidades de Mapa plegable Pirineos' }).fill('11');
  await page.getByRole('spinbutton', { name: 'Unidades de Mapa plegable Pirineos' }).press('Tab');
  await expect(page.getByRole('alert')).toHaveText('Puedes pedir de 1 a 10 unidades de cada producto.');
  await page.getByRole('button', { name: 'Añadir una unidad de Mapa plegable Pirineos' }).click();
  await expect(comprador.importe('Productos')).toHaveText('27,00 €');
  await page.getByRole('button', { name: 'Quitar Mapa plegable Pirineos del carrito' }).click();
  await expect(page.getByText('Tu carrito está vacío.')).toBeVisible();
});
