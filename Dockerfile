# Una construcción para todo: `servicios` lleva la API, la pasarela y el correo; `web`, la interfaz.
FROM node:26-alpine AS construir
WORKDIR /tienda
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --no-audit --no-fund
COPY tsconfig.json ./
COPY herramientas/construir.ts herramientas/
COPY defectos defectos
COPY src src
ARG VERSION=1.0
RUN node herramientas/construir.ts "$VERSION" && mv "salida/$VERSION" salida/elegida

FROM node:26-alpine AS servicios
ENV NODE_ENV=production
WORKDIR /tienda
COPY --from=construir /tienda/salida/elegida/servicios ./
USER node
CMD ["node", "api.mjs"]

FROM nginx:stable-alpine AS web
COPY web.conf /etc/nginx/conf.d/default.conf
COPY --from=construir /tienda/salida/elegida/web /usr/share/nginx/html
