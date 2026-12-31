import { escribirEuros } from '../reglas/dinero.ts';
import { escribirDia, type Dia } from '../reglas/fechas.ts';
import type { Cliente, Correo, Pedido } from './tipos.ts';

const carta = (cliente: Cliente, pedido: Pedido, asunto: string, parrafos: string[]): Correo => ({
  para: cliente.correo,
  asunto,
  texto: [`Hola, ${cliente.nombre}:`, ...parrafos, 'El equipo de Brújula'].join('\n\n'),
  pedido: pedido.numero,
});

const lineas = (pedido: Pedido): string => pedido.lineas.map((l) => `- ${l.unidades} x ${l.nombre}${l.talla === 'Única' ? '' : `, talla ${l.talla}`}`).join('\n');

export const correoPagado = (cliente: Cliente, pedido: Pedido): Correo =>
  carta(cliente, pedido, `Pedido ${pedido.numero} confirmado`, ['Hemos recibido tu pago y ya estamos preparando el pedido:', lineas(pedido), `Total: ${escribirEuros(pedido.total)}`]);

export const correoCancelado = (cliente: Cliente, pedido: Pedido, reembolsado: boolean): Correo =>
  carta(cliente, pedido, `Pedido ${pedido.numero} cancelado`, [
    'Hemos cancelado tu pedido.',
    reembolsado ? `Te devolvemos ${escribirEuros(pedido.total)} a la misma tarjeta en un máximo de 14 días.` : 'No se había cobrado nada.',
  ]);

export const correoEnviado = (cliente: Cliente, pedido: Pedido, plazo: string): Correo =>
  carta(cliente, pedido, `Pedido ${pedido.numero} en camino`, ['Tu pedido ha salido del almacén.', `Entrega: ${plazo.toLowerCase()}.`]);

export const correoEntregado = (cliente: Cliente, pedido: Pedido, ultimoDia: Dia): Correo =>
  carta(cliente, pedido, `Pedido ${pedido.numero} entregado`, ['Tu pedido ya está entregado.', `Puedes pedir la devolución hasta el ${escribirDia(ultimoDia)}.`]);

export const correoDevolucionPedida = (cliente: Cliente, pedido: Pedido): Correo =>
  carta(cliente, pedido, `Devolución del pedido ${pedido.numero}`, ['Hemos recibido tu solicitud. Pasaremos a recoger el paquete.', `Cuando llegue al almacén te devolveremos ${escribirEuros(pedido.devolucion?.reembolso.total ?? 0)}.`]);

export const correoReembolsado = (cliente: Cliente, pedido: Pedido): Correo =>
  carta(cliente, pedido, `Reembolso del pedido ${pedido.numero}`, [`Hemos recibido tu devolución. Te devolvemos ${escribirEuros(pedido.devolucion?.reembolso.total ?? 0)} a la misma tarjeta en un máximo de 14 días.`]);

export const correoDevolucionRechazada = (cliente: Cliente, pedido: Pedido): Correo =>
  carta(cliente, pedido, `Devolución del pedido ${pedido.numero} no aceptada`, ['Hemos revisado el paquete y el producto tiene señales de uso, así que no podemos aceptar la devolución. Te lo enviamos de vuelta sin coste.']);
