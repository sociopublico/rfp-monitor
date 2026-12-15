# RFP Monitor

Dos sistemas en un repo. No comparten proceso. El deploy de GitHub Pages publica los dos bajo `site/`.

## Qué es

La raíz es el scraper de RFPs: Node >= 26, Puppeteer y Express (`api/server.js`, solo GET). Lee el Google Sheet **Monitoreo de RFPs** (hoja **Sitios RFPs**; el CSV está en `scripts/readCsv.js`) y corre los lunes a las 11:00 ART con `.github/workflows/scrape-monday.yml` (cron `0 14 * * 1`). Escribe `data/`, `reports/` y `site/`. Si hay secrets, `scripts/pushSheet.js` hace POST al Apps Script. La API de producción es `https://rfp.sociopublico.com` (Docker/Traefik, solo la API). El sitio estático es `https://sociopublico.github.io/rfp-monitor`.

`rms/` es el CRM interno (RFP Socio Monitor): Next.js 16, export estático, `basePath` `/rfp-monitor/app`, `trailingSlash: true`. El build se copia a `site/app` y lo publica `.github/workflows/pages.yml`. Datos y auth en Supabase (`rms/lib/supabase.ts`, solo la publishable key).

Detalle del scraper: `README.md` y `CONTEXTO_TECNICO.md`. Detalle del CRM: `rms/AGENTS.md`.

## Comandos

Scraper, desde la raíz (Node >= 26):

```bash
npm ci
npm start              # API en http://localhost:3000
npm run scrape         # una corrida
npm test
docker compose up -d   # solo la API; el cron es GitHub Actions
```

CRM, desde `rms/` (engines `>=24`; el workflow de Pages usa Node 26):

```bash
npm ci
npm run dev            # http://localhost:3001/rfp-monitor/app
npm run build          # export estático en rms/out
```

Hacen falta `NEXT_PUBLIC_SUPABASE_URL` y `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (`rms/.env.example`). No pongas la service role en el cliente. Redirects de auth que ya están documentados ahí: `http://localhost:3001/rfp-monitor/app/auth/callback/` y `https://sociopublico.github.io/rfp-monitor/app/auth/callback/`.

`pages.yml` corre en cada push a `main` que toque `site/**`, `rms/**` o el propio workflow. Si faltan los secrets de Supabase, publica el monitor y no regenera `/app`.

## Modelo de datos

No hay SQL en el repo. Las columnas de cada tabla están en `rms/AGENTS.md`. Este proyecto de Supabase no es solo del CRM: Auth apunta a la app de SMS y hay otras tablas (proyectos, horas, personas). `profiles`, `module_grants` y `module_email_grants` son compartidas. No las cambies como si fueran solo del RMS. La RLS y el SQL de las funciones viven en Supabase. Si cambiás una tabla, revisalo ahí.

| Tabla | Para qué |
| --- | --- |
| `rms_institutions` | Organizaciones. `status`: `active`, `paused`, `archived`. Padre de contactos, propuestas, interacciones, seguimientos, áreas, fuentes, hallazgos, documentos y etiquetas. |
| `rms_contacts` | Personas. `institution_id` opcional. Se guardan `first_name` y `last_name`. `full_name` la genera la base. |
| `rms_interactions` | Actividad (mail, reunión, llamada, etc.). La institución sale de las personas vinculadas. |
| `rms_interaction_contacts` | N:N interacción–contacto. |
| `rms_proposals` | Propuestas. `institution_id` opcional. Estados en `rms/lib/options.ts`. |
| `rms_proposal_contacts` | N:N propuesta–contacto. |
| `rms_services` | Catálogo de servicios. Solo `name`, único. |
| `rms_proposal_services` | N:N propuesta–servicio. El texto `rms_proposals.services` queda y el CRM no lo escribe. |
| `rms_followups` | Tareas. Cuelgan de institución, contacto o propuesta, y pueden originarse en una interacción (`interaction_id`, opcional). `status`: `pending`, `in_progress`, `completed`, `cancelled`. |
| `rms_areas` | Áreas de una institución. Nombre único por institución (error `23505`). Un contacto puede apuntar a una, con `rms_contacts.area_id`, y tiene que ser de su misma institución. Si el área tiene contactos, no se borra. |
| `rms_rfp_sources` | URL a vigilar (`watch_status`: `si`, `otro`, `no`). También lee `monitor_status`, `keywords`, `appeared_between`, `page_date`. El CRM no las escribe. |
| `rms_rfp_findings` | Hallazgos. `source_id` opcional hacia `rms_rfp_sources`. |
| `rms_tags` / `rms_taggings` | Etiquetas de institución o de contacto. |
| `rms_documents` | Links. En un contacto o en una interacción, cualquier URL http(s). En institución y propuesta, solo Google Drive. `storage_provider` sigue siendo `google_drive`. |
| `profiles` | `id`, `email`, `app_role`. No es tabla `rms_*`. |
| `module_grants` | Acceso de quien ya entró: `user_id`, `module_key` (`rms`), `access` (`read`/`write`), `granted_by`. |
| `module_email_grants` | Igual, por email, para quien todavía no inició sesión. |

Permisos, en `rms/components/session.tsx` y `rms/app/accesos/page.tsx`:

- `current_module_access({ p_module: "rms" })` devuelve `read`, `write` o null. Sin `read`/`write` la app manda a `/sin-acceso/`. Si `profiles.app_role` es `admin`, la función devuelve `write` aunque no haya fila en `module_grants`. Por eso `/accesos/` no le deja cargar un grant.
- `rms_members()` devuelve `{ id, email }[]` de `profiles`, solo si hay sesión y acceso al módulo. Alimenta los selectores de dueño.

El monitoreo de los lunes sigue leyendo el Google Sheet, no Supabase. En `rms_institutions` y `rms_rfp_sources` hay datos de RFPs cargados de antemano para cuando el sistema se migre a esta app. Cambiar esas filas no cambia lo que el scraper vigila. El CRM lee `monitor_status`, `keywords`, `appeared_between` y `page_date` en `rms_rfp_sources` y no las escribe.

La base mantiene tres campos que el cliente solo lee:

- `full_name` es generada: `trim(first_name || ' ' || last_name)`. Existen los tres. El form escribe nombre y apellido; la UI muestra, busca y ordena `full_name`. No se puede escribir a mano.
- `updated_at` lo pone en `now()` el trigger `private.set_updated_at` en cada UPDATE de la fila (contactos, instituciones, propuestas, interacciones, seguimientos, fuentes, hallazgos, etiquetas). No queda atrás cuando se edita esa fila. No se mueve si el cambio es en otra tabla, por ejemplo al vincular un contacto a una propuesta.
- `last_contact_at` es una fecha que el trigger `private.rms_touch_last_contact` escribe solo al insertar en `rms_interaction_contacts`, con la fecha de esa interacción, y solo si estaba vacía o era anterior. Una interacción sin contacto marcado no la toca. Editar o borrar la interacción tampoco. La lista de contactos, la ficha, las personas de una institución y el inicio no la leen: muestran la `interaction_date` más reciente de las interacciones vinculadas a esa persona.

## Convenciones

Scraper: CommonJS en `scripts/`, orquestador `scripts/run.js`. No reescribas `data/history/url-history.jsonl`. Detectá el cambio antes de pisar el snapshot. `GET /api/urls` lo consume el Apps Script (`url`, `status`, `keywords`). El slug de `scripts/utils.js` y el de `api/server.js` tienen que seguir iguales.

CRM: todo `"use client"` (export estático, sin server actions). Alias `@/*`. Páginas, formularios, estilos y errores están en `rms/AGENTS.md`. La UI del CRM está en inglés; los comentarios y docs del scraper, en español. Seguí el idioma de la superficie que toques.

## Reglas que no se negocian

- La app está en producción con datos reales. No hay staging.
- No se borran registros de negocio. Se archivan o se cancelan. La UI de hoy todavía llama `.delete()` en institución, contacto, propuesta, interacción y seguimiento: no copies ese patrón. Contacto, propuesta e interacción todavía no tienen estado de archivo; agregarlo es un cambio de esquema.
  - Institución: `status = archived`. Sale de la lista por defecto; el filtro de status la sigue mostrando. Contactos, propuestas y fuentes quedan.
  - Contacto: el archivo (`archived`) todavía no es una columna. Cuando exista, sale de listas, búsqueda y selectores; la ficha y la historia quedan. Active, Warm, Cold e Inactive los calcula el front a partir de la última interacción y no se guardan.
  - Propuesta: archivar no es `cancelled`. `won`, `lost` y `cancelled` son el resultado y entran en los números del inicio. Archivada sale de la lista y de esos conteos.
  - Interacción: si está mal, se edita. Si se cargó en la persona equivocada, se archiva y sale del timeline.
  - Seguimiento: "ya no va" es `cancelled`.
  - Sí se borra la fila de un vínculo: contacto de una propuesta, etiqueta aplicada, link a un Drive (el archivo queda en Drive), un área que no tiene contactos (si tiene, primero se les saca el área), una etiqueta que nadie usa (una en uso se renombra), un grant de acceso.
- El backup de datos de Supabase es diario y automático: `.github/workflows/backup-supabase.yml` en `sociopublico/sms`, a las 06:00 ART. No pidas un dump manual antes de un cambio de esquema. Ese dump no incluye el schema. El cambio de estructura va en una migración SQL en `migrations/`. El procedimiento está en la skill `cambios-de-esquema`.
- No toques los triggers ni el job de build de `pages.yml` sin verificar que el CRM sigue buildeando (`npm run build` en `rms/` y que `site/app` queda publicable). Un push a `rms/**` redeploya producción.
- El login es solo `@sociopublico.com`. En la app, `hd=sociopublico.com` ordena el selector de Google y `/accesos/` rechaza otro dominio. El bloqueo real está en Supabase: `private.handle_new_user`, al crear el usuario, aborta si el mail no es de ese dominio y no se crea la cuenta. No hay hook de Auth encima de eso.
- Si cambiás una tabla, un campo, una ruta, un componente de `ui.tsx` o un workflow, actualizá la sección correspondiente de `AGENTS.md` o `rms/AGENTS.md` en el mismo commit. Para cambios de esquema usá la skill `cambios-de-esquema`.
- Hay una conexión externa de GPT a Supabase, fuera de este repo. Hoy tiene lectura y escritura, y la decisión es dejarla en solo lectura. Hasta que eso se ajuste, un cambio de esquema puede afectarla.
