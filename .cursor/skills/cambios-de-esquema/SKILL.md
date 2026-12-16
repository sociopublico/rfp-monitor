---
name: cambios-de-esquema
description: >-
  Hace cambios de esquema en el Supabase de este repo con migración versionada
  y verificación. Se prueban en la base local y producción recibe el SQL a
  mano. El backup de datos es diario y automático: no pidas un dump manual.
  Usala siempre que se agregue, cambie, renombre o elimine una tabla, una
  columna, un enum, un trigger, una función o una política RLS de Supabase,
  aunque el cambio parezca chico.
---

# Cambios de esquema

No hay staging hosteado. Un push a `rms/**` redeploya el CRM contra la base de producción. El desarrollo escribe en la base local (`AGENTS.md`, sección Base local). Leé `AGENTS.md` y `rms/AGENTS.md` antes de proponer el cambio. No ejecutes SQL de escritura ni edites la app hasta el OK del paso 1.

El proyecto de Supabase es compartido con otras apps. `profiles`, `module_grants` y `module_email_grants` no son solo del CRM.

## 1. Antes del cambio

Consultá el estado actual en Supabase. No uses `rms/AGENTS.md` como fuente: puede estar viejo.

El ref está en `.cursor/mcp.json`. Con `SUPABASE_ACCESS_TOKEN`, `POST /v1/projects/{ref}/database/query` y solo `SELECT`. Si el MCP de Supabase está conectado, usalo para lo mismo. Si no hay token ni MCP, parar.

Para cada tabla afectada, traé columnas, triggers, funciones que la tocan y policies de RLS.

Buscá en el repo quién la usa:

- páginas y formularios de `rms/`
- `rms/lib/options.ts` y `rms/lib/import-plan.ts`
- triggers `private.set_updated_at`, `private.rms_stamp_actor`, `private.audit_row`, `private.rms_touch_last_contact`
- RPCs `current_module_access` y `rms_members`
- RLS
- tablas compartidas: `profiles`, `module_grants`, `module_email_grants`
- datos de RFPs ya cargados en `rms_institutions` y `rms_rfp_sources` (el scraper de los lunes sigue leyendo el Sheet)
- la conexión externa de GPT: hoy tiene lectura y escritura, y la decisión es dejarla en solo lectura. Hasta que eso se ajuste, el cambio puede afectarla

Explicá el impacto y esperá el OK. No toques la base, el código ni los docs antes de eso.

## 2. Backup

No pidas un pg_dump, no pidas la connection string y no esperes una confirmación de backup antes de migrar.

El backup de datos ya corre solo. El workflow es `.github/workflows/backup-supabase.yml` en el repo `sociopublico/sms`: todos los días a las 06:00 ART (cron `0 9 * * *`) y también a mano. Sube un dump de datos de `public`, `private` y Auth, cifrado, a R2 (`daily/sms-YYYY-MM-DD.sql.age`). El día 1 también queda una copia en `monthly/`. El schema no va en ese dump.

El cambio de estructura queda en `migrations/` de este repo. No commitees un backup ni una connection string.

## 3. Migración

Carpeta: `migrations/`. Nombre: `YYYYMMDDHHMMSS_descripcion.sql`. Son SQL aplicados a mano. No corras `supabase db push`: este repo no tiene el historial del CLI y la base ya existe, compartida con otras apps. No conectes la integración de GitHub de Supabase.

Cada archivo lleva `-- migrate: up` y `-- migrate: down`. Si no se puede revertir, el down lo dice en una frase.

La migración no borra datos. Para sacar algo se archiva o se depreca, como en `AGENTS.md`. No desactives `set_updated_at`, `rms_stamp_actor` ni `audit_row`.

## 4. Código

Actualizá en `rms/` los tipos, formularios, listas, filtros, opciones e import que usen el campo. Los enums salen de `lib/options.ts`.

Desde `rms/`, `npm run build` tiene que pasar.

## 5. Probar en local

Con el OK del paso 1 y el archivo escrito, aplicá el up en la base local. `node scripts/reset-local-db.js` (desde la raíz) rehace esa base: baseline, migraciones con timestamp mayor a `-- baseline-through`, y el seed. El script solo abre `127.0.0.1:54322`.

Levantá el CRM (`npm run dev` en `rms/`) contra `http://127.0.0.1:54321` y probá la pantalla afectada. Producción no se toca en este paso.

## 6. Subir a producción

El up se aplica en producción recién cuando el archivo está en el repo, a mano, en el SQL editor del proyecto. El mismo texto que se probó en local. No hace falta un dump manual previo.

- Un push a `rms/**` publica en producción, así que el orden importa.
- Si el cambio agrega algo (tabla, columna, valor de enum): primero se aplica la migración en producción y se verifica, y después se pushea el código que lo usa.
- Si el cambio saca o renombra algo: primero se pushea el código que deja de usarlo y se verifica en producción, y después se aplica la migración que lo depreca.
- Un renombre se hace en dos pasos: agregar el nombre nuevo y migrar los datos, pasar el código al nombre nuevo, y recién después deprecar el viejo.

## 7. Verificación

En local, antes de tocar producción: la pantalla afectada carga, el alta o la edición guarda, y la lista o el filtro que usan el campo abren.

Después del deploy a producción (un push a `rms/**` publica el CRM):

- La pantalla afectada carga y se puede leer un registro existente.
- Con acceso `write`, el alta o la edición del campo nuevo guarda y vuelve a mostrarse.
- Con acceso `read`, no aparece la acción de escritura.
- Lista, filtro e import que usan el campo siguen abriendo.
- Si el cambio tocó `profiles` o los grants, el login y `/accesos/` siguen funcionando.

## 8. Documentación

En el mismo cambio, actualizá la lista de columnas de `rms/AGENTS.md` y cualquier sección afectada de `AGENTS.md`. No dejes fechas ni resultados de una auditoría: describí cómo queda el sistema.
