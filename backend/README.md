# Administración de bases de datos y copias de seguridad

Este documento describe cómo inicializar las bases de datos del sistema, crear copias de seguridad y restaurarlas cuando sea necesario. El sistema utiliza PostgreSQL para almacenar la información relacional y MongoDB para almacenar las fichas nutricionales. Redis se utiliza como caché, por lo que no forma parte de estas copias de seguridad.

## 1. Inicialización de las bases de datos

Los comandos deben ejecutarse desde la raíz del repositorio.

Primero, es necesario levantar los contenedores definidos en el archivo `docker-compose.yml`:

```bash
docker compose up -d
```

Después, se debe aplicar el esquema de PostgreSQL. Para ello, se copia el archivo de despliegue al contenedor y se ejecuta con `psql`:

```bash
docker cp backend/database/deploy.sql menus_postgres:/tmp/deploy.sql
docker exec menus_postgres sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -f /tmp/deploy.sql'
```

A continuación, se inicializa MongoDB y se cargan las fichas nutricionales de prueba:

```bash
python backend/database/mongo/init_mongo.py
python backend/database/mongo/seeds/mock_fichas.py
```

Los dos últimos comandos requieren que Python tenga instaladas las dependencias necesarias para ejecutar los scripts del backend.

## 2. Creación de copias de seguridad

El sistema dispone del script `backend/database/backup.sh`, que realiza una copia de seguridad de PostgreSQL y MongoDB.

Para ejecutarlo desde la raíz del repositorio, se utiliza:

```bash
./backend/database/backup.sh
```

En Windows también puede ejecutarse desde PowerShell, siempre que Bash esté disponible:

```powershell
bash ./backend/database/backup.sh
```

El script crea automáticamente una carpeta dentro de `backups/`, identificada mediante la fecha y hora de ejecución.

Cada copia contiene:

- `postgres.dump`: respaldo de la base de datos PostgreSQL.
- `mongo.archive.gz`: respaldo de la base de datos MongoDB indicada en `backend/.env`.

El script comprueba que ambos archivos existan y tengan un tamaño mayor que cero antes de informar que la copia ha finalizado correctamente.

Las copias se mantienen en el entorno local y no se incorporan al repositorio Git, ya que el directorio `backups/` está excluido mediante `.gitignore`.

## 3. Restauración de una copia de seguridad

Para restaurar una copia se utiliza `backend/database/restore.sh`, indicando la carpeta que contiene los archivos de respaldo.

Ejemplo:

```bash
./backend/database/restore.sh backups/20261210_193000
```

Antes de comenzar, el script solicita escribir exactamente `SI` para confirmar la operación.

**Advertencia:** la restauración reemplaza los datos actuales de PostgreSQL y MongoDB por los datos contenidos en la copia seleccionada. No debe ejecutarse sobre una base de datos cuyos datos actuales deban conservarse.

Una vez confirmada la operación, el script restaura ambas bases y muestra los conteos de alimentos, asignaciones y fichas nutricionales para facilitar la comprobación.

## 4. Evidencia de las pruebas de restauración

Con los datos de prueba previstos para esta comprobación, los conteos iniciales de referencia son:

- PostgreSQL: 24 alimentos.
- PostgreSQL: 54 asignaciones de menús.
- MongoDB: 24 fichas nutricionales.

Estos valores deben comprobarse en la base de datos antes de crear la copia. Si los datos de prueba cambian, se deben registrar los conteos reales de esa ejecución.

La restauración se considera comprobada cuando los archivos de respaldo son válidos, el proceso de restauración termina correctamente, los conteos finales coinciden con los iniciales y es posible acceder al sistema utilizando una cuenta de prueba.

Si ocurre algún error durante el proceso, se debe registrar en este documento, indicando el problema detectado y la solución aplicada.