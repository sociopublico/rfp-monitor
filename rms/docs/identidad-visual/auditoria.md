# Auditoría de UI para la nueva identidad visual

Documento de trabajo de la rama `identidad-visual`. Sirve para implementar la identidad visual nueva en el CRM. Cuando las recomendaciones de este archivo estén incorporadas, se borra esta carpeta y la nota que la apunta en `rms/AGENTS.md`.

No es una especificación permanente. El criterio de marca y de interfaz está en el repo `ui-interna-socio`:

- `marca.md`
- `css-tokens.css`
- `ui-interna.md`

Auditoría hecha el 16 de diciembre de 2026 sobre el CRM en marcha (`http://localhost:3001/rfp-monitor/app/`). Se recorrieron la home, Proposals (incluido el vacío que aparece antes de cargar las filas), una ficha de propuesta y la home a 768 px. El análisis de home anterior queda absorbido acá donde sigue vigente. Lo marcado como comportamiento de la home no se mezcla con el cambio de piel.

## Inventario

Rutas, con `basePath` `/rfp-monitor/app`. Todas son `"use client"`.

| Ruta | Qué es |
| --- | --- |
| `/login/`, `/auth/callback/`, `/sin-acceso/` | Entrada, sin shell |
| `/` | Home: marcador del año, fechas límite, tres colas de seguimiento, propuestas por decidir, contactos fríos |
| `/instituciones/`, `/nueva/`, `/ficha/` | Lista, alta, ficha |
| `/contactos/`, `/nueva/`, `/ficha/` | Lista, alta, ficha con pestañas |
| `/interacciones/`, `/nueva/` | Lista y alta |
| `/propuestas/`, `/nueva/`, `/ficha/` | Lista, alta, ficha |
| `/servicios/` | Catálogo de nombres |
| `/seguimiento/` | Colas con acciones (completar, posponer) |
| `/buscar/`, `/importar/` | Búsqueda e importación CSV |
| `/etiquetas/` | Catálogo de nombres, mismo patrón que servicios |
| `/accesos/` | Solo admin |

Componentes compartidos: `Shell`, `ui.tsx` (`Button`, `Field`, `controlClass`, `Notice`, `Empty`, `Chip`, `Tabs`, `PageHeader`, `Pager`), `status.tsx`, `pickers.tsx`, los formularios, `ActivityTimeline`, `DocumentsSection`, `TagsSection`, `CalendarLink`.

Tokens actuales en `rms/app/globals.css`: `ink #16222f`, `navy #26394e`, `muted #556b80`, `cyan #006b94`, `green #5bc89c`, `orange #e8893a`, `canvas #f3f6fa`, `line #dfe4ea`, `danger #c93434`. Fuente: Work Sans. Ningún hex coincide con `css-tokens.css`.

## Informe

### 1. Identidad

La distancia es de sistema, no de un acento. La página es gris azulado y las tarjetas son blancas con borde gris y radio de 12 px. La guía invierte eso: fondo `--blanco`, paneles `--gris-claro`, borde `--casi-negro` o panel gris, radio `--radio-recto`, sin sombra. El primario es cian con texto blanco. La guía pide `--accion` casi negro y `--accion-texto` blanco. El ítem activo del nav es una pastilla cian. La guía pide peso 600 y una línea de 2 px en `--foco`.

El texto de “vence hoy” es `#e8893a` sobre blanco, cerca de 2,6:1. En la home se lee lavado, en “Today” de Due today y en la fecha de Important dates. El aviso de error es texto rojo. La guía pide tinta sobre `--rosa-claro`, con un rótulo. El badge de Follow-ups es blanco sobre `#c93434`. La guía no usa ese rojo, y el texto sobre un relleno de la paleta va en casi negro.

La marca del shell y del login es la frase “RFP Socio Monitor” en Work Sans. La guía pide el SVG en Abril (`Marca_Negro.svg`) y el avatar del punto para el favicon. Esos archivos están en `ui-interna-socio/fuentes/artifact/assets/`.

### 2. Usabilidad

En desktop el ojo cae en el número de Lost. Es el número más grande y el único en rojo. Debajo, Important dates es la información que sí cambia el día, y está en un título de 14 px, el mismo cuerpo que una fila. Today, las tres colas y la columna de propuestas compiten en el mismo gris.

La ficha de una propuesta es una planilla: “Proposal”, “Dates” y “Money” pesan igual que el texto, el estado puede salir como “— · —”, y la descripción es un párrafo corrido. “Add contacts” es un botón de 12 px. “No contacts yet” es una línea. “No linked documents yet” es una caja. Tres vacíos distintos en la misma pantalla.

En Proposals, al entrar, aparece “No proposals match that filter” y después se llenan las filas. El estado inicial de la home es el mismo: ceros y “Nothing overdue” hasta que responde Supabase. Los tres selects no tienen rótulo: el nombre accesible está vacío y la opción “Status” hace de etiqueta. Las fechas sí tienen `Field`. Cada fila repite “Should we apply?” aunque la respuesta sea No, en 12 px, y el chip de estado apenas se distingue del fondo.

La nota del seguimiento se imprime entera entre el título y la fecha. Una nota de cuatro líneas empuja el siguiente ítem. La prioridad no se pide en el query de la home. Un seguimiento sin `due_at` no entra en Overdue, Due today ni Next 7 days, y “View follow-ups” abre esas mismas vistas. Solo aparece en All.

“View all” de “Proposals that need action” abre el año entero, no las filas con `presentamos` vacío o “tal vez”.

### 3. Consistencia

`servicios/page.tsx` y `etiquetas/page.tsx` son el mismo catálogo copiado. Las listas de instituciones, contactos, propuestas e interacciones repiten `ul` con `divide-y`, `rounded-xl` y borde. El alta es `PageHeader` en unas y un `h1` suelto en seguimiento, servicios, etiquetas, buscar e importar. El botón primario está en `Button` y otra vez, como `Link`, en `PageHeader`. “Back to details”, “Add contacts” y “Delete” son botones locales, distintos del `Button` ghost y del `Button` danger. El dueño es un chip naranja en la home, texto mudo en la lista de propuestas, y a veces nombre y a veces email. Las fichas de contacto e institución usan `dl`. La de propuesta usa párrafos.

### 4. Acceso y 768 px

A 768 px el sidebar ya está prendido (`md`) y las cuatro métricas también (`sm`). “In process” se parte en dos líneas. El mail y “Sign out” quedan cortados al pie del sidebar. La guía, bajo 720 px, pide una columna y la navegación saltando de línea. Hoy, bajo 768 px, la nav es una tira con scroll horizontal.

`controlClass` lleva `outline-none`. El anillo global está en `:focus-visible` con cian. Un control con la clase puede quedarse sin anillo, y el anillo que sobrevive no es `--foco` en casi negro. `button:disabled` sigue con `cursor: pointer`. El cian de “View all” es la única señal de que es un link, a 12 px. El color de la fecha no es la única señal, porque la palabra “Today” está. El color del borde de Overdue sí lo es cuando el título también se pone rojo.

## Problemas

| Prioridad | Dónde | Problema | Por qué cambiarlo | Solución | Alcance |
| --- | --- | --- | --- | --- | --- |
| Alta | `globals.css`, `layout.tsx` | Paleta, fondo y Work Sans ajenos a los tokens | Cualquier pantalla nueva hereda el sistema viejo | Mapear `--fondo`, `--fondo-alt`, `--texto`, `--texto-secundario`, `--borde`, `--accion`. Cargar Geist, STIX Two Text y Geist Mono. Página blanca, paneles gris claro | Compartido |
| Alta | `ui.tsx` `Button`, `PageHeader`, links sueltos | Primario cian, radio 8 px, hover a navy | La acción de marca es casi negro, radio recto, hover al 85 % | Un solo `Button` que también sirva de link. Secundario: borde negro, fondo transparente. Quitar el cian como color de link. El link es tinta con subrayado, o el botón | Compartido |
| Alta | `Chip`, `Notice`, `dueTextClass`, badge del shell | Texto naranja, rojo o cian sobre blanco. Error en rojo. Badge blanco sobre rojo | El naranja no llega a 4,5:1. El significado lo da el rótulo, sobre un claro | Chip: `--text-etiqueta`, tinta, relleno claro, radio recto o píldora. “Today” en tinta. Error: tinta sobre `--rosa-claro` con rótulo ERROR. Badge: tinta sobre `--rosa-claro` | Compartido |
| Alta | `Empty`, listas, home | El vacío es una caja punteada. La carga pinta el vacío | En Proposals se ve “No proposals match” antes de los datos | `Empty`: una línea en subtítulo y, si hace falta, otra en secundario. No renderizarla hasta que el request termine. La carga reserva el lugar en `--fondo-alt` | Compartido, y cada lista deja de decidir el estado sola |
| Alta | `Shell` | Wordmark en Work Sans. Activo en pastilla cian. Nav con scroll, no con salto de línea | Es la marca y la navegación de todas las vistas | SVG negro. Ítem actual en peso 600 y línea de 2 px. Bajo 720 px, nav que pasa a la línea siguiente. Pie siempre visible | Compartido |
| Alta | Home, `page.tsx` | Cuatro métricas del mismo tamaño, y a 768 px las cuatro siguen en fila al lado del sidebar | El trabajo del día queda debajo de un marcador. En compacto las tarjetas no entran | El marcador pasa a una línea de `--text-dato`. Dos columnas de métricas solo si el área útil pasa ~720 px. Bajo eso, una columna | Vista |
| Alta | Home, colas | La descripción entera, sin prioridad, y sin fecha desaparecen | La cola deja de escanearse. Un pendiente sin fecha no está en ninguna vista de trabajo | Una línea de nota. Chip HIGH si `priority` es high. Grupo “No date” con tope. El link “View all” de propuestas por decidir tiene que filtrar `presentamos` | Vista. La prioridad ya existe en seguimiento |
| Media | Listas y filtros | Selects sin rótulo. Fila de 14 px con meta a 12 px. “Should we apply?” en todas | El rótulo no puede ser el placeholder. 12 px no es un control | `FilterBar` con `Field` en los cinco. Fila en `--text-ui`. La pregunta solo si no está decidida | Compartido `RecordList` + `FilterBar`. Lo usan cuatro listas |
| Media | Tres fichas | Título de sección a 14 px, vacíos distintos, “Add” y “Delete” locales, ficha de propuesta en párrafos y las otras en `dl` | No se puede recorrer una ficha. Cada alta de sección inventa un botón | `RecordHeader`, `Section`, `DefinitionList`, `IconButton`. Vacíos con el `Empty` nuevo | Compartido. Cada ficha solo cambia los campos |
| Media | `servicios/page.tsx`, `etiquetas/page.tsx` | El mismo CRUD copiado | Un cambio de botón hay que hacerlo dos veces | Un `NameCatalog` con título, tabla y confirmar borrado | Compartido. Dos vistas quedan en datos |
| Media | `globals.css` | `outline-none` en campos. Disabled con cursor pointer. Foco cian | El foco no se quita. Disabled no tiene hover | Foco de 2 px en casi negro, separado 2 px, en todo control. Disabled: `--texto-deshabilitado`, sin hover | Compartido |
| Baja | Menús de etiquetas y de país | `shadow-sm` y radio | La guía no usa sombra | El mismo popover que el resto: borde negro, sin sombra | `pickers.tsx` y el filtro de contactos |
| Baja | Login | Tarjeta `rounded-3xl` y título en Work Sans | Es la primera pantalla de la marca | Misma superficie que el shell: SVG, botón negro, radio recto | Vista |

Lo que no es de la guía y no se mezcla con el cambio de piel: el orden de la home (decidir, vence, pipeline, fríos), el predicado de “need action”, y el tope de contactos fríos. Hacerlos en el mismo paso que los tokens obliga a redibujar la home dos veces.

## Orden de implementación

Un solo lugar para el aspecto. Las vistas dejan de elegir color, radio y tamaño. Del paso 1 al 5 no cambia qué datos se leen ni qué se puede crear.

1. **Tokens.** Sustituir las variables de `globals.css` por las de `css-tokens.css` y registrarlas en el `@theme` de Tailwind, con nombres de la guía (`fondo`, `texto`, `accion`). Cargar las tres fuentes. Todavía no se redibuja cada vista: se ve qué se rompe.
2. **Primitivas en `ui.tsx`.** `Button` (también como link), `Field`, `controlClass`, `Notice`, `Empty`, `Chip`, `Tabs`, `PageHeader`, `Pager`, y un `Link` de texto. `status.tsx` solo elige el claro (`verde-frio-claro`, `azul-claro`, `naranja-claro`, `rosa-claro`, `gris-claro`) y el rótulo.
3. **Shell y login.** SVG, estado actual, badge, nav bajo 720 px.
4. **Piezas de página.** `FilterBar`, `RecordList`, `RecordHeader`, `Section`, `DefinitionList`, `NameCatalog`. Recién ahí se tocan listas, fichas, servicios y etiquetas, sin cambiar queries.
5. **Home, solo piel.** Misma información, tipos y colores nuevos. El marcador baja a una línea porque si no el paso 2 deja cuatro tarjetas cian que la guía no permite.
6. **Home, comportamiento.** Cola con prioridad y “No date”, “View all” al mismo conjunto, carga real. Es otro cambio, con prueba de las vistas de seguimiento. Conviene hacerlo con la piel ya estable.
