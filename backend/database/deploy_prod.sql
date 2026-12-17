-- Inicialización de PostgreSQL para PRODUCCIÓN: solo el esquema, sin datos de ejemplo.
-- (deploy.sql carga además 01_mock_data.sql; ese archivo es solo para desarrollo y staging.)
-- Ejecutar desde psql conectado a la base de producción:
--   psql -U <usuario> -d <base> -f backend/database/deploy_prod.sql
-- Después hay que crear el primer administrador con backend/database/create_admin.py.

\set ON_ERROR_STOP on

BEGIN;

\ir postgres/migrations/01_types.sql
\ir postgres/migrations/02_entities.sql
\ir postgres/migrations/03_relationships.sql
\ir postgres/migrations/04_repair_revaluation_request_states.sql

COMMIT;
