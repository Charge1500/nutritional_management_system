# /// <summary>
# /// Restaura PostgreSQL y MongoDB desde una carpeta generada por backup.sh.
# /// SOBRESCRIBE los datos actuales: pide confirmación interactiva ("SI") y
# /// aborta si falta algún archivo o la confirmación no coincide.
# /// PostgreSQL: pg_restore --clean --if-exists --no-owner para borrar y
# /// recrear objetos sin depender de ownership. MongoDB: mongorestore con
# /// --drop y --nsInclude "$MONGO_DB.*" para restaurar solo la BD objetivo.
# /// Al final muestra conteos de alimentos/asignaciones (PostgreSQL) y
# /// fichas nutricionales (MongoDB) como comprobación rápida de integridad.
# /// Uso: ./restore.sh backups/20261210_090000
# /// </summary>

#!/usr/bin/env bash
# Uso: ./restore.sh backups/20261210_090000
# Restaura PostgreSQL y MongoDB desde una copia. SOBRESCRIBE los datos actuales.
set -euo pipefail

SRC="${1:?Indica la carpeta de la copia, p. ej. backups/20261210_090000}"
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
set -a; . "$ROOT/backend/.env"; set +a
[ -f "$SRC/postgres.dump" ] && [ -f "$SRC/mongo.archive.gz" ] || { echo "Faltan archivos en $SRC"; exit 1; }

read -r -p "Esto reemplaza los datos actuales. Escribe SI para continuar: " ok
[ "$ok" = "SI" ] || { echo "Cancelado"; exit 1; }

echo "PostgreSQL..."
docker exec -i menus_postgres pg_restore -U "$POSTGRES_USER" -d "$POSTGRES_DB" \
  --clean --if-exists --no-owner < "$SRC/postgres.dump"

echo "MongoDB..."
docker exec -i menus_mongo mongorestore \
  --username "$MONGO_INITDB_ROOT_USERNAME" --password "$MONGO_INITDB_ROOT_PASSWORD" \
  --authenticationDatabase admin --archive --gzip --drop \
  --nsInclude "$MONGO_DB.*" < "$SRC/mongo.archive.gz"

echo "Comprobación:"
docker exec menus_postgres psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -tAc \
  "select 'alimentos', count(*) from alimento union all select 'asignaciones', count(*) from menu_asignado"
docker exec menus_mongo mongosh --quiet \
  -u "$MONGO_INITDB_ROOT_USERNAME" -p "$MONGO_INITDB_ROOT_PASSWORD" --authenticationDatabase admin \
  "$MONGO_DB" --eval "print('fichas|' + db.ficha_nutricional.countDocuments())"
