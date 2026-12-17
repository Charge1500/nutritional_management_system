#!/bin/sh
# Se ejecuta una sola vez, al crear el volumen de PostgreSQL de producción.
# Carga solo el esquema (deploy_prod.sql), sin datos de ejemplo.
set -e
psql -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$POSTGRES_DB" -f /database/deploy_prod.sql
