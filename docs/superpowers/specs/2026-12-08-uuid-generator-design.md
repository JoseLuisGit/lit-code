# UUID Generator

## Objetivo y alcance

Agregar una herramienta de generación de UUID v4 a lit-code. Permitirá generar un UUID o un lote de entre 1 y 1.000, copiar resultados individuales y copiar la lista completa. Todo se ejecutará localmente en el navegador, sin servicios externos, dependencias nuevas, historial ni persistencia.

No incluye otras versiones de UUID, importación, validación de UUID externos, descargas ni opciones de formato.

## Interfaz y comportamiento

- Registrar `uuid-generator` como herramienta activa con nombre `UUID Generator` y ruta `#/uuid-generator`.
- Reutilizar `ToolHeader`, los temas y las convenciones visuales de las herramientas existentes. Mantener el texto de la interfaz en inglés, como el resto de la aplicación.
- Mostrar un botón `Generate one`, un campo etiquetado `Quantity` (valor inicial 10) y un botón `Generate batch`.
- Empezar sin resultados y con instrucciones breves. Generar solo mediante una acción explícita.
- Aceptar exclusivamente cantidades enteras entre 1 y 1.000. Rechazar valores vacíos, fraccionarios o fuera de rango con un error visible; no truncar ni ajustar silenciosamente.
- `Generate one` siempre genera un UUID, independientemente del campo de cantidad.
- Cada generación exitosa reemplaza la lista anterior. Un fallo conserva los resultados anteriores y muestra el error.
- Mostrar UUID en minúsculas, con guiones, en una lista de ancho adaptable y desplazamiento vertical limitado para lotes grandes.
- Cada fila tendrá una acción accesible para copiar su UUID. `Copy all` copiará la lista con un UUID por línea, sin salto final; estará deshabilitado si no hay resultados.
- Anunciar mediante una región de estado accesible la confirmación de copia (durante dos segundos) y mostrar los errores de generación o portapapeles sin excepciones sin manejar.

## Arquitectura y flujo de datos

### Utilidad: `src/utils/uuid.ts`

Encapsular la validación de cantidad y generación de lotes. Usar exclusivamente `globalThis.crypto.randomUUID()`; no recurrir a `Math.random`. Si la API no está disponible, lanzar un error comprensible indicando que se necesita un navegador compatible en un contexto seguro (HTTPS o localhost). Construir el lote completo antes de devolverlo para evitar resultados parciales.

### Composable: `src/composables/use-uuid-generator.ts`

Gestionar cantidad, resultados, errores, estado de copia y acciones de generación/copia. Delegar la generación a la utilidad y actualizar la lista solo al completar el lote. Limpiar confirmaciones anteriores al generar o copiar; cancelar temporizadores al desmontar. Manejar rechazos o ausencia de la API del portapapeles con un error visible.

### Vista: `src/views/UuidGeneratorView.vue`

Conectar el composable con los controles y resultados, sin implementar algoritmos en la plantilla. Seguir Vue Composition API con `<script setup>`. No agregar un sistema visual propio ni refactorizar otras herramientas.

### Integración y documentación

Agregar entrada en `src/tools/registry.ts`, ruta con carga diferida en `src/router/index.ts` y documentación breve en `README.md` y `docs/technical-reference.md`.

Flujo: acción del usuario → composable → utilidad/API criptográfica → actualización de resultados → vista. La copia pasa del composable al portapapeles del navegador; no hay peticiones de red.

## Errores y seguridad

- Validar la cantidad antes de generar, incluso si el navegador permite introducir valores inválidos en el campo numérico.
- No sustituir aleatoriedad criptográfica por alternativas inseguras.
- Distinguir errores de entrada, generación no disponible y fallos de copia mediante mensajes útiles.
- No prometer unicidad absoluta: UUID v4 ofrece una probabilidad de colisión extremadamente baja, no una garantía matemática.

## Pruebas y criterios de aceptación

- Utilidad: formato UUID v4 y variante estándar, minúsculas, generación de 1 y 1.000 elementos, cantidades inválidas, ausencia/fallo de la API criptográfica.
- Composable: generación individual y por lotes, reemplazo de resultados, preservación ante errores, copia individual y completa, rechazo del portapapeles y limpieza de temporizadores.
- Vista/integración: controles accesibles, estado inicial vacío, mensajes de error y confirmación, entrada activa en el registro y ruta disponible.
- Ejecutar las pruebas automatizadas existentes junto con las nuevas y `npm run build` antes de declarar la implementación terminada.

## Revisión de alcance

La implementación queda limitada a UUID v4, generación local y copia. El diseño no requiere decisiones visuales adicionales ni compañero visual: utiliza la estructura existente. No hay requisitos pendientes ni marcadores por resolver.
