# Backend

API REST del sistema, implementada con FastAPI. Este documento cubre la configuración local, la ejecución, las pruebas y las bases de datos. Para la vista general del proyecto, consulta el [README principal](../README.md).

## Requisitos

- Python 3.12 o superior
- Docker Desktop con Docker Compose

## Configuración

Desde la raíz del repositorio, crea la configuración local del backend:

```powershell
Copy-Item backend\.env.example backend\.env
```

El archivo `backend\.env` contiene credenciales locales y no debe subirse a Git. Para desarrollo, revisa `SECRET_KEY` y configura un valor propio de al menos 32 caracteres.

Levanta PostgreSQL, MongoDB y Redis desde la raíz:

```powershell
docker compose up -d
docker compose ps
```

### PostgreSQL

La primera vez, carga el esquema y los datos de prueba:

```powershell
docker cp backend\database\deploy.sql menus_postgres:/tmp/deploy.sql
docker exec menus_postgres psql -U menus_user -d menus_db -v ON_ERROR_STOP=1 -f /tmp/deploy.sql
```

Usa los valores de `POSTGRES_USER` y `POSTGRES_DB` de tu archivo `.env` si son distintos. Este script inicializa una base vacía; no lo vuelvas a ejecutar sobre una base ya inicializada.

Si la base ya está inicializada, ejecuta solo esta corrección de datos para marcar como atendidas las solicitudes que ya tienen una revalorización enlazada:

```powershell
docker cp backend\database\postgres\migrations\04_repair_revaluation_request_states.sql menus_postgres:/tmp/04_repair_revaluation_request_states.sql
docker exec menus_postgres psql -U menus_user -d menus_db -v ON_ERROR_STOP=1 -f /tmp/04_repair_revaluation_request_states.sql
```

### MongoDB

Crea el entorno e instala las dependencias desde `backend\`:

```powershell
cd backend
python -m venv .venv
.venv\Scripts\Activate.ps1
pip install -r requirements.txt
```

Con el entorno activo, carga las fichas nutricionales:

```powershell
python database\mongo\init_mongo.py
python database\mongo\seeds\mock_fichas.py
```

## Ejecutar la API

Desde `backend\`, con el entorno virtual activo:

```powershell
uvicorn app.main:app --reload --port 8000
```

- Estado: `http://localhost:8000/health`
- Documentación interactiva: `http://localhost:8000/docs`
- Contrato completo: [`docs/API_CONTRACT.md`](docs/API_CONTRACT.md)

Las rutas de la API llevan el prefijo `/api/v1`.

## Pruebas

Con el entorno virtual activo, desde `backend\`:

```powershell
pytest -v
```

Las pruebas que dependen de PostgreSQL requieren que Docker esté levantado y que la base esté inicializada.

## Copias de seguridad y restauración

Los scripts de PostgreSQL y MongoDB se encuentran en `database/backup.sh` y `database/restore.sh`. Ejecútalos desde la raíz del repositorio con Bash disponible:

```bash
bash backend/database/backup.sh
bash backend/database/restore.sh backups/AAAAmmdd_HHMMSS
```

La restauración reemplaza los datos actuales por los de la copia seleccionada y solicita confirmación antes de ejecutarse. Redis es una caché y no forma parte de estas copias.

Las copias se guardan localmente en `backups/` y no deben incorporarse al repositorio.
