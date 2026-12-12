# Plan de implementación de la UI de herramientas

> Para ejecutar el plan, usar Superpowers ejecutando tareas en la sesión o mediante subagentes. Las casillas permiten registrar avances.

**Objetivo.** Completar una tarea desde su enlace directo o encontrarla por intención en la portada.

**Arquitectura.** Mantener las rutas hash y los composables de dominio. Centralizar la búsqueda en el registro, la navegación en la portada y las reglas de presentación en la cabecera y los estilos comunes. Cada vista conserva la composición que corresponde a sus datos.

**Tecnología.** Vue 3, Vue Router, TypeScript, Tailwind y Vitest con Vue Test Utils.

**Diseño aprobado.** [Especificación y recorridos de aceptación](../specs/2026-12-12-herramientas-ui-ux-design.md)

## Restricciones globales

Interfaz en inglés. Conservar las 12 rutas, cinco temas, capacidades y procesamiento local. Mantener las entradas de las herramientas en memoria. Respetar la instrucción del repositorio sobre commits.

## Puntos de revisión

Probar la vuelta a una búsqueda tras desmontar la portada (1), un enlace directo abierto en otra pestaña (2), el fallo del portapapeles (3), la transición de entrada válida a inválida (4) y contenido ancho con zoom (6).

## 1. Catálogo buscable y regreso al resultado

- [x] En `test/tools/registry.spec.ts`, probar `searchTools(' EPOCH ').map(t => t.id)` igual a `['timestamp']`, búsqueda vacía con 12 resultados y consulta desconocida con cero resultados. En `test/components/HomeView.spec.ts`, comprobar que “diff” y “crop” conducen a enlaces navegables y que borrar recupera el catálogo.
- [x] Ejecutar `npm test -- test/tools/registry.spec.ts test/components/HomeView.spec.ts` y comprobar que las nuevas aserciones detectan la funcionalidad pendiente.
- [x] En `src/tools/registry.ts`, añadir sinónimos por herramienta y exportar `searchTools(query: string): Tool[]`. Filtrar por nombre, descripción y sinónimos tras aplicar trim y minúsculas. Conservar el orden del registro.
- [x] En `src/views/HomeView.vue`, etiquetar la búsqueda “Find a tool”, usar RouterLink para cada resultado y mostrar la consulta y “Clear search” si queda vacío. Guardar en memoria consulta, id de origen y posición al navegar desde un resultado. En `src/router/index.ts` coordinar la restauración con el montaje de la portada para que el scroll global no la sobrescriba.
- [x] Repetir las pruebas y recorrer “epoch” con teclado. Verificar por separado Atrás y “All tools”. Ambos restauran consulta, scroll y foco después de la transición.

## 2. Cabecera, lectura y adaptación

- [x] Actualizar `test/components/ToolHeader.spec.ts` para exigir un enlace “All tools” con destino a la portada, un h1 con el nombre recibido y el selector de tema. Ejecutar `npm test -- test/components/ToolHeader.spec.ts` antes y después del cambio.
- [x] En `src/components/ToolHeader.vue`, conservar las props existentes y distribuir enlace, título y tema en dos filas en móvil. En `src/style.css`, definir reglas compartidas para paneles, acento, foco, controles primarios de 44 px y datos monoespaciados. Aplicar los colores por tema desde `src/composables/use-theme.ts`.
- [x] Sustituir alturas fijas que recorten contenido en portada y vistas. Habilitar dos columnas a partir de 768 px solo con 320 px disponibles por panel. Limitar el scroll horizontal al contenido extenso. Abrir una herramienta desde otra pestaña, completar su tarea y comprobar que “All tools” lleva a una portada utilizable.

## 3. Resultados copiables

- [x] En `test/components/UuidGeneratorView.spec.ts`, simular resolución y rechazo de `navigator.clipboard.writeText`. Comprobar el valor individual o de lote enviado, confirmación accesible solo tras éxito y acceso al valor exacto para selección manual tras fallo.
- [x] En `src/views/UuidGeneratorView.vue`, colocar copiar lote junto al total y copiar uno junto a cada fila. Extraer el feedback reutilizable de copia si lo necesitan otras vistas. Pasar siempre el valor visible correspondiente al botón y limpiar el estado si cambia el valor.
- [x] Aplicar ese comportamiento a las acciones de copia de las vistas de las tareas 4 y 5. Verificar que un rechazo no mueve el foco a otro resultado. Ejecutar `npm test -- test/components/UuidGeneratorView.spec.ts`.

## 4. Herramientas de texto y datos

Trabajar en los siguientes archivos de `src/views/`. Para cada fila, recorrer primero el caso indicado y conservar las pruebas de su composable. Añadir una prueba de componente si el fallo depende del DOM, como un resultado obsoleto que sigue ofreciendo “Copy”.

| Vista | Cambio y comprobación |
| --- | --- |
| JsonViewerView.vue | En JsonInput.vue y JsonViewer.vue, vincular etiqueta y error al editor. Pasar de JSON válido a incompleto y comprobar que se conserva la entrada, desaparece el árbol anterior y el foco sigue en el editor. |
| JsonToTsView.vue | Agrupar estilo y opciones de generación. Pegar un objeto, alternar interface/type y copiar la declaración visible. |
| TextCompareView.vue | Etiquetar ambos editores y presentar resumen antes de los controles de recorrido. En DiffOutputPanel.vue distinguir adiciones y eliminaciones por marca y color. Recorrer la primera y última diferencia en móvil. |
| Base64View.vue | Mantener dirección y origen visibles, LF/CRLF junto al texto y copia o descarga junto al resultado. Probar texto multilínea, archivo y entrada inválida después de válida. |
| UrlEncoderView.vue | Mostrar dirección y método antes del editor, plegar referencia y copiar el resultado. Comprobar con una URL que contiene espacios y una secuencia porcentual inválida al decodificar. |
| RegexTesterView.vue | Patrón, flags y texto preceden a los ejemplos. Distinguir patrón inválido, cero coincidencias y grupos capturados. Probar también sustitución y código. |
| JwtDecoderView.vue | Situar token antes de cabecera, payload y caducidad. Etiquetar firma como no verificada. Probar token malformado tras uno válido y comprobar que desaparecen los datos anteriores. |

- [ ] Implementar y comprobar cada fila. Los errores se asocian al campo, el vacío indica la siguiente acción y el recálculo conserva el foco.
- [x] Ejecutar `npm test -- test/composables test/components` y verificar que pasan las pruebas.

## 5. Tiempo, imágenes y color

- [x] En `src/views/TimestampView.vue`, reunir dirección, unidad y entrada. Probar segundos, milisegundos y fecha, comprobando unidad o zona y copia por resultado. En `src/views/CronView.vue`, situar descripción antes de ejecuciones y local/UTC junto a la lista. Probar expresión válida, inválida y ejemplo.
- [x] En `src/views/ImageEditorView.vue`, priorizar la apertura de archivo y situar lienzo antes de ajustes en móvil. Agrupar controles por operación y formato junto a descarga. Recorrer carga por selector y arrastre, recorte numérico, giro, volteo y descarga.
- [x] En `src/views/ColorPaletteView.vue`, etiquetar valores HEX, RGB y HSL y exponer el valor copiable de cada muestra con teclado. Cambiar el formato y comprobar que la copia individual y la paleta CSS corresponden al color actual.
- [ ] Ejecutar `npm test -- test/components/CronView.spec.ts test/composables`. Verificar además lienzo, descarga y portapapeles en navegador.

## 6. Aceptación integrada

- [x] Ejecutar `npm test` y `npm run build`. Ambos deben terminar con código 0.
- [ ] Con `npm run dev`, abrir cada ruta directamente y completar la fila correspondiente de la especificación. Verificar que las entradas de trabajo nunca aparecen en URL o almacenamiento persistente.
- [ ] Probar a 360 px, con zoom del 200 % y con dos paneles a partir de 768 px. Usar una línea larga, un JWT y una imagen ancha. Comprobar desplazamiento vertical, orden de tabulación y acceso a la última acción.
- [ ] Revisar en light, dark, midnight, forest y sunset el contraste del texto normal (4,5:1), límites funcionales y foco (3:1). Verificar los objetivos táctiles primarios de 44 px y escuchar errores y confirmaciones con lector de pantalla.

## Registro de ejecución

Implementado en `feat/herramientas-ui-ux`. La rama pasó 523 pruebas de Vitest y la compilación de producción. En Chrome se recorrieron las 12 rutas, se midió el ancho a 360 px y con zoom CSS del 200 %, se comprobó la búsqueda por teclado y el regreso con foco restaurado. También se verificaron el recorte numérico, la rotación, el volteo y el inicio de descarga PNG, y se simuló la denegación del portapapeles para comprobar la selección del valor exacto.

Se inspeccionó el nombre accesible del editor JSON en el árbol de accesibilidad. El contraste medido del texto descriptivo del catálogo osciló entre 7,45:1 y 12,18:1 en los cinco temas. Quedan pendientes la escucha con lector de pantalla y la medición exhaustiva de contraste de los estados internos de las herramientas.
