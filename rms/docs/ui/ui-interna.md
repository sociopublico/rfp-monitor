# UI interna

Reglas comprobables para una herramienta del equipo. Valores en `tokens.css` (oficial y funcional, separados). El idioma de la interfaz queda abierto. Geist cubre también navegación, botones, formularios y tablas: el mono es lo corto en mayúsculas, y STIX la lectura larga.

## Tipo

Un solo `--text-titulo` por vista; luego `--text-subtitulo` y, si hace falta, `--text-bajada`. Interfaz en `--text-ui`. `--text-ui-fuerte` solo en la acción principal, el ítem actual y el encabezado de tabla. Párrafo largo en `--text-parrafo`, hasta `--medida-lectura`. `--text-etiqueta` y `--text-dato`, en mayúsculas y en pocas palabras.

## Color

Página `--fondo`, paneles `--fondo-alt`, texto `--texto`, secundario `--texto-secundario`. Texto claro únicamente `--texto-sobre-tinta` sobre `--casi-negro`. Sobre un relleno de la paleta, `--texto-sobre-color`. El violeta saturado se reemplaza por `--violeta-claro`. El amarillo es relleno, no línea fina sobre blanco.

Un saturado va siempre con un claro o con `--gris-oscuro`, y no forma pareja con otro saturado. Blanco, gris claro y casi negro no cuentan como acompañamiento. El relleno de interfaz usa el claro o el gris oscuro. El saturado queda para líneas, nodos, o un relleno que comparte grupo con un claro o con gris oscuro. Una palabra se resalta con `--resaltador` detrás de tinta.

## Controles

Radio `--radio-recto`, sin sombra, alto mínimo `--control-alto`. Primario: `--accion`, `--accion-texto`, `--text-ui-fuerte`. Secundario: fondo transparente, texto `--texto`, borde `--borde-ancho` en `--borde`, rótulo `--text-ui`.

Campo y select: `--superficie`, borde en `--borde`, texto `--texto`, padding `--espacio-2` `--espacio-3`. Checkbox cuadrado; radio circular. Rótulo visible en `--text-ui`, asociado al control. El placeholder no es el rótulo. La ayuda va en `--texto-secundario`.

## Tablas, listas y tarjetas

Encabezado en `--text-ui-fuerte` con borde inferior en `--borde`. Celdas en `--text-ui`. Código, id o dato técnico corto: `--text-dato`. Filas separadas con `--fondo-alt` alterno o con `--espacio-2`.

Lista: viñeta cuadrada `--vineta` en `--texto`, separada `--espacio-2`. Puede usarse el bullet institucional en tinta. Tarjeta: padding `--espacio-5`, radio recto, sin sombra; `--fondo-alt` sobre `--fondo`, o `--superficie` con borde en `--borde`. Etiqueta: `--text-etiqueta`, tinta, relleno claro o `--gris-oscuro`, radio recto o `--radio-pildora`.

## Navegación y estados

La marca es el SVG. Ítems en `--text-ui` y `--texto`. El actual lleva `--text-ui-fuerte` y una línea `--foco-ancho` en `--foco`. La barra se separa con borde en `--borde` o con `--fondo-alt`.

Foco en todo control: outline `--foco-ancho` solid `--foco`, separado `--foco-separacion`. No se quita. Hover con relleno: opacidad `--opacidad-hover`. Hover sin relleno: `--hover-fondo`. Active: `--opacidad-activo`. Disabled: `--texto-deshabilitado`, sin hover. En un error de campo el borde sigue en tinta y el mensaje va en tinta sobre `--feedback-error`.

## Alertas, vacío y carga

Alerta: padding `--espacio-4`, radio recto, tinta, rótulo `--text-etiqueta`. Info `--feedback-info`, ok `--feedback-ok`, aviso `--feedback-aviso`, error `--feedback-error`. La notificación es ese bloque, dentro de la página.

Vacío: una línea en `--text-subtitulo` o `--text-ui-fuerte`, y como máximo otra en `--texto-secundario`. Carga: la región conserva su lugar; el sustituto es `--fondo-alt`. Sin acento ni ilustración obligatoria.

## Responsive y acceso

Bajo `--ancho-compacto`: una columna, padding `--espacio-4`, la navegación salta de línea, el espacio entre bloques pasa de `--espacio-6` a `--espacio-5`, y la tabla se desplaza en su contenedor con el encabezado visible.

Texto al menos 4,5:1. Borde, foco y viñeta al menos 3:1. Cada control tiene rótulo visible. El mono en mayúsculas no forma oraciones. El color no es la única señal de un estado.
