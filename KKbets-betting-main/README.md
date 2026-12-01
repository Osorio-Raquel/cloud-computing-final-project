# KKbets E-Sports: Virtual Betting & Prediction Platform

> Plataforma profesional de apuestas y predicciones **100% virtuales** (sin dinero real, sin depósitos ni retiros) especializada en **League of Legends** y preparada para escalar a Valorant, Counter-Strike 2 y Dota 2.

---

## Tabla de Contenidos

1. [Resumen y Funcionalidades](#1-resumen-y-funcionalidades)
2. [Requisitos Previos](#2-requisitos-previos)
3. [Cómo Levantar el Proyecto en Local](#3-cómo-levantar-el-proyecto-en-local)
4. [Cómo Levantar el Proyecto con Docker Compose](#4-cómo-levantar-el-proyecto-con-docker-compose)
5. [Configurar la Base de Datos en AWS (Paso a Paso)](#5-configurar-la-base-de-datos-en-aws-paso-a-paso)
6. [Despliegue Completo en AWS (ECR + ECS Fargate + ALB + Secrets Manager)](#6-despliegue-completo-en-aws-ecr--ecs-fargate--alb--secrets-manager)
7. [Integración Continua y Despliegue Automático con GitHub Actions (CI/CD)](#7-integración-continua-y-despliegue-automático-con-github-actions-cicd)
8. [Variables de Entorno](#8-variables-de-entorno)
9. [Pruebas Automatizadas y Comandos Útiles](#9-pruebas-automatizadas-y-comandos-útiles)
10. [Solución de Problemas (Troubleshooting)](#10-solución-de-problemas-troubleshooting)
11. [Documentación del Proyecto Final](#11-documentación-del-proyecto-final)

---

## 1. Resumen y Funcionalidades

- **Ecosistema League of Legends**: 8 equipos pro (`T1`, `Gen.G`, `Hanwha Life Esports`, `G2 Esports`, `Fnatic`, `Bilibili Gaming`, `Top Esports`, `Cloud9`), rosters con estadísticas (KDA, CS/m, KP%), 6 torneos (`LCK`, `LPL`, `LEC`, `LCS`, `MSI`, `Worlds`) y partidas Bo1/Bo3/Bo5.
- **12 Mercados de Predicción LoL**: Ganador, Mapa 1, Mapa 2, Resultado exacto, Total de mapas, First Blood, 1ª Torre, 1er Dragón, 1er Barón, Más Kills, Hándicap de Kills y Duración. Cuotas calculadas y validadas exclusivamente en backend.
- **Motor de Apuestas Virtuales Seguro**: 10,000 KKB Points iniciales, Bet Slip en Redux (`Single`, `Multiple`, `Accumulator`), descuento atómico (`balance >= stake`), idempotencia anti-doble envío, liquidación única sin pagos duplicados y devolución automática en anulaciones (`VOID`).
- **Comunidad y Gamificación**: Rankings (Global, Semanal, Mensual, Temporada), recompensas anti-duplicado (bono diario con racha, misiones, logros, medallas), estadísticas con gráfica histórica, chat en tiempo real con Socket.io por salas + moderación, notificaciones push y panel administrativo RBAC con `AuditLogs`.
- **Base de Datos (21 colecciones)**: Compatible con **MongoDB local**, **Amazon DocumentDB (AWS)** con TLS `global-bundle.pem` automático y **MongoDB Atlas hospedado en AWS**.

---

## 2. Requisitos Previos

| Herramienta | Versión Recomendada | Uso |
| :--- | :--- | :--- |
| **Node.js & npm** | Node 20+ / 22+ | Ejecución local, compilación Nx y pruebas |
| **MongoDB** *(o BD en AWS)* | MongoDB 7+ | Persistencia local (si no usas Docker ni AWS) |
| **Docker & Docker Compose** | Docker 24+ / Compose v2+ | Contenedores locales y builds para ECR |
| **AWS CLI v2** *(para cloud)* | 2.x | Crear DocumentDB, ECR, ECS Fargate y Secrets Manager |
| **Cuenta GitHub** *(para CI/CD)* | — | Ejecutar workflows de GitHub Actions |

---

## 3. Cómo Levantar el Proyecto en Local

### Paso 1: Configurar variables de entorno
En PowerShell (Windows) o Bash (Linux/macOS), copia el archivo de ejemplo:
```powershell
Copy-Item .env.example .env
```
Edita `.env` y define al menos `JWT_PRIVATE_KEY`, `MONGODB_URI` y opcionalmente `ADMIN_PASSWORD`.

### Paso 2: Instalar dependencias
```powershell
npm install --legacy-peer-deps
```

### Paso 3: Crear índices y cargar datos iniciales (Modo DEMO + Admin seguro)
```powershell
npm run seed
```
> **Nota sobre el usuario administrador:** No existen contraseñas hardcodeadas en el código. Si dejaste `ADMIN_PASSWORD` vacío en `.env`, `npm run seed` genera una contraseña segura aleatoria única y la imprime una sola vez en la terminal. Guárdala o define `ADMIN_PASSWORD` en `.env` antes del primer seed.

### Paso 4A: Ejecutar en Modo Producción Local (1 solo puerto: `3333`)
Compila frontend y backend, y sirve ambos desde Node.js:
```powershell
npm run build
node dist/apps/api/main.js
```
Abre en tu navegador:
- **Aplicación Web:** http://localhost:3333
- **Healthcheck API:** http://localhost:3333/api/health

### Paso 4B: Ejecutar en Modo Desarrollo con Hot-Reload (2 terminales)
**Terminal 1 (Backend API + Socket.io en `:3333`):**
```powershell
npm run start:api
```
**Terminal 2 (Frontend React con recarga automática en `:4200`):**
```powershell
npm run start:web
```
Abre en tu navegador: **http://localhost:4200**

---

## 4. Cómo Levantar el Proyecto con Docker Compose

El archivo `docker-compose.yml` levanta **4 servicios** en la red interna `kkbets_net`:
1. `frontend` (`nginx:1.27-alpine` en puerto **8080** con proxy hacia `/api` y `/socket.io`)
2. `backend` (`node:20-alpine` usuario no-root en puerto **3333** con certificado TLS AWS incluido)
3. `mongodb` (`mongo:7` con volumen persistente `kkbets_mongo_data`)
4. `redis` (`redis:7-alpine` con volumen persistente `kkbets_redis_data`)

### Comandos Docker
```powershell
# 1. Asegúrate de tener Docker Desktop iniciado (estado: Running)
# 2. Construir imágenes y levantar todos los contenedores en segundo plano:
docker compose up --build -d

# 3. Comprobar que los 4 servicios estén "healthy":
docker compose ps

# 4. Consultar logs (útil para ver la contraseña inicial del admin si no definiste ADMIN_PASSWORD):
docker compose logs -f backend

# 5. Abrir la plataforma:
#    Web:        http://localhost:8080
#    API Health: http://localhost:3333/api/health

# 6. Detener contenedores conservando los datos de MongoDB y Redis:
docker compose down

# (Opcional) Detener y borrar volúmenes para reiniciar desde cero:
docker compose down -v
```

---

## 5. Configurar la Base de Datos en AWS (Paso a Paso)

El backend ([apps/api/src/app/database/connectDb.ts](apps/api/src/app/database/connectDb.ts)) soporta conexión directa y cifrada TLS con **Amazon DocumentDB** (servicio nativo de AWS compatible con MongoDB/Mongoose) y también con **MongoDB Atlas ejecutándose en AWS**.

Tienes **2 opciones** según tu presupuesto y si necesitas conectarte desde tu PC local o solo desde ECS Fargate:

---

### Opción A (Nativa AWS): Amazon DocumentDB (Recomendada para Producción en VPC)

> **Importante:** Amazon DocumentDB vive dentro de subredes privadas de una Amazon VPC (no tiene IP pública por seguridad). Tus contenedores de **ECS Fargate** se conectan directamente dentro de la misma VPC, y desde tu PC local te conectas mediante un túnel SSH (bastión EC2) o AWS Client VPN.

#### Paso 1: Descargar el certificado TLS oficial de AWS (para conexión local)
*(En Docker ya viene incluido automáticamente en `/app/certs/global-bundle.pem` dentro de `docker/backend.Dockerfile`).*
```powershell
New-Item -ItemType Directory -Force -Path certs | Out-Null
Invoke-WebRequest -Uri "https://truststore.pki.rds.amazonaws.com/global/global-bundle.pem" -OutFile "certs/global-bundle.pem"
```

#### Paso 2: Crear Security Group y Cluster de Amazon DocumentDB (AWS CLI)
Asegúrate de haber configurado AWS CLI (`aws configure`):
```bash
export AWS_REGION=us-east-1
export VPC_ID=<tu-vpc-id>
export SUBNET_1=<tu-subnet-privada-a>
export SUBNET_2=<tu-subnet-privada-b>
export DOCDB_PASS="<elige-una-contrasena-segura-min-16-chars>"

# 1. Crear Security Group para DocumentDB (puerto 27017)
export DOCDB_SG=$(aws ec2 create-security-group \
  --group-name kkbets-docdb-sg \
  --description "Security Group para KKbets Amazon DocumentDB" \
  --vpc-id $VPC_ID \
  --region $AWS_REGION \
  --query 'GroupId' --output text)

# Permitir acceso al puerto 27017 desde tu VPC (o desde el Security Group de ECS Backend)
aws ec2 authorize-security-group-ingress \
  --group-id $DOCDB_SG \
  --protocol tcp \
  --port 27017 \
  --cidr 10.0.0.0/16 \
  --region $AWS_REGION

# 2. Crear Subnet Group para DocumentDB
aws docdb create-db-subnet-group \
  --db-subnet-group-name kkbets-docdb-subnets \
  --db-subnet-group-description "Subredes privadas KKbets DocumentDB" \
  --subnet-ids $SUBNET_1 $SUBNET_2 \
  --region $AWS_REGION

# 3. Crear el Cluster de Amazon DocumentDB (motor compatible MongoDB 5.0)
aws docdb create-db-cluster \
  --db-cluster-identifier kkbets-docdb-cluster \
  --engine docdb \
  --engine-version 5.0.0 \
  --master-username kkbetsadmin \
  --master-user-password "$DOCDB_PASS" \
  --vpc-security-group-ids $DOCDB_SG \
  --db-subnet-group-name kkbets-docdb-subnets \
  --storage-encrypted \
  --region $AWS_REGION

# 4. Crear la instancia primaria (db.t3.medium es la más económica en DocumentDB)
aws docdb create-db-instance \
  --db-instance-identifier kkbets-docdb-instance-1 \
  --db-instance-class db.t3.medium \
  --engine docdb \
  --db-cluster-identifier kkbets-docdb-cluster \
  --region $AWS_REGION

# 5. Esperar a que esté disponible y obtener el Endpoint:
aws docdb describe-db-clusters \
  --db-cluster-identifier kkbets-docdb-cluster \
  --query 'DBClusters[0].Endpoint' \
  --output text \
  --region $AWS_REGION
```

#### Paso 3: Guardar la cadena de conexión en AWS Secrets Manager
Reemplaza `<DOCDB_ENDPOINT>` con el resultado del comando anterior:
```bash
export MONGODB_URI="mongodb://kkbetsadmin:${DOCDB_PASS}@<DOCDB_ENDPOINT>:27017/KKBetsEsports?tls=true&replicaSet=rs0&readPreference=secondaryPreferred&retryWrites=false"

aws secretsmanager create-secret \
  --name kkbets/prod/mongodb-uri \
  --secret-string "$MONGODB_URI" \
  --region $AWS_REGION
```

#### Paso 4: Conectar desde tu PC local a DocumentDB (opcional, vía túnel SSH EC2)
Si quieres probar DocumentDB desde tu laptop antes de subir los contenedores a ECS:
```bash
# Abre un túnel SSH contra una instancia bastión EC2 dentro de la misma VPC:
ssh -i tu-llave.pem -L 27017:<DOCDB_ENDPOINT>:27017 ec2-user@<IP_PUBLICA_BASTION> -N
```
Y en tu `.env` local configura:
```env
MONGODB_URI=mongodb://kkbetsadmin:<PASS>@127.0.0.1:27017/KKBetsEsports?tls=true&tlsAllowInvalidHostnames=true&retryWrites=false
MONGODB_TLS=true
MONGODB_TLS_CA_FILE=./certs/global-bundle.pem
```

---

### Opción B (Gratis $0/mes sobre AWS): MongoDB Atlas en AWS `us-east-1`

Si deseas **costo $0/mes** para tu demostración académica con la base de datos alojada en servidores **AWS (`us-east-1`)** y accesible directamente desde tu PC local y desde AWS ECS Fargate sin túnel SSH:

1. Entra a [https://www.mongodb.com/atlas](https://www.mongodb.com/atlas) y crea una cuenta gratuita.
2. Haz clic en **Build a Database** → elige **M0 Free** → proveedor **AWS** → región **N. Virginia (`us-east-1`)**.
3. En **Database Access**, crea un usuario (`kkbetsadmin`) y contraseña segura.
4. En **Network Access**, añade tu IP actual (o `0.0.0.0/0` solo para pruebas/demo) o configura **VPC Peering** hacia tu VPC de AWS.
5. Copia el Connection String (`mongodb+srv://...`) y colócalo en tu `.env` local o en **AWS Secrets Manager** (`kkbets/prod/mongodb-uri`):
   ```env
   MONGODB_URI=mongodb+srv://kkbetsadmin:<PASSWORD>@cluster0.xxxxx.mongodb.net/KKBetsEsports?retryWrites=true&w=majority
   ```
6. Ejecuta `npm run seed` y `node dist/apps/api/main.js` — tu app local ya guardará todo en la nube de AWS.

---

## 6. Despliegue Completo en AWS (ECR + ECS Fargate + ALB + Secrets Manager)

Diagrama de arquitectura de referencia:
```text
Usuario → Internet (HTTPS/WSS) → Application Load Balancer (ALB)
        → Amazon ECS con AWS Fargate (Frontend Nginx / Backend Node.js)
        → Amazon DocumentDB (o Atlas en AWS) + ElastiCache Redis
```

### Paso 1: Crear repositorios en Amazon ECR
```bash
export AWS_REGION=us-east-1
export AWS_ACCOUNT_ID=$(aws sts get-caller-identity --query Account --output text)

aws ecr create-repository --repository-name kkbets-backend --image-scanning-configuration scanOnPush=true --region $AWS_REGION
aws ecr create-repository --repository-name kkbets-frontend --image-scanning-configuration scanOnPush=true --region $AWS_REGION
```

### Paso 2: Crear los Secretos en AWS Secrets Manager
```bash
aws secretsmanager create-secret --name kkbets/prod/jwt-secret --secret-string "$(openssl rand -hex 32)" --region $AWS_REGION
aws secretsmanager create-secret --name kkbets/prod/redis-url --secret-string "redis://<ELASTICACHE_ENDPOINT>:6379" --region $AWS_REGION
# (kkbets/prod/mongodb-uri ya creado en la sección 5)
```

### Paso 3: Crear grupos de logs en CloudWatch
```bash
aws logs create-log-group --log-group-name /ecs/kkbets-backend --region $AWS_REGION
aws logs create-log-group --log-group-name /ecs/kkbets-frontend --region $AWS_REGION
```

### Paso 4: Subir las imágenes Docker a Amazon ECR
```bash
chmod +x infra/aws/deploy-ecr.sh
AWS_ACCOUNT_ID=$AWS_ACCOUNT_ID AWS_REGION=$AWS_REGION ./infra/aws/deploy-ecr.sh
```

### Paso 5: Crear Cluster ECS Fargate y registrar Task Definitions
1. Reemplaza `<AWS_ACCOUNT_ID>` en [infra/aws/ecs-task-backend.json](infra/aws/ecs-task-backend.json) y [infra/aws/ecs-task-frontend.json](infra/aws/ecs-task-frontend.json).
2. Asegúrate de que el rol IAM `ecsTaskExecutionRole` tenga las políticas `AmazonECSTaskExecutionRolePolicy` y permiso `secretsmanager:GetSecretValue` sobre `kkbets/prod/*`.
3. Ejecuta:
```bash
aws ecs create-cluster --cluster-name kkbets-cluster --region $AWS_REGION
aws ecs register-task-definition --cli-input-json file://infra/aws/ecs-task-backend.json --region $AWS_REGION
aws ecs register-task-definition --cli-input-json file://infra/aws/ecs-task-frontend.json --region $AWS_REGION
```
4. En la consola de **Amazon ECS → `kkbets-cluster`**, crea los dos servicios Fargate (`kkbets-backend` y `kkbets-frontend`) conectados a un **Application Load Balancer (ALB)** con las siguientes reglas de enrutamiento:
   - `/api/*` y `/socket.io/*` → Target Group `kkbets-backend` (puerto `3333`, healthcheck `/api/health`, **Sticky Sessions activado** para Socket.io).
   - `/*` (regla por defecto) → Target Group `kkbets-frontend` (puerto `80`, healthcheck `/healthz`).

Más detalles de red, seguridad y estimación de costos mensuales (~$182/mes producción vs ~$20–$35/mes demo) en [docs/AWS_ARCHITECTURE.md](docs/AWS_ARCHITECTURE.md).

---

## 7. Integración Continua y Despliegue Automático con GitHub Actions (CI/CD)

El repositorio incluye **dos workflows listos para usar** en `.github/workflows/`:

1. **[`.github/workflows/ci.yml`](.github/workflows/ci.yml)** (*Integración Continua*):
   - Se dispara en cada `push` o `pull_request` hacia `main`, `master` o `develop`.
   - Levanta automáticamente un servicio `mongo:7` efímero con healthcheck.
   - Instala dependencias, compila frontend y backend (`npm run build`), ejecuta las **12 pruebas automatizadas** (`npm run test:api` y `npm run test:web`) y valida `docker compose config`.

2. **[`.github/workflows/deploy-aws.yml`](.github/workflows/deploy-aws.yml)** (*Despliegue Continuo a AWS*):
   - Se dispara en `push` a `main` o de forma manual desde la pestaña **Actions → Run workflow** (`workflow_dispatch`).
   - Primero ejecuta el workflow `ci.yml` (si falla algún test, **bloquea el despliegue**).
   - Inicia sesión en **Amazon ECR**, construye y sube las imágenes Docker de `backend` y `frontend` etiquetadas con el commit SHA y `latest`.
   - Actualiza ambos servicios en **Amazon ECS Fargate** (`--force-new-deployment`) y espera hasta que AWS confirme estabilidad (`aws ecs wait services-stable`).

### Cómo activar GitHub Actions en tu repositorio (4 pasos)

1. Sube este proyecto a un repositorio en GitHub (`git init`, `git add .`, `git commit`, `git push -u origin main`).
2. Crea un usuario/rol IAM en AWS con permisos mínimos para ECR (`ecr:GetAuthorizationToken`, `ecr:BatchCheckLayerAvailability`, `ecr:PutImage`, `ecr:InitiateLayerUpload`, `ecr:UploadLayerPart`, `ecr:CompleteLayerUpload`) y ECS (`ecs:UpdateService`, `ecs:DescribeServices`).
3. En tu repositorio de GitHub ve a **Settings → Secrets and variables → Actions**:
   - En la pestaña **Secrets** (obligatorios para el deploy automático):
     | Secret | Descripción |
     | :--- | :--- |
     | `AWS_ACCESS_KEY_ID` | Access Key del usuario IAM de despliegue |
     | `AWS_SECRET_ACCESS_KEY` | Secret Access Key del usuario IAM |
   - En la pestaña **Variables** (opcionales — tienen valores por defecto):
     | Variable | Valor por defecto |
     | :--- | :--- |
     | `AWS_REGION` | `us-east-1` |
     | `ECR_BACKEND_REPO` | `kkbets-backend` |
     | `ECR_FRONTEND_REPO` | `kkbets-frontend` |
     | `ECS_CLUSTER` | `kkbets-cluster` |
     | `ECS_BACKEND_SERVICE` | `kkbets-backend` |
     | `ECS_FRONTEND_SERVICE` | `kkbets-frontend` |
4. Haz un `push` a `main` (o ejecuta manualmente en **Actions → CD — Deploy KKbets E-Sports to AWS → Run workflow**) y observa el pipeline completo en verde.

---

## 8. Variables de Entorno

Consulta [.env.example](.env.example) para la lista completa. Nunca subas archivos `.env` al repositorio ni a las imágenes Docker.

| Variable | Obligatoria | Descripción |
| :--- | :---: | :--- |
| `MONGODB_URI` | Sí | URI de MongoDB local, Amazon DocumentDB o MongoDB Atlas en AWS |
| `MONGODB_TLS` / `MONGODB_TLS_CA_FILE` | Solo DocumentDB | Activa TLS y especifica la ruta a `global-bundle.pem` |
| `JWT_PRIVATE_KEY` | Sí | Secreto para firmar tokens JWT (mín. 32 caracteres en producción) |
| `PORT` | No (`3333`) | Puerto HTTP del backend Express + Socket.io |
| `INITIAL_VIRTUAL_POINTS` | No (`10000`) | Saldo virtual inicial (KKB Points) al registrarse |
| `ADMIN_EMAIL` / `ADMIN_USERNAME` / `ADMIN_PASSWORD` | No | Credenciales de inicialización segura del primer administrador |
| `APP_URL` / `CORS_ORIGINS` | No | Orígenes permitidos para CORS y redirecciones OAuth |
| `REDIS_URL` | No | URL de Redis (local Docker o Amazon ElastiCache) |
| `GOOGLE_API_CLIENT` / `GOOGLE_CLIENT_SECRET` | Opcional | Habilita inicio de sesión con Google OAuth 2.0 |
| `PANDASCORE_API_KEY` / `RIOT_API_KEY` | Opcional | Activa proveedor de datos externos (sin claves opera en modo DEMO) |

---

## 9. Pruebas Automatizadas y Comandos Útiles

```powershell
# Ejecutar TODAS las pruebas (9 Backend Supertest + 3 Frontend Jest/RTL)
npm run test

# Solo pruebas de integración y seguridad del backend
npm run test:api

# Solo pruebas de Redux y componentes UI del frontend
npm run test:web

# Sincronizar índices de las 21 colecciones y roles RBAC
npm run migrate

# Cargar datos DEMO (8 equipos LoL, 6 torneos, partidas, 12 mercados, recompensas)
npm run seed

# Compilar monorepo completo (producción)
npm run build
```

---

## 10. Solución de Problemas (Troubleshooting)

- **Error `EADDRINUSE: address already in use :::3333`**: Ya hay un servidor corriendo en el puerto `3333`. Detén el proceso previo o inicia en otro puerto (`$env:PORT="3334"; node dist/apps/api/main.js`).
- **Docker dice `failed to connect to the docker API`**: Abre **Docker Desktop** y espera a que el indicador inferior esté en verde (*Engine running*) antes de correr `docker compose up --build -d`.
- **Error de conexión TLS con Amazon DocumentDB**: Verifica que `retryWrites=false` esté en `MONGODB_URI`, que `certs/global-bundle.pem` exista y que tu Security Group permita tráfico TCP en el puerto `27017`.
- **¿Cómo entro como Administrador?**: Usa el correo configurado en `ADMIN_EMAIL` (por defecto `admin@kkbets.esports`) y la contraseña que definiste en `ADMIN_PASSWORD` o la que imprimió `npm run seed` en consola.

---

## 11. Documentación del Proyecto Final

- [Auditoría Técnica Inicial (Fase 1)](docs/TECHNICAL_AUDIT.md)
- [Arquitectura de Base de Datos — 21 Entidades](docs/DATABASE_ARCHITECTURE.md)
- [Guía de Docker y Docker Compose](docs/DOCKER_GUIDE.md)
- [Arquitectura Cloud AWS y Estimación de Costos](docs/AWS_ARCHITECTURE.md)
- [Informe Final en PDF](docs/final-project/KKbets_Esports_Informe_Final.pdf)
- [Presentación Ejecutiva en PPTX](docs/final-project/KKbets_Esports_Presentacion.pptx)
- [Documentación Interactiva HTML](docs/final-project/index.html)
- [Guía de Demostración Funcional (9 Pasos)](docs/final-project/DEMO_GUIDE.md)
