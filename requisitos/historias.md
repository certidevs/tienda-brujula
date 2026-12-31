# Historias de usuario

Cada criterio tiene un identificador para citarlo en un caso de prueba o en un informe de defecto. Los importes son en euros con IVA y los días se cuentan en el calendario de Madrid.

## Encontrar un producto (CAT)

Como visitante, quiero encontrar lo que necesito para no recorrer el catálogo entero.

- **CAT-01.** El catálogo se filtra por categoría y por lo que hay en el almacén.
- **CAT-02.** La búsqueda mira el nombre y la categoría, y no distingue mayúsculas, tildes ni eñes: `penalara` encuentra Peñalara.
- **CAT-03.** Se ordena por precio, en los dos sentidos, o por nombre, y se ven 12 productos por página.
- **CAT-04.** Un producto sin unidades se ve como agotado y no se puede añadir al carrito. Tampoco se puede elegir una talla sin unidades. Cuando quedan 5 o menos, la página del producto dice cuántas.
- **CAT-05.** Si cambia el precio de un producto, los carritos usan el nuevo y los pedidos ya hechos conservan el suyo.

## Llenar el carrito (CAR)

Como visitante, quiero preparar mi compra y saber cuánto cuesta antes de crear una cuenta.

- **CAR-01.** De cada producto y talla se piden entre 1 y 10 unidades, sin decimales. Cualquier otra cantidad se rechaza, también si llega por la API.
- **CAR-02.** El importe de cada línea es el precio por las unidades, y el de los productos, la suma de las líneas.
- **CAR-03.** No se puede pedir más de lo que queda. Las unidades se apartan al confirmar el pedido, no al añadirlas al carrito.
- **CAR-04.** Añadir otra vez el mismo producto y talla suma unidades a la línea que ya había.
- **CAR-05.** El carrito sigue ahí al cerrar la página y al iniciar sesión.
- **CAR-06.** El resumen enseña los productos, el descuento, el envío, el total y el IVA incluido, y cambia en cuanto cambia el carrito.
- **CAR-07.** En el móvil, en vertical y en horizontal, el botón "Tramitar pedido" está siempre a la vista, sin bajar por la página.

## Usar un cupón (CUP)

Como cliente, quiero usar mi cupón y entender qué pasa si no vale.

- **CUP-01.** El código se admite en mayúsculas o minúsculas y con espacios delante o detrás.
- **CUP-02.** Un cupón de porcentaje descuenta de todas las unidades del carrito. El envío no lleva descuento. El resultado se redondea al céntimo.
- **CUP-03.** Se usa un cupón por pedido. Aplicar otro sustituye al anterior.
- **CUP-04.** Si la compra no llega al mínimo, el cupón no se aplica y un mensaje dice cuál es el mínimo. Si se quitan productos y se deja de llegar, el cupón deja de aplicarse y se avisa.
- **CUP-05.** Un cupón vale hasta las 23:59 de su último día.
- **CUP-06.** Un cupón caducado no se aplica, y el mensaje dice qué día caducó. Un código que no existe tiene otro mensaje.

## Elegir el envío (ENV)

Como cliente, quiero saber cuánto cuesta el envío a mi casa y cuándo llega.

- **ENV-01.** El destino sale del código postal: 07 es Baleares, 35 y 38 son Canarias, 51 es Ceuta y 52 es Melilla. Los demás, del 01 al 50, son la península.
- **ENV-02.** El envío normal a la península y a Baleares cuesta 4,95 €. Es gratis si los productos, con el cupón ya descontado, suman 60,00 € o más.
- **ENV-03.** El envío a Canarias, Ceuta y Melilla cuesta 12,95 €, sea cual sea el importe.
- **ENV-04.** El envío urgente cuesta 8,95 €, solo va a la península y nunca es gratis.
- **ENV-05.** El plazo es de 2 a 3 días laborables en la península, de 3 a 5 en Baleares y de 5 a 8 en Canarias, Ceuta y Melilla. El urgente llega en 24 horas laborables.

## Impuestos (IMP)

Como cliente, quiero saber qué parte de lo que pago es IVA.

- **IMP-01.** Los precios llevan el 21 % de IVA. El resumen dice cuánto IVA incluye el total, con el envío.
- **IMP-02.** En los envíos a Canarias, Ceuta y Melilla no se aplica IVA. El precio de los productos no cambia.

## Tener una cuenta (CTA)

Como cliente, quiero una cuenta para comprar y ver mis pedidos.

- **CTA-01.** Cada correo tiene una sola cuenta. Quien se registra con uno que ya está en uso lee que ya hay una cuenta con ese correo.
- **CTA-02.** El nombre tiene entre 2 y 60 letras, y el correo está completo.
- **CTA-03.** La contraseña tiene 8 caracteres o más, con al menos una letra y un número.
- **CTA-04.** Si el correo o la contraseña no son correctos, el mensaje es el mismo en los dos casos: no revela si la cuenta existe.
- **CTA-05.** Cada papel hace solo lo suyo, en la web y en la API. Quien no ha iniciado sesión recibe un 401, y quien no tiene permiso, un 403.
- **CTA-06.** La sesión dura 7 días. Al salir deja de valer.

| Quién puede | Visitante | Cliente | Almacén | Administración |
|---|---|---|---|---|
| Ver el catálogo y llenar un carrito | Sí | Sí | Sí | Sí |
| Comprar, pagar, cancelar y pedir una devolución | No | Los suyos | No | No |
| Ver pedidos | No | Los suyos | Todos | Todos |
| Enviar, marcar como entregado y resolver devoluciones | No | No | Sí | Sí |
| Cambiar precios y existencias, y ver los cupones | No | No | No | Sí |

## Hacer un pedido (PED)

Como cliente, quiero confirmar mi compra y saber en qué punto está.

- **PED-01.** Hacen falta el nombre de quien recibe, la calle con su número, un código postal español y la ciudad. Cada dato que falta se señala junto a su campo.
- **PED-02.** Un pedido solo cambia de estado como dice la tabla.
- **PED-03.** Confirmar dos veces la misma compra, por ejemplo con un doble clic, crea un solo pedido.
- **PED-04.** Al cancelar un pedido, sus unidades vuelven al catálogo. Si estaba pagado, se devuelve el dinero.
- **PED-05.** Un cliente solo ve sus pedidos. Si abre el de otra persona, la tienda contesta lo mismo que si no existiera, con un 404 en la API.
- **PED-06.** El cliente recibe un correo cuando su pedido se confirma, sale del almacén, se entrega o se cancela, y con cada paso de una devolución.

| Estado | Qué puede pasar | Estado siguiente |
|---|---|---|
| Pendiente de pago | El banco acepta el pago | Preparando |
| Pendiente de pago | El banco rechaza el pago | Pago rechazado |
| Pendiente de pago | El cliente lo cancela | Cancelado |
| Pago rechazado | El banco acepta otro pago | Preparando |
| Pago rechazado | El banco rechaza otro pago | Pago rechazado |
| Pago rechazado | El cliente lo cancela | Cancelado |
| Preparando | El almacén lo envía | En camino |
| Preparando | El cliente lo cancela | Cancelado |
| En camino | El almacén lo marca como entregado | Entregado |
| Entregado | El cliente pide una devolución | Devolución solicitada |
| Devolución solicitada | El almacén acepta lo que recibe | Devuelto |
| Devolución solicitada | El almacén no lo acepta | Entregado |

Cancelado y Devuelto son estados finales.

## Pagar (PAG)

Como cliente, quiero pagar una sola vez y saber si el pago ha salido bien.

- **PAG-01.** Solo se admiten las tarjetas de prueba. El número tiene 16 cifras, el código de seguridad, 3, y la caducidad, escrita MM/AA, no ha pasado.
- **PAG-02.** Con el pago aceptado, el pedido pasa a Preparando, la pantalla lo dice y sale el correo de confirmación.
- **PAG-03.** Con el pago rechazado, un mensaje dice por qué, no se cobra nada y el pedido pasa a Pago rechazado.
- **PAG-04.** Después de un rechazo se puede pagar el mismo pedido con otra tarjeta. Si el banco la acepta, el pedido pasa a Preparando.
- **PAG-05.** Si el banco no contesta en 5 segundos, el pedido sigue pendiente de pago y un mensaje dice que se puede volver a intentar.
- **PAG-06.** Un pedido se cobra una sola vez, aunque se pulse dos veces o se repita la petición.

## Devolver un pedido (DEV)

Como cliente, quiero devolver lo que no me sirve y saber cuánto dinero recupero.

- **DEV-01.** Hay 30 días naturales desde la entrega para pedir la devolución, y el día 30 cuenta.
- **DEV-02.** Las compras del 15 de noviembre al 24 de diciembre se pueden devolver hasta el 31 de enero. Si los 30 días acaban después, valen los 30 días.
- **DEV-03.** Se devuelve el pedido entero o una parte, sin pasar de las unidades compradas, y se elige un motivo.
- **DEV-04.** Si el producto ha llegado defectuoso, hace falta una foto en JPG o PNG de 2 MB como mucho.
- **DEV-05.** De los productos se devuelve lo que se pagó por ellos: su precio menos la parte del cupón que les tocó.
- **DEV-06.** La recogida cuesta 4,95 € y se resta del reembolso, salvo que el producto sea defectuoso o no sea el que se pidió.
- **DEV-07.** El envío se devuelve solo si se devuelve el pedido entero.
- **DEV-08.** Cuando el almacén acepta el paquete, se devuelve el dinero a la misma tarjeta y las unidades vuelven al catálogo. Las defectuosas no vuelven a la venta.
- **DEV-09.** Si el almacén no acepta la devolución, el pedido vuelve a Entregado. Cada pedido admite una sola solicitud.
- **DEV-10.** Los calcetines, las camisetas térmicas y las cremas solares se devuelven sin abrir, salvo que sean defectuosos o no sean lo que se pidió.
- **DEV-11.** Antes de enviar la solicitud, la tienda enseña cuánto se devolverá y por qué.
