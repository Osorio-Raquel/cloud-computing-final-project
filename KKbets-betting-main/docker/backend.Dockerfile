# Stage 1: Build KKbets E-Sports Backend (Express + TypeScript + Socket.io)
FROM node:20-alpine AS builder
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci --legacy-peer-deps --no-audit --no-fund

COPY nx.json workspace.json tsconfig.base.json babel.config.json ./
COPY libs/api-interfaces ./libs/api-interfaces
COPY apps/api ./apps/api

RUN npx nx build api --configuration=production

# Stage 2: Lightweight Production Runtime
FROM node:20-alpine AS runner
WORKDIR /app

ENV NODE_ENV=production
ENV PORT=3333

# Install production dependencies only (no devDependencies, no .env copied)
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --legacy-peer-deps --no-audit --no-fund && npm cache clean --force

COPY --from=builder /app/dist/apps/api ./dist/apps/api

# Download AWS DocumentDB / RDS Global TLS CA Bundle for encrypted AWS DB connections
RUN mkdir -p /app/certs && \
    wget -qO /app/certs/global-bundle.pem https://truststore.pki.rds.amazonaws.com/global/global-bundle.pem

# Run as non-root user for container security
RUN addgroup -S kkbets && adduser -S kkbets -G kkbets && chown -R kkbets:kkbets /app
USER kkbets

EXPOSE 3333

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD wget -qO- http://127.0.0.1:3333/api/health || exit 1

CMD ["node", "dist/apps/api/main.js"]
