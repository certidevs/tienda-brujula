# Ficha de la tienda Brújula

Brújula vende material de montaña por internet: calzado, ropa, mochilas, acampada, electrónica y accesorios. Es una empresa inventada. Ni las personas, ni los pedidos, ni las tarjetas existen.

Esta ficha y las [historias de usuario](historias.md) dicen cómo tiene que comportarse la tienda. Si la tienda hace otra cosa, es un defecto. Lo que cambia en cada versión está en los [cambios](cambios.md).

## Quién la usa

| Papel | Qué hace |
|---|---|
| Visitante | Busca productos, llena el carrito y aplica un cupón, sin cuenta |
| Cliente | Además, compra, paga, consulta sus pedidos, los cancela y los devuelve |
| Almacén | Envía los pedidos, marca los entregados y resuelve las devoluciones |
| Administración | Lo mismo que el almacén y, además, cambia precios y existencias |

## Las reglas en una página

| Tema | Regla |
|---|---|
| Unidades | De 1 a 10 de cada producto y talla |
| Cupones | Uno por pedido. El porcentaje se aplica a todas las unidades, no al envío |
| Envío normal | 4,95 € a la península y a Baleares. Gratis desde 60,00 € en productos, ya descontado el cupón |
| Envío a Canarias, Ceuta y Melilla | 12,95 €, sea cual sea el importe |
| Envío urgente | 8,95 €, solo a la península. Nunca es gratis |
| Impuestos | Los precios llevan el 21 % de IVA. En Canarias, Ceuta y Melilla no se aplica IVA |
| Cancelar | Hasta que el pedido sale del almacén |
| Devolver | 30 días desde la entrega. En las compras del 15 de noviembre al 24 de diciembre, hasta el 31 de enero |
| Recogida | 4,95 €, que se restan del reembolso. Si el fallo es de la tienda, la paga la tienda |

### Cupones

| Código | Descuento | Compra mínima en productos | Último día |
|---|---|---|---|
| BRUJULA10 | 10 % | No hay | Sin fecha |
| CUMBRE15 | 15 % | 100 € | Sin fecha |
| REFUGIO5 | 5 € | 30 € | Sin fecha |
| VERANO20 | 20 % | No hay | 31 de agosto de 2025 |

## Datos para probar

Todas las cuentas tienen la contraseña `brujula123`.

| Correo | Quién es |
|---|---|
| `lucia@brujula.example` | Clienta con pedidos entregados, en camino y cancelados |
| `hugo@brujula.example` | Cliente con una devolución pedida |
| `noa@brujula.example` | Cliente con un pedido sin pagar |
| `almacen@brujula.example` | Almacén |
| `administracion@brujula.example` | Administración |

El pago solo admite estas tarjetas, con cualquier nombre, una caducidad que no haya pasado y tres cifras de código. No escribas nunca una tarjeta de verdad.

| Número | Qué contesta el banco |
|---|---|
| `9999 0000 0000 0001` | Acepta el pago |
| `9999 0000 0000 0002` | Lo rechaza por falta de saldo |
| `9999 0000 0000 0003` | Lo rechaza porque la tarjeta está bloqueada |
| `9999 0000 0000 0004` | Tarda 10 segundos |
| `9999 0000 0000 0005` | Está averiado |

Los correos que manda la tienda llegan al buzón de pruebas, que se abre desde el pie de la página. Con el enlace "Volver a empezar", también en el pie, se borra todo y vuelven los datos del primer día.

## Dónde tiene que funcionar

- En las versiones actuales de Chrome, Edge, Firefox y Safari.
- En pantallas desde 360 píxeles de ancho, en vertical y en horizontal.
- Con teclado y con lector de pantalla.

## Qué no hace

No recupera contraseñas, no guarda tarjetas ni direcciones, no cambia un producto por otro y no permite devolver el mismo pedido dos veces. Que falte algo de esto no es un defecto.
