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
