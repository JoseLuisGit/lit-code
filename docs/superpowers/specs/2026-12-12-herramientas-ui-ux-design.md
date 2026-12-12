# Diseño de las herramientas de desarrollo

## Objetivo y enfoque elegido

Quien abre la aplicación viene a resolver una tarea puntual. Desde un enlace directo podrá empezar en la propia herramienta. Desde la portada podrá encontrarla por lo que quiere hacer. El catálogo con pantallas independientes fue el enfoque elegido. La alternativa considerada, una barra lateral persistente, agiliza los cambios de herramienta y consume espacio de edición en cada visita.

## Portada

Debajo del nombre de la aplicación, un campo visible con la etiqueta “Find a tool” filtra al escribir. La cuadrícula muestra las 12 utilidades como enlaces reales con nombre y una frase que describe el resultado. El índice deriva del registro existente y admite nombre, descripción y sinónimos por tarea, como “diff”, “epoch” o “crop”. Ignora mayúsculas y espacios exteriores. Con cero coincidencias, muestra la consulta y una acción para borrarla. Al volver desde la utilidad, se recuperan consulta, posición y foco en el enlace de origen. Se conserva el inglés de la interfaz.

## Pantalla de tarea

Cabecera compacta con enlace “All tools”, nombre de la herramienta y selector de tema. En móvil, el enlace y el tema ocupan una fila y el título queda debajo. La entrada o acción inicial aparece antes de ejemplos, referencias y opciones avanzadas. Los controles que determinan cómo interpretar la entrada permanecen a la vista. Se conservan las rutas, temas, modos y capacidades existentes, incluido el procesamiento local. Las entradas de trabajo permanecen fuera de la URL y del almacenamiento persistente.

Ejemplo de distribución en escritorio:

~~~text
‹ All tools                                      Theme
JSON to TypeScript
Output style   [ Interface | Type ]
┌ JSON input           Example ┐  ┌ TypeScript         Copy ┐
│ { "active": true }           │  │ …                       │
└──────────────────────────────┘  └─────────────────────────┘
~~~

En móvil se lee de arriba abajo en el mismo orden que sigue el teclado. A partir de 768 px se usan dos columnas cuando cada panel dispone de al menos 320 px. Los valores extensos se desplazan dentro de su editor. La página crece con el contenido. Un único color de acento del tema identifica la acción principal o el modo seleccionado. Las etiquetas usan la tipografía de interfaz y los datos estructurados usan monoespaciada.

## Recorrido por herramienta

| Herramienta | Primera interacción | Resultado y acción final |
| --- | --- | --- |
| UUID Generator | Ajustar cantidad o generar con el valor inicial | Lista con copia individual y copia del lote junto al total. |
| JSON Viewer | Pegar JSON en el editor | Explorar el árbol y acceder al formato desde el panel correspondiente. Un error señala dónde revisar la entrada. |
| Text Compare | Introducir original y versión modificada en campos identificados | Ver resumen de diferencias y recorrerlas con anterior y siguiente. En móvil, apilar los campos y conservar las etiquetas en el resultado. |
| Base64 | Elegir dirección y origen entre las opciones válidas del modo | Mostrar texto copiable o descarga según el resultado. Colocar LF/CRLF junto a la entrada de texto cuando corresponda. |
| URL Encoder/Decoder | Elegir dirección y método, luego pegar el valor | Copiar la URL o el componente transformado. La tabla de caracteres se consulta bajo demanda. |
| Image Editor | Abrir o soltar una imagen | El lienzo domina la vista. Agrupar recorte, giro y volteo por operación, y mantener el formato junto a la descarga. En móvil los ajustes siguen al lienzo. |
| Regex Tester | Escribir patrón, elegir flags e introducir texto de prueba | Leer cantidad de coincidencias, grupos, sustitución o código. Diferenciar patrón inválido de patrón válido con cero coincidencias. |
| Color Palette | Introducir un color o usar el selector | Mostrar muestra y valores HEX, RGB y HSL etiquetados. Cada muestra de paleta presenta su valor copiable. |
| JWT Decoder | Pegar token | Inspeccionar cabecera, payload y caducidad. Identificar la salida como decodificada y la firma como no verificada. |
| JSON to TypeScript | Pegar JSON y elegir estilo de salida | Leer y copiar la declaración generada. Los ajustes de generación se agrupan junto al selector de estilo. |
| Timestamp Converter | Introducir fecha o timestamp, o usar la hora actual | Mostrar unidad y zona junto a cada valor y permitir copiar el formato deseado. |
| Cron Explainer | Escribir expresión o cargar ejemplo | Leer primero la descripción copiable y después las próximas ejecuciones, con selector local/UTC junto a la lista. |

## Estados y accesibilidad

Toda entrada tiene etiqueta permanente. En vacío se indica el siguiente paso, por ejemplo “Paste JSON to see the tree”. Ante una entrada inválida se conserva el texto, se vincula el error al campo y se retira cualquier salida obsoleta. Las herramientas de actualización en vivo conservan el foco durante el cálculo. Copiar confirma el éxito junto al botón mediante un estado anunciado al lector de pantalla. Si falla, se ofrece seleccionar el valor para copia manual. Diferencias, errores y selección se distinguen mediante texto o símbolos además del color.

## Comprobación del diseño

- Desde la portada, buscar “epoch”, abrir Timestamp Converter con teclado y volver al mismo resultado de búsqueda.
- Abrir directamente cada ruta y completar el recorrido de su fila. Comprobar con entrada vacía y, cuando corresponda, inválida.
- A 360 px de ancho y con zoom al 200 %, alcanzar campos, acciones y resultados mediante desplazamiento vertical, con foco visible y sin desbordamiento horizontal de página.
- En cada tema, comprobar contraste mínimo de 4,5:1 para texto normal y 3:1 para límites funcionales y foco. Los controles táctiles principales tendrán al menos 44 px de alto.

La entrega es la especificación de diseño. La elección de componentes Vue, la extracción de estilos y el reparto de la implementación quedan a criterio de quien la desarrolle.
