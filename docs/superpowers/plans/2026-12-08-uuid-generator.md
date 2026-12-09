# UUID Generator Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Agregar generación local de UUID v4, individual y por lotes, con copia individual y completa.

**Architecture:** Una utilidad encapsula validación y generación criptográfica. Un composable gestiona estado, errores y portapapeles; una vista Vue reutiliza el encabezado y temas existentes. El registro y router exponen la nueva herramienta.

**Tech Stack:** Vue 3 Composition API, TypeScript, Tailwind CSS, Web Crypto, Clipboard API, Vitest, Vue Test Utils, happy-dom. Sin dependencias nuevas.

**Spec:** `docs/superpowers/specs/2026-12-08-uuid-generator-design.md`

## Global Constraints

- «Todo se ejecutará localmente en el navegador, sin servicios externos, dependencias nuevas, historial ni persistencia.»
- «No incluye otras versiones de UUID, importación, validación de UUID externos, descargas ni opciones de formato.»
- «Aceptar exclusivamente cantidades enteras entre 1 y 1.000.»
- «Mostrar UUID en minúsculas, con guiones».
- «Usar exclusivamente `globalThis.crypto.randomUUID()`; no recurrir a `Math.random`.»
- «Mantener el texto de la interfaz en inglés, como el resto de la aplicación.»
- «Cada generación exitosa reemplaza la lista anterior. Un fallo conserva los resultados anteriores y muestra el error.»
- «Empezar sin resultados y con instrucciones breves. Generar solo mediante una acción explícita.»
- Seguir `<script setup>`, exports nombrados y funciones con `function`; no refactorizar otras herramientas.

## Review Focus

1. Campo vacío, espacios, NaN, infinito o decimal: rechazar sin generar ni borrar resultados (tareas 1–2).
2. API criptográfica ausente o fallo a mitad del lote: mostrar error sin publicar resultados parciales ni usar aleatoriedad insegura (tareas 1–2).
3. Copias consecutivas con promesas que terminan fuera de orden: solo la acción más reciente puede publicar confirmación/error (tarea 2).
4. Desmontaje durante una copia pendiente: no crear temporizadores ni actualizar estado después del desmontaje (tarea 2).
5. Lote máximo en pantalla estrecha: controles utilizables, UUID legibles y lista con desplazamiento limitado (tarea 3; prueba estructural y revisión manual si hay navegador disponible).

## File Structure

| Archivo | Responsabilidad |
| --- | --- |
| `src/utils/uuid.ts` (crear) | Validación y generación completa de un lote |
| `test/utils/uuid.spec.ts` (crear) | Contrato y fallos de generación |
| `src/composables/use-uuid-generator.ts` (crear) | Estado, acciones y ciclo de vida |
| `test/composables/use-uuid-generator.spec.ts` (crear) | Generación, copia y temporizadores |
| `src/views/UuidGeneratorView.vue` (crear) | Controles, lista y mensajes accesibles |
| `test/components/UuidGeneratorView.spec.ts` (crear) | Interacción y estructura adaptable |
| `src/tools/registry.ts`, `src/router/index.ts` (modificar) | Descubrimiento y ruta diferida |
| `test/tools/registry.spec.ts`, `test/router/index.spec.ts` (modificar) | Integración explícita del UUID Generator |
| `README.md`, `docs/technical-reference.md` (modificar) | Uso, límites y arquitectura de esta herramienta |

## Task 1: Utilidad de generación criptográfica

**Files:** Crear `src/utils/uuid.ts` y `test/utils/uuid.spec.ts`.

**Interfaces:**
- Consumes: `globalThis.crypto.randomUUID(): string`.
- Produces: `MAX_UUID_COUNT = 1000`, `generateUuids(count: number): string[]`.
- Cantidad inválida: `Error('Enter a whole number between 1 and 1,000.')`.
- API ausente: `Error('UUID generation requires a compatible browser and a secure context (HTTPS or localhost).')`.

- [ ] **Step 1: Escribir pruebas fallidas.** Importar el contrato anterior. Con la API real del entorno, verificar `generateUuids(1)[0]` contra `/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/`. Con un stub determinista de `crypto`, comprobar `expect(generateUuids(1000)).toHaveLength(1000)` y 1.000 llamadas. Para `[0, -1, 1.5, 1001, NaN, Infinity]`, comprobar `toThrow('Enter a whole number between 1 and 1,000.')` y cero llamadas. Probar `crypto` ausente, `randomUUID` ausente y un stub que lanza en la segunda llamada: `expect(() => generateUuids(3)).toThrow()`. Restaurar globals con `vi.unstubAllGlobals()` después de cada caso; no usar unicidad probabilística como criterio de prueba.
- [ ] **Step 2: Ejecutar `npm test -- test/utils/uuid.spec.ts`.** Esperado: FAIL por módulo/export aún inexistente, no por sintaxis o configuración.
- [ ] **Step 3: Implementar el contrato.** Validar con `Number.isInteger` y límites antes de acceder a la API; generar en un array local y devolver solo al terminar. Mantener el receptor `crypto` al invocar su método. Propagar fallos inesperados al composable; no usar fallback.
- [ ] **Step 4: Ejecutar `npm test -- test/utils/uuid.spec.ts`.** Esperado: todas las pruebas pasan.
- [ ] **Step 5: Commit.** `git add src/utils/uuid.ts test/utils/uuid.spec.ts` y `git commit -m "feat: add secure UUID v4 batch generation"`.

## Task 2: Estado reactivo y copia segura

**Files:** Crear `src/composables/use-uuid-generator.ts` y `test/composables/use-uuid-generator.spec.ts`.

**Interfaces:**
- Consumes: `generateUuids(count: number): string[]` de la tarea 1.
- Produces: `useUuidGenerator()` devuelve `quantity: Ref<string>` (inicial `'10'`), `uuids: Ref<string[]>` (inicial `[]`), `error: Ref<string | null>`, `copyStatus: Ref<string | null>`, `generateOne(): void`, `generateBatch(): void`, `copyUuid(index: number): Promise<void>`, `copyAll(): Promise<void>`.
- Mensajes: generación inesperada `Unable to generate UUIDs. Please try again.`; copia fallida `Unable to copy. Check clipboard permissions and use HTTPS or localhost.`; confirmación individual `UUID copied.` y completa `All UUIDs copied.`.

- [ ] **Step 1: Escribir pruebas fallidas de generación.** Montar un componente mínimo con `createApp` para ejecutar hooks, siguiendo `test/composables/use-timestamp.spec.ts`. Afirmar estado inicial, `generateBatch()` produce 10 elementos y `generateOne()` reemplaza la lista por uno incluso con `quantity.value = ''`. Probar lotes 1 y 1.000. Para `['', ' ', 'abc', 'NaN', 'Infinity', '1.5', '0', '1001']`, afirmar error de cantidad y que la lista anterior se conserva. Simular fallo criptográfico después de un resultado previo: conservar la referencia/lista previa y mostrar error. Una generación exitosa debe limpiar error y confirmación anteriores.
- [ ] **Step 2: Ejecutar `npm test -- test/composables/use-uuid-generator.spec.ts`.** Esperado: FAIL por módulo inexistente.
- [ ] **Step 3: Implementar estado y generación.** Convertir `quantity` a número solo después de descartar texto vacío; delegar validación numérica a la utilidad. Aplicar resultados atómicamente. Limpiar mensajes al comenzar acciones; mapear errores inesperados al mensaje indicado y conservar mensajes de validación/API conocidos.
- [ ] **Step 4: Ejecutar el mismo comando.** Esperado: pruebas de generación pasan.
- [ ] **Step 5: Agregar pruebas fallidas de copia.** Stub de `navigator.clipboard.writeText`: `copyUuid(0)` escribe exactamente el primer UUID; `copyAll()` escribe `uuids.value.join('\n')` sin salto final. Lista vacía e índice inválido no escriben ni confirman. API ausente/rechazo producen el mensaje de error y promesas resueltas (error manejado). Con timers falsos, confirmar que `copyStatus` sigue presente a los 1.999 ms y es `null` a los 2.000 ms; una nueva copia reinicia el plazo. Resolver dos promesas manualmente en orden inverso y comprobar que solo la última acción afecta mensajes; generar mientras una copia está pendiente también invalida esa confirmación. Desmontar antes de resolver una copia y afirmar que no cambia el estado ni quedan timers; desmontar con timer activo debe dejar `vi.getTimerCount()` en cero. Restaurar mocks/timers al finalizar cada prueba.
- [ ] **Step 6: Ejecutar el mismo comando.** Esperado: fallan únicamente los nuevos comportamientos de copia.
- [ ] **Step 7: Implementar copia y limpieza.** Usar `navigator.clipboard.writeText`, capturar ausencia/rechazo, y mantener un identificador creciente de acción más una marca de desmontaje para ignorar completados obsoletos. Cancelar confirmación previa al iniciar acciones y en `onUnmounted`; crear un solo timeout de 2.000 ms tras una copia vigente exitosa.
- [ ] **Step 8: Ejecutar `npm test -- test/utils/uuid.spec.ts test/composables/use-uuid-generator.spec.ts`.** Esperado: todo pasa.
- [ ] **Step 9: Commit.** Agregar únicamente los dos archivos de esta tarea y `git commit -m "feat: add reactive UUID generation and clipboard actions"`.

## Task 3: Vista accesible integrada con los temas

**Files:** Crear `src/views/UuidGeneratorView.vue` y `test/components/UuidGeneratorView.spec.ts`.

**Interfaces:**
- Consumes: contrato completo de `useUuidGenerator()` de la tarea 2, `ToolHeader`, `useTheme().currentTheme`.
- Produces: vista exportada por el SFC para la futura ruta `/uuid-generator`.
- Controles: `Generate one`, `Quantity`, `Generate batch`, `Copy all`; copia por fila con `aria-label="Copy UUID N"` (N desde 1).
- Selectores estables: lista `data-testid="uuid-results"`, filas `data-testid="uuid-row"`; cantidad `id="uuid-quantity"`.

- [ ] **Step 1: Escribir pruebas fallidas de la vista real.** Usar `mount`, `flushPromises` y stubs de `crypto`/clipboard; stub de `ToolHeader` para evitar dependencias de router. Inicialmente, cero filas, instrucciones visibles y `Copy all` deshabilitado. Afirmar `label[for="uuid-quantity"]`, campo numérico con `min="1"`, `max="1000"`, `step="1"` y valor 10. Hacer clic en `Generate one`: una fila. Introducir 3 y generar lote: tres filas reemplazan la anterior. Introducir 0: error en `[role="alert"]` y tres filas conservadas. Copiar una fila y toda la lista: verificar argumentos exactos del stub y confirmación en `[role="status"][aria-live="polite"]`. Rechazo de clipboard muestra alerta. Generar 1.000 y comprobar 1.000 filas, clase `overflow-y-auto` y `max-h-96` en la lista; verificar `break-all` en el texto UUID y contenedor de controles `flex-wrap`. No depender de medidas geométricas de happy-dom. Desmontar y restaurar globals tras cada caso.
- [ ] **Step 2: Ejecutar `npm test -- test/components/UuidGeneratorView.spec.ts`.** Esperado: FAIL por vista inexistente.
- [ ] **Step 3: Implementar la vista.** Reutilizar `ToolHeader` con nombre `UUID Generator`, patrones `cardClass`/`isDarkTheme` de `TimestampView.vue` y colores `currentTheme`. Usar `<script setup lang="ts">`; enlazar cantidad como string sin `.number`. Mostrar nota de generación local con Web Crypto, instrucciones iniciales y UUID v4 sin garantía de unicidad absoluta. Controles con foco visible, botones `type="button"`, lista semántica, texto monoespaciado y mensajes accesibles. Invocar acciones del composable sin duplicar lógica; usar índice como key de las filas para no asumir unicidad matemática.
- [ ] **Step 4: Ejecutar `npm test -- test/components/UuidGeneratorView.spec.ts test/composables/use-uuid-generator.spec.ts`.** Esperado: todo pasa.
- [ ] **Step 5: Commit.** Agregar únicamente vista y prueba y `git commit -m "feat: add accessible themed UUID generator view"`.

## Task 4: Registro, ruta, documentación y verificación completa

**Files:** Modificar `src/tools/registry.ts`, `src/router/index.ts`, `test/tools/registry.spec.ts`, `test/router/index.spec.ts`, `README.md`, `docs/technical-reference.md`.

**Interfaces:**
- Consumes: vista de la tarea 3 y contrato `Tool` existente.
- Produces: herramienta activa `uuid-generator`, nombre `UUID Generator`, tags `['uuid', 'random', 'generator']`, ruta `/uuid-generator` con nombre homónimo y carga diferida del SFC.

- [ ] **Step 1: Agregar pruebas fallidas de integración.** En registry: `expect(findTool('uuid-generator')).toMatchObject({ name: 'UUID Generator', status: 'active', tags: ['uuid', 'random', 'generator'] })`. En router, agregar `uuid-generator` al listado de rutas y comprobar que la ruta tiene un componente diferido: `expect(typeof router.getRoutes().find(r => r.name === 'uuid-generator')?.components?.default).toBe('function')`.
- [ ] **Step 2: Ejecutar `npm test -- test/tools/registry.spec.ts test/router/index.spec.ts`.** Esperado: FAIL por herramienta y ruta ausentes.
- [ ] **Step 3: Agregar entrada y ruta.** Descripción `Generate secure UUID v4 identifiers individually or in batches, and copy results instantly.`; icono SVG de identificador consistente con `iconViewBox: '0 0 24 24'`. Insertar ruta antes del catch-all con `() => import('../views/UuidGeneratorView.vue')`. HomeView ya consume el registro: no modificarlo sin evidencia de necesidad.
- [ ] **Step 4: Ejecutar los dos archivos de pruebas de integración.** Esperado: todo pasa.
- [ ] **Step 5: Actualizar documentación.** Añadir herramienta y sus tres archivos productivos al README. Agregar sección `UUID Generator Tool` y enlace al índice técnico (sin renumerar secciones existentes): describir flujo, API, rango 1–1.000, formato, copia, contexto seguro, errores y ausencia de persistencia. Limitar cambios a esta herramienta.
- [ ] **Step 6: Ejecutar `npm test` y después `npm run build`.** Esperado: suite completa sin fallos y build con salida exitosa, incluyendo TypeScript. Si hay fallos previos o ajenos, reportarlos y no atribuir éxito global sin evidencia.
- [ ] **Step 7: Revisar manualmente si hay navegador disponible.** Con `npm run dev`, abrir `http://localhost:5173/lit-code/#/uuid-generator` (o el puerto informado). Revisar tema claro/oscuro, ancho de 375 px, navegación con teclado, lista de 1.000 y copia con permisos reales. Si no hay navegador, registrar esta limitación: los tests DOM no prueban layout ni permisos reales.
- [ ] **Step 8: Revisar el diff y commit.** Ejecutar `git diff --check` (esperado: sin errores); inspeccionar `git diff` para evitar cambios ajenos. Agregar solo los seis archivos de esta tarea y `git commit -m "feat: register UUID generator and document usage"`.

## Plan Self-Review

- Cobertura: generación, límites, formato, reemplazo atómico y contexto seguro → tareas 1–2; copia, errores y ciclo de vida → tarea 2; interfaz, temas y accesibilidad → tarea 3; registro, ruta, docs y verificación → tarea 4.
- Contratos: nombres, refs y acciones coinciden entre tareas; no se requieren nuevos tipos compartidos ni dependencias.
- Review Focus: los cinco riesgos tienen pruebas asignadas; layout y permisos reales además requieren revisión manual o limitación explícita.
- La implementación no comienza con este documento. El usuario debe revisar el plan y elegir ejecución nativa o por subagentes.
