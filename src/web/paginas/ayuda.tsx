import type { CorreoRecibido } from '../../correo/servicio.ts';
import { TARJETAS_DE_PRUEBA } from '../../pasarela/banco.ts';
import { CLAVE_DE_PRUEBA } from '../../tienda/cuentas-de-prueba.ts';
import { usarDatos } from '../estado.ts';
import { Espera, fechaYHora, Titulo } from '../piezas.tsx';

const Envios = () => (
  <>
    <Titulo>Envíos</Titulo>
    <div class="tabla">
      <table>
        <thead>
          <tr>
            <th scope="col">Destino</th>
            <th scope="col">Normal</th>
            <th scope="col">Plazo</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <th scope="row">Península</th>
            <td>4,95 €. Gratis desde 60 €</td>
            <td>De 2 a 3 días laborables</td>
          </tr>
          <tr>
            <th scope="row">Baleares</th>
            <td>4,95 €. Gratis desde 60 €</td>
            <td>De 3 a 5 días laborables</td>
          </tr>
          <tr>
            <th scope="row">Canarias, Ceuta y Melilla</th>
            <td>12,95 €, sea cual sea el importe</td>
            <td>De 5 a 8 días laborables</td>
          </tr>
        </tbody>
      </table>
    </div>
    <ul>
      <li>Los 60 € se cuentan sobre los productos, después de aplicar el cupón. Con 60,00 € justos ya es gratis.</li>
      <li>El envío urgente cuesta 8,95 €, llega en 24 horas laborables y solo va a la península. No es gratis nunca.</li>
      <li>En Canarias, Ceuta y Melilla no se aplica el IVA. Los impuestos de importación los paga quien recibe el pedido.</li>
      <li>Puedes cancelar un pedido mientras esté pendiente de pago o preparándose. Cuando sale del almacén, ya no.</li>
    </ul>
  </>
);

const Devoluciones = () => (
  <>
    <Titulo>Devoluciones</Titulo>
    <ul>
      <li>Tienes 30 días naturales desde que recibes el pedido, y el día 30 cuenta.</li>
      <li>Si compras entre el 15 de noviembre y el 24 de diciembre, puedes devolver hasta el 31 de enero.</li>
      <li>Puedes devolver el pedido entero o una parte, una sola vez por pedido.</li>
      <li>La recogida cuesta 4,95 € y se resta del reembolso. Si el producto llegó defectuoso o no es lo que pediste, la pagamos nosotros.</li>
      <li>Si llegó defectuoso, necesitamos una foto.</li>
      <li>Los calcetines, las camisetas térmicas y las cremas solares solo se devuelven sin abrir.</li>
    </ul>
    <h2>Cuánto te devolvemos</h2>
    <p>Lo que pagaste por lo que devuelves: el precio menos la parte del cupón que le tocó. Si devuelves el pedido entero, también el envío. El dinero vuelve a la misma tarjeta cuando el almacén recibe el paquete.</p>
  </>
);

const Cupones = () => (
  <>
    <Titulo>Cupones</Titulo>
    <div class="tabla">
      <table>
        <thead>
          <tr>
            <th scope="col">Cupón</th>
            <th scope="col">Descuento</th>
            <th scope="col">Condiciones</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <th scope="row">BRUJULA10</th>
            <td>10 %</td>
            <td>Sin mínimo</td>
          </tr>
          <tr>
            <th scope="row">CUMBRE15</th>
            <td>15 %</td>
            <td>Desde 100 € en productos</td>
          </tr>
          <tr>
            <th scope="row">REFUGIO5</th>
            <td>5 €</td>
            <td>Desde 30 € en productos</td>
          </tr>
          <tr>
            <th scope="row">VERANO20</th>
            <td>20 %</td>
            <td>Caducó el 31 de agosto de 2025</td>
          </tr>
        </tbody>
      </table>
    </div>
    <ul>
      <li>El porcentaje se aplica a todas las unidades del carrito, no al envío.</li>
      <li>Se usa un cupón por pedido.</li>
      <li>Si quitas productos y ya no llegas al mínimo, el cupón deja de aplicarse y te lo decimos.</li>
    </ul>
  </>
);

export const AYUDAS = { envios: Envios, devoluciones: Devoluciones, cupones: Cupones };

const CUENTAS = [
  ['lucia@brujula.example', 'Clienta con pedidos entregados, en camino y cancelados'],
  ['hugo@brujula.example', 'Cliente con una devolución pedida'],
  ['noa@brujula.example', 'Cliente con un pedido sin pagar'],
  ['almacen@brujula.example', 'Almacén: envía pedidos y recibe devoluciones'],
  ['administracion@brujula.example', 'Administración: cambia precios y existencias'],
];

export const Practicar = () => (
  <>
    <Titulo>Cuentas y tarjetas de prueba</Titulo>
    <p>Las personas, los pedidos y las tarjetas son inventados. Con estas cuentas entras sin registrarte.</p>
    <h2>Cuentas</h2>
    <p>
      La contraseña de todas es <code>{CLAVE_DE_PRUEBA}</code>.
    </p>
    <div class="tabla">
      <table>
        <thead>
          <tr>
            <th scope="col">Correo</th>
            <th scope="col">Quién es</th>
          </tr>
        </thead>
        <tbody>
          {CUENTAS.map(([correo, quien]) => (
            <tr key={correo}>
              <th scope="row">
                <code>
                  {correo!.split('@')[0]}
                  <wbr />@{correo!.split('@')[1]}
                </code>
              </th>
              <td>{quien}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
    <h2>Tarjetas</h2>
    <p>Sirven con cualquier nombre, una caducidad que no haya pasado y tres cifras de código. La tienda no admite otros números.</p>
    <div class="tabla">
      <table>
        <thead>
          <tr>
            <th scope="col">Número</th>
            <th scope="col">Qué pasa al pagar</th>
          </tr>
        </thead>
        <tbody>
          {TARJETAS_DE_PRUEBA.map(({ numero, que }) => (
            <tr key={numero}>
              <th scope="row">
                <code>{numero}</code>
              </th>
              <td>{que}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  </>
);

export function Buzon() {
  const { datos, fallo, releer } = usarDatos<{ mensajes: CorreoRecibido[] }>('correo/mensajes');
  return (
    <>
      <Titulo>Buzón de pruebas</Titulo>
      <p>Aquí llegan todos los correos que manda la tienda, sean para quien sean.</p>
      <p>
        <button type="button" class="boton-claro" onClick={releer}>
          Mirar si hay correo nuevo
        </button>
      </p>
      {!datos && <Espera fallo={fallo} />}
      {datos?.mensajes.length === 0 && <p>No hay correos.</p>}
      <ul class="correos">
        {datos?.mensajes.map((m) => (
          <li key={m.id}>
            <details>
              <summary>
                <strong>{m.asunto}</strong>
                <span>
                  Para {m.para}. {fechaYHora(m.fecha)}
                </span>
              </summary>
              <p>{m.texto}</p>
            </details>
          </li>
        ))}
      </ul>
    </>
  );
}
