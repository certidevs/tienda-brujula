import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { carpetaDe } from '../../herramientas/construir.ts';
import { ACEPTADA, expect, Tienda, test } from './tienda.ts';

const comprar = async (comprador: Tienda) => {
  await comprador.anadir(135);
  await comprador.entrar('noa');
  await comprador.ir('/tramitar');
  await comprador.rellenarEntrega();
  const numero = await comprador.confirmar();
  await comprador.pagar(ACEPTADA);
  await expect(comprador.titulo('Pago aceptado')).toBeVisible();
  return numero;
};

test('la tienda funciona sin conexión y se acuerda de todo al recargar', async ({ comprador, page, context }) => {
  await comprador.ir('/');
  await context.setOffline(true);
  await page.reload();
  const numero = await comprar(comprador);
  await page.reload();
  await comprador.ir(`/pedidos/${numero}`);
  await expect(comprador.estado).toHaveText('Preparando');
});

test('las peticiones se ven en la red del navegador', async ({ comprador, page }) => {
  await comprador.ir('/');
  const peticion = page.waitForResponse((respuesta) => respuesta.url().includes('/api/productos/135'));
  await comprador.ir('/producto/135');
  const respuesta = await peticion;
  expect(respuesta.status()).toBe(200);
  expect(respuesta.fromServiceWorker()).toBe(true);
  expect((await respuesta.json()).nombre).toBe('Mapa plegable Pirineos');
});

test('volver a empezar deja la tienda como el primer día', async ({ comprador, page }) => {
  await comprador.entrar('noa');
  await comprador.ir('/pedidos/60009');
  await page.getByRole('button', { name: 'Cancelar pedido' }).click();
  await page.getByRole('button', { name: 'Sí, cancelar' }).click();
  await expect(comprador.estado).toHaveText('Cancelado');
  await page.getByRole('button', { name: 'Volver a empezar' }).click();
  await page.getByRole('button', { name: 'Sí, borrar todo' }).click();
  await expect(page.locator('.sesion')).toBeHidden();
  await comprador.entrar('noa');
  await comprador.ir('/pedidos/60009');
  await expect(comprador.estado).toHaveText('Pendiente de pago');
});

test('el fichero también se abre con doble clic', async ({ page, version }) => {
  const comprador = new Tienda(page, pathToFileURL(join(carpetaDe(version), 'navegador', 'index.html')).href, null);
  await comprador.ir('/');
  await expect(page.getByText('en este modo sus peticiones no salen en la pestaña Red')).toBeVisible();
  await comprar(comprador);
});
