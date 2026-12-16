Configuración del Supabase local. El procedimiento está en `../AGENTS.md`, sección Base local.

Las migraciones del CRM viven en `../migrations/`, no en esta carpeta. `node scripts/reset-local-db.js` aplica el baseline, esas migraciones y `seed.sql`.
