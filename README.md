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
| `frontend/src/pages` | Vistas por módulo (Login, Patient, Nutritionist, Head, Admin, Reports) |
| `frontend/src/components` | Componentes comunes de UI (`Button`, `Input`, `Select`, `Modal`, `Table`, `ReportTable`, `Navbar`, `Sidebar`, `Card`) |
| `frontend/src/layouts` | `DashboardLayout` con `Navbar` + `Sidebar` + `<Outlet />` |
| `frontend/src/hooks` | `useAuth`, `useReportData`, `useSortableData` |
| `frontend/src/services` | Llamadas a la API, una por módulo (`userService`, `dietService`, `reportService`, `api`) |
| `frontend/src/routes` | `AppRoutes` (árbol de rutas), `ProtectedRoute` (guards), `navigation.js` (enlaces por rol), `roles.js` (ROLES, ROLE_HOME, `isValidRole`) |
| `frontend/src/data` | Constantes de dominio (roles) |
| `frontend/src/utils` | `exportToPdf`, `reportFormatters` |
| `frontend/src/tests` | Suites Vitest |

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
   Copy-Item frontend\.env.example frontend\.env
   cd frontend
   npm install
   npm run dev -- --port 5173 --strictPort
   ```

   El archivo `frontend\.env` configura la URL necesaria para conectar el cliente con la API. Consulta también la [guía del frontend](frontend/README.md).

La API local se sirve en `http://localhost:8000`; su documentación interactiva está en `http://localhost:8000/docs`. El frontend usa `http://localhost:5173`.

## Documentación

- [Contrato de la API](backend/docs/API_CONTRACT.md): rutas, permisos, esquemas, errores y reportes.
- [Guía del backend](backend/README.md): configuración, ejecución, pruebas y bases de datos.
- [Guía del frontend](frontend/README.md): dependencias y configuración del cliente web.
- [Planificación y evaluación del proyecto](docs/Project_Plan.pdf): planificación por hitos, metodología seguida, comparación de las arquitecturas.
- [Diseño de la base de datos](docs/Database_Plan.pdf): Análisis y reformulación enriquecedora de los requerimientos funcionales e informacionales del sistema, MERX, especificación de las restricciones de integridad establecidas y/o detectadas, valoración de la corrección del diseño de la base de datos.
- [Informe técnico final](docs/RAM_L2_Informe_Tecnico.pdf): alcance, objetivos, requerimientos funcionales, no funcionales y de entorno, casos de uso, arquitectura, patrones, pruebas, diseño del modelo de datos, gestión de riesgos y más, del proyecto.

Los detalles de arquitectura, decisiones de diseño, flujos principales y guías de configuración están en la **wiki del repositorio**. El README es solo un punto de entrada rápido; para información exhaustiva, dirígete a la [Wiki](https://github.com/Charge1500/nutritional_management_system/wiki).


## Equipo de trabajo

Proyecto **RAM + L²** — equipo de 5 integrantes.

| # | Nombre | GitHub | Rol | Grupo |
|---|---|---|---|---|
| 1 | Lianet Tamarit Tejas | [@tamarit06](https://github.com/tamarit06) | Frontend | C-311 |
| 2 | Luis Daniel Friol Rodríguez | [@Ascenso-cloud](https://github.com/Ascenso-cloud) | Frontend | C-312 |
| 3 | Meylí Jiménez Velázquez | [@MenwaLab](https://github.com/MenwaLab) | Frontend  | C-312 |
| 4 | Ailema Matos Rodríguez | [@Edo-06](https://github.com/Edo-06) | Backend  | C-312 |
| 5 | Raúl Roberto Espinosa Poma | [@Charge1500](https://github.com/Charge1500) | Backend | C-312 |
