# /// <summary>
# /// Genera una copia de seguridad completa de PostgreSQL y MongoDB en
# /// ./backups/<timestamp>/. Lee credenciales de backend/.env (set -a).
# /// PostgreSQL: pg_dump en formato custom (-Fc) para permitir restauración
# /// selectiva con pg_restore. MongoDB: mongodump con --archive --gzip para
# /// un solo archivo comprimido. Finaliza con test -s sobre ambos archivos
# /// para detectar dumps vacíos (fallo del contenedor o credenciales malas).
# /// set -euo pipefail hace que el script aborte ante cualquier error.
# /// </summary>

#!/usr/bin/env bash
# Copia de seguridad de PostgreSQL y MongoDB en ./backups/<fecha>/
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
set -a; . "$ROOT/backend/.env"; set +a

DEST="$ROOT/backups/$(date +%Y%m%d_%H%M%S)"
mkdir -p "$DEST"

echo "PostgreSQL..."
docker exec menus_postgres pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" -Fc \
  > "$DEST/postgres.dump"

echo "MongoDB..."
docker exec menus_mongo mongodump \
  --username "$MONGO_INITDB_ROOT_USERNAME" --password "$MONGO_INITDB_ROOT_PASSWORD" \
  --authenticationDatabase admin --db "$MONGO_DB" --archive --gzip \
  > "$DEST/mongo.archive.gz"

# Un archivo vacío significa que algo falló.
test -s "$DEST/postgres.dump" && test -s "$DEST/mongo.archive.gz"
echo "Copia lista en: $DEST"
