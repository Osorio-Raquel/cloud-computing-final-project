# Arquitectura de Despliegue en AWS — KKbets E-Sports

> **Estado actual de despliegue:** Arquitectura y manifiestos listos y validados localmente; **no desplegada en AWS** todavía (requiere cuenta AWS activa y credenciales configuradas).

---

## 1. Diagrama de Arquitectura de Referencia (Amazon ECS + AWS Fargate)

```mermaid
flowchart LR
    U[Usuario / Navegador] -->|HTTPS 443 + WSS| CF[Amazon Route 53 + ACM TLS]
    CF --> ALB[Application Load Balancer]

    subgraph VPC["Amazon VPC (10.0.0.0/16)"]
        subgraph PubSub["Subredes Públicas (AZ-a / AZ-b)"]
            ALB
            NAT[NAT Gateway]
        end

        subgraph PrivApp["Subredes Privadas de Aplicación (ECS Fargate)"]
            FE["ECS Service: Frontend\n(Nginx + React 18 SPA)"]
            BE["ECS Service: Backend\n(Node.js + Express + Socket.io)"]
        end

        subgraph PrivData["Subredes Privadas de Datos"]
            DB["Amazon RDS / Amazon DocumentDB\n(Multi-AZ Encrypted)"]
            CACHE["Amazon ElastiCache Redis\n(Socket.io Adapter & Cache)"]
        end
    end

    ALB -->|"/ (Static SPA)"| FE
    ALB -->|"/api/* & /socket.io/*"| BE
    FE -->|Proxy interno opcional| BE
    BE --> DB
    BE --> CACHE

    ECR[Amazon ECR\nImágenes Docker] -.->|Pull imágenes| FE
    ECR -.->|Pull imágenes| BE
    SM[AWS Secrets Manager\nJWT, DB URI, API Keys] -.->|Inyección segura| BE
    IAM[AWS IAM\nTask Execution & Task Roles] -.-> FE
    IAM -.-> BE
    BE -->|Logs JSON & Métricas| CW[Amazon CloudWatch]
    FE -->|Access Logs| CW
```

### Flujo de comunicación extremo a extremo
`Usuario → Internet (HTTPS/WSS) → Application Load Balancer → Amazon ECS con AWS Fargate (Frontend / Backend) → Amazon RDS / DocumentDB + ElastiCache Redis`

---

## 2. Componentes AWS y Responsabilidades

| Servicio AWS | Rol en KKbets E-Sports | Configuración Recomendada |
| :--- | :--- | :--- |
| **Amazon ECR** | Registro privado de imágenes Docker (`kkbets-frontend`, `kkbets-backend`) | Escaneo de vulnerabilidades `scanOnPush=true`, política de retención de últimas 10 imágenes |
| **Amazon ECS + AWS Fargate** | Ejecución serverless de contenedores sin administrar servidores EC2 | 2 tareas Frontend (`0.25 vCPU / 0.5 GB`) y 2 tareas Backend (`0.5 vCPU / 1 GB`) con Auto Scaling por CPU > 70% |
| **Application Load Balancer (ALB)** | Enrutamiento HTTP/HTTPS/WebSockets, terminación TLS (ACM) y healthchecks | Target Group Frontend (`/healthz`) y Target Group Backend (`/api/health`) con Sticky Sessions para Socket.io |
| **Amazon RDS / Amazon DocumentDB** | Persistencia administrada con backups automáticos y cifrado KMS | **DocumentDB** (`db.t3.medium`) para compatibilidad directa MongoDB/Mongoose, o **Amazon RDS PostgreSQL** (`db.t4g.micro/small`) si se consolida en motor relacional |
| **Amazon ElastiCache (Redis)** | Caché de rankings y pub/sub de Socket.io entre múltiples réplicas del backend | `cache.t4g.micro` en subred privada |
| **AWS Secrets Manager** | Almacenamiento cifrado de `JWT_PRIVATE_KEY`, `MONGODB_URI`, `ADMIN_PASSWORD`, `PANDASCORE_API_KEY` | Inyección como variables de entorno en la Task Definition de ECS sin exponer secretos en código ni en ECR |
| **AWS IAM** | Principio de mínimo privilegio | `ecsTaskExecutionRole` (ECR pull + CloudWatch + Secrets Manager) y `kkbetsBackendTaskRole` |
| **Amazon CloudWatch** | Logs centralizados, dashboards y alarmas | Log groups `/ecs/kkbets-frontend` y `/ecs/kkbets-backend` (retención 30 días) + alarmas de HTTP 5xx y latencia |

---

## 3. Dónde se Almacenan los Datos y Seguridad de Red

- **Subredes Públicas**: únicamente alojan el **Application Load Balancer** y el **NAT Gateway**.
- **Subredes Privadas de Aplicación**: ejecutan las tareas de **ECS Fargate**. Ningún contenedor recibe IP pública directa; todo el tráfico entrante proviene del Security Group del ALB.
- **Subredes Privadas de Datos**: alojan **Amazon RDS / DocumentDB** y **ElastiCache Redis**, accesibles únicamente desde el Security Group del servicio `kkbets-backend` en los puertos `27017`/`5432` y `6379`.
- **Cifrado**: TLS 1.3 en tránsito (ACM en ALB) y cifrado AES-256 en reposo (KMS) para base de datos, volúmenes y secretos.

---

## 4. Estimación de Costos Mensuales en AWS (Región `us-east-1`)

### Escenario A: Arquitectura de Referencia Producción (Alta Disponibilidad)
| Servicio | Especificación | Costo Estimado / Mes (USD) |
| :--- | :--- | :---: |
| AWS Fargate — Backend | 2 tareas × (0.5 vCPU, 1 GB RAM) 24/7 | ~$36.00 |
| AWS Fargate — Frontend | 2 tareas × (0.25 vCPU, 0.5 GB RAM) 24/7 | ~$18.00 |
| Application Load Balancer | 1 ALB + ~5 LCU promedio | ~$22.00 |
| Amazon RDS / DocumentDB | `db.t4g.medium` (Single-AZ) + 20 GB SSD | ~$52.00 |
| Amazon ElastiCache Redis | `cache.t4g.micro` | ~$12.00 |
| NAT Gateway + Transferencia | 1 NAT GW + 20 GB datos | ~$34.00 |
| Amazon ECR + Secrets Manager + CloudWatch | 2 repos, 4 secretos, 5 GB logs | ~$8.00 |
| **Total Mensual Estimado (Producción)** | | **~$182.00 / mes** |

### Escenario B: Alternativa Económica para Demostración Académica (~$25–$40/mes)
Para entornos académicos o presentaciones con presupuesto limitado, manteniendo compatibilidad con los mismos Dockerfiles:
1. **ECS Fargate (1 tarea combinada o 1 FE + 1 BE en subred pública con Security Group estricto)** eliminando NAT Gateway (-$34/mes): **~$18/mes**.
2. **Base de datos**: **MongoDB Atlas Free Tier (M0)** o **Amazon RDS `db.t4g.micro` Free Tier** ($0 durante los primeros 12 meses).
3. **ALB o AWS App Runner**: App Runner con imagen ECR cobra solo por uso activo (~$8–$15/mes).
4. **Total Demo Económica**: **~$20 – $35 USD / mes** (o **$0–$15/mes** aprovechando AWS Free Tier).

---

## 5. Pasos de Despliegue hacia AWS (Runbook)

Los manifiestos listos se encuentran en `infra/aws/`:
- `infra/aws/ecs-task-backend.json`
- `infra/aws/ecs-task-frontend.json`
- `infra/aws/deploy-ecr.sh`

```bash
# 1. Autenticar Docker contra Amazon ECR
aws ecr get-login-password --region us-east-1 | docker login --username AWS --password-stdin <ACCOUNT_ID>.dkr.ecr.us-east-1.amazonaws.com

# 2. Construir y subir imágenes
docker build -f docker/backend.Dockerfile -t kkbets-backend:latest .
docker build -f docker/frontend.Dockerfile -t kkbets-frontend:latest .
docker tag kkbets-backend:latest <ACCOUNT_ID>.dkr.ecr.us-east-1.amazonaws.com/kkbets-backend:latest
docker tag kkbets-frontend:latest <ACCOUNT_ID>.dkr.ecr.us-east-1.amazonaws.com/kkbets-frontend:latest
docker push <ACCOUNT_ID>.dkr.ecr.us-east-1.amazonaws.com/kkbets-backend:latest
docker push <ACCOUNT_ID>.dkr.ecr.us-east-1.amazonaws.com/kkbets-frontend:latest

# 3. Registrar Task Definitions y actualizar servicios ECS Fargate
aws ecs register-task-definition --cli-input-json file://infra/aws/ecs-task-backend.json
aws ecs register-task-definition --cli-input-json file://infra/aws/ecs-task-frontend.json
aws ecs update-service --cluster kkbets-cluster --service kkbets-backend --force-new-deployment
aws ecs update-service --cluster kkbets-cluster --service kkbets-frontend --force-new-deployment
```
