# Sistema de gestión nutricional

Aplicación web para administrar dietas y menús nutricionales. El sistema permite al equipo de nutrición gestionar pacientes, alimentos y fichas nutricionales, generar menús y revisarlos antes de asignarlos. Los pacientes pueden registrar sus consumos y recibir valoraciones. También incluye reportes para apoyar el seguimiento.

## Roles

- **Administrador:** gestiona cuentas y activa pacientes; consulta catálogos, dietas, menús e informes, pero no datos clínicos individuales.
- **Jefe de nutrición:** administra grupos y dietas, y revisa y aprueba menús.
- **Nutricionista:** administra pacientes y alimentos, prepara menús y realiza valoraciones.
- **Paciente:** consulta sus menús, registra consumos y revisa sus valoraciones.

## Tecnologías

| Componente | Tecnología |
|---|---|
| Frontend | React, Vite |
| API | Python, FastAPI |
| Base de datos relacional | PostgreSQL |
| Fichas nutricionales | MongoDB |
| Caché | Redis |
| Infraestructura local | Docker Compose |

## Estructura

| Ruta | Contenido |
|---|---|
| `backend/app/api` | Endpoints de la API |
| `backend/app/services` | Reglas de negocio |
| `backend/app/schemas` | Modelos de entrada y salida |
| `backend/database` | Esquema, datos de prueba y utilidades de base de datos |
| `backend/tests` | Pruebas del backend |
| `backend/docs` | Contrato de la API |
| `frontend/src` | Páginas, componentes y servicios del frontend |

## Empezar

Requisitos: Git, Docker Desktop, Python 3.12 o superior y Node.js 20 o superior.

1. Clona el repositorio y entra al directorio:

   ```bash
   git clone https://github.com/Charge1500/nutritional_management_system.git
   cd nutritional_management_system
   ```

2. Sigue la guía de [configuración y ejecución del backend](backend/README.md), que incluye la preparación de las bases de datos y el arranque de la API.
3. En otra terminal, instala y arranca el frontend:

   ```powershell
   cd frontend
   npm install
   npm run dev -- --port 5173 --strictPort
   ```

   Si hace falta configurar la dirección de la API, crea `frontend\.env` con `VITE_API_URL=http://localhost:8000/api/v1`. Consulta también la [guía del frontend](frontend/README.md).

La API local se sirve en `http://localhost:8000`; su documentación interactiva está en `http://localhost:8000/docs`. El frontend usa `http://localhost:5173`.

## Documentación

- [Contrato de la API](backend/docs/API_CONTRACT.md): rutas, permisos, esquemas, errores y reportes.
- [Guía del backend](backend/README.md): configuración, ejecución, pruebas y bases de datos.
- [Guía del frontend](frontend/README.md): dependencias y configuración del cliente web.
