# KKbets — Plataforma Web de Esports

Aplicación web desarrollada como proyecto final de la asignatura **Cloud Computing**. El proyecto implementa una arquitectura cliente-servidor contenerizada con Docker y desplegada en Amazon Web Services (AWS).

La plataforma proporciona una aplicación web relacionada a apuestas y mercados de prediccióncon en el entorno de los esports, con un frontend, un backend y una base de datos externa.

> **Nota sobre el alcance:** La versión actual del proyecto no incluye transacciones monetarias. Se trata de una aplicación web académica.

---

## Tabla de contenidos

- [Descripción del proyecto](#descripción-del-proyecto)
- [Objetivos](#objetivos)
- [Alcance de la solución](#alcance-de-la-solución)
- [Tecnologías utilizadas](#tecnologías-utilizadas)
- [Resumen y Funcionalidades](#resumen-y-funcionalidades)
- [Arquitectura del sistema](#arquitectura-del-sistema)
- [Arquitectura de despliegue en AWS](#arquitectura-de-despliegue-en-aws)
- [Ejecución local](#ejecución-local)
- [Configuración del entorno](#configuración-del-entorno)
- [Despliegue en AWS](#despliegue-en-aws)
- [Costos de infraestructura](#costos-de-infraestructura)
- [Monitoreo y seguridad](#monitoreo-y-seguridad)
- [Conclusiones](#conclusiones)

---

## Descripción del proyecto

KKbets es una aplicación web desarrollada en el contexto de las apuestas en esports. Su arquitectura separa la interfaz de usuario y la lógica del servidor en dos componentes independientes.

El proyecto busca demostrar la aplicación práctica de conceptos de Cloud Computing mediante el desarrollo, la contenerización y el despliegue de una aplicación web en una infraestructura administrada en la nube.

La solución utiliza Docker para empaquetar sus componentes y AWS para ejecutar y administrar los servicios.

## Objetivos

- Desarrollar una aplicación web con arquitectura cliente-servidor.
- Separar el frontend y el backend en componentes independientes.
- Utilizar Docker para la contenerización de la aplicación.
- Implementar una infraestructura de despliegue utilizando AWS.
- Administrar imágenes Docker mediante Amazon ECR.
- Ejecutar contenedores utilizando Amazon ECS y AWS Fargate.
- Implementar distribución de tráfico mediante un Application Load Balancer.
- Integrar una base de datos externa mediante MongoDB Atlas.
- Aplicar mecanismos de seguridad, almacenamiento de secretos y monitoreo.

## Alcance de la solución

La aplicación está organizada en tres componentes principales:

### Frontend

- Interfaz web con la que interactúan los usuarios.
- Presentación de las funcionalidades disponibles.
- Comunicación con el backend mediante solicitudes HTTP.

### Backend

- Procesamiento de solicitudes del frontend.
- Implementación de la lógica de aplicación.
- Gestión de autenticación mediante JWT.
- Comunicación con la base de datos.

### Base de datos

- Almacenamiento de información de la aplicación.
- Persistencia mediante MongoDB Atlas.
- Conexión desde el backend utilizando una URI de MongoDB.

---

## Resumen y Funcionalidades

- **Ecosistema League of Legends**: 8 equipos pro (`T1`, `Gen.G`, `Hanwha Life Esports`, `G2 Esports`, `Fnatic`, `Bilibili Gaming`, `Top Esports`, `Cloud9`), rosters con estadísticas (KDA, CS/m, KP%), 6 torneos (`LCK`, `LPL`, `LEC`, `LCS`, `MSI`, `Worlds`) y partidas Bo1/Bo3/Bo5.
- **12 Mercados de Predicción LoL**: Ganador, Mapa 1, Mapa 2, Resultado exacto, Total de mapas, First Blood, 1ª Torre, 1er Dragón, 1er Barón, Más Kills, Hándicap de Kills y Duración. Cuotas calculadas y validadas exclusivamente en backend.
- **Motor de Apuestas Virtuales Seguro**: 10,000 KKB Points iniciales, Bet Slip en Redux (`Single`, `Multiple`, `Accumulator`), descuento atómico (`balance >= stake`), idempotencia anti-doble envío, liquidación única sin pagos duplicados y devolución automática en anulaciones (`VOID`).
- **Comunidad y Gamificación**: Rankings (Global, Semanal, Mensual, Temporada), recompensas anti-duplicado (bono diario con racha, misiones, logros, medallas), estadísticas con gráfica histórica, chat en tiempo real con Socket.io por salas + moderación, notificaciones push y panel administrativo RBAC con `AuditLogs`.
- **Base de Datos (21 colecciones)**: Compatible con MongoDB.

---

## Tecnologías utilizadas

| Tecnología | Función |
|---|---|
| Docker | Contenerización de la aplicación |
| Docker Compose | Orquestación del entorno local |
| Nginx | Servidor web del frontend y gestión de solicitudes locales |
| Node.js | Entorno de ejecución del backend |
| MongoDB Atlas | Base de datos en la nube |
| JWT | Autenticación |
| Amazon ECS | Administración de contenedores |
| AWS Fargate | Ejecución de contenedores |
| Amazon ECR | Almacenamiento de imágenes Docker |
| AWS CodeBuild | Construcción y publicación de imágenes |
| Application Load Balancer | Distribución del tráfico |
| AWS Secrets Manager | Almacenamiento de credenciales |
| Amazon CloudWatch | Monitoreo y logs |
| AWS IAM | Administración de permisos |
| Amazon VPC | Infraestructura de red |

---

## Arquitectura del sistema

La aplicación sigue una arquitectura cliente-servidor. El frontend se comunica con el backend mediante una API, mientras que el backend administra las operaciones relacionadas con la base de datos.

Los componentes frontend y backend se ejecutan de forma independiente, facilitando su mantenimiento y despliegue.

---

## Arquitectura de despliegue en AWS

La aplicación se despliega utilizando servicios administrados de AWS.

### Contenerización con Docker

Se utilizan imágenes Docker independientes para el frontend y el backend.

Cada imagen contiene los archivos y dependencias necesarios para ejecutar su respectivo componente.

Las imágenes se almacenan en Amazon ECR y posteriormente son utilizadas por ECS para iniciar los contenedores.

### Construcción de imágenes

AWS CodeBuild automatiza el proceso de construcción y publicación de imágenes.

Flujo de construcción:

1. Se obtiene el código fuente del proyecto.
2. CodeBuild ejecuta los procesos de construcción de Docker.
3. Se generan las imágenes del frontend y backend.
4. Las imágenes se publican en Amazon ECR.

### Ejecución con ECS y Fargate

Amazon ECS administra los servicios que ejecutan los contenedores.

AWS Fargate proporciona la capacidad de cómputo necesaria sin tener que administrar directamente instancias EC2.

Se utilizan dos servicios independientes:

- `kkbets-frontend-service`
- `kkbets-backend-service`

Cada servicio ejecuta su respectiva imagen Docker.

### Distribución del tráfico

El Application Load Balancer funciona como punto de entrada de la aplicación.

Recibe las solicitudes HTTP y las distribuye según la ruta solicitada:

| Ruta | Destino |
|---|---|
| `/api/*` | Backend |
| `/socket.io/*` | Backend |
| Otras rutas | Frontend |

Esto permite que ambos componentes compartan un único punto de acceso público.

### Arquitectura general

<img width="1336" height="746" alt="Cloud Computing - Examen Final" src="https://github.com/user-attachments/assets/a860d7c0-27e2-4756-9e88-41e0aee02f9c" />

Todos los recursos de cómputo desplegados en AWS se integran mediante una VPC, que proporciona la infraestructura de red.

---

## Ejecución local

### Requisitos previos

Para ejecutar el proyecto localmente se necesita:

- Git.
- Docker Desktop o Docker Engine.
- Docker Compose V2.
- Conexión a Internet.
- Una instancia de MongoDB Atlas o una base de datos MongoDB compatible.

### 1. Clonar el repositorio

```bash
git clone https://github.com/Osorio-Raquel/cloud-computing-final-project.git
```

Ingresar al directorio del proyecto:

```bash
cd cloud-computing-final-project/KKbets-betting-main
```

### 2. Configurar las variables de entorno

Antes de iniciar los contenedores, se deben configurar las variables necesarias para el backend.

Las principales variables utilizadas en el despliegue son:

| Variable | Descripción |
|---|---|
| `MONGODB_URI` | URI de conexión a MongoDB Atlas |
| `JWT_PRIVATE_KEY` | Clave privada utilizada para JWT |
| `NODE_ENV` | Entorno de ejecución |
| `PORT` | Puerto del backend |
| `INITIAL_VIRTUAL_POINTS` | Valor inicial de puntos, si corresponde a la configuración de la aplicación |
| `COOKIE_SECURE` | Configuración de cookies seguras |

Los valores deben configurarse en el archivo de entorno que utilice Docker Compose, de acuerdo con la configuración del proyecto.

Ejemplo de valores:

```env
NODE_ENV=development
PORT=3333
MONGODB_URI=mongodb+srv://<usuario>:<password>@<cluster>/<database>
JWT_PRIVATE_KEY=<clave_jwt>
COOKIE_SECURE=false
```

### 3. Construir e iniciar los contenedores

Desde el directorio que contiene el archivo Docker Compose:

```bash
docker compose up --build
```

Este comando construye las imágenes necesarias e inicia los servicios definidos en Docker Compose.

Para ejecutar los contenedores en segundo plano:

```bash
docker compose up --build -d
```

### 4. Verificar los servicios

Consultar el estado de los contenedores:

```bash
docker compose ps
```

### 5. Acceder a la aplicación

Una vez que los contenedores estén ejecutándose, acceder mediante el navegador a:

```text
http://localhost:8080
```

### 6. Detener los servicios

Para detener los contenedores:

```bash
docker compose down
```

---

### Acceso a la aplicación

La aplicación se encuentra disponible mediante el DNS público del Application Load Balancer.

```text
http://kkbets-alb-790653300.us-east-1.elb.amazonaws.com/
```

El ALB distribuye las solicitudes al frontend o al backend según las reglas de enrutamiento configuradas.

---

## Costos de infraestructura

El despliegue utiliza servicios de AWS con modelos de facturación diferentes.

| Servicio | Principal factor de costo |
|---|---|
| ECS con Fargate | CPU, memoria y tiempo de ejecución |
| Application Load Balancer | Tiempo activo y tráfico procesado |
| Amazon ECR | Almacenamiento de imágenes |
| CloudWatch | Ingesta y almacenamiento de logs |
| Secrets Manager | Secretos almacenados y solicitudes |
| MongoDB Atlas | Plan y recursos de base de datos |

### Consideraciones para reducir costos

- Mantener una sola tarea por servicio durante las demostraciones.
- Detener o eliminar recursos cuando ya no sean necesarios.
- Limitar el almacenamiento de imágenes Docker antiguas.
- Controlar la retención de logs.
- Revisar periódicamente AWS Billing y Cost Explorer.

Los costos reales dependen de la región, el consumo y el tiempo de utilización de los recursos. MongoDB Atlas se factura de manera independiente a AWS.

---

## Monitoreo y seguridad

### Monitoreo

Amazon CloudWatch permite consultar los logs de los contenedores.

Se utilizan los siguientes grupos de logs:

- `/ecs/kkbets-frontend`
- `/ecs/kkbets-backend`

Esto facilita la identificación de errores durante el inicio y la ejecución de los servicios.

### Seguridad

La arquitectura incorpora diferentes mecanismos de seguridad:

- **IAM:** Controla los permisos de acceso entre servicios.
- **Secrets Manager:** Protege las credenciales de conexión y autenticación.
- **Security Groups:** Controlan el tráfico de red permitido.
- **MongoDB Atlas Network Access:** Controla las direcciones IP autorizadas para acceder a la base de datos.
- **Application Load Balancer:** Centraliza el acceso público a la aplicación.

Las credenciales y claves privadas no deben incluirse directamente en las imágenes Docker ni almacenarse en el repositorio.

Para producción se recomienda utilizar HTTPS, restringir las reglas de acceso a la base de datos y evitar reglas de acceso público innecesarias.

---

## Conclusiones

KKbets demuestra la implementación de una aplicación web utilizando tecnologías de contenerización y servicios administrados de Cloud Computing.

La separación entre frontend y backend permite administrar y desplegar cada componente de forma independiente.

Docker facilita la portabilidad de la aplicación, mientras que AWS proporciona los servicios necesarios para ejecutar, distribuir, monitorear y administrar la infraestructura.

El resultado es una arquitectura modular que permite comprender y aplicar conceptos fundamentales de computación en la nube, como virtualización, escalabilidad, redes, seguridad y administración de recursos.

---

**Proyecto Final — Cloud Computing**
