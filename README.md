# tienda-brujula

La tienda de prácticas del itinerario de **testing y QA** de
[CertiDevs](https://certidevs.com): una tienda en línea de material de montaña
para aprender a probar software. Tiene catálogo, carrito, cupones, cuentas, pago
y devoluciones, y se puede usar entera, de la búsqueda al reembolso.

**Lleva defectos puestos a propósito.** Encontrarlos es el trabajo, así que aquí
no se dice cuáles son. Todos incumplen algo que está escrito en los
[requisitos](requisitos/): no hay que adivinar.

La empresa, las personas y las tarjetas son inventadas. No vende nada, no cobra a
nadie y no manda ningún correo de verdad.

## Cómo empezar

### En tu ordenador, con Docker

Necesitas [Docker](https://docs.docker.com/get-started/get-docker/). Desde esta
carpeta:

```bash
# Construye y arranca la tienda. La primera vez descarga las imágenes de base
docker compose up --wait

# La para y conserva los datos
docker compose stop

# La borra con sus datos
docker compose down -v
```

La tienda queda en <http://localhost:8080>. Para usar la otra versión, o si ese
puerto está ocupado:

```bash
VERSION=1.1 PUERTO=8081 docker compose up --build --wait
```

Para tener las dos a la vez, dale a la segunda otro nombre y otros puertos:

```bash
VERSION=1.1 PUERTO=8081 PUERTO_BASE=15433 docker compose -p tienda-brujula-11 up --build --wait
```

En PowerShell, copia `.env.example` como `.env` y cambia ahí los valores.

### En el navegador, sin servidor

La misma tienda cabe en una página que funciona entera en el navegador. Los datos
se quedan en el tuyo y no salen de él. Necesitas [Node.js](https://nodejs.org/):

```bash
npm ci
npm run navegador
```

Abre la dirección de la versión que quieras usar. La carpeta `salida/1.0/navegador`
se puede copiar a cualquier alojamiento de páginas estáticas.

### Volver a empezar

El pie de la página tiene el enlace "Volver a empezar", que borra todo y deja los
datos del primer día.

## Qué hay dentro

| Carpeta | Qué es |
|---|---|
| [`requisitos/`](requisitos/) | Cómo tiene que comportarse la tienda: [ficha](requisitos/ficha.md), [historias de usuario](requisitos/historias.md) y [cambios de cada versión](requisitos/cambios.md) |
| [`src/reglas/`](src/reglas/) | Precios, cupones, envíos, plazos y estados, en funciones que no tocan ni la red ni la base de datos |
| [`src/tienda/`](src/tienda/) | Lo que hace la tienda con esas reglas |
| [`src/api/`](src/api/) | La API y su descripción OpenAPI |
| [`src/servidor/`](src/servidor/) | PostgreSQL y el arranque de cada servicio |
| [`src/pasarela/`](src/pasarela/) y [`src/correo/`](src/correo/) | El banco y el correo simulados |
| [`src/web/`](src/web/) | La interfaz |
| [`src/navegador/`](src/navegador/) | La tienda sin servidor |
| [`pruebas/`](pruebas/) | Las pruebas de las reglas, de la API, de la base de datos y del navegador |
| `defectos/` | Los defectos de cada versión. **Dice dónde están**: no la abras hasta que hayas acabado |

## Las piezas

Con Docker arrancan cinco servicios. Desde tu ordenador se abren la web y la base de
datos; los demás solo hablan entre ellos.

| Servicio | Qué hace |
|---|---|
| `web` | Sirve la interfaz y pasa las peticiones a la API y al correo |
| `api` | Aplica las reglas y guarda los datos |
| `pasarela` | Hace de banco: acepta, rechaza, tarda o no contesta, según la tarjeta |
| `correo` | Recibe los correos y los enseña en el buzón de pruebas |
| `base` | PostgreSQL |

La API se describe a sí misma en <http://localhost:8080/api/openapi.json>. Puedes
importar esa dirección en Postman o en Bruno.

Para mirar los datos con un programa como DBeaver, conéctate a `localhost`, puerto
`15432`, con la base `brujula`, el usuario `brujula` y la contraseña
`solo-para-practicar`. También se puede desde la terminal, igual que los registros:

```bash
# Consultas en la base de datos
docker compose exec base psql -U brujula

# Lo que hace la API, con el número de cada pedido y de cada petición
docker compose logs -f api
```

## Datos para practicar

Las cuentas, los cupones y las tarjetas de prueba están en la
[ficha](requisitos/ficha.md#datos-para-probar) y en la propia tienda, en el enlace
"Cuentas y tarjetas de prueba" del pie.

## Comprobar la tienda

```bash
npm ci
npx playwright install chromium

# Todo: reglas, API, PostgreSQL, navegador y Docker
npm test

# Lo que no necesita Docker
npm run test:rapido
```

La versión sin defectos tiene que pasar todas las pruebas, y las demás, fallar
solo donde llevan un defecto. El resultado dice, para cada una, si es así. La
salida completa queda en `informes/`.

## Licencia

[MIT](LICENSE). Las tipografías Barlow y Barlow Semi Condensed tienen licencia
[SIL Open Font License](https://openfontlicense.org/).
