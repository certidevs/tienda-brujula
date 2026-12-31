import { ACEPTADA, SIN_SALDO, type Tienda } from './tienda.ts';

/** Un defecto visto desde fuera: los pasos, lo que se lee al final, lo que debería leerse y lo que se lee en las versiones que lo llevan. */
export interface Caso {
  id: string;
  requisito: string;
  titulo: string;
  leer: (tienda: Tienda) => Promise<string>;
  esperado: string;
  observado: Record<string, string>;
}

const AMBAS = (texto: string) => ({ '1.0': texto, '1.1': texto });

const texto = async (tienda: Tienda, concepto: string): Promise<string> => (await tienda.importe(concepto).innerText()).replace(/\s+/g, ' ').trim();

export const CASOS: Caso[] = [
  {
    id: 'D01',
    requisito: 'CUP-06',
    titulo: 'un cupón caducado dice que está caducado',
    async leer(tienda) {
      await tienda.anadir(131);
      await tienda.ir('/carrito');
      await tienda.ponerCupon('VERANO20');
      return tienda.page.getByRole('alert').innerText();
    },
    esperado: 'El cupón VERANO20 caducó el 31 de agosto de 2025.',
    observado: AMBAS('El cupón VERANO20 no existe. Revisa cómo lo has escrito.'),
  },
  {
    id: 'D02',
    requisito: 'CUP-02',
    titulo: 'el porcentaje del cupón se aplica a todas las unidades',
    async leer(tienda) {
      await tienda.anadir(131, { unidades: 2 });
      await tienda.ir('/carrito');
      await tienda.ponerCupon('BRUJULA10');
      return texto(tienda, 'Cupón');
    },
    esperado: '-9,30 €',
    observado: AMBAS('-4,65 €'),
  },
  {
    id: 'D03',
    requisito: 'ENV-02',
    titulo: 'con 60,00 euros justos el envío es gratis',
    async leer(tienda) {
      await tienda.anadir(131);
      await tienda.anadir(135);
      await tienda.ir('/carrito');
      return `${await texto(tienda, 'Productos')}, envío ${await texto(tienda, 'Envío')}`;
    },
    esperado: '60,00 €, envío Gratis',
    observado: { '1.0': '60,00 €, envío 4,95 €' },
  },
  {
    id: 'D04',
    requisito: 'CAT-02',
    titulo: 'la búsqueda no distingue tildes ni eñes',
    async leer(tienda) {
      const leido: string[] = [];
      for (const palabra of ['nerin', 'penalara']) {
        await tienda.ir(`/catalogo?busca=${palabra}`);
        leido.push(`${palabra}: ${await tienda.page.getByRole('main').getByText(/productos?$/).innerText()}`);
      }
      return leido.join('; ');
    },
    esperado: 'nerin: 1 producto; penalara: 2 productos',
    observado: { '1.0': 'nerin: No hay ningún producto; penalara: No hay ningún producto', '1.1': 'nerin: 1 producto; penalara: No hay ningún producto' },
  },
  {
    id: 'D05',
    requisito: 'CTA-01',
    titulo: 'al registrarse con un correo en uso se explica qué pasa',
    async leer(tienda) {
      await tienda.ir('/registro');
      await tienda.page.getByLabel('Nombre').fill('Lucía Serrano');
      await tienda.page.getByLabel('Correo').fill('lucia@brujula.example');
      await tienda.page.getByLabel('Contraseña').fill('sendero42');
      await tienda.page.getByRole('button', { name: 'Crear cuenta' }).click();
      return tienda.page.getByRole('alert').innerText();
    },
    esperado: 'Ya hay una cuenta con ese correo. Inicia sesión o usa otro.',
    observado: AMBAS('Algo ha fallado en la tienda. Inténtalo dentro de un rato.'),
  },
  {
    id: 'D06',
    requisito: 'CAR-07',
    titulo: 'el botón de tramitar se ve con el móvil en horizontal',
    async leer(tienda) {
      await tienda.anadir(131);
      await tienda.ir('/carrito');
      const alto = 390;
      await tienda.page.setViewportSize({ width: 844, height: alto });
      const caja = await tienda.page.getByRole('link', { name: 'Tramitar pedido' }).boundingBox();
      return caja && caja.y >= 0 && caja.y + caja.height <= alto ? 'El botón está en la pantalla' : 'El botón queda fuera de la pantalla';
    },
    esperado: 'El botón está en la pantalla',
    observado: AMBAS('El botón queda fuera de la pantalla'),
  },
  {
    id: 'D07',
    requisito: 'PED-04',
    titulo: 'al cancelar un pedido vuelven las unidades al catálogo',
    async leer(tienda) {
      const quedan = async () => {
        await tienda.ir('/producto/101');
        await tienda.page.getByRole('radio', { name: '42' }).check({ force: true });
        return tienda.page.getByText(/^Quedan? /).innerText();
      };
      const antes = await quedan();
      await tienda.anadir(101, { talla: '42' });
      await tienda.entrar('noa');
      await tienda.ir('/tramitar');
      await tienda.rellenarEntrega();
      const numero = await tienda.confirmar();
      const reservado = await quedan();
      await tienda.ir(`/pedidos/${numero}`);
      await tienda.page.getByRole('button', { name: 'Cancelar pedido' }).click();
      await tienda.page.getByRole('button', { name: 'Sí, cancelar' }).click();
      await tienda.estado.filter({ hasText: 'Cancelado' }).waitFor();
      return `${antes}; ${reservado}; ${await quedan()}`;
    },
    esperado: 'Quedan 3 unidades; Quedan 2 unidades; Quedan 3 unidades',
    observado: AMBAS('Quedan 3 unidades; Quedan 2 unidades; Quedan 2 unidades'),
  },
  {
    id: 'D08',
    requisito: 'CAR-01',
    titulo: 'la API no admite unidades negativas',
    async leer(tienda) {
      await tienda.ir('/');
      return tienda.page.evaluate(async () => {
        const mandar = (ruta: string, cuerpo?: unknown) => fetch(ruta, { method: 'POST', headers: { 'Content-Type': 'application/json' }, ...(cuerpo !== undefined && { body: JSON.stringify(cuerpo) }) });
        const { id } = await (await mandar('api/carritos')).json();
        const respuesta = await mandar(`api/carritos/${id}/lineas`, { productoId: 131, talla: 'Única', unidades: -2 });
        const { subtotal, error } = await respuesta.json();
        return `${respuesta.status} ${error?.codigo ?? subtotal}`;
      });
    },
    esperado: '400 DATOS_NO_VALIDOS',
    observado: AMBAS('201 -93'),
  },
  {
    id: 'D09',
    requisito: 'PED-05',
    titulo: 'nadie ve el pedido de otra persona',
    async leer(tienda) {
      await tienda.entrar('lucia');
      await tienda.ir('/pedidos').catch(() => undefined);
      await tienda.page.goto(`${tienda.direccion}#/pedidos/60004`);
      const suyo = tienda.titulo('Pedido 60004');
      const aviso = tienda.page.getByRole('alert');
      await suyo.or(aviso).waitFor();
      return (await suyo.isVisible()) ? `Se ve el pedido de ${(await tienda.page.locator('address').innerText()).split('\n')[0]}` : aviso.innerText();
    },
    esperado: 'No encontramos ese pedido.',
    observado: AMBAS('Se ve el pedido de Hugo Romero'),
  },
  {
    id: 'D10',
    requisito: 'PAG-04',
    titulo: 'tras un rechazo se puede pagar con otra tarjeta',
    async leer(tienda) {
      await tienda.entrar('noa');
      await tienda.ir('/pago/60009');
      await tienda.pagar(SIN_SALDO);
      await tienda.page.getByRole('alert').waitFor();
      await tienda.pagar(ACEPTADA);
      const pantalla = await tienda.titulo('Pago aceptado').innerText();
      await tienda.page.getByRole('link', { name: 'Ver el pedido' }).click();
      return `${pantalla}; ${await tienda.estado.innerText()}`;
    },
    esperado: 'Pago aceptado; Preparando',
    observado: AMBAS('Pago aceptado; Pago rechazado'),
  },
  {
    id: 'D11',
    requisito: 'DEV-05',
    titulo: 'el reembolso descuenta la parte del cupón',
    async leer(tienda) {
      const { page } = tienda;
      await tienda.entrar('lucia');
      await tienda.ir('/pedidos/60005');
      await page.getByRole('link', { name: 'Devolver productos' }).click();
      await page.getByLabel('Unidades de Camiseta técnica Moncayo, talla M que devuelves').selectOption('2');
      await page.getByLabel('Unidades de Cantimplora térmica Ésera que devuelves').selectOption('1');
      await page.getByRole('radio', { name: 'No me convence' }).check();
      return texto(tienda, 'Reembolso');
    },
    esperado: '71,46 €',
    observado: AMBAS('79,95 €'),
  },
  {
    id: 'D12',
    requisito: 'ENV-03',
    titulo: 'a Canarias el envío se paga siempre',
    async leer(tienda) {
      await tienda.anadir(101, { talla: '43' });
      await tienda.entrar('noa');
      await tienda.ir('/tramitar');
      await tienda.rellenarEntrega({ codigoPostal: '35001', ciudad: 'Las Palmas de Gran Canaria' });
      await tienda.page.getByText('En este destino no se aplica IVA').waitFor();
      return `${await texto(tienda, 'Productos')}, envío ${await texto(tienda, 'Envío')}`;
    },
    esperado: '129,90 €, envío 12,95 €',
    observado: { '1.1': '129,90 €, envío Gratis' },
  },
];
