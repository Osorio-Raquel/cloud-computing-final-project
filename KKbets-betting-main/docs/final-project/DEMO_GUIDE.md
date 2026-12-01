# Guía de Demostración Funcional — KKbets E-Sports

Esta guía paso a paso permite demostrar los **9 escenarios obligatorios** de la plataforma durante la presentación del proyecto final.

---

## Preparación previa

### Opción A: Ejecución Local (Node.js + MongoDB)
```bash
npm install --legacy-peer-deps
npm run seed        # Genera el admin inicial e imprime su contraseña única si no está en .env
npm run build       # Compila frontend y backend
node dist/apps/api/main.js
# Abrir navegador en: http://localhost:3333
```

### Opción B: Ejecución en Docker Compose
```bash
docker compose up --build -d
docker compose ps
docker compose logs backend   # Consultar contraseña única del admin si no se definió ADMIN_PASSWORD
# Abrir navegador en: http://localhost:8080
```

---

## Guión de Demostración en Vivo (9 Pasos)

1. **Registro e inicio de sesión (`/register`)**:
   - Crear una cuenta nueva (ej. `DemoSummoner` / `demo@kkbets.esports`).
   - Mostrar que el saldo inicial de **10,000 KKB Points** (moneda virtual sin valor monetario) aparece inmediatamente en la barra superior.

2. **Consulta de partidos de League of Legends (`/matches` y `/lol`)**:
   - Mostrar la partida en directo (**T1 vs Gen.G — BO5 1:1**) con kills, dragones y barones.
   - Visitar **League of Legends** para mostrar los 8 equipos pro (T1, Gen.G, HLE, G2, Fnatic, BLG, TES, C9), sus rosters (Faker, Chovy, Caps, Bin...) y la arquitectura extensible a Valorant, CS2 y Dota 2.

3. **Selección de un mercado (`/matches/:id`)**:
   - Abrir un partido próximo (ej. **T1 vs BLG**) y mostrar los **12 mercados disponibles** (Ganador, Mapa 1/2, Resultado Exacto, Total Mapas, First Blood, 1ª Torre, 1er Dragón, 1er Barón, Más Kills, Hándicap y Duración).
   - Seleccionar 1 o 2 cuotas y observar su adición instantánea al **Bet Slip** (Redux).

4. **Realización de una apuesta virtual (`Bet Slip`)**:
   - Introducir `500` KKB Points, verificar cuota combinada y ganancia potencial.
   - Pulsar **Confirmar Apuesta** (cálculo y validación atómica en backend con protección de idempotencia).

5. **Consulta del historial y actualización de puntos (`/my-bets`)**:
   - Confirmar que el saldo bajó a `9,500 KKB` y que el boleto aparece como `PENDING` con la cuota bloqueada al momento de la apuesta.
   - Abrir la pestaña **Movimientos** para mostrar el asiento auditable `BET_STAKE` en `WalletTransactions`.

6. **Recompensas y Chat en tiempo real (`/rewards` y `/chat`)**:
   - Reclamar el **Bono Diario** (+500 KKB) y demostrar que intentar reclamarlo de nuevo es rechazado.
   - Enviar un mensaje en la sala general o en la sala del partido en **Chat en Vivo** (Socket.io).

7. **Ranking (`/ranking`)**:
   - Alternar entre clasificaciones **Global**, **Semanal**, **Mensual** y **Temporada 2026**.

8. **Panel Administrativo y Liquidación (`/admin`)**:
   - Iniciar sesión con la cuenta de administrador (`admin@kkbets.esports`).
   - Demostrar que un usuario normal recibe `403 Forbidden`.
   - En **Partidas y Liquidación**, registrar el marcador final del partido apostado y pulsar **Registrar y Liquidar**.
   - Comprobar el abono automático de puntos al jugador ganador, la notificación en tiempo real y el registro en **Logs de Auditoría**.

9. **Ejecución en Docker**:
   - Ejecutar `docker compose ps` y `curl http://localhost:3333/api/health` mostrando los 4 contenedores saludables (`frontend`, `backend`, `mongodb`, `redis`).
