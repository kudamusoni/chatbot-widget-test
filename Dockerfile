# syntax=docker/dockerfile:1

FROM node:22-alpine AS build
WORKDIR /site

COPY package.json package-lock.json ./
RUN npm ci

COPY . .
RUN npm run build:spa

FROM caddy:2-alpine

COPY --from=build /site /srv
COPY Caddyfile /etc/caddy/Caddyfile

EXPOSE 80
