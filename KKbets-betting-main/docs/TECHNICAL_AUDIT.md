# KKbets — Auditoría Técnica Inicial (Fase 1)

**Fecha de auditoría:** Diciembre 2026  
**Repositorio base:** [Ryczko/KKbets-betting](https://github.com/Ryczko/KKbets-betting)  
**Objetivo de transformación:** **KKbets E-Sports: Virtual Betting & Prediction Platform** (enfoque principal en League of Legends, extensible a Valorant, Counter-Strike 2 y Dota 2, 100% moneda virtual sin valor monetario).

---

## 1. Arquitectura Actual

El repositorio está estructurado como un **monorepo Nx v14.4.3** con tres paquetes principales y una suite E2E:

- **`apps/api`**: Backend REST + WebSockets construido en **Node.js + Express 4 + TypeScript + Mongoose 5 (MongoDB) + Passport.js + Socket.io 4**. Sirve los endpoints bajo `/api/*` y también sirve estáticamente el build del frontend (`dist/apps/kkbets`) para despliegue monolítico estilo Heroku/Render.
- **`apps/kkbets`**: Single Page Application en **React 18 + TypeScript + Redux 4 + React Router v6 + Styled Components + Material UI v5 + Socket.io Client**.
- **`libs/api-interfaces`**: Librería compartida de interfaces y enumeraciones TypeScript (`@kkbets/api-interfaces`) consumida tanto por el frontend como por el backend.
- **`apps/kkbets-e2e`**: Esqueleto básico de pruebas Cypress (solo test placeholder de ejemplo).

### Flujo de datos actual
```
Browser (React + Redux + Styled Components)
  ├── REST (Axios con withCredentials: true) ──► Express API (/api/*) ──► MongoDB (Mongoose)
  └── WebSocket (Socket.io-client)            ──► Socket.io Server (broadcast global)
```

---

## 2. Tecnologías y Versiones Detectadas

| Capa | Tecnología | Versión en `package.json` | Observación en entorno actual (Node 22.15) |
| :--- | :--- | :--- | :--- |
| Monorepo / Build | Nx (`@nrwl/*`) | `14.4.3` | Webpack 5; requiere validar compatibilidad con Node 22 |
| Frontend | React / React DOM | `18.2.0` | Estable y vigente |
| Lenguaje | TypeScript | `~4.7.2` | Estable; tipos compatibles con React 18 |
| Estado | Redux + React-Redux | `4.2.0` / `8.0.2` | `redux-devtools-extension` obsoleto (migrado a `@redux-devtools/extension`) |
| Enrutado | React Router DOM | `6.3.0` | Funcional |
| UI / Estilos | MUI v5 + Styled Components | `5.9.2` / `5.3.5` | `@mui/lab` en versión alpha (`5.0.0-alpha.92`) |
| Backend | Express | `4.17.2` | Funcional; falta `helmet`, `cors` configurable, `express-rate-limit` |
| Autenticación | Passport + JWT + Google OAuth | `0.6.0` / `4.0.0` / `2.0.0` | Solo soporta Google OAuth; sin registro/login local |
| Base de Datos | MongoDB + Mongoose | `5.12.7` | **Obsoleto**: opciones `useFindAndModify`/`useCreateIndex` deprecadas y problemas con MongoDB 7+ |
| Tiempo Real | Socket.io / client | `4.5.1` | Funcional, pero sin salas, presencia ni autenticación |
| Validación | Joi | `17.6.0` | Presente, pero subutilizada en varios controladores |
| Testing | Jest / Testing Library / Cypress | `27.5.1` / `13.3.0` / `9.1.0` | Sin pruebas reales implementadas |

---

## 3. Estructura del Proyecto

```text
KKbets-betting-main/
├── apps/
│   ├── api/src/
│   │   ├── main.ts                  # Servidor Express + conexión MongoDB + Socket.io
│   │   └── app/
│   │       ├── controllers/         # bonus, category, coupon, event, message, team, user
│   │       ├── middleware/          # passport, isAuthenticated, checkAdminPermissions
│   │       ├── models/              # Badge, Category, Coupon, Event, Message, Team, User, UsersEvent
│   │       ├── routes/              # index, bonus, categories, coupons, events, google, me, messages, teams, users
│   │       ├── services/            # coupon.ts, event.ts
│   │       └── util/                # socket.ts
│   ├── kkbets/src/
│   │   ├── main.tsx                 # Redux store + ThemeProvider + MuiThemeProvider
│   │   └── app/
│   │       ├── components/          # Auth, Avatar, Banner, Button, Currency, Loader, Logo, Modal...
│   │       ├── context/             # AuthContext (verifica /api/me)
│   │       ├── features/            # admin, chat, coupons, couponsHistory, dailyBonus, events, ranking...
│   │       ├── layouts/             # PageContainer, TopNavigation, LeftNavigation, MainView, RightPanel, MobileNavigation
│   │       ├── pages/               # MainPage, Ranking, Chat, CouponsList, UserPage, EditProfile, AdminPage
│   │       ├── store/               # Redux actions y reducer del cupón
│   │       └── utilities/           # axiosConfig, dateUtils, theme
│   └── kkbets-e2e/                  # Cypress boilerplate
├── libs/api-interfaces/             # Tipos compartidos (@kkbets/api-interfaces)
├── Procfile                         # Configuración heredada de Heroku
└── .env.example                     # Variables de entorno mínimas
```

---

## 4. Funcionalidades Existentes (Estado Real)

| Funcionalidad | Estado | Detalle |
| :--- | :--- | :--- |
| Autenticación Google OAuth | Parcial | Única forma de login; **crashea al arrancar** si faltan `GOOGLE_API_CLIENT` / `GOOGLE_CLIENT_SECRET`. Sin registro/login con email y contraseña, sin logout, sin recuperación de contraseña. |
| Partidos deportivos (fútbol) | Básica | Modelo `Event` orientado a fútbol (Euro 2020) con solo 3 cuotas fijas (`home`, `draw`, `away`). Sin torneos, fases, mapas ni mercados de E-Sports. |
| Cupón de apuestas (Bet Slip) | Básica | Permite añadir 1 selección por evento (solo `WINNER`) y apostar puntos con un monto fijo mínimo de 20. |
| Liquidación de apuestas | Básica / Con bugs | Resuelve eventos al registrar marcador Home/Away, pero sin protección idempotente ni devoluciones (`VOID`). |
| Ranking | Básica | Top 10 ordenado únicamente por `points`. Sin filtros por periodo ni estadísticas de aciertos/racha. |
| Bono diario | Básica | Entrega 50 puntos cada 24h (responde erróneamente `"50$ was received"`). Sin misiones, logros ni rachas. |
| Chat en tiempo real | Básica / Insegura | Chat único global con Socket.io. Sin salas por partida, sin lista de usuarios conectados, sin moderación. |
| Perfil de usuario | Básica | Permite cambiar username y visibilidad de avatar; visualiza badges estáticos. |
| Panel de administración | Incompleta | Solo gestiona categorías, equipos, eventos y resultados. Las pestañas `Users` e `Interface` son placeholders vacíos (`"Place for users management"`). |

---

## 5. Errores, Vulnerabilidades y Deuda Técnica Encontrados

### Críticos (Seguridad e Integridad)
1. **Suplantación de identidad en Chat (`apps/api/src/app/controllers/message.ts:40`)**: `postMessage` toma `data.user` directamente de `req.body` en lugar de `req.user._id`, permitiendo enviar mensajes haciéndose pasar por cualquier usuario.
2. **Fuga de datos de cupones (`apps/api/src/app/controllers/coupon.ts:21`)**: `getCoupon` no valida que el cupón pertenezca a `req.user._id` ni si el usuario es admin.
3. **Condición de carrera en apuestas y bono diario (`controllers/coupon.ts:95-102`, `controllers/bonus.ts:7-11`)**: La validación de saldo y descuento (`wallet - amount`) no es atómica ni transaccional. Dos peticiones concurrentes pueden producir saldo negativo o doble cobro de bono.
4. **Cuelgue indefinido en Passport JWT (`apps/api/src/app/middleware/passport.ts:18-20`)**: Si `User.findById` retorna `null`, nunca se invoca `done(null, false)`, dejando la petición HTTP colgada hasta timeout.
5. **Fallo de arranque sin credenciales Google (`middleware/passport.ts:24-30`)**: Instanciar `GoogleStrategy` sin `clientID` lanza una excepción fatal al iniciar la API.
6. **Cookie JWT sin flags de seguridad (`routes/google.ts:17`)**: Se establece `res.cookie('jwt', token)` sin `httpOnly`, `sameSite` ni `secure` en producción, y `JWT_PRIVATE_KEY` cae a un secreto débil por defecto (`'privateKey'`).

### Errores Funcionales (Bugs)
7. **Error lógico en validación de marcador (`controllers/event.ts:83`)**: `if (teamHomeScore === undefined || !teamAwayScore === undefined)` evalúa `!teamAwayScore === undefined` siempre como `false`, ignorando marcadores faltantes.
8. **Double response en rate-limit de chat (`controllers/message.ts:35-37`)**: Falta `return` tras `res.status(429).send('Too many requests')`, guardando el mensaje igualmente y provocando `ERR_HTTP_HEADERS_SENT`.
9. **Persistencia parcial en creación de cupones (`controllers/coupon.ts:79-93`)**: Si falla la validación de una selección intermedia, los `UsersEvent` anteriores ya se guardaron como registros huérfanos.
10. **Typo en esquemas Mongoose (`models/Event.ts`, `models/UsersEvent.ts`)**: Usa `require: true` en lugar de `required: true`, dejando campos obligatorios sin validación en BD.
11. **Fechas por defecto congeladas (`models/User.ts:34,38`)**: `default: new Date()` se evalúa una sola vez al cargar el módulo en lugar de usar `default: Date.now`.
12. **Código HTTP erróneo en permisos admin (`middleware/checkAdminPermissions.ts:8`)**: Devuelve `400 Bad Request` en vez de `403 Forbidden` y crashea si `user` es `null`.
13. **CORS rígido (`apps/api/src/main.ts:20`)**: Origen fijado a `http://localhost:4200`, impidiendo despliegue en Docker/Nginx o dominios cloud.
14. **Dependencias obsoletas y sin Docker/Tests**: `mongoose@5.12.7` incompatible con funciones modernas de MongoDB 7+, sin Dockerfiles, sin `docker-compose.yml`, sin seed ni tests reales.

---

## 6. Plan de Conservación, Modificación y Nuevas Funcionalidades

### Qué se conserva
- Estructura monorepo **Nx** (`apps/api`, `apps/kkbets`, `libs/api-interfaces`).
- Stack base exigido: **React 18, TypeScript, Node.js, Express, Redux, Passport.js, Socket.io y MongoDB/Mongoose**.
- Convención de autenticación por JWT en cookie + cabecera Bearer opcional y contexto global `AuthContext`.
- Separación en capas (`models`, `controllers`, `services`, `routes`, `middleware`).

### Qué se modifica y corrige
- Actualización de `mongoose` a versión compatible con Node 22 y MongoDB 7+, añadiendo `bcryptjs`, `helmet`, `cors`, `express-rate-limit` y `uuid`.
- Corrección de los 14 errores y vulnerabilidades auditados.
- Evolución completa de los esquemas de base de datos para soportar E-Sports (21 colecciones/entidades con índices, restricciones, migración de índices y seeder idempotente en modo DEMO).
- Rediseño integral de la UI con identidad **KKbets E-Sports** (azul marino profundo, negro obsidiana, azul eléctrico, morado neón y cian).
- Motor de apuestas transaccional/atómico con 12 mercados de League of Legends, apuestas Single/Multiple/Accumulator, protección contra doble envío (`idempotencyKey`), liquidación idempotente y devolución en anulaciones (`VOID`).

### Nuevas funcionalidades a implementar
- **Autenticación completa**: Registro, Login con email/password (`bcryptjs`), Google OAuth condicional por variables de entorno, recuperación de contraseña, cierre de sesión, edición de perfil y preferencias.
- **Ecosistema E-Sports & League of Legends**: Juegos (LoL activo + arquitectura extensible a Valorant, CS2, Dota 2), Equipos pro (T1, Gen.G, Hanwha Life Esports, G2 Esports, Fnatic, Bilibili Gaming, Top Esports, Cloud9) con rosters de jugadores y estadísticas, Torneos (LCK, LPL, LEC, LCS, Worlds, MSI) con clasificaciones, Partidas (Bo1/Bo3/Bo5, estados Upcoming/Live/Finished/Cancelled, mapas) y capa de proveedores desacoplada (Demo Seed + adaptador PandaScore/Riot API vía env vars).
- **12 Mercados de apuestas LoL** con cuotas administradas exclusivamente en backend.
- **Monedero virtual (10.000 KKB Points iniciales)** con historial auditable de transacciones (`WalletTransactions`).
- **Rankings multi-periodo** (Global, Semanal, Mensual, Temporada) con aciertos, % winrate y racha.
- **Recompensas y gamificación**: Bono diario con racha, misiones, logros, medallas y recompensas por actividad con protección anti-duplicado.
- **Chat Socket.io avanzado**: Salas general + por partida, lista de usuarios conectados, anti-spam, eliminación de mensajes y bloqueo de usuarios.
- **Notificaciones en tiempo real** (apuesta confirmada, liquidada, partida iniciada, bono, logros).
- **Panel administrativo RBAC completo**: Gestión de usuarios/roles, torneos, equipos, partidas, mercados, cuotas, resultados, liquidación, transacciones, moderación de chat, estadísticas y logs de auditoría (`AuditLogs`).
- **Infraestructura Cloud & Entrega Final**: Pruebas automatizadas (Jest + Supertest + Testing Library + Playwright), Dockerfiles multi-stage + `docker-compose.yml` (Frontend Nginx + Backend + MongoDB + Redis), arquitectura AWS (ECR, ECS Fargate, ALB, RDS/DocumentDB, CloudWatch, IAM, Secrets Manager) y documentación académica (PDF, PPTX, HTML y guía de demo).
