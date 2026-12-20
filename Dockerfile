# syntax=docker/dockerfile:1

FROM node:22-alpine AS build
WORKDIR /site

COPY package.json package-lock.json ./
RUN npm ci

COPY . .
RUN npm run build:spa

FROM caddy:2-alpine

COPY --from=build /site/*.html /srv/
COPY --from=build /site/fixture-client.js /srv/
COPY --from=build /site/assets /srv/assets
COPY --from=build /site/items /srv/items
COPY --from=build /site/dist-spa /srv/dist-spa
COPY Caddyfile /etc/caddy/Caddyfile

EXPOSE 80
