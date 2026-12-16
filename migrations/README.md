# Migraciones

Deltas de esquema. Se prueban en la base local y después se aplican a mano en el Supabase de producción. El procedimiento está en `.cursor/skills/cambios-de-esquema/SKILL.md` y el entorno local en `AGENTS.md` (sección Base local).

Este repo no tiene el historial del Supabase CLI. No corras `supabase db push` contra este proyecto ni conectes la integración de GitHub de Supabase.

El backup diario de datos vive en `sociopublico/sms` (`.github/workflows/backup-supabase.yml`, 06:00 ART). No incluye el schema: eso queda en estos archivos. No hace falta un dump manual antes de cada migración. La copia local del esquema (`supabase/.baseline.sql`) tampoco se commitea.

Nombre: `YYYYMMDDHHMMSS_descripcion.sql`

Cada archivo tiene `-- migrate: up` y `-- migrate: down`, o dice por qué no se puede revertir. No borra datos. `node scripts/reset-local-db.js` aplica el up de los archivos cuyo timestamp es mayor que la línea `-- baseline-through` del baseline.
