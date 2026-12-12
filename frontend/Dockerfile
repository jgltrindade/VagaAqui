# Site do VagaAqui: build de produção do Angular servido pelo Caddy (que também faz o HTTPS e
# encaminha /api para a API). A configuração do Caddy fica em deploy/Caddyfile, montada pelo Compose.
FROM node:24-alpine AS build
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

COPY . .
RUN npx ng build --configuration production

FROM caddy:2-alpine
COPY --from=build /app/dist/vagaaqui/browser /srv
