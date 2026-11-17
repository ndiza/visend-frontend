# syntax=docker/dockerfile:1
# Image du frontend VISEND : build Vite, puis fichiers statiques servis par Nginx (non root, port 8080).

FROM node:26.13.1-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY . .
ARG VITE_API_BASE_URL=/api/v1
ENV VITE_API_BASE_URL=${VITE_API_BASE_URL}
# Numéro WhatsApp du support (public, pas un secret), intégré au JavaScript au build (DEC-89).
ARG VITE_SUPPORT_WHATSAPP=
ENV VITE_SUPPORT_WHATSAPP=${VITE_SUPPORT_WHATSAPP}
RUN npm run build

FROM nginxinc/nginx-unprivileged:1.30.6-alpine AS runtime
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=3s --retries=3 \
    CMD wget -q -O /dev/null http://127.0.0.1:8080/ || exit 1
