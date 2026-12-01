# Arquitectura de Base de Datos — KKbets E-Sports

## 1. Estrategia de Persistencia

Siguiendo el principio de **evolucionar el repositorio existente sin reemplazar su arquitectura sin justificación técnica**, KKbets E-Sports mantiene **MongoDB + Mongoose (v7.8)** como motor de base de datos documental con validación estricta de esquemas, referencias relacionales mediante `ObjectId` (`ref`), índices compuestos/únicos, script de migración de índices (`npm run migrate`) y seeder idempotente en modo DEMO (`npm run seed`).

> Para despliegues en AWS, se contempla **Amazon DocumentDB** (compatible con MongoDB) como reemplazo administrado directo, o bien migración a **Amazon RDS (PostgreSQL)** bajo el mismo modelo entidad-relación normalizado documentado a continuación.

---

## 2. Diagrama Entidad-Relación (21 Entidades)

```mermaid
erDiagram
    Roles ||--o{ Users : assigns
    Users ||--|| Wallets : owns
    Wallets ||--o{ WalletTransactions : records
    Users ||--o{ Bets : places
    Bets ||--|{ BetSelections : contains
    Users ||--o{ UserAchievements : unlocks
    Rewards ||--o{ UserAchievements : defines
    Users ||--o{ Notifications : receives
    Users ||--o{ ChatMessages : writes
    ChatRooms ||--o{ ChatMessages : groups
    Users ||--o{ AuditLogs : triggers

    Games ||--o{ Teams : has
    Games ||--o{ Players : plays
    Games ||--o{ Tournaments : organizes
    Games ||--o{ Matches : hosts
    Teams ||--o{ Players : rosters
    Tournaments ||--o{ Matches : schedules
    Teams ||--o{ Matches : home_or_away
    Matches ||--o{ MatchMaps : consists_of
    Matches ||--o{ BettingMarkets : exposes
    BettingMarkets ||--|{ MarketSelections : offers
    MarketSelections ||--o{ BetSelections : selected_in
    Matches ||--o| ChatRooms : match_chat
```

---

## 3. Catálogo de Entidades, Claves e Índices

| # | Colección | Clave Primaria | Claves Foráneas (`ObjectId`) | Índices y Restricciones Clave |
| :- | :--- | :--- | :--- | :--- |
| 1 | `roles` | `_id` | — | `name` (UNIQUE, enum: `USER`, `MODERATOR`, `ADMIN`, `SUPER_ADMIN`) |
| 2 | `users` | `_id` | `role -> roles`, `preferences.favoriteTeamId -> teams` | `email` (UNIQUE), `username` (UNIQUE), `points: -1`, `points >= 0` |
| 3 | `games` | `_id` | — | `slug` (UNIQUE: `lol`, `valorant`, `cs2`, `dota2`) |
| 4 | `teams` | `_id` | `game -> games` | `slug` (UNIQUE), `region`, `league`, `winRate` (0-100) |
| 5 | `players` | `_id` | `team -> teams`, `game -> games` | `(team, ign)` UNIQUE |
| 6 | `tournaments` | `_id` | `game -> games`, `teams[] -> teams`, `standings.team -> teams` | `slug` (UNIQUE), `league`, `status` |
| 7 | `matches` | `_id` | `game -> games`, `tournament -> tournaments`, `teamHome/teamAway -> teams` | `externalId` (sparse), `(status, scheduledAt)`, `(tournament, scheduledAt)` |
| 8 | `matchmaps` | `_id` | `match -> matches`, `winnerTeam -> teams` | `(match, mapNumber)` UNIQUE |
| 9 | `bettingmarkets` | `_id` | `match -> matches` | `(match, type)` UNIQUE (12 mercados LoL), `status` |
| 10 | `marketselections` | `_id` | `market -> bettingmarkets`, `match -> matches` | `(market, key)` UNIQUE, `odds >= 1.01` |
| 11 | `bets` | `_id` | `user -> users` | `idempotencyKey` (UNIQUE sparse anti-doble envío), `(user, createdAt: -1)`, `stake >= 10` |
| 12 | `betselections` | `_id` | `bet -> bets`, `match -> matches`, `market -> bettingmarkets`, `selection -> marketselections` | `(bet, market)` UNIQUE (evita duplicar mercado en un mismo ticket) |
| 13 | `wallets` | `_id` | `user -> users` | `user` (UNIQUE), `balance >= 0`, `currency = 'KKB'` |
| 14 | `wallettransactions` | `_id` | `wallet -> wallets`, `user -> users` | `(user, createdAt: -1)`, `type`, `referenceId` |
| 15 | `rewards` | `_id` | — | `code` (UNIQUE), `type` |
| 16 | `userachievements` | `_id` | `user -> users`, `reward -> rewards` | `(user, reward, claimKey)` UNIQUE (impide reclamos duplicados) |
| 17 | `notifications` | `_id` | `user -> users` | `(user, createdAt: -1)`, `read` |
| 18 | `chatrooms` | `_id` | `match -> matches` (opcional) | `slug` (UNIQUE: `general`, `match-<id>`) |
| 19 | `chatmessages` | `_id` | `room -> chatrooms`, `user -> users`, `deletedBy -> users` | `(room, createdAt: -1)`, `isDeleted` |
| 20 | `leaderboards` | `_id` | `entries.user -> users` | `(period, periodKey)` UNIQUE |
| 21 | `auditlogs` | `_id` | `actor -> users` | `action`, `targetType`, `createdAt: -1` |

---

## 4. Inicialización Segura de Administrador

El sistema **no contiene contraseñas escritas en el código fuente**. Al ejecutar `npm run seed` o iniciar el servidor:

1. Se comprueba si existe algún usuario con rol `ADMIN` o `SUPER_ADMIN`.
2. Si no existe, se leen `ADMIN_EMAIL`, `ADMIN_USERNAME` y `ADMIN_PASSWORD` desde las variables de entorno (`.env` o AWS Secrets Manager).
3. Si `ADMIN_PASSWORD` no fue provista, se genera una contraseña criptográfica aleatoria única con `crypto.randomBytes(12).toString('base64url')`, se almacena únicamente su hash `bcryptjs` (12 rondas) y se imprime por única vez en la consola de arranque.

---

## 5. Comandos de Migración y Datos Semilla

```bash
# Sincronizar índices de las 21 colecciones y roles por defecto
npm run migrate

# Cargar datos semilla en modo DEMO (equipos LoL, torneos, partidas, 12 mercados, recompensas)
npm run seed
```
