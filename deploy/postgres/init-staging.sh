#!/bin/sh
# Se ejecuta una sola vez, al crear el volumen de PostgreSQL de staging.
# Carga esquema + datos de ejemplo (deploy.sql).
set -e
psql -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$POSTGRES_DB" -f /database/deploy.sql
