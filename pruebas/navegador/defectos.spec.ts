import { CASOS } from './casos.ts';
import { expect, test } from './tienda.ts';

// Cada prueba pide lo que dice el requisito. Pasa en la versión limpia y falla en las que llevan el defecto:
// herramientas/probar.ts comprueba que fallan justo esas y que se lee lo que está anotado.
for (const { id, requisito, titulo, leer, esperado } of CASOS) {
  test(`${id} ${requisito}: ${titulo}`, async ({ comprador }, info) => {
    const leido = await leer(comprador);
    info.annotations.push({ type: 'leido', description: leido });
    await comprador.foto(`${id}`);
    expect(leido.replace(/\u00a0/g, ' ')).toBe(esperado);
  });
}
