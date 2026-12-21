<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# CRM (rms/)

Next.js 16 con export estático. Antes de usar una API de Next, leé la guía en `node_modules/next/dist/docs/` (el bloque de arriba lo reescribe `next dev`). El contexto del repo entero está en `../AGENTS.md`.

En desarrollo, `getSupabase()` usa `rms/.env.local` y apunta a la base local (`http://127.0.0.1:54321`). Cómo levantarla y cómo subir un cambio de esquema a producción está en `../AGENTS.md`, sección Base local.

Identidad visual, en la rama `identidad-visual`: la auditoría para implementarla está en `docs/identidad-visual/auditoria.md`. Es de trabajo. Cuando las recomendaciones estén incorporadas, se borra esa carpeta y este párrafo.

## Páginas

App Router. Todas las páginas son `"use client"`. `components/providers.tsx` envuelve con `SessionProvider` y `Shell`. El favicon es `app/icon.png`. El título del navegador sale del `layout.tsx` de cada ruta: `Today | CRM Socio` en el inicio, y en el resto `{página} | CRM Socio` (`Proposals | CRM Socio`, `Contacts | CRM Socio`, `New proposal | CRM Socio`, `Proposal | CRM Socio`). Las páginas no exportan metadata porque son cliente; el layout de la ruta sí.

Rutas (con barra final; el `basePath` `/rfp-monitor/app` lo agrega Next):

- `/` inicio
- `/instituciones/`, `/instituciones/nueva/`, `/instituciones/ficha/?id=`
- `/contactos/`, `/contactos/nueva/`, `/contactos/ficha/?id=`
- `/interacciones/`, `/interacciones/nueva/`
- `/propuestas/`, `/propuestas/nueva/`, `/propuestas/ficha/?id=`
- `/seguimiento/`, `/buscar/`, `/importar/`, `/etiquetas/`, `/servicios/`
- `/accesos/` solo si `isAdmin`
- `/login/`, `/auth/callback/`, `/sin-acceso/`

Las fichas usan `?id=`, no un segmento dinámico: el export estático no tiene servidor. `useSearchParams` va dentro de `<Suspense>` con fallback `Loading…`.

Lista: `PageHeader`, filtros, `Notice` si hay error, `Empty` si no hay filas, filas en `rounded-xl border border-line bg-paper`, `Pager`. En instituciones el tamaño de página es 25. En `/contactos/` los filtros incluyen país, idioma (`spanish`, `english`), interacciones y etiquetas. **No interactions** deja afuera a quien tiene una interacción. **No interactions or follow-ups** deja afuera, además, a quien tiene un seguimiento en cualquier estado. El inicio enlaza a ese segundo filtro. El país se busca por el nombre en inglés, el nombre en español o un alias (`UK`, `USA`, `EEUU`) y filtra por el código ISO. Se pueden marcar varias etiquetas: entra un contacto que tenga alguna de las elegidas. **Clear all**, al inicio de esa lista, saca la selección.

La UI de escritura aparece solo con `access === "write"`. Quien tiene `read` ve los datos. El botón de alta va en `PageHeader.action`.

En la actividad de un contacto, quien tiene `write` puede editar el tipo, la fecha, el título y la descripción de una interacción ya cargada. Ahí mismo, dentro de Edit y antes de Save, **Add document** abre el formulario para sumar un link `http` o `https`. Si la interacción ya tiene links, se listan en un desplegable Documents; si no tiene, ese desplegable no aparece. La lista de `/interacciones/` usa la misma lógica. **New** abre `/interacciones/nueva/` y el formulario no está en la lista. Por defecto se ven los filtros (título o descripción, tipo, institución, fecha desde y fecha hasta) y el listado, de a 25. La ficha de una institución edita la interacción sin documentos. Al registrar una interacción, **Next follow-up** es opcional: título, fecha, prioridad (default `medium`), dueño y descripción. Con título se crea un seguimiento `pending` y tipo `follow_up`, con `interaction_id` de esa interacción y un solo contacto. En la ficha de un contacto, ese contacto es el de la ficha, aunque se marquen más personas, y no hay selector. En otra pantalla, una sola persona marcada se usa sola; si hay varias, **Follow up with** elige a cuál queda el seguimiento. Sin persona no se crea el seguimiento. Sin título no se crea seguimiento. Si tiene fecha, **Add to calendar** abre Google Calendar en ese día, igual que los deadlines de una propuesta. El link queda en el formulario después de guardar, en `/seguimiento/` y al lado de cada seguimiento en la actividad de un contacto o de una institución. En el inicio no está. El inicio abre con **Today**. Después van los seguimientos con fecha (vencidos, hoy y próximos 7 días; un grupo vacío no se muestra), **Important dates** y **Proposals that need action**. En Follow-ups, el título de cada grupo y **View follow-ups** van sobre una franja `--fondo-alt` que llega a los bordes de la caja. **Important dates** aparece cuando una propuesta `draft` o `in_process` tiene `submission_deadline` o `questions_deadline` entre 10 días antes del cierre y 5 días después (hoy en `America/Argentina/Buenos_Aires`). Antes de los seguimientos, el año en curso es una fila de cinco conteos con divisores. El total (`draft`, `in_process`, `won`, `lost` y `cancelled`) enlaza al listado contado. **In process** (solo `in_process`; `draft` no entra) va sobre `--feedback-info`, won sobre `--feedback-ok` y lost sobre `--feedback-error`. Canceled no lleva relleno. **Relationships** enlaza a contactos sin interacción ni seguimiento y lista **Cold relationships without follow-up**. En `/propuestas/` el filtro de estado lista `draft`, `in_process`, `won`, `lost` y `cancelled`. El buscador filtra por el título (`title`), sin distinguir mayúsculas. Con un filtro de estado, nombre, institución, dueño o fecha, arriba del listado se muestra cuántas propuestas coinciden. **Download CSV** baja todas las propuestas del filtro actual, no solo la página visible. El archivo trae título, institución, estado, fechas, montos, moneda, origen, competitiva, should we apply, dueño, servicios, contactos, descripción y notas. Cada fecha dentro de esa ventana es una fila y enlaza a la ficha. Won, lost y canceled quedan afuera. Si no hay ninguna, esa sección no se renderiza. En el timeline de la ficha, esos seguimientos se listan bajo la interacción y quien tiene `write` puede agregar otro, con la misma regla de contacto. Completar, posponer y cancelar sigue en `/seguimiento/`. **New follow-up** vincula la tarea con una sola persona. La fila muestra tipo, título y fecha de la interacción y enlaza a la ficha de ese contacto o, si no hay contacto, a la de la propuesta. Ese vínculo no se edita. La ficha de un contacto muestra un chip Active (verde), Warm (naranja), Cold (rojo) o Inactive (gris) según la interacción vinculada más reciente, calculado en el cliente con la fecha de hoy en `America/Argentina/Buenos_Aires`. Menos de 1 mes: Active. Desde 1 mes y menos de 2: Warm. Desde 2 y menos de 3: Cold. 3 meses o más: Inactive. El día exacto del corte cae en la banda más vieja. Sin interacciones el chip no aparece. El inicio, en “Cold relationships without follow-up”, lista los contactos Cold o Inactive que no tienen un seguimiento `pending` o `in_progress`. En Tags, quien tiene `write` busca entre las etiquetas que todavía no están aplicadas. Si el texto no coincide con ninguna, **Add** al final del listado la crea en `rms_tags` y la vincula con ese contacto o esa institución. En la ficha de una institución, quien tiene `write` puede renombrar un área con **Edit**. Si ese nombre ya existe en la institución, el aviso dice That area already exists.

## Formularios

Viven en `components/*Form.tsx`. `Field` + `controlClass` de `components/ui`. Grilla `grid gap-3 md:grid-cols-2`.

Al guardar: `trim`, string vacío a `null`, validación mínima en el cliente (nombre o título), `insert` o `update` con `.select("id").single()`, y `router.push` a la ficha. El error queda en estado local y se muestra con `Notice`. Los enums salen de `lib/options.ts`; no hardcodees otro valor.

Dueños: `UserSelect` (`components/pickers.tsx`), con la lista de `rms_members()`. El selector, los filtros de dueño y el nombre al pie del menú muestran `display_name`. Si no hay persona vinculada, muestran el email.

Un embed de PostgREST puede volver como objeto o como array. Normalizalo con `one()` en `lib/records.ts`.

En un contacto, Country es un buscador (`CountrySelect` en `components/pickers.tsx`). Se guarda el código ISO 3166-1 alpha-2 (`AR`) o null. La lista muestra solo el nombre en inglés. Islas Malvinas (`FK`) se muestra así, sin Falkland Islands. Al buscar también matchea el nombre en español y alias como UK, USA o EEUU. Si el texto no es un país de la lista, el formulario no guarda. Language es un desplegable: Spanish (`spanish`) o English (`english`). Vacío se guarda null. LinkedIn es la URL. Si no tiene esa red, se marca **No LinkedIn account**, la URL queda vacía y en la ficha el botón queda con fondo gris y sin link; al pasar el mouse dice No LinkedIn. Area aparece solo si hay institución. Se puede dejar vacío, elegir un área de esa institución o escribir una nueva. Si el nombre ya existe, se usa esa. Cambiar o sacar la institución limpia el área.

Import (`/importar/`, `lib/import-plan.ts`): CSV a instituciones, fuentes, contactos y propuestas. No crea si ya existe: institución por nombre normalizado, URL de fuente ya guardada, contacto por email (o por institución + nombre si no hay email), propuesta por institución + título.

## Estilos

Tailwind v4, único CSS de la app en `app/globals.css`. Los tokens y las clases de las primitivas entran con `@import "@sociopublico/ui-interna/styles.css"`. `globals.css` después apunta `--font-sans`, `--font-serif` y `--font-mono` a las fuentes que carga `next/font` en `app/layout.tsx` (Geist, STIX Two Text y Geist Mono). Work Sans sigue cargada mientras queden clases `font-sans`.

Los nombres viejos (`ink`, `navy`, `muted`, `cyan`, `blue`, `green`, `orange`, `canvas`, `line`, `paper`, `danger`) siguen en `:root` con sus hex anteriores. Se borran cuando ninguna clase los use.

Las primitivas salen de `@sociopublico/ui-interna` (`github:sociopublico/socio-ui-interna#main`). `components/ui/` las adapta a esta app y el import de las pantallas sigue siendo `@/components/ui`. `Button` y `TextLink` arman el link con `next/link` para conservar el `basePath`. `ghost` es alias de `secondary`. `controlClass` es `controlClassName`. `PageHeader.action` sigue siendo `{ href, label }`. `PageHeader.actions` es un nodo a la izquierda de ese botón. `Pager` pone el texto en inglés. `Empty` acepta `children` cuando no hay `title`. `Tabs` lleva el rótulo accesible `Sections` si la pantalla no pasa otro. El tono de un estado de negocio sale solo de `components/status.tsx` (`RelationshipChip`, `ProposalChip`, `InstitutionChip`, `FollowupChip`, `PriorityChip`, `DueChip`). En el inicio, el chip de la persona asignada a un seguimiento usa `violet` (`--violeta-claro`). Los conteos que van en un título se escriben entre paréntesis, al lado y en `--texto-secundario`. Piezas de vista en `components/page/`: `Section`, `RecordHeader`, `DefinitionList`, `RecordList`, `FilterBar`, `NameCatalog`. La referencia interna es `/ui-kit/`, dentro del shell y fuera del menú. Esa página marca cada muestra como de la librería o de la app: tokens, tipo y primitivas de `@sociopublico/ui-interna`; estados de `components/status.tsx` y piezas de `components/page/`.

La copy de la UI está en inglés. Las fechas se muestran en `dd-mm-yyyy`, en `America/Argentina/Buenos_Aires` (`lib/format.ts`). Un seguimiento guarda `due_at` como ISO del mediodía `-03:00`.

## Errores y sesión

Mostrá `result.error.message` en un `Notice`. En cargas, `fail()` de `lib/format.ts` lanza ese mensaje y el `catch` lo pone en el `Notice`. No tragues el error.

`getSupabase()` tira si faltan las env. `Shell` muestra `session.configError` y no sigue.

Auth: Google, PKCE, `detectSessionInUrl: false`. `/auth/callback/` llama `exchangeCodeForSession`. No consultes Supabase adentro de `onAuthStateChange`: el lock de Auth hace la llamada anónima. El código difiere con `setTimeout(…, 0)` y deja `ready` en false solo hasta conocer el permiso de ese usuario. Si `ready` pasa a true antes, el login manda a `/sin-acceso/` con el acceso vacío. Un `SIGNED_IN` o `TOKEN_REFRESHED` del mismo usuario, como el que dispara volver a la pestaña, refresca el permiso en segundo plano y no desmonta la página. Si ese refresco falla, queda el permiso anterior. Si el permiso vuelve vacío, el shell manda a `/sin-acceso/`. Cerrar sesión o entrar con otro usuario sí vuelve a cargar.

## Columnas

Antes de un cambio de esquema, verificá las columnas en Supabase y actualizá esta lista. `id` es uuid con `gen_random_uuid()`, salvo donde se dice otra cosa. El cliente no escribe `created_at`, `updated_at`, `created_by` ni `updated_by`.

En cada UPDATE, `private.set_updated_at` pone `updated_at = now()`. `private.rms_stamp_actor` llena `created_by` y `updated_by` con `auth.uid()` y no deja pisar `created_by` ni `created_at`. Cada tabla `rms_*` audita insert, update y delete con `private.audit_row`. No desactives esos triggers.

- `rms_institutions`: `name`, `alias`, `website`, `institution_type`, `sector`, `description`, `notes`, `status` (default `active`), `owner_user_id`, `created_by`, `updated_by`, `created_at`, `updated_at`.
- `rms_contacts`: `first_name`, `last_name`, `full_name` (generada siempre: trim de nombre + apellido), `email`, `secondary_email`, `phone`, `job_title`, `linkedin_url`, `no_linkedin` (bool, default false; true solo si no hay URL), `country` (text, null; código ISO 3166-1 alpha-2, por ejemplo `AR`; check `rms_contacts_country_iso`), `city`, `idioma` (text, null; `spanish`, `english`), `institution_id`, `area_id` (uuid, null; un área de esa misma institución), `relationship` (text, null; `former_client`, `potential_client`, `client`, `other`), `relationship_origin`, `contact_owner_user_id`, `notes`, `last_contact_at` (date), `created_by`, `updated_by`, `created_at`, `updated_at`. Active, Warm, Cold e Inactive no son columnas: los calcula el front. Sin institución, `area_id` queda nulo. La clave `(area_id, institution_id)` apunta a `rms_areas (id, institution_id)`.
- `rms_interactions`: `interaction_type`, `title`, `description`, `interaction_date` (date, default hoy), `created_by`, `updated_by`, `created_at`, `updated_at`. No tiene institución: esa sale de las personas vinculadas en `rms_interaction_contacts`.
- `rms_interaction_contacts`: `interaction_id`, `contact_id`. Sin `id`. Al insertar, `private.rms_touch_last_contact` copia `interaction_date` a `last_contact_at` del contacto si estaba vacía o era anterior. La UI de última interacción no usa esa columna: toma la `interaction_date` máxima entre las interacciones vinculadas.
- `rms_proposals`: `title`, `institution_id`, `description`, `proposal_date` (date), `submission_deadline` (date, null), `questions_deadline` (date, null), `amount` (numeric), `contract_amount` (numeric, null; el formulario y la ficha lo muestran solo si `proposal_status` es `won`), `currency`, `proposal_status` (text, null; default `draft`; `draft`, `in_process`, `won`, `lost`, `cancelled`; vacío cuando no hay estado, por ejemplo si no nos presentamos), `services` (texto que el CRM ya no escribe; los servicios de la propuesta están en `rms_proposal_services`), `notes`, `owner_user_id`, `competitiva` (bool), `origen`, `presentamos`, `created_by`, `updated_by`, `created_at`, `updated_at`.
- `rms_proposal_contacts`: `proposal_id`, `contact_id`. Sin `id`.
- `rms_services`: `name`, `created_by`, `updated_by`, `created_at`, `updated_at`. `name` es único.
- `rms_proposal_services`: `proposal_id`, `service_id`, `created_by`, `created_at`. Una propuesta puede tener varios. Unique `(proposal_id, service_id)`. Borrar el servicio o la propuesta borra el vínculo.
- `rms_followups`: `title`, `description`, `contact_id` (una persona), `proposal_id`, `interaction_id` (uuid, null; la interacción que originó la tarea; si esa interacción se borra, queda null), `task_type` (default `follow_up`; `follow_up`, `send_proposal`, `send_email`, `prep_meeting`, `contact`, `review_document`, `other`), `due_at` (timestamptz), `priority` (default `medium`), `status` (default `pending`), `assigned_to`, `completed_at`, `created_by`, `updated_by`, `created_at`, `updated_at`. No tiene institución. La ficha de una institución lista los seguimientos de sus contactos, y el alta pide una persona de esa institución.
- `rms_areas`: `institution_id`, `name`. Sin timestamps. Nombre único por institución, en `lower(btrim(name))` (error `23505`). En la ficha, **Edit** cambia el nombre. También hay unique `(id, institution_id)` para el vínculo del contacto. Borrar un área con contactos falla (`23503`); hay que sacarles el área antes.
- `rms_rfp_sources`: `institution_id`, `url`, `watch_status` (default `si`), `notes`, `monitor_status`, `keywords` (text[]), `appeared_between`, `page_date` (date), `last_checked_at`, `created_by`, `updated_by`, `created_at`, `updated_at`. El CRM no escribe las columnas de resultado del monitor.
- `rms_rfp_findings`: `source_id`, `institution_id`, `title`, `url`, `appeared_between`, `page_date` (date), `finding_status` (default `new`), `notes`, `proposal_id`, `created_by`, `updated_by`, `created_at`, `updated_at`.
- `rms_tags`: `name`, `created_by`, `updated_by`, `created_at`, `updated_at`.
- `rms_taggings`: `tag_id`, `institution_id`, `contact_id`, `created_by`, `created_at`. Sin `updated_at`.
- `rms_documents`: `file_name`, `storage_provider` (default `google_drive`; el check solo admite ese valor), `drive_file_id`, `url`, `mime_type`, `document_type` (default `otro`), `description`, `institution_id`, `contact_id`, `proposal_id`, `interaction_id`, `linked_by`, `created_at`. Sin `updated_at`. `linked_by` lo pisa un trigger con `auth.uid()`. `rms_documents_drive_url`: si hay `contact_id` o `interaction_id`, `url` es cualquier link `http` o `https`; si no, tiene que empezar con `https://drive.google.com/` o `https://docs.google.com/`.
- `profiles`: `id` (el usuario de Auth, sin default), `person_id`, `app_role` (enum, default `member`), `email`, `created_at`, `updated_at`. Compartida con otras apps.
- `module_grants`: `user_id`, `module_key`, `access`, `granted_by`, `created_at`, `updated_at`. Compartida.
- `module_email_grants`: `email`, `module_key`, `access`, `granted_by`, `created_at`, `updated_at`. Al crearse un profile con ese email, un trigger copia el grant a `module_grants` y borra la fila de email.
