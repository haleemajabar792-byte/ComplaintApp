-- Migration 001: Initial Normalized v2.0 Schema
-- Safe to run on fresh databases; for existing legacy databases run `node database/migrate.js`
-- which safely renames colliding legacy tables (`users`, `feedback`) before applying this DDL.

-- See ../schema.sql for the authoritative DDL definition.
-- This file is executed or referenced by database/migrate.js.
SELECT 'Use backend/database/schema.sql or run node database/migrate.js' AS info;
