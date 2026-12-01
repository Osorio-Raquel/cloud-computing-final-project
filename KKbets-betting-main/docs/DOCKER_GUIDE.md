# Guía de Dockerización — KKbets E-Sports

## 1. Arquitectura de Contenedores

La plataforma se compone de **4 servicios orquestados** en una red interna aislada (`kkbets_net`):

1. **`frontend` (`nginx:1.27-alpine`)**: Sirve el bundle estático de producción de React 18 (puerto `8080 -> 80`) y actúa como reverse proxy para `/api/*` y WebSockets `/socket.io/*` hacia `backend:3333`.
2. **`backend` (`node:20-alpine`)**: Ejecuta el servidor Express + TypeScript + Passport + Socket.io (puerto `3333`) con usuario no-root (`kkbets`).
3. **`mongodb` (`mongo:7`)**: Base de datos persistente con volumen `kkbets_mongo_data` y healthcheck nativo.
4. **`redis` (`redis:7-alpine`)**: Almacén en memoria con persistencia AOF (`kkbets_redis_data`) para caché, sesiones y escalabilidad horizontal de Socket.io.

> **Seguridad de imágenes:** `.dockerignore` bloquea la copia de `.env` y credenciales locales dentro de los contenedores. Las claves se inyectan exclusivamente por variables de entorno en tiempo de ejecución.

---

## 2. Comandos Esenciales

### Levantar toda la plataforma
```bash
docker compose up --build -d
```
Accesos tras iniciar:
- **Aplicación Web (Frontend + Proxy API):** http://localhost:8080
- **API Directa + Healthcheck:** http://localhost:3333/api/health

### Verificar estado y healthchecks
```bash
docker compose ps
```

### Consultar logs en tiempo real
```bash
# Todos los servicios
docker compose logs -f

# Solo backend (útil para ver contraseña única generada del admin en el primer arranque)
docker compose logs -f backend

# Solo frontend (Nginx)
docker compose logs -f frontend
```

### Ejecutar migraciones / semilla manualmente
El backend ejecuta automáticamente la creación de índices y carga DEMO cuando la base de datos inicia vacía (`AUTO_SEED=true`). También puedes ejecutarlo manualmente desde el host o dentro del contenedor:
```bash
# Desde el host apuntando a MongoDB del stack Docker (puerto 27018):
MONGODB_URI=mongodb://127.0.0.1:27018/KKBetsEsports npm run migrate
MONGODB_URI=mongodb://127.0.0.1:27018/KKBetsEsports npm run seed
```

### Detener los servicios (conservando datos persistentes)
```bash
docker compose down
```

### Detener y eliminar volúmenes (reinicio limpio desde cero)
```bash
docker compose down -v
```
