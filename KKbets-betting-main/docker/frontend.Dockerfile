# Stage 1: Build KKbets E-Sports Frontend (React 18 + Redux + TypeScript)
FROM node:20-alpine AS builder
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci --legacy-peer-deps --no-audit --no-fund

COPY nx.json workspace.json tsconfig.base.json babel.config.json ./
COPY libs/api-interfaces ./libs/api-interfaces
COPY apps/kkbets ./apps/kkbets

# Leave NX_APP_API_URL empty so frontend calls same-origin /api proxied by Nginx
ENV NX_APP_API_URL=
RUN npx nx build kkbets --configuration=production

# Stage 2: Nginx Static SPA + Reverse Proxy to Backend & Socket.io
FROM nginx:1.27-alpine AS runner

RUN rm -f /etc/nginx/conf.d/default.conf
COPY docker/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=builder /app/dist/apps/kkbets /usr/share/nginx/html

EXPOSE 80

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD wget -qO- http://127.0.0.1:80/healthz || exit 1

CMD ["nginx", "-g", "daemon off;"]
