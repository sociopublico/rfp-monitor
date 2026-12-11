# Migraciones

SQL aplicado a mano en el Supabase de producción. Este repo no tiene el historial del Supabase CLI. No corras `supabase db push` contra este proyecto.

Nombre: `YYYYMMDDHHMMSS_descripcion.sql`

Cada archivo tiene `-- migrate: up` y `-- migrate: down`, o dice por qué no se puede revertir. No borra datos. El procedimiento está en `.cursor/skills/cambios-de-esquema/SKILL.md`.
