# lit-code — Technical Reference

> Deep technical documentation for every component, composable, utility, and type in the project, organized by tool.

---

## Table of Contents

0. [Code-Level Architecture Diagrams](#0-code-level-architecture-diagrams)
   - 0.1 [App Bootstrap & Execution Flow](#01-app-bootstrap--execution-flow)
   - 0.2 [Module Wiring & Import Graph](#02-module-wiring--import-graph)
   - 0.3 [Routing Architecture (vue-router)](#03-routing-architecture-vue-router)
   - 0.4 [Reactive State Propagation Pattern](#04-reactive-state-propagation-pattern)
   - 0.5 [Composable Pattern (Generic)](#05-composable-pattern-generic)
   - 0.6 [Tool View Standard Layout](#06-tool-view-standard-layout)
1. [Project Overview](#1-project-overview)
2. [Global Architecture](#2-global-architecture)
   - 2.1 [Entry Point — `main.ts`](#21-entry-point--maints)
   - 2.2 [Root Component — `App.vue`](#22-root-component--appvue)
   - 2.3 [Router — `router/index.ts`](#23-router--routerindex-ts)
   - 2.4 [Tool Registry — `registry.ts`](#24-tool-registry--registryts)
   - 2.5 [Theme System — `use-theme.ts`](#25-theme-system--use-themets)
   - 2.6 [Shared Components](#26-shared-components)
3. [JSON Viewer Tool](#3-json-viewer-tool)
4. [JSON to TypeScript Tool](#4-json-to-typescript-tool)
5. [Text Compare Tool](#5-text-compare-tool)
6. [Base64 Tool](#6-base64-tool)
7. [Color Palette Tool](#7-color-palette-tool)
8. [Image Editor Tool](#8-image-editor-tool)
9. [Regex Tester Tool](#9-regex-tester-tool)
10. [JWT Decoder Tool](#10-jwt-decoder-tool)
11. [Timestamp Converter Tool](#11-timestamp-converter-tool)
11a. [UUID Generator Tool](#uuid-generator-tool)
11b. [Cron Explainer Tool](#cron-explainer-tool)
12. [Type System Reference](#12-type-system-reference)
13. [Build & Deployment](#13-build--deployment)

---

## 0. Code-Level Architecture Diagrams

> High-level Mermaid diagrams that describe how the application works at the code level — execution flow, module wiring, reactive state propagation, and the composable pattern.

### 0.1 App Bootstrap & Execution Flow

The full sequence from page load to a fully interactive tool view:

```mermaid
sequenceDiagram
    autonumber
    participant Browser
    participant index.html
    participant main.ts
    participant Vue
    participant App.vue
    participant Router
    participant View

    Browser->>index.html: Load HTML + run <script type="module" src="/src/main.ts">
    index.html->>main.ts: Execute ES module
    main.ts->>main.ts: import './style.css' (Tailwind base + global vars)
    main.ts->>Vue: createApp(App)
    main.ts->>Vue: .use(router) (register vue-router plugin)
    main.ts->>Vue: .mount('#app')
    Vue->>App.vue: Render root component
    App.vue->>App.vue: const { currentTheme } = useTheme()
    Note over App.vue: getStoredTheme() reads localStorage<br/>or matchMedia('prefers-color-scheme: dark')
    App.vue->>Router: <RouterView /> requests current route
    Router->>Router: parse hash (#/json-viewer)
    Router->>View: dynamic import('../views/XxxView.vue')
    View-->>Browser: Rendered DOM
    Browser->>Browser: <Transition name="view"> animates enter
```

**Diagram explanation:**

- **Browser → index.html** — the user visits the app. The HTML shell contains `<div id="app">` and a `<script type="module" src="/src/main.ts">` tag.
- **index.html → main.ts** — the browser fetches and executes the entry module. ES module imports are deferred, so the script runs after the DOM is parsed.
- **main.ts → `import './style.css'`** — the very first import is a CSS side-effect: Vite processes Tailwind and injects it into `<head>` before any Vue code runs.
- **main.ts → `createApp(App)`** — a new Vue application instance is created with `App.vue` as the root.
- **main.ts → `.use(router)`** — the vue-router plugin is installed. This globally registers `<RouterView>` / `<RouterLink>` and wires up history listening.
- **main.ts → `.mount('#app')`** — Vue commits the first render into `<div id="app">`. From this point, reactive updates flush through this root.
- **Vue → App.vue (render)** — the root component's template is rendered: the gradient wrapper plus the `<RouterView>`.
- **App.vue → `useTheme()`** — the setup function calls `useTheme()`; this is the first time the singleton `currentThemeName` ref is read.
- **Note: `getStoredTheme()`** — the composable reads `localStorage` (or falls back to `prefers-color-scheme: dark`, then to `'light'`).
- **App.vue → `<RouterView />` requests current route** — on first mount the URL has no hash; the catch-all redirects to `/`, and `HomeView` is loaded.
- **Router → `parse hash`** — for subsequent visits like `#/json-viewer`, the router extracts the path.
- **Router → `dynamic import('../views/XxxView.vue')`** — the route's lazy component is fetched; Vite returns a chunk.
- **View → Browser: rendered DOM** — the view's template is rendered into the slot.
- **Browser → `<Transition name="view">` animates enter** — on later navigations, the transition plays (200ms opacity + translateY) before the new view is shown.

### 0.2 Module Wiring & Import Graph

How every file in `src/` is connected at the module level:

```mermaid
graph LR
    A[main.ts] --> B[App.vue]
    A --> C[router/index.ts]
    A --> D[style.css]
    B --> E[composables/use-theme.ts]
    C --> F[views/*View.vue]
    F --> G[components/ToolHeader.vue]
    F --> H[composables/use-*]
    F --> I[utils/*.ts]
    G --> J[components/ThemeSelector.vue]
    H --> I
    H --> K[types/*.ts]
    I --> K
    F --> L[tools/registry.ts]
    L -.metadata.-> F
```

**Diagram explanation:**

- **main.ts** (root) — the only entry module. It imports the global stylesheet, `App.vue`, and the router, then calls `createApp(App).use(router).mount('#app')`.
- **App.vue** — the root component; its only direct dependency is `use-theme.ts` (everything else flows through `<RouterView>`).
- **router/index.ts** — the route table; imports each `*View.vue` lazily (`() => import(...)`).
- **style.css** — Tailwind base + custom global variables; imported as a side effect.
- **views/\*View.vue** — one SFC per tool; mounted by the router on navigation. Also includes `HomeView.vue`.
- **components/ToolHeader.vue** — the only shared component imported by every view.
- **composables/use-\*** — each view instantiates its dedicated composable (`useJsonValidator`, `useTextDiff`, `useRegexTester`, etc.).
- **utils/\*.ts** — pure functions called by both composables and views; no Vue dependencies.
- **components/ThemeSelector.vue** — mounted by `ToolHeader`; closes over the same `useTheme` singleton.
- **types/\*.ts** — shared type definitions; consumed by composables, utils, and sometimes views for prop types.
- **tools/registry.ts (dotted)** — the metadata array consumed by `HomeView` to render the tool grid. It is not part of the runtime view hierarchy, hence the dotted edge.

### 0.3 Routing Architecture (vue-router)

The router uses `createWebHashHistory` so URLs look like `index.html#/json-viewer` — required for static deployment on GitHub Pages.

```mermaid
graph TB
    A[Browser URL change] --> B[router/index.ts]
    B --> C{Route matched?}
    C -->|yes| D[Lazy import view component]
    C -->|no / catch-all| E[Redirect to /]
    D --> F[RouterView in App.vue]
    F --> G[<Transition mode=out-in>]
    G --> H[Component mounted]
    H --> I[useTheme called]
    I --> J[ToolHeader + Tool UI rendered]

    K[User clicks tool card] --> L[router.push /tool-id]
    L --> A
```

**Diagram explanation:**

- **Browser URL change** — every navigation starts with a hash change (`hashchange` event), a `popstate`, or a programmatic call. The router listens for all of them.
- **router/index.ts** — the single source of truth for routes. Each entry maps a `path` to a `name` and a lazy `component` import.
- **Route matched? (decision)** — vue-router walks the `routes` array. The catch-all `/:pathMatch(.*)*` always matches as a fallback.
- **yes → Lazy import view component** — the matched route's `() => import(...)` callback is invoked. Vite splits the view into its own JS chunk and fetches it on demand.
- **no / catch-all → Redirect to `/`** — the wildcard route calls `redirect: '/'` to send the user home instead of showing a 404.
- **RouterView in App.vue** — `<RouterView>` receives the resolved component via its default slot. It is wrapped in a `<Transition mode="out-in">` and a dynamic `<component :is="Component" :key="route.path" />`.
- **`<Transition mode="out-in">`** — the leaving view finishes its leave animation before the entering view begins its enter animation.
- **Component mounted** — the new view's `setup()` runs, the template renders, refs are bound.
- **useTheme called** — the view (and its children) call `useTheme()` to access the theme. Since the ref is module-scope, the same theme is used everywhere.
- **ToolHeader + Tool UI rendered** — the final output: a header with the back button and theme selector, plus the tool's own panels.
- **User clicks tool card → router.push('/tool-id')** — the dotted bottom branch shows the user-facing entry point; the click calls `router.push`, which mutates the URL and re-triggers the flow from the top.

### 0.4 Reactive State Propagation Pattern

How changing a theme (or any shared state) propagates through the entire app:

```mermaid
flowchart LR
    A[User picks theme in ThemeSelector] --> B[setTheme name]
    B --> C[currentThemeName ref]
    C --> D[localStorage.setItem]
    C --> E[document.documentElement.classList add/remove 'dark']
    C --> F[currentTheme computed]
    F --> G[App.vue :class=currentTheme.colors.bgPrimary]
    F --> H[ToolHeader :class=...]
    F --> I[Any child :class=currentTheme.colors.*]
    F --> J[useJsonHighlighter: syntaxColors]

    K[Other component useTheme call] -.shares same.-> C
```

**Diagram explanation:**

- **User picks theme in ThemeSelector** — the click on a theme option in the dropdown.
- **setTheme(name)** — the only public method that mutates the theme state.
- **currentThemeName ref** — the singleton ref. Every consumer reads from and writes to the same cell.
- **localStorage.setItem** — a side effect: persists the choice so it survives reloads.
- **document.documentElement.classList add/remove 'dark'** — a second side effect: toggles the `.dark` class on `<html>` to enable Tailwind's `dark:` variants.
- **currentTheme computed** — a derived value that maps the name to the full `Theme` object (colors, shadows, syntax colours).
- **App.vue `:class="currentTheme.colors.bgPrimary"`** — the root gradient is re-applied to the wrapper `<div>`.
- **ToolHeader `:class=...`** — the header's text / icon colors update.
- **Any child `:class="currentTheme.colors.*"`** — every component in the tree that binds a theme class re-renders with new colors.
- **useJsonHighlighter: syntaxColors** — even non-Tailwind hex codes (used inside `v-html` for syntax highlighting) re-evaluate because they come from the same computed.
- **Other component useTheme call (dotted)** — anywhere in the tree, `useTheme()` returns the *same* ref; the diagram uses a dotted edge to show that the call does not create a new cell, just exposes the existing one.

The `ref` lives at module scope (outside the function), so every `useTheme()` call returns a view into the same reactive cell. This is the project's core state-sharing mechanism.

### 0.5 Composable Pattern (Generic)

Every `useXxx()` composable follows the same shape:

```mermaid
flowchart TB
    A[Component setup] --> B[const state = useXxx]
    B --> C[Module-scope refs / computed]
    C --> D[Local refs input/state]
    C --> E[computed derivations]
    C --> F[methods: actions]
    C --> G[watch: side effects]
    B --> H[Return object: { refs, computed, methods }]
    H --> I[Template bindings]
    H --> J[Event handlers]

    K[Pure utility] --> L[utils/*.ts]
    L -.called by.-> F
```

**Diagram explanation:**

- **Component setup → `const state = useXxx()`** — the lifecycle starts when a component's `<script setup>` calls the composable factory.
- **Module-scope refs / computed** — some composables (only `use-theme.ts`) keep refs at module scope so all consumers share the same state. Other composables create per-call refs.
- **Local refs (input/state)** — the composable declares its own `ref` for each piece of state it owns (input text, selections, results).
- **computed derivations** — derived values like `isValid`, `hasContent`, `matchCount`, `palettes` are exposed as `computed` so they auto-update and can be memoised.
- **methods: actions** — plain functions that mutate state or trigger work; these are the public API of the composable.
- **watch: side effects** — `watch()` is used for cross-cutting side effects (auto-clear on mode change, re-parse on text change, scroll sync).
- **Return object: `{ refs, computed, methods }`** — the composable always returns a typed object so the consumer can destructure.
- **Template bindings** — the template uses the refs / computed as reactive expressions (`v-model`, `v-if`, `:class`).
- **Event handlers** — `@click`, `@input`, etc. call the methods directly.
- **Pure utility → utils/*.ts (called by methods)** — heavy or algorithmic work lives in pure functions outside the composable so it can be unit-tested without Vue.

Characteristics across the codebase:
- All state is **local to the composable instance** (unless explicitly module-scope, like the theme).
- Heavy work is delegated to `utils/*.ts` (pure, framework-free).
- Composables return a **typed object** with `Ref`, `ComputedRef`, and function values.
- `watch()` is used for side effects (auto-clear, re-parse, scroll sync).

### 0.6 Tool View Standard Layout

Every tool view follows the same structural template:

```mermaid
graph TD
    A[ToolXxxView.vue] --> B[<ToolHeader toolName=... />]
    A --> C[useXxx composable]
    A --> D[Tool-specific UI]
    A --> E[Tool-specific output]
    B --> F[<ThemeSelector />]
    C --> G[utils/*.ts]
    C --> H[types/*.ts]
    D --> G
    E --> G

    style B fill:#e1f5e1
    style C fill:#fff4e1
    style G fill:#e1e9f5
```

**Diagram explanation:**

- **ToolXxxView.vue** (center) — the conventional root for any tool. Every tool follows the same component shape; only the body changes.
- **`<ToolHeader toolName=... />`** (green) — the shared header is mounted at the top of every view; receives `toolName` and an optional `toolDescription`.
- **`<ThemeSelector />`** — mounted inside `ToolHeader` (not the view). The theme dropdown is the same for every tool.
- **useXxx composable** (orange) — each tool has exactly one dedicated composable that owns its state and exposes its methods. The view never holds tool-specific state of its own.
- **Tool-specific UI** — the input controls (textareas, file pickers, canvases, etc.) specific to the tool. They bind to refs exposed by the composable.
- **Tool-specific output** — the result / preview area. Also driven by the composable.
- **utils/*.ts** (blue) — pure utility functions (e.g. `regex-engine.ts`, `text-diff.ts`, `color-utils.ts`) that the composable calls. They are framework-free and easily testable.
- **types/*.ts** — TypeScript type definitions shared between the composable, the utility, and the view template.

`ToolHeader` is the only shared component used by every tool — it renders the back button (which calls `router.back()`) and mounts the global `ThemeSelector`.

---

## 1. Project Overview

**lit-code** is a single-page developer tools application built with Vue 3, TypeScript, and Vite. It provides a collection of browser-based utilities that require no backend — all processing happens client-side.

### Tech Stack

| Layer | Technology | Version |
|-------|-----------|---------|
| UI Framework | Vue 3 (Composition API) | 3.5.24 |
| Language | TypeScript | ~5.9.3 |
| Build Tool | Vite | 7.2.4 |
| Styling | Tailwind CSS | 3.4.19 |
| Type Checker | vue-tsc | 3.1.4 |
| Deployment | gh-pages | 6.2.0 |

### Directory Layout

```
src/
├── main.ts                          # Vue bootstrap
├── App.vue                          # Root — <RouterView> + theme
├── style.css                        # Global styles + Tailwind overrides
│
├── router/
│   └── index.ts                     # vue-router config (hash history)
│
├── tools/
│   └── registry.ts                  # Tool metadata definitions
│
├── views/                           # One view component per tool
│   ├── HomeView.vue
│   ├── JsonViewerView.vue
│   ├── JsonToTsView.vue
│   ├── TextCompareView.vue
│   ├── Base64View.vue
│   ├── ColorPaletteView.vue
│   ├── ImageEditorView.vue
│   ├── RegexTesterView.vue
│   ├── JwtDecoderView.vue
│   └── TimestampView.vue
│
├── components/                      # Shared + tool-specific UI components
│   ├── ToolHeader.vue
│   ├── ThemeSelector.vue
│   ├── JsonInput.vue
│   ├── JsonViewer.vue
│   ├── JsonNode.vue
│   └── DiffOutputPanel.vue
│
├── composables/                     # Vue 3 composables — state + logic
│   ├── use-theme.ts
│   ├── use-json-validator.ts
│   ├── use-json-highlighter.ts
│   ├── use-json-node.ts
│   ├── use-json-to-ts.ts
│   ├── use-text-diff.ts
│   ├── use-base64.ts
│   ├── use-color-palette.ts
│   ├── use-image-editor.ts
│   ├── use-regex-tester.ts
│   ├── use-jwt.ts
│   └── use-timestamp.ts
│
├── utils/                           # Pure utility functions
│   ├── text-diff.ts
│   ├── base64.ts
│   ├── color-utils.ts
│   ├── image-editor.ts
│   ├── regex-engine.ts
│   ├── regex-snippets.ts
│   ├── regex-examples.ts
│   ├── jwt.ts
│   ├── jwt-examples.ts
│   ├── ts-schema-infer.ts
│   ├── ts-schema-render.ts
│   ├── json-to-ts-examples.ts
│   └── timestamp.ts
│
└── types/                           # TypeScript type definitions
    ├── json.ts
    ├── image-editor.ts
    ├── regex.ts
    ├── jwt.ts
    ├── json-to-ts.ts
    └── timestamp.ts
```

### Active Tools

| Tool | ID | Description |
|------|----|-------------|
| JSON Viewer | `json-viewer` | Parse, format, and tree-view JSON |
| JSON to TypeScript | `json-to-typescript` | Generate TypeScript interfaces from JSON with enum/format detection |
| Text Compare | `text-compare` | LCS-based side-by-side diff with char-level highlighting |
| Base64 | `base64` | Encode/decode text and binary files |
| Color Palette | `color-palette` | HEX/RGB/HSL conversion with 6 color-harmony generators |
| Image Editor | `image-editor` | Canvas-based crop, flip, rotate with action pipeline |
| Regex Tester | `regex-tester` | Test regex with live match highlighting and code snippet generation |
| JWT Decoder | `jwt-decoder` | Decode and inspect JSON Web Tokens with expiry status |
| Timestamp Converter | `timestamp` | Bidirectional Unix epoch ↔ date conversion with auto-detection and live relative output |
| UUID Generator | `uuid-generator` | Local UUID v4 generation, batches of 1–1,000 and clipboard copy |
| Cron Explainer | `cron-explainer` | Plain-English cron expression explanation with next 10 runs in local time or UTC |

---

## 2. Global Architecture

### 2.1 Entry Point — `main.ts`

```
src/main.ts
```

```typescript
import { createApp } from 'vue'
import './style.css'
import App from './App.vue'
import { router } from './router'

createApp(App).use(router).mount('#app')
```

Four operations happen in strict order:

1. **`import './style.css'`** — injects the global stylesheet before app creation, ensuring Tailwind base/components/utilities and custom CSS variables are available before first render.
2. **`createApp(App)`** — instantiates the Vue 3 application with `App.vue` as the root component tree.
3. **`.use(router)`** — registers the `vue-router` plugin defined in `src/router/index.ts`. This installs `<RouterLink>` and `<RouterView>` globally.
4. **`.mount('#app')`** — attaches the virtual DOM to the `<div id="app">` in `index.html`.

No Pinia or other state-management plugin is registered — state is local to composables (with the theme being the only module-scope singleton).

#### Bootstrap Diagram

```mermaid
flowchart TB
    A[Browser parses index.html] --> B[Loads /src/main.ts ESM]
    B --> C[import './style.css']
    C --> D[Tailwind + global vars injected]
    B --> E[import App from App.vue]
    B --> F[import router from router/index.ts]
    E --> G[createApp App]
    F --> G
    G --> H[.use router]
    H --> I[.mount #app]
    I --> J[App.vue setup runs]
    J --> K[useTheme initialized]
    K --> L[RouterView renders current route]
    L --> M[Tool view mounted]
```

**Diagram explanation:**

- **Browser parses index.html** — Vite serves the HTML shell; the `<script type="module" src="/src/main.ts">` tag is discovered.
- **Loads /src/main.ts ESM** — the browser fetches the entry module via HTTP and executes it as an ES module (deferred by default).
- **import './style.css' → Tailwind + global vars injected** — the CSS import is a side-effect: Tailwind base / components / utilities are processed by Vite and injected into the document `<head>` before any Vue code runs.
- **import App from App.vue** — the SFC is loaded; the `<script setup>` block has not run yet, only the module is registered.
- **import router from router/index.ts** — the router module is loaded; this evaluates the `routes` array (which contains lazy `import()` calls, but those are not triggered yet).
- **createApp(App)** — the Vue application instance is created with `App.vue` as the root.
- **.use(router)** — the vue-router plugin is installed. This globally registers `<RouterLink>` and `<RouterView>` and starts listening for `popstate` / `hashchange`.
- **.mount('#app')** — Vue renders into the `<div id="app">` element. From this point on, reactive updates flush through this root.
- **App.vue setup runs** — `App.vue`'s `<script setup>` executes: `const { currentTheme } = useTheme()`.
- **useTheme initialized** — the theme composable reads the stored theme and exposes reactive refs to the template.
- **RouterView renders current route** — on first mount, the URL hash is empty so vue-router resolves to the catch-all, which redirects to `/`, and `HomeView` is rendered.
- **Tool view mounted** — subsequent `router.push` calls mount / unmount tool views inside `<RouterView>`.

---

### 2.2 Root Component — `App.vue`

```
src/App.vue
```

**Routing strategy:** The app uses **vue-router 4** with `createWebHashHistory`. The URL `#/json-viewer` is parsed by the router; the matching lazy-loaded view is rendered inside `<RouterView>`. No manual route state is kept in `App.vue`.

#### Script Setup

```typescript
import { RouterView } from 'vue-router'
import { useTheme } from './composables/use-theme'

const { currentTheme } = useTheme()
```

`App.vue` only depends on the theme composable — the router is accessed via the global `<RouterView>` component, not via `useRoute()`.

#### Template & Transition

```vue
<div
  class="min-h-screen w-full bg-gradient-to-br p-4 md:p-6 lg:p-8 transition-colors duration-300"
  :class="currentTheme.colors.bgPrimary"
>
  <RouterView v-slot="{ Component, route }">
    <Transition name="view" mode="out-in">
      <component :is="Component" :key="route.path" />
    </Transition>
  </RouterView>
</div>
```

- `v-slot="{ Component, route }"` exposes the resolved component and current route.
- `:key="route.path"` makes Vue treat each route as a distinct element, triggering the `<Transition>` on every navigation.
- `mode="out-in"` ensures the leaving view completes its exit animation before the entering view starts.

#### Navigation Flow

```mermaid
sequenceDiagram
    participant User
    participant Card as Tool Card
    participant Home as HomeView
    participant Router
    participant App as App.vue
    participant View as ToolXxxView
    participant Header as ToolHeader

    User->>Card: Click tool
    Card->>Home: handleCardClick(tool)
    Home->>Router: router.push('/tool-id')
    Router->>Router: history.pushState + emit change
    Router->>App: route.path updates
    App->>App: <component :key> changes
    App->>View: unmount old, mount new (out-in)
    View->>Header: render <ToolHeader>
    Header->>View: back button → router.back()
    Header->>User: ThemeSelector dropdown
    Note over App,View: <Transition name="view"><br/>opacity + translateY<br/>(200ms enter, 200ms leave)
```

**Diagram explanation:**

- **User → Tool Card (click)** — the entry point: the user clicks a tool card on the home page. Inactive (`coming-soon`) cards have no click handler.
- **Tool Card → HomeView (handleCardClick)** — the click event is handled by `handleCardClick(tool)` in `HomeView.vue`, which guards with `if (tool.status !== 'active') return`.
- **HomeView → Router (router.push)** — programmatic navigation: `router.push(\`/${tool.id}\`)` mutates the route.
- **Router → history.pushState + emit change** — vue-router pushes the new URL into the browser history and emits a route change event.
- **Router → App.vue (route.path updates)** — the reactive `route` object in `App.vue`'s slot scope updates.
- **App.vue → `<component :key>` changes** — the `:key="route.path"` binding forces Vue to treat the new view as a distinct element.
- **App.vue → ToolXxxView (unmount old, mount new)** — the previous view is unmounted (its leave transition plays), then the new view is mounted (its enter transition plays). `mode="out-in"` serialises them.
- **ToolXxxView → ToolHeader (render)** — every tool view mounts a `<ToolHeader>` with its own `toolName` and optional `toolDescription`.
- **ToolHeader → back button → router.back()** — the header's back arrow calls `router.back()`, which pops one entry from the history stack.
- **ToolHeader → ThemeSelector dropdown** — the right side of the header mounts `<ThemeSelector>`, which lets the user change the active theme.

#### CSS Transition Classes

```css
.view-enter-active,
.view-leave-active {
  transition: opacity 0.2s ease, transform 0.2s ease;
}
.view-enter-from {
  opacity: 0;
  transform: translateY(8px);   /* slides up on enter */
}
.view-leave-to {
  opacity: 0;
  transform: translateY(-8px);  /* slides up on leave */
}
```

The result is a vertical slide with fade — the leaving view slides up and fades, the entering view slides in from below.

#### Theme Application

```vue
<div
  class="min-h-screen w-full bg-gradient-to-br p-4 md:p-6 lg:p-8 transition-colors duration-300"
  :class="currentTheme.colors.bgPrimary"
>
```

The outermost element binds `bgPrimary` from the current theme. Because `bgPrimary` contains gradient utility classes (e.g. `from-slate-50 via-primary-50/30 to-slate-100`), the background changes globally whenever the theme changes. The `transition-colors duration-300` class animates the color change.

---

### 2.3 Router — `router/index.ts`

```
src/router/index.ts
```

```typescript
import { createRouter, createWebHashHistory, type RouteRecordRaw } from 'vue-router'

const routes: RouteRecordRaw[] = [
  { path: '/',                     name: 'home',              component: () => import('../views/HomeView.vue') },
  { path: '/json-viewer',          name: 'json-viewer',       component: () => import('../views/JsonViewerView.vue') },
  { path: '/text-compare',         name: 'text-compare',      component: () => import('../views/TextCompareView.vue') },
  { path: '/base64',               name: 'base64',            component: () => import('../views/Base64View.vue') },
  { path: '/image-editor',         name: 'image-editor',      component: () => import('../views/ImageEditorView.vue') },
  { path: '/color-palette',        name: 'color-palette',     component: () => import('../views/ColorPaletteView.vue') },
  { path: '/regex-tester',         name: 'regex-tester',      component: () => import('../views/RegexTesterView.vue') },
  { path: '/jwt-decoder',          name: 'jwt-decoder',       component: () => import('../views/JwtDecoderView.vue') },
  { path: '/json-to-typescript',   name: 'json-to-typescript', component: () => import('../views/JsonToTsView.vue') },
  { path: '/:pathMatch(.*)*',      redirect: '/' },
]

export const router = createRouter({
  history: createWebHashHistory(import.meta.env.BASE_URL),
  routes,
  scrollBehavior: () => ({ top: 0 }),
})
```

#### Key Design Decisions

| Decision | Reason |
|----------|--------|
| `createWebHashHistory` | Works on static hosts (GitHub Pages) without server-side rewrites — URLs are `index.html#/path` |
| `() => import(...)` | Every view is **lazy-loaded** — only fetched when its route is visited, keeping the initial bundle small |
| `/:pathMatch(.*)*` catch-all | Unknown URLs redirect to home rather than 404 |
| `scrollBehavior: () => ({ top: 0 })` | Every navigation scrolls to top, regardless of previous scroll position |

#### Route Resolution Sequence

```mermaid
sequenceDiagram
    participant Browser
    participant Hash as location.hash
    participant Router
    participant Loader as Dynamic Import
    participant App as App.vue
    participant View as Target View

    Browser->>Hash: Change to #/regex-tester
    Router->>Router: parse hash → '/regex-tester'
    Router->>Router: match against routes
    Router->>Loader: import('../views/RegexTesterView.vue')
    Loader-->>Router: Vue component module
    Router->>App: route.path = '/regex-tester'
    App->>View: <component :is="X" :key="route.path" />
    View->>View: setup() runs, composables init
    View-->>Browser: rendered DOM
    Browser->>Browser: <Transition name="view"> animates
```

**Diagram explanation:**

- **Browser → location.hash** — the user navigates by changing the hash (e.g. clicks a tool card, presses back, or types a URL). The router listens for `hashchange`.
- **Router → parse hash → `/regex-tester`** — vue-router strips the leading `#` and parses the path component.
- **Router → match against routes** — the path is matched against the `routes` array; catch-all (`/:pathMatch(.*)*`) handles unknowns.
- **Router → Dynamic Import** — the matching route has a `() => import('../views/XxxView.vue')` lazy component. On first visit, Vite splits this into a separate JS chunk and fetches it.
- **Loader → Router** — the chunk resolves to a Vue SFC module.
- **Router → App.vue** — the `route` reactive object updates: `route.path`, `route.name`, etc.
- **App.vue → `<component :is="Component" :key="route.path">`** — the slot prop exposes the resolved component; the `:key` makes each route a distinct element so the transition fires.
- **View → setup() runs, composables init** — the new view component is mounted; its `useXxx()` composables create their local refs and start watching / computing.
- **View → Browser** — the rendered DOM is committed; the leaving view (if any) is unmounted after its leave transition completes (`mode="out-in"`).
- **Browser → `<Transition name="view">` animates** — the 200ms opacity + translateY animation plays.

#### Navigation From a Component

```typescript
import { useRouter } from 'vue-router'
const router = useRouter()

function goToTool(id: string) {
  router.push(`/${id}`)
}
```

`useRouter()` is the standard vue-router 4 hook. `router.push` and `router.replace` mutate the hash, which triggers the resolution sequence above.

#### Programmatic vs. Declarative

- **Programmatic** (used in `HomeView.vue`): `router.push(\`/${tool.id}\`)` on tool card click.
- **Declarative**: `<RouterLink to="/json-viewer">` could be used in any view for in-app links, but the project currently uses programmatic navigation throughout.

---

### 2.4 Tool Registry — `registry.ts`

```
src/tools/registry.ts
```

#### `ToolStatus` Type

```typescript
export type ToolStatus = 'active' | 'coming-soon'
```

#### `Tool` Interface

```typescript
export interface Tool {
  id: string          // URL-safe identifier, used by App.vue for routing
  name: string        // Display name shown in the UI
  description: string // One-sentence description shown on tool cards
  icon: string        // SVG path data (d attribute)
  iconViewBox: string // SVG viewBox string
  status: ToolStatus
  tags: string[]      // Searchable/filterable labels
}
```

#### `toolRegistry` Array

Exported as an ordered array of all tools. `HomeView` iterates this array to render the tool grid. Tools with `status: 'coming-soon'` are rendered with a disabled overlay and no click handler.

#### `findTool` Helper

```typescript
export function findTool(id: string): Tool | undefined {
  return toolRegistry.find(tool => tool.id === id)
}
```

Linear search by `id`. Used to look up metadata from an ID string.

---

### 2.5 Theme System — `use-theme.ts`

```
src/composables/use-theme.ts
```

The most shared composable in the project. Every component that needs color information consumes it.

#### Theme Resolution at Code Level

```mermaid
flowchart TB
    A[Module loads] --> B[const currentThemeName = ref getStoredTheme]
    B --> C{getStoredTheme}
    C -->|localStorage has key| D[stored theme name]
    C -->|no stored| E{window.matchMedia prefers-color-scheme dark}
    E -->|matches| F['dark']
    E -->|no match| G['light' default]

    H[useTheme call from any component] --> I[Return object from same ref]
    I --> J[currentTheme = computed name]
    I --> K[currentThemeName raw ref]
    I --> L[setTheme name]
    I --> M[cycleTheme]

    L --> N[currentThemeName.value = name]
    N --> O[localStorage.setItem]
    N --> P{is dark or midnight?}
    P -->|yes| Q[html.classList.add 'dark']
    P -->|no| R[html.classList.remove 'dark']
    N --> S[All currentTheme computed re-evaluate]
    S --> T[All components using useTheme re-render]
```

**Diagram explanation (initialization branch — top):**

- **Module loads** — the first time `use-theme.ts` is imported, the module body executes exactly once.
- **const currentThemeName = ref(getStoredTheme())** — the singleton ref is created with an initial value computed from the priority chain.
- **getStoredTheme decision** — three branches in order: (1) `localStorage`, (2) `prefers-color-scheme: dark` media query, (3) `'light'` fallback. First match wins.

**Diagram explanation (consumer branch — middle):**

- **useTheme call from any component** — every `useTheme()` invocation runs the same function but does not create a new ref; it returns a view over the singleton.
- **Return object** — `{ currentTheme, currentThemeName, allThemes, setTheme, cycleTheme }`.
- **currentTheme = computed(name)** — a computed that maps the name to the full `Theme` object (with `colors`, `name`, etc.).
- **currentThemeName raw ref** — the singleton itself, exposed for reads.
- **setTheme / cycleTheme** — the only mutation entry points.

**Diagram explanation (mutation branch — bottom):**

- **currentThemeName.value = name** — assigning the ref is the single mutation that triggers every downstream effect.
- **localStorage.setItem** — the chosen theme is persisted so it survives reloads.
- **is dark or midnight? → toggle `<html class="dark">`** — enables Tailwind's `dark:` variant for any utility that uses it.
- **All `currentTheme` computed re-evaluate** — every consumer of the computed sees a new value.
- **All components using useTheme re-render** — Vue's reactivity flushes the DOM updates; this is why a single `setTheme` call updates buttons, panels, syntax colours, and the background gradient at once.

#### `ThemeName` Union

```typescript
export type ThemeName = 'light' | 'dark' | 'midnight' | 'forest' | 'sunset'
```

#### `ThemeColors` Interface (all fields)

```typescript
export interface ThemeColors {
  // Backgrounds — Tailwind gradient/bg utility strings
  bgPrimary: string       // root gradient, applied to App.vue wrapper
  bgSecondary: string     // panel backgrounds
  bgTertiary: string      // subtle inset areas
  bgCard: string          // card surfaces (includes backdrop-blur-sm)
  bgCardHover: string     // hover state for cards

  // Text
  textPrimary: string     // headings and body
  textSecondary: string   // labels and secondary content
  textMuted: string       // hints, placeholders, meta

  // Accent (primary action color)
  accent: string          // button backgrounds
  accentHover: string     // button hover
  accentLight: string     // subtle accent backgrounds

  // Status
  success: string         // valid / OK indicators
  successLight: string    // success banner backgrounds
  error: string           // error text
  errorLight: string      // error banner backgrounds

  // Borders
  border: string          // default border
  borderHover: string     // border on hover

  // JSON tree type colors (Tailwind text classes)
  jsonString: string
  jsonNumber: string
  jsonBoolean: string
  jsonNull: string
  jsonObject: string
  jsonArray: string

  // Syntax highlighting (raw CSS hex values, not Tailwind classes)
  syntaxColors: {
    key: string         // Object keys ("name":)
    string: string      // String values
    number: string      // Number values
    boolean: string     // true/false
    null: string        // null
    punctuation: string // { } [ ] : ,
  }

  shadow: string          // Tailwind shadow utility
  shadowLg: string        // larger shadow utility
}
```

#### Theme Objects — Color Values

| Field | light | dark | midnight | forest | sunset |
|-------|-------|------|----------|--------|--------|
| `bgPrimary` | `from-slate-50 via-primary-50/30 to-slate-100` | `from-gray-900 via-gray-900 to-gray-950` | `from-slate-950 via-indigo-950 to-slate-950` | `from-emerald-50 via-green-50 to-teal-50` | `from-orange-50 via-rose-50 to-purple-50` |
| `accent` | `bg-primary-600` | `bg-primary-500` | `bg-indigo-500` | `bg-emerald-600` | `bg-orange-500` |
| `syntax.key` | `#166534` | `#6ee7b7` | `#99f6e4` | `#14532d` | `#881337` |
| `syntax.number` | `#1d4ed8` | `#60a5fa` | `#818cf8` | `#134e4a` | `#9a3412` |
| `syntax.boolean` | `#6d28d9` | `#a78bfa` | `#c084fc` | `#3f6212` | `#6b21a8` |

#### Module-Level Singleton

```typescript
const currentThemeName = ref<ThemeName>(getStoredTheme())
```

This `ref` lives at module scope — outside the `useTheme()` function. This means all callers share the same reactive state. Calling `useTheme()` in any component returns a view into the same underlying ref; changing the theme in one component is immediately visible everywhere.

#### `getStoredTheme()` — Initialization Priority

```typescript
function getStoredTheme(): ThemeName {
  if (typeof window === 'undefined') return 'light'          // SSR guard
  const stored = localStorage.getItem(STORAGE_KEY)
  if (stored && stored in themes) return stored as ThemeName  // 1. localStorage
  if (window.matchMedia('(prefers-color-scheme: dark)').matches) return 'dark' // 2. system
  return 'light'                                              // 3. default
}
```

Priority: **stored preference → OS dark mode → light fallback**.

#### `useTheme()` Composable — Return Shape

```typescript
return {
  currentTheme,       // Computed<Theme> — full theme object for current name
  currentThemeName,   // Ref<ThemeName> — raw name string
  allThemes,          // Computed<Theme[]> — all 5 themes, for selector rendering
  setTheme,           // (name: ThemeName) => void
  cycleTheme,         // () => void — advances to next theme in order
}
```

#### `setTheme(name)` Side Effects

```typescript
function setTheme(themeName: ThemeName): void {
  currentThemeName.value = themeName
  localStorage.setItem(STORAGE_KEY, themeName)
  if (themeName === 'dark' || themeName === 'midnight') {
    document.documentElement.classList.add('dark')
  } else {
    document.documentElement.classList.remove('dark')
  }
}
```

Three side effects in order:
1. Update reactive ref — triggers all computed consumers.
2. Persist to `localStorage` under key `'json-visualizer-theme'`.
3. Toggle the `dark` class on `<html>` — enables Tailwind's `dark:` variant for any utility that uses it.

#### `cycleTheme()` Algorithm

```typescript
function cycleTheme(): void {
  const themeNames = Object.keys(themes) as ThemeName[]  // ['light','dark','midnight','forest','sunset']
  const currentIndex = themeNames.indexOf(currentThemeName.value)
  const nextIndex = (currentIndex + 1) % themeNames.length
  setTheme(themeNames[nextIndex]!)
}
```

Wraps around using modulo arithmetic over the ordered keys of the `themes` record.

---

### 2.6 Shared Components

#### `ToolHeader.vue`

```
src/components/ToolHeader.vue
```

**Props:**

```typescript
interface Props {
  toolName: string
  toolDescription?: string  // optional subtitle
}
```

**Emits:** `back` (no payload)

**Layout:** Three-column flex row with fixed-width side columns (`w-32`) and a centered title column (`flex-1`):

- Left: back button → emits `'back'`
- Center: `toolName` as gradient `bg-clip-text` heading + optional `toolDescription` in muted color
- Right: `<ThemeSelector />` component

**Dark detection:**

```typescript
const isDarkTheme = computed(() =>
  currentTheme.value.name === 'dark' || currentTheme.value.name === 'midnight'
)
```

Used to swap button hover styles between light and dark variants.

#### `ThemeSelector.vue`

```
src/components/ThemeSelector.vue
```

**State:**

```typescript
const isOpen = ref(false)
const selectorRef = ref<HTMLElement | null>(null)
```

**Click-outside handler:** Registered on `document` via `onMounted` / removed on `onUnmounted`. Compares `event.target` with `selectorRef.value.contains()`.

**Keyboard handler:** `Escape` key closes the dropdown.

**Dropdown animation** uses Vue's `<Transition>` with explicit enter/leave classes:

```
enter: opacity-0 scale-95 -translate-y-2  →  opacity-100 scale-100 translate-y-0
leave: opacity-100 scale-100 translate-y-0  →  opacity-0 scale-95 -translate-y-2
```

Durations: 200ms enter, 150ms leave — asymmetric for a snappier close feel.

**Accessibility:** `role="listbox"` on the dropdown, `role="option"` + `aria-selected` on each item, `aria-expanded` on the trigger button.

---

## 3. JSON Viewer Tool

### Component Hierarchy

```mermaid
graph TD
    A[JsonViewerView] --> B[ToolHeader]
    A --> C[JsonInput]
    A --> D[JsonViewer]
    C --> E[useJsonValidator]
    C --> F[useJsonHighlighter]
    D --> G[JsonNode recursive]
    G --> H[useJsonNode]
```

**Diagram explanation:**

- **JsonViewerView** — the root view for this tool; a two-panel layout (input on the left, tree on the right). It owns one instance of `useJsonValidator` and passes the resulting refs into both children.
- **ToolHeader** — shared header (back button + theme selector).
- **JsonInput** — the left panel: a textarea overlaid with highlighted HTML plus Format / Compact / Clear buttons.
- **useJsonValidator** — owns `jsonText`, `errorMessage`, `parsedData`, and the `formatJson` / `compactJson` / `clearJson` methods.
- **useJsonHighlighter** — a second composable inside the same input component; it produces the syntax-coloured HTML used as a backdrop to the textarea.
- **JsonViewer** — the right panel; receives `parsedData` and renders either an empty / error state or the recursive tree.
- **JsonNode (recursive)** — the only recursive component in the project; mounts itself for every nested object or array. Each instance calls `useJsonNode(getData, depth, initialExpandDepth)`.
- **useJsonNode** — per-node composable that owns the local `isExpanded` ref, computes the `dataType`, and unifies object / array entries into a single `JsonNodeEntry[]` shape.

### Data Flow

```mermaid
flowchart LR
    A[User types JSON text] --> B[jsonText ref]
    B --> C[watch trigger]
    C --> D[JSON.parse]
    D -->|valid| E[parsedData]
    D -->|invalid| F[errorMessage]
    B --> G[useJsonHighlighter]
    G --> H[highlightedHtml]
    E --> I[JsonViewer]
    I --> J[JsonNode tree]
```

**Diagram explanation:**

- **User types JSON text** — the source of truth: the textarea bound to the `jsonText` ref inside `useJsonValidator`.
- **jsonText ref** — a `Ref<string>`; every keystroke updates it.
- **watch trigger** — `useJsonValidator` registers a `watch(jsonText, validateAndParse, { immediate: true })` so any change runs the validation pipeline.
- **JSON.parse** — the validation function wraps `JSON.parse` in a try / catch.
- **valid → parsedData** — the typed `JsonValue` is stored; downstream `computed` flags (`isValid`, `hasError`, `hasContent`) re-evaluate.
- **invalid → errorMessage** — the native `JSON.parse` error string is stored verbatim and shown in red under the input.
- **jsonText → useJsonHighlighter → highlightedHtml** — a separate path runs in parallel: `useJsonHighlighter` tokenises the same text and returns a `<span>`-wrapped HTML string rendered via `v-html` behind the textarea.
- **parsedData → JsonViewer → JsonNode tree** — on the right panel, `JsonViewer` recursively mounts `JsonNode` components, one per value in the parsed structure.

---

### `JsonViewerView.vue`

```
src/views/JsonViewerView.vue
```

Orchestrates the two-panel layout:

- **Left panel** (`JsonInput`): receives `jsonText` and exposes format/compact/clear actions
- **Right panel** (`JsonViewer`): receives `parsedData` and renders the tree

The view itself holds no business logic — it connects `useJsonValidator()` output to both child components.

---

### `useJsonValidator` — `src/composables/use-json-validator.ts`

**Signature:**

```typescript
export function useJsonValidator(initialValue = ''): {
  jsonText: Ref<string>
  errorMessage: Ref<string | null>
  parsedData: Ref<JsonValue | null>
  isValid: ComputedRef<boolean>
  hasError: ComputedRef<boolean>
  hasContent: ComputedRef<boolean>
  formatJson: () => void
  compactJson: () => void
  clearJson: () => void
  setJsonText: (value: string) => void
}
```

**Reactive validation via `watch`:**

```typescript
watch(jsonText, validateAndParse, { immediate: true })
```

`{ immediate: true }` runs `validateAndParse` on initialization, so initial values (e.g. pre-loaded sample data) are parsed immediately without waiting for user input.

**`validateAndParse()`:**

```typescript
function validateAndParse() {
  try {
    if (!hasContent.value) {
      errorMessage.value = null
      parsedData.value = null
      return
    }
    parsedData.value = JSON.parse(jsonText.value) as JsonValue
    errorMessage.value = null
  } catch (error) {
    errorMessage.value = (error as Error).message
    parsedData.value = null
  }
}
```

When parsing fails, the native `JSON.parse` error message (e.g. `"Unexpected token } at position 42"`) is stored verbatim in `errorMessage` and displayed to the user.

**`formatJson()`:**

```typescript
function formatJson() {
  const parsed = JSON.parse(jsonText.value) as JsonValue
  jsonText.value = JSON.stringify(parsed, null, 2)  // 2-space indent
}
```

Re-parses and re-serializes with 2-space indentation. Since `jsonText` is watched, `parsedData` is updated automatically.

**`compactJson()`:**

```typescript
function compactJson() {
  if (!hasContent.value || !isValid.value) return
  jsonText.value = JSON.stringify(JSON.parse(jsonText.value))
}
```

`JSON.stringify` with no third argument produces minimal whitespace output.

---

### `useJsonHighlighter` — `src/composables/use-json-highlighter.ts`

**Signature:**

```typescript
export function useJsonHighlighter(
  jsonText: () => string,
  theme: () => Theme
): { highlightedHtml: ComputedRef<string> }
```

Accepts getter functions (not refs directly) so the computed value re-evaluates when either the text or the theme changes.

#### Token Regex

```typescript
const TOKEN_REGEX =
  /("(?:\\u[a-fA-F0-9]{4}|\\[^u]|[^\\"])*"(?:\s*:)?|true|false|null|-?\d+(?:\.\d*)?(?:[eE][+\-]?\d+)?|[{}[\],:])/g
```

Matches (in alternation order, which determines precedence):

| Pattern | Matches |
|---------|---------|
| `"(?:\\u[a-fA-F0-9]{4}|\\[^u]|[^\\"])*"(?:\s*:)?` | Quoted string, optionally followed by `:`  — captures both keys and values |
| `true\|false\|null` | JSON keywords |
| `-?\d+(?:\.\d*)?(?:[eE][+\-]?\d+)?` | Numbers including negatives, floats, exponents |
| `[{}[\],:]` | Single punctuation characters |

#### Token Classification

```typescript
if (token.startsWith('"') && token.endsWith(':'))  → key (bold, syntaxColors.key)
else if (token.startsWith('"'))                    → string value (syntaxColors.string)
else if (token === 'true' || token === 'false')    → boolean (syntaxColors.boolean)
else if (token === 'null')                         → null (syntaxColors.null)
else if (/^-?\d/.test(token))                      → number (syntaxColors.number)
else                                               → punctuation (syntaxColors.punctuation)
```

**Key detection trick:** A regex token matching `"someKey":` ends with `:` after the closing quote (the regex captures optional `\s*:` after the quote). This distinguishes `"name":` (key) from `"Alice"` (string value) in a single pass.

#### HTML Generation

```typescript
result += `<span style="color:${color};font-weight:${fontWeight}">${escapeHtml(token)}</span>`
```

Inline styles use raw hex values from `syntaxColors` (not Tailwind classes), which works inside `v-html`. `escapeHtml()` sanitizes `&`, `<`, `>` to prevent XSS.

---

### `useJsonNode` — `src/composables/use-json-node.ts`

**Signature:**

```typescript
export function useJsonNode(
  getData: () => JsonValue,
  depth: number = 0,
  initialExpandDepth: number = 2
): { ... }
```

Each `JsonNode.vue` instance calls this composable, passing its own data getter and current depth.

**Auto-expansion:** Nodes at `depth < initialExpandDepth` (default 2) start expanded:

```typescript
const isExpanded = ref(depth < initialExpandDepth)
```

**`dataType` computed:**

```typescript
const dataType = computed<DataType>(() => {
  const data = getData()
  if (data === null) return 'null'
  if (Array.isArray(data)) return 'array'    // must check before typeof === 'object'
  return typeof data as DataType
})
```

`Array.isArray()` is tested before `typeof === 'object'` because `typeof []` returns `'object'` in JavaScript.

**`entries` computed — object/array unification:**

```typescript
const entries = computed<JsonNodeEntry[]>(() => {
  if (dataType.value === 'array')
    return data.map((item, index) => ({ key: index, value: item }))
  if (dataType.value === 'object')
    return Object.entries(data).map(([key, value]) => ({ key, value }))
  return []
})
```

Both arrays and objects produce `JsonNodeEntry[]` with a `key` and `value`, allowing `JsonNode.vue` to use a single `v-for` for both types.

**`getTypeLabel`:**

```typescript
function getTypeLabel(type: DataType, count: number): string {
  if (type === 'array') return `Array[${count}]`
  if (type === 'object') return `Object{${count}}`
  return ''
}
```

Renders the collapsed preview (e.g. `Array[3]`, `Object{5}`).

---

## 4. JSON to TypeScript Tool

### Component Hierarchy

```mermaid
graph TD
    A[JsonToTsView] --> B[ToolHeader]
    A --> C[JsonInput]
    A --> D[Options Panel]
    A --> E[Output Panel]
    C --> F[useJsonValidator]
    F --> G[useJsonToTs]
    G --> H[inferSchema]
    H --> I[renderTypeScript]
```

**Diagram explanation:**

- **JsonToTsView** — the root view; orchestrates the input, options, and output panels and wires their state through `useJsonToTs()`.
- **ToolHeader** — shared header (back button + theme selector).
- **JsonInput** — the same component reused from the JSON Viewer tool; provides a textarea with format and example-load buttons.
- **Options Panel** — five controls bound to the `JsonToTsOptions` reactive object: `rootName`, `style` (interface / type), `detectEnums`, `detectFormats`, `emitComments`.
- **Output Panel** — a read-only code block rendered with `v-html`; shows the generated TypeScript and offers a Copy button.
- **useJsonValidator** — consumed by the input panel; watches the text and emits `parsedData` / `errorMessage` / `isValid`.
- **useJsonToTs** — the dedicated composable; it composes `useJsonValidator`, holds the options, and exposes the `output` computed.
- **inferSchema → renderTypeScript** — two pure utilities that the composable calls inside a `computed`; together they turn the parsed JSON into a formatted TypeScript string.

### Data Flow

```mermaid
flowchart LR
    A[JSON Input] --> B[useJsonValidator]
    B -->|valid JSON| C[parsedData]
    C --> D[inferSchema]
    D --> E[SchemaNode tree]
    E --> F[renderTypeScript]
    F --> G[TypeScript output]
    B -->|invalid| H[error display]
```

**Diagram explanation:**

- **JSON Input → useJsonValidator** — the same validator composable used by the JSON Viewer tool; it watches the text and produces `parsedData` plus `errorMessage`.
- **valid JSON → parsedData** — only when `isValid` is true does the pipeline continue; otherwise the output panel stays empty.
- **parsedData → inferSchema → SchemaNode tree** — `inferSchema(json, options)` walks the JSON value recursively, classifying each node as primitive, null, array, object, enum, or union. It uses a `NameRegistry` to ensure unique interface names.
- **SchemaNode tree → renderTypeScript → TypeScript output** — `renderTypeScript` is a pure string-builder that walks the `SchemaNode` tree depth-first and emits formatted `interface` or `type` declarations.
- **invalid → error display** — when `useJsonValidator` reports an error, the output panel is replaced by the error message; the rest of the pipeline is skipped.
- **Reactivity** — the entire chain (`parsedData` → `inferSchema` → `renderTypeScript`) is wrapped in a `computed` inside `useJsonToTs`, so any input or option change re-runs the full pipeline automatically.

---

### `JsonToTsView.vue`

```
src/views/JsonToTsView.vue
```

Orchestrates the conversion pipeline:
- **Left panel** (`JsonInput`): JSON input with validation
- **Options panel**: Configurable TypeScript generation options
- **Output panel**: Generated TypeScript code with copy functionality

The view delegates to `useJsonToTs()` which chains `inferSchema()` and `renderTypeScript()`.

---

### `ts-schema-infer.ts` — `src/utils/ts-schema-infer.ts`

Pure schema inference engine. No Vue dependencies.

#### Type Detection

```typescript
const FORMAT_PATTERNS: [StringFormat, RegExp][] = [
  ['date-time', /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2}))?$/],
  ['date', /^\d{4}-\d{2}-\d{2}$/],
  ['uuid', /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i],
  ['email', /^[^\s@]+@[^\s@]+\.[^\s@]+$/],
  ['url', /^https?:\/\/[^\s]+$/i],
]
```

#### `inferSchema(json, options)` — Entry Point

```typescript
export function inferSchema(json: JsonValue, options: JsonToTsOptions): SchemaNode {
  const registry = new NameRegistry()
  return walk(json, options.rootName, options, registry)
}
```

Uses a `NameRegistry` to ensure unique type names across the schema.

#### SchemaNode Types

```typescript
export type SchemaNode =
  | PrimitiveNode       // { kind: 'primitive', type: 'string'|'number'|'boolean', format?: StringFormat }
  | NullNode            // { kind: 'null' }
  | EnumNode            // { kind: 'enum', name: string, values: string[] }
  | ArrayNode            // { kind: 'array', element: SchemaNode }
  | ObjectNode           // { kind: 'object', name: string, fields: Field[] }
  | UnionNode            // { kind: 'union', options: SchemaNode[] }
  | UnknownNode         // { kind: 'unknown' }
```

#### `walkArray` — Enum Detection

```typescript
if (options.detectEnums && arr.every(v => typeof v === 'string')) {
  const distinct = [...new Set(arr as string[])]
  if (distinct.length >= ENUM_MIN && distinct.length <= ENUM_MAX) {
    return { kind: 'array', element: { kind: 'enum', name: enumName, values: distinct } }
  }
}
```

Arrays of 2-12 unique strings become typed enums. Beyond ENUM_MAX, the array uses a union type.

#### `mergeObjects` — Object Merging

```typescript
function mergeObjects(objs: Record<string, JsonValue>[], name: string, options, registry): SchemaNode {
  const keys: string[] = []
  for (const obj of objs) for (const k of Object.keys(obj)) if (!keys.includes(k)) keys.push(k)
  const fields: Field[] = keys.map(key => {
    const present = objs.filter(o => key in o)
    const nodes = present.map(o => walk(o[key] as JsonValue, key, options, registry))
    return { key, value: unify(nodes), optional: present.length < objs.length }
  })
  return { kind: 'object', name: claimedName, fields }
}
```

Merges multiple JSON objects into a single TypeScript interface. Fields present in some but not all objects are marked optional.

#### `unify` — Type Union Construction

```typescript
function unify(nodes: SchemaNode[]): SchemaNode {
  const unique: SchemaNode[] = []
  for (const node of nodes) {
    if (!unique.some(u => sameNode(u, node))) unique.push(node)
  }
  if (unique.length === 0) return { kind: 'unknown' }
  if (unique.length === 1) return unique[0]!
  return { kind: 'union', options: unique }
}
```

Deduplicates schema nodes and wraps 2+ distinct types in a union.

---

### `useJsonToTs` — `src/composables/use-json-to-ts.ts`

**Signature:**

```typescript
export function useJsonToTs(): {
  jsonText: Ref<string>
  options: JsonToTsOptions
  output: ComputedRef<string>
  isValid: ComputedRef<boolean>
  errorMessage: Ref<string | null>
  hasOutput: ComputedRef<boolean>
  hasCopied: Ref<boolean>
  exampleJson: string
  loadExample: () => void
  copyOutput: () => Promise<void>
  clearAll: () => void
}
```

Delegates JSON validation to `useJsonValidator()` and chains the result through `inferSchema()` and `renderTypeScript()`.

---

### `JsonToTsOptions` — `src/types/json-to-ts.ts`

```typescript
export interface JsonToTsOptions {
  rootName: string       // Root interface name (default: 'Root')
  style: 'interface' | 'type'   // Output style
  detectEnums: boolean   // Detect string literal unions as enums
  detectFormats: boolean // Detect date-time, email, uuid, url formats
  emitComments: boolean  // Add JSDoc comments
}

export const DEFAULT_OPTIONS: JsonToTsOptions = {
  rootName: 'Root',
  style: 'interface',
  detectEnums: true,
  detectFormats: true,
  emitComments: true,
}
```

---

## 5. Text Compare Tool

### Component Hierarchy

```mermaid
graph TD
    A[TextCompareView] --> B[ToolHeader]
    A --> C[DiffOutputPanel left]
    A --> D[DiffOutputPanel right]
```

**Diagram explanation:**

- **TextCompareView** — the root view; hosts the two textareas, the Compare / Prev / Next buttons, and the stats footer. It also owns `useTextDiff()`.
- **ToolHeader** — shared header (back button + theme selector).
- **DiffOutputPanel (left)** — one instance of the shared `DiffOutputPanel.vue`; receives `leftLines` (computed from `renderedPairs`) as a prop and renders the original-side rows.
- **DiffOutputPanel (right)** — a second instance of the same component; receives `rightLines` and renders the modified-side rows.
- Both panels are scrolled in sync by `TextCompareView` watching `currentPairIndex` and assigning `scrollTop = currentPairIndex * 28` to each panel's DOM element.

### Data Flow

```mermaid
flowchart TB
    A[User types original / modified] --> B[compare]
    B --> C[generateDiff]
    C --> D[lcsAlign]
    D --> E[pairChangedLines]
    E --> F[DiffLine]
    F --> G[buildRenderedPairs]
    G --> H[RenderedPair]
    H --> I[DiffOutputPanel left]
    H --> J[DiffOutputPanel right]
```

**Diagram explanation:**

- **User types original / modified** — the two textareas that feed the diff; nothing is computed on every keystroke — the user must click **Compare**.
- **compare** — the method exposed by `useTextDiff` that calls `generateDiff(text1, text2)` and pushes the result through the rendering pipeline.
- **generateDiff** — entry point in `utils/text-diff.ts`; splits both inputs on `\n` and calls `lcsAlign` to produce aligned `[left, right]` pairs (one side may be `null`).
- **lcsAlign** — runs the LCS dynamic-programming backtrack to find the longest common subsequence; a single `(m+1) × (n+1)` table is built and walked backwards.
- **pairChangedLines** — collects consecutive removed / added blocks and pairs them 1:1; paired lines become `modified` with a `CharDiff[]` (computed via `compareChars`), unpaired lines stay `added` or `removed`.
- **DiffLine** — the unified result: each entry is either `equal`, `added`, `removed`, or `modified`.
- **buildRenderedPairs** — assigns independent line numbers to the left and right sides; removed rows get a `null` line number on the right and vice versa.
- **RenderedPair** — `{ left, right, isDiff }` is what the components actually render.
- **DiffOutputPanel left / right** — two instances of the same shared component; each receives one side of the pair array and renders it with line numbers and color coding.

---

### `text-diff.ts` — `src/utils/text-diff.ts`

Pure utility module implementing the diff algorithm. No Vue dependencies.

#### Type Definitions

```typescript
export type CharType = 'equal' | 'added' | 'removed'
export type LineType = 'equal' | 'added' | 'removed' | 'modified'

export interface CharDiff { type: CharType; text: string }
export interface DiffLine {
  type: LineType
  content?: string       // for equal/added/removed lines
  chars?: CharDiff[]     // for modified lines (char-level diff)
}
export interface DiffStats { added: number; removed: number; modified: number; equal: number }
export interface RenderedLine {
  lineNumber: number | null  // null for empty placeholder lines
  type: LineType | 'empty'
  content?: string
  chars?: CharDiff[]
}
export interface RenderedPair {
  left: RenderedLine
  right: RenderedLine
  isDiff: boolean   // true for added/removed/modified rows
}
```

#### `buildDp(seq1, seq2, eqFn)` — LCS Dynamic Programming Table

```typescript
function buildDp(seq1: string[], seq2: string[], eqFn: (a: string, b: string) => boolean): number[][] {
  const m = seq1.length, n = seq2.length
  const dp = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0))
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      dp[i][j] = eqFn(seq1[i-1], seq2[j-1])
        ? dp[i-1][j-1] + 1
        : Math.max(dp[i-1][j], dp[i][j-1])
    }
  }
  return dp
}
```

Builds an `(m+1) × (n+1)` table where `dp[i][j]` = length of the LCS of `seq1[0..i-1]` and `seq2[0..j-1]`. Time complexity O(m×n), space O(m×n).

Accepts a custom equality function `eqFn` — used with case-insensitive comparison at the character level.

#### `lcsAlign(arr1, arr2)` — Backtracking

```typescript
function lcsAlign(arr1: string[], arr2: string[]): [string | null, string | null][] {
  // ... build dp with strict equality ...
  let i = m, j = n
  while (i > 0 || j > 0) {
    if (i > 0 && j > 0 && arr1[i-1] === arr2[j-1]) {
      aligned.unshift([arr1[i-1], arr2[j-1]])  // equal — both advance
      i--; j--
    } else if (j > 0 && (i === 0 || dp[i][j-1] >= dp[i-1][j])) {
      aligned.unshift([null, arr2[j-1]])         // added in arr2
      j--
    } else {
      aligned.unshift([arr1[i-1], null])          // removed from arr1
      i--
    }
  }
}
```

Returns an array of `[left, right]` pairs where one side may be `null` (representing an insertion or deletion). Backtracking prefers moves along `j` (insertions) over moves along `i` (deletions) when the DP values are equal — this minimizes fragmentation of long added/removed blocks.

#### `compareChars(line1, line2)` — Character-Level Diff

Reuses `buildDp` with `(a, b) => a.toLowerCase() === b.toLowerCase()`. Returns `CharDiff[]` with character-granularity add/remove/equal annotations. Case differences are treated as equal for LCS alignment but the original casing is preserved in output.

#### `pairChangedLines(removed, added, result)` — Block Pairing

```typescript
const pairs = Math.min(removed.length, added.length)
for (let k = 0; k < pairs; k++) {
  result.push({ type: 'modified', chars: compareChars(removed[k], added[k]) })
}
// unpaired removals
for (let k = pairs; k < removed.length; k++)
  result.push({ type: 'removed', content: removed[k] })
// unpaired additions
for (let k = pairs; k < added.length; k++)
  result.push({ type: 'added', content: added[k] })
```

When a block of removed lines is immediately followed by a block of added lines (common in edits), the function pairs them 1:1 up to the shorter length, producing `'modified'` lines with character diffs. Excess unpaired lines remain `'added'` or `'removed'`.

#### `generateDiff(text1, text2)` — Entry Point

```typescript
export function generateDiff(text1: string, text2: string): DiffLine[] {
  const lines1 = text1.split('\n')
  const lines2 = text2.split('\n')
  const aligned = lcsAlign(lines1, lines2)
  // scan aligned pairs, collecting consecutive removed/added blocks,
  // then calling pairChangedLines on each block
}
```

The scan loop collects runs of removed lines followed immediately by added lines, processes them through `pairChangedLines`, then continues. Equal pairs are emitted directly.

#### `buildRenderedPairs(diffResult)` — Line Number Assignment

Assigns independent line counters for left (`lineNum1`) and right (`lineNum2`). For removed lines, the right side gets `lineNumber: null` and `type: 'empty'`. For added lines, the left side gets the empty placeholder. For modified lines, both sides get real line numbers.

---

### `useTextDiff` — `src/composables/use-text-diff.ts`

**Return shape:**

```typescript
{
  originalText: Ref<string>
  modifiedText: Ref<string>
  renderedPairs: Ref<RenderedPair[]>
  stats: Ref<DiffStats>
  hasResult: ComputedRef<boolean>
  diffIndices: ComputedRef<number[]>    // indices of pairs where isDiff === true
  currentDiffStep: Ref<number>          // -1 = no selection
  currentPairIndex: ComputedRef<number> // pair index for current step
  leftLines: ComputedRef<RenderedLine[]>
  rightLines: ComputedRef<RenderedLine[]>
  compare: () => void
  goToNext: () => void
  goToPrev: () => void
}
```

**Navigation with wrapping:**

```typescript
function goToNext(): void {
  currentDiffStep.value = (currentDiffStep.value + 1) % diffIndices.value.length
}
function goToPrev(): void {
  currentDiffStep.value = (currentDiffStep.value - 1 + diffIndices.value.length) % diffIndices.value.length
}
```

Both wrap around using modulo. `goToPrev` adds `diffIndices.length` before modulo to handle the `-1` case, keeping the result non-negative.

**Scroll sync:** `TextCompareView` watches `currentPairIndex` and scrolls both panels to `currentPairIndex * 28` (28px line height) using `scrollTop`.

---

### `DiffOutputPanel.vue` — `src/components/DiffOutputPanel.vue`

Renders one side (left or right) of the diff output. Receives `RenderedLine[]` as a prop.

Color mapping per line type:

| Type | Background | Tailwind class |
|------|-----------|----------------|
| `equal` | transparent | — |
| `added` | green-50 / green-900/30 | `bg-green-50` / `bg-green-900/30` |
| `removed` | red-50 / red-900/30 | `bg-red-50` / `bg-red-900/30` |
| `modified` | yellow-50 / yellow-900/30 | `bg-yellow-50` / `bg-yellow-900/30` |
| `empty` | transparent striped | background pattern |

For `modified` lines, individual `CharDiff` entries are rendered as `<span>` elements:
- `type: 'added'` → `bg-green-200` / `bg-green-800`
- `type: 'removed'` → `bg-red-200 line-through` / `bg-red-800 line-through`
- `type: 'equal'` → unstyled

---

## 6. Base64 Tool

### Data Flow

```mermaid
flowchart LR
    A[User selects mode + inputType] --> B[process]
    B -->|encode + text| C[encodeText]
    B -->|encode + file| D[encodeFile]
    B -->|decode + text| E[decodeBase64]
    B -->|decode + file| F[decodeFileContent]
    C --> G[outputText]
    D --> G
    E --> G
    F --> G
```

**Diagram explanation:**

- **User selects mode + inputType** — the two radio groups: `mode` is `encode` / `decode`, and `inputType` is `text` / `file`. Their combination is the dispatch key.
- **process** — the orchestrator function inside `useBase64` that watches the two refs and runs the right code path whenever they change.
- **encode + text → encodeText** — `TextEncoder` converts the input to UTF-8 bytes, `normalizeLineEndings` applies LF or CRLF, then `btoa` produces the base64 string. Correctly handles multi-byte Unicode.
- **encode + file → encodeFile** — a `FileReader` reads the file as a Data URL (`data:<mime>;base64,…`); the part after the comma is the base64 payload.
- **decode + text → decodeBase64** — whitespace is stripped, then `atob` returns a binary string which is converted to a `Uint8Array` and decoded back to UTF-8 via `TextDecoder`.
- **decode + file → decodeFileContent** — a `FileReader` reads the file as text and the contents are passed straight through (assumes the file is base64 text).
- **outputText** — the common sink: a single `ref<string>` is read by the output panel, the copy button, and the download action.

---

### `base64.ts` — `src/utils/base64.ts`

**`encodeText(text, ending)`:**

```typescript
export function encodeText(text: string, ending: LineEnding): string {
  const normalized = normalizeLineEndings(text, ending)
  const bytes = new TextEncoder().encode(normalized)   // UTF-8 bytes
  return btoa(Array.from(bytes, b => String.fromCharCode(b)).join(''))
}
```

`TextEncoder` converts the string to a `Uint8Array` of UTF-8 bytes. Because `btoa()` only accepts ASCII strings (byte values 0–255), the bytes are mapped to single characters using `String.fromCharCode`. This handles multi-byte Unicode correctly — characters like `€` (3 bytes in UTF-8) are encoded as 3 separate base64 input bytes.

**`normalizeLineEndings(text, ending)`:**

```typescript
export function normalizeLineEndings(text: string, ending: LineEnding): string {
  const lf = text.replace(/\r\n/g, '\n').replace(/\r/g, '\n')  // normalize to LF first
  return ending === 'CRLF' ? lf.replace(/\n/g, '\r\n') : lf
}
```

Two-step: normalize all line endings to LF first (handles `\r\n` and bare `\r`), then optionally convert to CRLF. This avoids double-converting `\r\n` to `\r\r\n`.

**`encodeFile(file)`:**

```typescript
export function encodeFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => {
      const result = reader.result as string  // "data:image/png;base64,ABC123..."
      resolve(result.split(',')[1] ?? '')      // extract after the comma
    }
    reader.readAsDataURL(file)
  })
}
```

`readAsDataURL` produces a Data URL: `data:<mime>;base64,<b64data>`. Splitting on `,` and taking index 1 extracts just the base64 payload. Works for any MIME type.

**`decodeBase64(base64)`:**

```typescript
export function decodeBase64(base64: string): string {
  const binary = atob(base64.replace(/\s/g, ''))  // strip whitespace (line breaks in pasted b64)
  const bytes = Uint8Array.from(binary, c => c.charCodeAt(0))
  return new TextDecoder().decode(bytes)           // UTF-8 decode
}
```

`atob()` returns a binary string. Converting to `Uint8Array` and then using `TextDecoder` correctly handles multi-byte UTF-8 sequences that `atob()` alone cannot reconstruct.

**`downloadAsFile(content, filename)`:**

```typescript
const blob = new Blob([content], { type: 'text/plain' })
const url = URL.createObjectURL(blob)
const a = document.createElement('a')
a.href = url
a.download = filename
a.click()
URL.revokeObjectURL(url)  // immediate cleanup
```

Creates an object URL, programmatically clicks a hidden anchor, then immediately revokes the URL. Revocation is synchronous and safe because the download has been initiated.

**`formatFileSize(bytes)`:**

```typescript
if (bytes < 1024)        return `${bytes} B`
if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
```

Binary units (1024-based), one decimal place for KB/MB.

---

### `useBase64` — `src/composables/use-base64.ts`

**Key computed values:**

```typescript
const showLineEnding = computed(
  () => mode.value === 'encode' && inputType.value === 'text'
)
```

Line ending selector is only shown when encoding text (irrelevant for file encoding and all decoding).

```typescript
const showDownload = computed(
  () => hasOutput.value && (inputType.value === 'file' || mode.value === 'decode')
)
```

Download button appears for file inputs (any mode) and decoded output — not for text-encode output since it's trivial to copy.

**Output filename computation:**

```typescript
const outputFilename = computed(() => {
  if (mode.value === 'encode')
    return selectedFile.value ? `${selectedFile.value.name}.b64.txt` : 'encoded.txt'
  return selectedFile.value
    ? selectedFile.value.name.replace(/\.b64\.txt$|\.txt$/, '') || 'decoded.txt'
    : 'decoded.txt'
})
```

Decoding strips `.b64.txt` or `.txt` suffix to reconstruct the original filename.

**Auto-clear on mode/type change:**

```typescript
watch([mode, inputType], clearAll)
```

Switching between encode/decode or text/file clears all input and output state to prevent stale results.

**`copyOutput()`:**

```typescript
async function copyOutput(): Promise<void> {
  await navigator.clipboard.writeText(outputText.value)
  hasCopied.value = true
  setTimeout(() => { hasCopied.value = false }, 2000)
}
```

Uses the async Clipboard API. `hasCopied` drives a 2-second "Copied!" visual feedback state.

---

## 7. Color Palette Tool

### Data Flow

```mermaid
flowchart TB
    A[User changes color] --> B[setFromHex / setFromRgb / setFromHsl]
    B --> C[baseColor ref]
    C --> D[syncInputs]
    D --> E[palettes computed]
    E --> F[6 Palette generators]
    F --> G[Shades / Tints / Complementary / Analogous / Triadic / Split-Complementary]
```

**Diagram explanation:**

- **User changes color** — the entry point: any of the three input controls (color picker, HEX / RGB / HSL number fields) emits a change.
- **setFromHex / setFromRgb / setFromHsl** — three setters in `useColorPalette`; each one normalises its inputs (wrap hue, clamp S/L) and produces a unified `Color` object.
- **baseColor ref** — the single source of truth: a `ref<Color>` holding `{ hex, r, g, b, h, s, l }` for the current color.
- **syncInputs** — a manual function that pushes the new `Color` back into the six input refs (hex, R, G, B, H, S, L) so the form stays consistent. Doing it manually avoids circular watch chains.
- **palettes computed** — a `computed` that derives all six palettes from `baseColor`; it re-evaluates only when `baseColor` changes.
- **6 Palette generators** — pure functions in `utils/color-utils.ts` (`getShades`, `getTints`, `getComplementary`, `getAnalogous`, `getTriadic`, `getSplitComplementary`).
- **Shades / Tints / Complementary / Analogous / Triadic / Split-Complementary** — the six output rows the user sees; each contains 2-5 `Color` swatches plus a copy button.

---

### `color-utils.ts` — `src/utils/color-utils.ts`

**Core types:**

```typescript
export interface RgbColor { r: number; g: number; b: number }
export interface HslColor { h: number; s: number; l: number }
export interface Color { hex: string; r: number; g: number; b: number; h: number; s: number; l: number }
export type CopyFormat = 'hex' | 'rgb' | 'hsl'
```

`Color` is a unified structure carrying all three formats simultaneously.

#### `hexToRgb(hex)` — Bitwise Parsing

```typescript
export function hexToRgb(hex: string): RgbColor {
  let h = hex.trim().replace(/^#/, '')
  if (h.length === 3) h = h.split('').map(c => c + c).join('')  // expand 3-digit hex
  const n = parseInt(h, 16)
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 }
}
```

`parseInt(h, 16)` produces a 24-bit integer. Bit shifts extract each byte: `>> 16` for red (bits 16–23), `>> 8` for green (bits 8–15), and `& 255` masks blue (bits 0–7). 3-digit hex (e.g. `#f0a`) is expanded by doubling each digit to `#ff00aa`.

#### `rgbToHsl(r, g, b)` — Standard Conversion

```typescript
const rn = r/255, gn = g/255, bn = b/255
const max = Math.max(rn, gn, bn)
const min = Math.min(rn, gn, bn)
const l = (max + min) / 2
// saturation
const s = l > 0.5 ? d / (2 - max - min) : d / (max + min)
// hue
if (max === rn) h = ((gn - bn) / d + (gn < bn ? 6 : 0)) / 6
else if (max === gn) h = ((bn - rn) / d + 2) / 6
else h = ((rn - gn) / d + 4) / 6
```

Standard HSL algorithm. The saturation formula branches on lightness to avoid division instability near pure black/white. Hue is determined by which RGB component is dominant (max), normalized to `[0, 1]` then multiplied by 360.

#### `hslToRgb(h, s, l)` — Compact Formula

```typescript
export function hslToRgb(h: number, s: number, l: number): RgbColor {
  const sn = s / 100, ln = l / 100
  const k = (n: number) => (n + h / 30) % 12
  const a = sn * Math.min(ln, 1 - ln)
  const f = (n: number) => ln - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)))
  return { r: Math.round(f(0) * 255), g: Math.round(f(8) * 255), b: Math.round(f(4) * 255) }
}
```

This is the compact "CSS Color 4" style formula. `k(n)` maps the hue sector for each channel. `a` is the chroma-scaled amplitude. `f(n)` applies the piecewise linear triangle wave. Arguments `f(0)`, `f(8)`, `f(4)` correspond to R, G, B respectively.

#### `getContrastColor(color)` — WCAG Luminance

```typescript
const toLinear = (c: number) => {
  const n = c / 255
  return n <= 0.03928 ? n / 12.92 : Math.pow((n + 0.055) / 1.055, 2.4)
}
const lum = 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b)
return lum > 0.179 ? '#000000' : '#ffffff'
```

WCAG 2.1 relative luminance formula. The sRGB gamma correction (`toLinear`) linearizes the color channel. Luminance weights (0.2126R, 0.7152G, 0.0722B) reflect human eye sensitivity — green contributes most to perceived brightness. Threshold 0.179 ≈ 0.5² is the midpoint of the [0..1] luminance range.

#### Palette Generators

| Function | Algorithm |
|----------|-----------|
| `getShades(base, 5)` | `fromHsl(h, s, base.l * factor)` for factors `[0.8, 0.6, 0.4, 0.25, 0.1]` |
| `getTints(base, 5)` | `fromHsl(h, s, base.l + (100 - base.l) * factor)` for `[0.2, 0.4, 0.6, 0.75, 0.9]` |
| `getComplementary(base)` | `rotateHue(base, 180)` |
| `getAnalogous(base)` | `rotateHue` at `−60°, −30°, +30°, +60°` |
| `getTriadic(base)` | `rotateHue` at `+120°, +240°` |
| `getSplitComplementary(base)` | `rotateHue` at `+150°, +210°` |

`rotateHue`:

```typescript
export function rotateHue(color: Color, degrees: number): Color {
  return fromHsl((color.h + degrees + 360) % 360, color.s, color.l)
}
```

Adding 360 before modulo ensures the result is always positive (JavaScript `%` can return negative values for negative operands).

---

### `useColorPalette` — `src/composables/use-color-palette.ts`

**`baseColor`** is the single source of truth — a `ref<Color>` holding the unified color object.

Six separate input refs (`hexInput`, `rgbR`, `rgbG`, `rgbB`, `hslH`, `hslS`, `hslL`) are kept in sync manually via `syncInputs()`. This avoids circular watch chains — each setter function calls `syncInputs` explicitly after updating `baseColor`.

**`setFromHsl` — input clamping:**

```typescript
const ch = ((h % 360) + 360) % 360  // wrap hue to [0,360)
const cs = Math.min(100, Math.max(0, s))
const cl = Math.min(100, Math.max(0, l))
```

Hue is wrapped (not clamped) because hue values are circular. Saturation and lightness are clamped to [0, 100].

**`copyPalette` — CSS variable export:**

```typescript
const slug = palette.name.toLowerCase().replace(/\s+/g, '-')
const css = palette.colors
  .map((c, i) => `--${slug}-${i + 1}: ${formatColor(c, copyFormat.value)};`)
  .join('\n')
```

Generates CSS custom properties like `--split-complementary-1: #f97316;`, ready to paste into a stylesheet.

---

## 8. Image Editor Tool

### Component Hierarchy

```mermaid
graph TD
    A[ImageEditorView] --> B[ToolHeader]
    A --> C[canvas display]
    A --> D[Toolbar]
    A --> E[Export Controls]
    A --> F[Action Pipeline]
    C --> G[useImageEditor]
```

**Diagram explanation:**

- **ImageEditorView** — the root view that owns the layout; no canvas logic lives here, only UI bindings.
- **ToolHeader** — shared header (back button + theme selector).
- **canvas display** — the visible `<canvas>` element; it is bound to the `displayCanvasEl` ref that `useImageEditor` writes to on every render.
- **Toolbar** — the row of action buttons (crop, flip, rotate, reset) wired to methods exposed by the composable.
- **Export Controls** — format (`png` / `jpeg` / `webp`) and quality slider used by `download()`.
- **Action Pipeline** — a side panel listing every `ImageAction` ever applied; lets the user audit the edit history.
- **useImageEditor** — the single composable that owns the three canvas refs (`workingCanvas`, `originalCanvas`, `displayCanvasEl`) and all mutation/transform logic.

### Data Flow

```mermaid
flowchart TB
    A[loadFile] --> B[workingCanvas]
    A --> C[originalCanvas]
    B --> D[render]
    D --> E[renderToDisplay]
    D --> F[drawCropOverlay]
    G[applyFlip] --> B
    G --> H[transformCropBoxAfterFlip]
    I[applyRotation] --> B
    I --> J[transformCropBoxAfterRotation]
    K[download] --> L[cropCanvas if pending]
    L --> M[downloadCanvas]
```

**Diagram explanation:**

- **loadFile → workingCanvas / originalCanvas** — a File is loaded into a working canvas (mutable) and a copy is kept in an original canvas (immutable). The original is the only state used by `resetAll()`.
- **workingCanvas → render → renderToDisplay + drawCropOverlay** — every mutation re-runs `render()`, which scales the working canvas into the display canvas and then draws the crop overlay on top.
- **applyFlip → workingCanvas + transformCropBoxAfterFlip** — flipping mutates the working canvas and, if a pending crop exists, mirrors the crop box around the same axis so the selection stays valid.
- **applyRotation → workingCanvas + transformCropBoxAfterRotation** — rotation resizes the working canvas to the new bounding box and rotates the crop box by applying the 2D rotation matrix to all four corners.
- **download → cropCanvas if pending** — the export step is non-destructive: it builds a temporary canvas from `cropCanvas(working, pending)` only at download time, leaving `workingCanvas` untouched.
- **cropCanvas → downloadCanvas** — the resulting canvas is encoded to the chosen format/quality and saved to disk via a hidden anchor click.

---

### `image-editor.ts` — `src/utils/image-editor.ts`

#### `loadImageToCanvas(file)` — Promise Chain

```typescript
export function loadImageToCanvas(file: File): Promise<HTMLCanvasElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => {
      const canvas = document.createElement('canvas')
      canvas.width = img.naturalWidth
      canvas.height = img.naturalHeight
      canvas.getContext('2d')!.drawImage(img, 0, 0)
      URL.revokeObjectURL(url)
      resolve(canvas)
    }
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Failed to load image')) }
    img.src = url
  })
}
```

Uses `naturalWidth`/`naturalHeight` (not `width`/`height`) to get the intrinsic image dimensions, ignoring any CSS display sizing. Object URL is revoked immediately after load to free memory.

#### `flipCanvas(src, horizontal, vertical)` — Context Transform

```typescript
ctx.translate(horizontal ? src.width : 0, vertical ? src.height : 0)
ctx.scale(horizontal ? -1 : 1, vertical ? -1 : 1)
ctx.drawImage(src, 0, 0)
```

The canvas 2D context transform stack: `translate` shifts the origin to the far corner, then `scale(-1, 1)` mirrors around that new origin. For horizontal flip: origin moves to top-right, X axis flips. For vertical flip: origin moves to bottom-left, Y axis flips. Both can be combined.

#### `rotateCanvas(src, degrees)` — Bounding Box Resize

```typescript
const rad = (degrees * Math.PI) / 180
const cos = Math.abs(Math.cos(rad)), sin = Math.abs(Math.sin(rad))
const newW = Math.round(src.width * cos + src.height * sin)
const newH = Math.round(src.width * sin + src.height * cos)
const ctx = dst.getContext('2d')!
ctx.translate(newW / 2, newH / 2)  // center of new canvas
ctx.rotate(rad)
ctx.drawImage(src, -src.width / 2, -src.height / 2)  // draw centered on origin
```

New canvas dimensions use the bounding box formula for rotated rectangles. The image is centered on the origin before drawing, then the context is centered on the new canvas. This keeps the rotated image fully within bounds for any angle.

#### `transformCropBoxAfterFlip(box, srcW, srcH, h, v)`

```typescript
if (horizontal) {
  const nx = srcW - endX
  endX = srcW - x    // new endX = mirror of old x
  x = nx             // new x = mirror of old endX
}
if (vertical) {
  const ny = srcH - endY
  endY = srcH - y
  y = ny
}
```

Mirrors both corners symmetrically around the center axis. The variable `nx` is used as a temporary to avoid overwriting `x` before computing `endX`.

#### `transformCropBoxAfterRotation(box, srcW, srcH, degrees)`

```typescript
const pts = [
  [box.x, box.y], [box.endX, box.y],
  [box.x, box.endY], [box.endX, box.endY],
].map(([px, py]) => [
  (px - srcW/2) * cos - (py - srcH/2) * sin + newW/2,
  (px - srcW/2) * sin + (py - srcH/2) * cos + newH/2,
])
return {
  x: Math.round(Math.min(...pts.map(p => p[0]))),
  y: Math.round(Math.min(...pts.map(p => p[1]))),
  endX: Math.round(Math.max(...pts.map(p => p[0]))),
  endY: Math.round(Math.max(...pts.map(p => p[1]))),
}
```

Applies the 2D rotation matrix to all 4 corners (translated to image center first), then takes the axis-aligned bounding box of the rotated corners. This produces the tightest rectangle that contains the rotated crop region.

#### `renderToDisplay(src, dst)` — Letterbox Scaling

```typescript
const scale = Math.min(dst.width / src.width, dst.height / src.height)
const dw = src.width * scale, dh = src.height * scale
const dx = (dst.width - dw) / 2, dy = (dst.height - dh) / 2
ctx.drawImage(src, dx, dy, dw, dh)
```

Uniform-scale (no distortion) with centering. The same scale factor is used by `getDisplayBox` to map crop coordinates from image space to display space.

#### `drawCropOverlay(dst, box, isPending)`

Draws four filled rectangles to darken the area outside the crop box (top, bottom, left strip, right strip), then strokes the crop box border with a dashed line. Renders 8 handles — 4 corners (10×10 squares) and 4 edge midpoints (wider 20×10 rectangles to indicate axis of movement). `isPending` controls opacity and color (indigo vs white).

---

### `useImageEditor` — `src/composables/use-image-editor.ts`

#### Canvas Architecture

Three canvas refs:

| Ref | Purpose |
|-----|---------|
| `workingCanvas` | Current editing state — modified by flip/rotate, never modified by crop (crop is pending) |
| `originalCanvas` | Immutable copy of the loaded image — used by `resetAll()` |
| `displayCanvasEl` | DOM canvas element — receives the scaled rendering for display |

#### Hit-Test Constants

```typescript
const HANDLE_SIZE = 10
const HIT_TOLERANCE = 4
const ZONE_MARGIN = HANDLE_SIZE / 2 + HIT_TOLERANCE  // = 9px
```

`ZONE_MARGIN = 9` means a 9px square Chebyshev distance around each handle center is considered a hit.

#### `hitTestHandle(mx, my, box)` — Chebyshev Distance

```typescript
// Chebyshev distance: max(|Δx|, |Δy|) — forms a square hit zone
if (Math.max(Math.abs(mx - x), Math.abs(my - y)) <= ZONE_MARGIN) return 'nw'
```

Chebyshev distance (L∞ norm) creates square hit zones rather than circles (L2) or diamonds (L1). Corners are tested before edge midpoints so corner handles take precedence when zones overlap.

#### `HANDLE_AXIS` — Edge Control Mapping

```typescript
const HANDLE_AXIS: Record<string, [boolean, boolean, boolean, boolean]> = {
  nw: [true, true, false, false],  // moves x and y
  ne: [false, true, true, false],  // moves y and endX
  sw: [true, false, false, true],  // moves x and endY
  se: [false, false, true, true],  // moves endX and endY
  n:  [false, true, false, false], // moves y only
  s:  [false, false, false, true], // moves endY only
  w:  [true, false, false, false], // moves x only
  e:  [false, false, true, false], // moves endX only
}
```

The tuple `[ax, ay, aex, aey]` maps to which of `{x, y, endX, endY}` gets the delta applied. `applyHandleDelta` reads this to know which edges to adjust.

#### Crop Box State Machine

| Ref | Description |
|-----|-------------|
| `cropBox` | Active selection drawn by the user in crop mode |
| `pendingCropBox` | Confirmed crop (press "Confirm") — shown as indigo overlay when not in crop mode |
| `newCropAnchor` | Fixed anchor point while drawing a new selection |
| `handleDrag` | Active `HandleDragState` during resize/move drag |

**State transitions:**
- Enter crop mode → `cropBox` pre-populated from `pendingCropBox` if it exists
- Draw new box → `newCropAnchor` set on mousedown, `cropBox` updated on mousemove
- Drag handle → `handleDrag` set on mousedown, `cropBox` updated via `applyHandleDelta` on mousemove
- Confirm crop → `cropBox` copied to `pendingCropBox`, action logged as `'pending'`
- Apply crop to `download()` → `cropCanvas(workingCanvas, pendingCropBox)` used for export only — `workingCanvas` is not modified

#### Action Pipeline

Each operation appends an `ImageAction` to `actionPipeline`:

```typescript
interface ImageAction {
  id: string              // `${Date.now()}-${random5chars}`
  type: 'load' | 'flip' | 'rotate' | 'crop'
  params: Record<string, unknown>
  status: 'applied' | 'pending'
  timestamp: string       // ISO 8601
}
```

`buildPipelineSummary()` collapses the pipeline into a compact summary: flip states are XOR-accumulated (two horizontal flips = no flip), rotation angles are summed modulo 360, and only the last crop is shown.

#### `download()` — Non-Destructive Export

```typescript
const exportCanvas = pendingCropBox.value
  ? cropCanvas(workingCanvas.value, pendingCropBox.value)
  : workingCanvas.value
await downloadCanvas(exportCanvas, `${base}-edited.${ext}`, exportFormat.value, exportQuality.value / 100)
```

The crop is applied to a **temporary canvas** at download time. `workingCanvas` is never modified by the crop operation, allowing the user to adjust or cancel the crop after export.

---

## 9. Regex Tester Tool

### Component Hierarchy

```mermaid
graph TD
    A[RegexTesterView] --> B[ToolHeader]
    A --> C[Pattern Input]
    A --> D[Flag Toggles]
    A --> E[Test Text Area]
    A --> F[Match Results]
    A --> G[Replace Panel]
    A --> H[Snippet Generator]
    C --> I[useRegexTester]
    E --> I
    I --> J[findMatches]
    I --> K[buildHighlightSegments]
    I --> L[replaceMatches]
    I --> M[generateSnippet]
```

**Diagram explanation:**

- **RegexTesterView** — the top-level view component that owns no state itself; it composes all the UI panels and delegates state to the composable.
- **ToolHeader** — shared header with the back button (which calls `router.back()`) and the global `ThemeSelector`.
- **Pattern Input** — text field bound to `pattern` ref; emits changes that trigger re-computation.
- **Flag Toggles** — six checkbox-like buttons (`g`, `i`, `m`, `s`, `u`, `y`) that mutate `activeFlags` via `toggleFlag`.
- **Test Text Area** — multi-line textarea bound to `testText`; its content is the input for `findMatches` and `buildHighlightSegments`.
- **Match Results** — clickable list of all matches; the selected match drives a visual highlight overlay in the test text area.
- **Replace Panel** — visible only when `mode === 'replace'`; contains a text field for the replacement string and a preview of the replaced result.
- **Snippet Generator** — a panel that calls `generateSnippet(snippetLang, …)` and offers a copy-to-clipboard action.
- **useRegexTester** — the single composable shared by Pattern Input and Test Text Area; it owns `pattern`, `activeFlags`, `testText`, `replacement`, `mode`, and exposes every computed and method the panels need.
- **findMatches / buildHighlightSegments / replaceMatches / generateSnippet** — pure utility functions in `utils/regex-engine.ts` and `utils/regex-snippets.ts`; they are stateless and consume only the args they receive.

### Data Flow

```mermaid
flowchart LR
    A[User enters pattern + flags] --> B[compileRegex]
    B -->|valid| C[findMatches]
    B -->|invalid| D[error display]
    C --> E[RegexMatch]
    E --> F[buildHighlightSegments]
    F --> G[HighlightSegment]
    E --> H[Match List]
    H --> I[selectedMatch]
    J[Test Text] --> K[replaceMatches]
    K --> L[replaceResult]
    M[Pattern + Flags + Language] --> N[generateSnippet]
    N --> O[Code Snippet]
```

**Diagram explanation:**

- **User enters pattern + flags** — the source of truth: a raw regex string plus an array of `RegexFlag` values from the toggles.
- **compileRegex** — builds a `new RegExp(pattern, sortFlags(flags))` inside a try/catch; on failure it returns an `Error` instead of throwing.
- **valid → findMatches** — when the compiled regex is valid, `findMatches` walks the test text with `regex.exec()` (auto-appending `g` if missing) and collects `RegexMatch` objects until `MAX_MATCHES` (2000) is reached.
- **invalid → error display** — when compilation fails, the regex message is shown to the user and the match list stays empty.
- **RegexMatch → buildHighlightSegments** — the same match list feeds `buildHighlightSegments`, which slices the test text into alternating non-match / match `HighlightSegment` objects for the highlighted preview.
- **RegexMatch → Match List → selectedMatch** — the same list powers the clickable match list; clicking an entry sets `selectedMatchIndex` to highlight a specific match.
- **Test Text → replaceMatches → replaceResult** — in replace mode, the pattern, flags, text, and replacement string are fed to `replaceMatches` which returns the transformed text.
- **Pattern + Flags + Language → generateSnippet → Code Snippet** — independently, the pattern/flags/mode/language feed `generateSnippet` to produce a ready-to-paste code block in TypeScript, JavaScript, PHP, or Java.

---

### `regex-engine.ts` — `src/utils/regex-engine.ts`

Pure regex processing engine. No Vue dependencies.

#### `compileRegex(pattern, flags)`

```typescript
export function compileRegex(pattern: string, flags: RegexFlag[]): RegExp | Error {
  try {
    return new RegExp(pattern, sortFlags(flags))
  } catch (e) {
    return e instanceof Error ? e : new Error('Invalid regular expression')
  }
}
```

Wraps `new RegExp()` in error handling. Returns `Error` on invalid pattern rather than throwing.

#### `extractGroupNames(pattern)`

```typescript
export function extractGroupNames(pattern: string): (string | null)[] {
  const names: (string | null)[] = []
  let inCharClass = false
  for (let i = 0; i < pattern.length; i++) {
    const char = pattern[i]
    if (char === '\\') { i++; continue }
    if (char === '[') { inCharClass = true; continue }
    if (char === ']') { inCharClass = false; continue }
    if (inCharClass || char !== '(') continue
    const next = pattern[i + 1]
    if (next !== '?') {
      names.push(null)
      continue
    }
    if (pattern[i + 2] === '<' && pattern[i + 3] !== '=' && pattern[i + 3] !== '!') {
      const closeIdx = pattern.indexOf('>', i + 3)
      names.push(closeIdx !== -1 ? pattern.slice(i + 3, closeIdx) : null)
    }
  }
  return names
}
```

Walks the pattern string, tracking character class context (`[...]`) to skip false positives. Named capture groups `(?<name>...)` are extracted; non-capturing `(?:...)`, lookahead `(?=...)`, and lookbehind `(?<=...)` groups are skipped.

#### `findMatches(pattern, flags, text)` — Entry Point

```typescript
export function findMatches(pattern: string, flags: RegexFlag[], text: string): RegexResult {
  if (!pattern) return { matches: [], truncated: false, error: null }
  const compiled = compileRegex(pattern, flags)
  if (compiled instanceof Error) return { matches: [], truncated: false, error: { message: compiled.message } }
  const flagString = compiled.flags.includes('g') ? compiled.flags : compiled.flags + 'g'
  const regex = new RegExp(compiled.source, flagString)
  const matches: RegexMatch[] = []
  const groupNames = extractGroupNames(pattern)
  let truncated = false
  let execResult: RegExpExecArray | null
  while ((execResult = regex.exec(text)) !== null) {
    if (matches.length >= MAX_MATCHES) { truncated = true; break }
    const groups: CaptureGroup[] = []
    for (let i = 1; i < execResult.length; i++) {
      groups.push({ index: i, name: groupNames[i - 1] ?? null, value: execResult[i] })
    }
    matches.push({ index: matches.length, start: execResult.index, end: execResult.index + execResult[0].length, text: execResult[0], groups })
    if (execResult[0].length === 0) { regex.lastIndex++ }
  }
  return { matches, truncated, error: null }
}
```

Force-appends `g` flag if not present to ensure `exec()` walks all matches. Zero-width matches increment `lastIndex` to prevent infinite loops. Caps at `MAX_MATCHES = 2000`.

#### `buildHighlightSegments(text, matches)` — Text Segmentation

```typescript
export function buildHighlightSegments(text: string, matches: RegexMatch[]): HighlightSegment[] {
  if (matches.length === 0) return text ? [{ text, isMatch: false, matchIndex: null }] : []
  const segments: HighlightSegment[] = []
  let cursor = 0
  for (const match of matches) {
    if (match.start > cursor) segments.push({ text: text.slice(cursor, match.start), isMatch: false, matchIndex: null })
    if (match.end > match.start) segments.push({ text: text.slice(match.start, match.end), isMatch: true, matchIndex: match.index })
    cursor = Math.max(cursor, match.end)
  }
  if (cursor < text.length) segments.push({ text: text.slice(cursor), isMatch: false, matchIndex: null })
  return segments
}
```

Splits text into alternating non-match/match segments. Used to render highlighted matches in the test text area.

---

### `useRegexTester` — `src/composables/use-regex-tester.ts`

**Signature:**

```typescript
export function useRegexTester(): {
  pattern: Ref<string>
  activeFlags: Ref<RegexFlag[]>
  flagsString: ComputedRef<string>
  testText: Ref<string>
  replacement: Ref<string>
  mode: Ref<RegexMode>
  snippetLang: Ref<SnippetLanguage>
  matches: ComputedRef<RegexMatch[]>
  error: ComputedRef<RegexError | null>
  truncated: ComputedRef<boolean>
  matchCount: ComputedRef<number>
  hasPattern: ComputedRef<boolean>
  hasText: ComputedRef<boolean>
  hasMatches: ComputedRef<boolean>
  isValid: ComputedRef<boolean>
  highlightSegments: ComputedRef<HighlightSegment[]>
  replaceResult: ComputedRef<string>
  snippet: ComputedRef<string>
  snippetNotes: ComputedRef<string>
  selectedMatch: ComputedRef<RegexMatch | null>
  selectedMatchIndex: Ref<number | null>
  toggleFlag: (flag: RegexFlag) => void
  hasFlag: (flag: RegexFlag) => boolean
  loadExample: (example: RegexExample) => void
  selectMatch: (index: number | null) => void
  copySnippet: () => Promise<void>
  clearAll: () => void
}
```

**Flag toggle:**

```typescript
function toggleFlag(flag: RegexFlag): void {
  const idx = activeFlags.value.indexOf(flag)
  if (idx === -1) activeFlags.value = [...activeFlags.value, flag]
  else activeFlags.value = activeFlags.value.filter(f => f !== flag)
}
```

**Match selection reset:**

```typescript
watch(matches, () => { selectedMatchIndex.value = null })
```

Clears selected match index whenever the match set changes (pattern or text edited).

---

## 10. JWT Decoder Tool

### Component Hierarchy

```mermaid
graph TD
    A[JwtDecoderView] --> B[ToolHeader]
    A --> C[Token Input]
    A --> D[Header Panel]
    A --> E[Payload Panel]
    A --> F[Claims Analysis]
    C --> G[useJwt]
    G --> H[decodeJwt]
    G --> I[analyzeClaims]
```

### Data Flow

```mermaid
flowchart LR
    A[Token Input] --> B[trim / validate format]
    B --> C[split by '.']
    C --> D[base64UrlDecode header]
    C --> E[base64UrlDecode payload]
    D --> F[JSON.parse header]
    E --> G[JSON.parse payload]
    F --> H[DecodedJwt]
    G --> H
    H --> I[analyzeClaims]
    I --> J[ClaimAnalysis]
    J --> K[TokenStatus valid/expired/not-yet]
```

**Diagram explanation:**

- **Token Input → trim / validate format** — the raw string from the textarea is trimmed and checked for emptiness before any parsing happens.
- **Split by `.`** — the token is split on the literal dot character to isolate the three JWT parts (`header.payload.signature`).
- **base64UrlDecode header / payload** — each part is decoded in parallel branches; the signature is kept as-is since it is not parsed.
- **JSON.parse header / payload** — the decoded strings are parsed into `JwtHeader` and `JwtPayload` objects; a failure here is caught and surfaces as a decode error.
- **DecodedJwt** — the success result combines `header`, `payload`, and the raw `signature` into a single object.
- **analyzeClaims → ClaimAnalysis** — time-based claims (`exp`, `nbf`, `iat`) are converted into `ClaimTime` objects with absolute and relative strings.
- **TokenStatus `valid` / `expired` / `not-yet`** — the final state machine label is derived from the `exp` and `nbf` epoch values versus the current time.

---

### `jwt.ts` — `src/utils/jwt.ts`

#### `base64UrlDecode(input)`

```typescript
export function base64UrlDecode(input: string): string {
  const b64 = base64UrlToBase64(input)
  const binary = atob(b64)
  const percentEncoded = binary
    .split('')
    .map(c => `%${c.charCodeAt(0).toString(16).padStart(2, '0')}`)
    .join('')
  return decodeURIComponent(percentEncoded)
}
```

JWT uses base64url encoding (no `+`/`/` padding). `atob()` returns UTF-8 garbage for multi-byte characters, so each byte is percent-encoded and passed through `decodeURIComponent()`.

#### `decodeJwt(token)` — Entry Point

```typescript
export function decodeJwt(token: string): JwtDecodeResult {
  const trimmed = token.trim()
  if (!trimmed) return { ok: false, error: 'Token is empty.' }
  const parts = trimmed.split('.')
  if (parts.length < 3) return { ok: false, error: 'Token must have 3 parts separated by dots (header.payload.signature).' }
  const [headerPart, payloadPart, ...rest] = parts
  const signature = rest.join('.')
  if (!signature) return { ok: false, error: 'Signature part is empty.' }
  // ... base64UrlDecode + JSON.parse header and payload ...
  const decoded: DecodedJwt = { header, payload, signature }
  return { ok: true, ...decoded }
}
```

Returns `{ ok: true, header, payload, signature }` on success or `{ ok: false, error: string }` on failure. Does **not** verify signature — this is a decoder, not a validator.

#### `analyzeClaims(payload, nowMs)` — Expiry Analysis

```typescript
export function analyzeClaims(payload: JwtPayload, nowMs: number): ClaimAnalysis {
  const nowSeconds = Math.floor(nowMs / 1000)
  let status: TokenStatus = 'unknown'
  let statusLabel = 'Unknown — no exp/nbf claims'
  if (typeof payload.exp === 'number') {
    if (nowMs >= payload.exp * 1000) { status = 'expired'; statusLabel = 'Expired' }
    else if (typeof payload.nbf === 'number' && nowMs < payload.nbf * 1000) { status = 'not-yet'; statusLabel = 'Not yet valid' }
    else { status = 'valid'; statusLabel = 'Valid' }
  } else if (typeof payload.nbf === 'number') {
    if (nowMs < payload.nbf * 1000) { status = 'not-yet'; statusLabel = 'Not yet valid' }
    else { status = 'valid'; statusLabel = 'Valid (no exp)' }
  }
  return { status, statusLabel, exp: ..., iat: ..., nbf: ..., iss: ..., sub: ..., aud: ..., jti: ... }
}
```

`ClaimTime` objects store raw epoch seconds, a `Date`, absolute locale string, and relative string (`"in 2h"`, `"3d ago"`).

---

### `useJwt` — `src/composables/use-jwt.ts`

**Signature:**

```typescript
export function useJwt(): {
  token: Ref<string>
  now: Ref<number>                    // updates every second via setInterval
  decoded: ComputedRef<DecodedJwt | null>
  error: ComputedRef<string | null>
  claims: ComputedRef<ClaimAnalysis | null>
  headerJsonString: ComputedRef<string>
  payloadJsonString: ComputedRef<string>
  hasToken: ComputedRef<boolean>
  isValid: ComputedRef<boolean>
  hasCopied: Ref<boolean>
  copiedLabel: Ref<string>
  copyValue: (value: string, label: string) => Promise<void>
  pasteFromClipboard: () => Promise<void>
  loadExample: (example: JwtExample) => void
  clearAll: () => void
}
```

**Live expiry updates:**

```typescript
onMounted(() => { timer = setInterval(() => { now.value = Date.now() }, 1000) })
onUnmounted(() => { if (timer) clearInterval(timer) })
```

`now` refreshes every second so the "Valid/Expired" status and relative timestamps stay current without re-parsing the token.

---

## 11. Timestamp Converter Tool

### Component Hierarchy

```mermaid
graph TD
    A[TimestampView] --> B[ToolHeader]
    A --> C[Now Panel — live clock]
    A --> D[Convert Panel]
    C --> E[useTimestamp]
    D --> E
    E --> F[parseTimestampInput]
    E --> G[buildTimestamps]
```

### Data Flow

```mermaid
flowchart LR
    A[User input] --> B{Integer regex?}
    B -- yes --> C[detectEpochUnit or unitMode override]
    B -- no --> D[Date.parse with ISO space fallback]
    C --> E[epoch ms + unit guard ±8.64e15]
    D --> E
    E --> F[buildTimestamps ms nowMs]
    F --> G[Local / UTC / ISO 8601 / relative / epoch s & ms rows]
```

**Diagram explanation:**

- **Integer regex check** — `/^-?\d+$/` decides the branch: bare integers are treated as Unix epochs, everything else as a human date string.
- **Auto-detection override** — in `auto` mode, magnitudes ≥ 1e12 are milliseconds (that would be year ≈ 33658 if read as seconds); the Auto / Seconds / Milliseconds toggle forces one interpretation regardless of magnitude.
- **Range guard** — results outside ±8.64×10¹⁵ ms (what a JS `Date` can represent) are rejected with an inline error instead of producing `Invalid Date` output.
- **buildTimestamps(ms, nowMs)** — every display representation is derived from the single epoch-milliseconds value plus the live `now` ref.

---

### `timestamp.ts` — `src/utils/timestamp.ts`

#### `detectEpochUnit(numeric)`

```typescript
export function detectEpochUnit(numeric: number): EpochUnit {
  return Math.abs(numeric) >= 1e12 ? 'milliseconds' : 'seconds'
}
```

Magnitude heuristic: a seconds-based epoch reaches 1e12 around year 33658, so anything that large must already be in milliseconds.

#### `parseTimestampInput(input, unitMode = 'auto')`

```typescript
export function parseTimestampInput(
  input: string,
  unitMode: UnitMode = 'auto'
): TimestampParseResult {
  const trimmed = input.trim()
  if (!trimmed) return { ok: false, error: '' }
  if (INTEGER_RE.test(trimmed)) return parseEpochString(trimmed, unitMode)
  return parseDateString(trimmed)
}
```

Returns a discriminated union — `{ ok: true, kind: 'epoch' | 'date', ms, unit? }` or `{ ok: false, error }`. The date branch retries `raw.replace(' ', 'T')` because some engines reject `"2026-12-08 14:30:00"`.

#### `buildTimestamps(ms, nowMs?)`

```typescript
export function buildTimestamps(
  ms: number,
  nowMs: number = Date.now()
): FormattedTimestamps
```

Builds the full display object: `epochSeconds`, `epochMilliseconds`, `localDateTime` (`YYYY-MM-DD HH:mm:ss` from local getters), `utcDateTime` (same shape + ` UTC` suffix), `iso8601` (`Date.toISOString()`), `relative` (English, e.g. `"in 3 hours"` / `"2 days ago"`), and `timeZoneName` (IANA name via `Intl.DateTimeFormat().resolvedOptions().timeZone`).

---

### `useTimestamp` — `src/composables/use-timestamp.ts`

**Signature:**

```typescript
export function useTimestamp(): {
  input: Ref<string>
  unitMode: Ref<UnitMode>                  // 'auto' | 'seconds' | 'milliseconds'
  now: Ref<number>                         // updates every second via setInterval
  hasCopied: Ref<boolean>
  copiedLabel: Ref<string>
  clockDateTime: ComputedRef<string>       // live "Now" panel local time
  timeZoneName: ComputedRef<string>
  epochSecondsNow: ComputedRef<string>
  epochMillisecondsNow: ComputedRef<string>
  converted: ComputedRef<FormattedTimestamps | null>
  detectedKind: ComputedRef<'epoch-seconds' | 'epoch-milliseconds' | 'date' | null>
  outputRows: ComputedRef<TimestampOutputRow[]>
  isValid: ComputedRef<boolean>
  error: ComputedRef<string | null>
  hasInput: ComputedRef<boolean>
  copyValue: (value: string, label: string) => Promise<void>
  useNow: () => void                       // fills input with current epoch seconds
  clearAll: () => void
}
```

**Live relative updates:** `converted` reads `now.value`, and the interval below bumps it every second, so the Relative row refreshes without re-parsing:

```typescript
onMounted(() => { timer = setInterval(() => { now.value = Date.now() }, 1000) })
onUnmounted(() => { if (timer) clearInterval(timer) })
```

---

## UUID Generator Tool

Route: `#/uuid-generator`. Registered as `uuid-generator` in the tool registry; HomeView discovers it automatically.

```
UuidGeneratorView.vue
    → useUuidGenerator()
        → generateUuids(count)
            → globalThis.crypto.randomUUID()
    → navigator.clipboard.writeText(text)
```

### Generation

`src/utils/uuid.ts` exposes `generateUuids(count: number): string[]` and `MAX_UUID_COUNT = 1000`. The count must be an integer between 1 and 1,000. The utility calls Web Crypto once per UUID and returns the complete batch only after every call succeeds. A missing or incompatible API produces an actionable error; there is no `Math.random` fallback. UUID v4 values are lowercase with standard hyphens. Random collisions are extremely unlikely but not mathematically impossible.

### Reactive State

`src/composables/use-uuid-generator.ts` exposes `quantity: Ref<string>` (initial `'10'`), `uuids: Ref<string[]>`, `error`, `copyStatus`, `generateOne()`, `generateBatch()`, `copyUuid(index)` and `copyAll()`. Generation replaces the previous list atomically; failures preserve it. The view binds the input with `:value` / `@input` rather than `v-model`, which would coerce a number input into a numeric value and hide invalid text before validation.

Copy uses `navigator.clipboard.writeText`. Individual UUIDs are copied alone; the batch uses newline separators without a trailing newline. Confirmations expire after two seconds. Only the latest action may publish feedback, and unmount cancels the timer and invalidates pending copy results. Clipboard rejections and missing APIs are handled without unhandled promise rejections. Clipboard access depends on browser support and permissions, typically requiring HTTPS or localhost.

UUIDs and history are kept only in memory for the current view instance. There is no server request, UUID storage, download or additional dependency. The list has a bounded scrollable area and wrapping UUID text for narrow screens.

---

## Cron Explainer Tool

Route: `#/cron-explainer`. Registered as `cron-explainer` in the tool registry; HomeView discovers it automatically.

```
CronView.vue
    → useCron()
        → parseCron(input)                  (src/utils/cron.ts)
        → describeCron(result)              (src/utils/cron.ts)
        → buildBreakdown(result)            (src/utils/cron.ts)
        → nextRuns(schedule, nowMs, 10, zone)
        → formatRun(ms, zone) + formatRelative(ms, nowMs)
    → cronExamples                          (src/utils/cron-examples.ts)
    → navigator.clipboard.writeText(summary)
```

### Parsing and description

`src/utils/cron.ts` is pure and framework-free. `parseCron` accepts a standard 5-field expression (`minute hour day-of-month month day-of-week`) plus the `@yearly`, `@annually`, `@monthly`, `@weekly`, `@daily`, `@midnight` and `@hourly` macros. Each field is parsed independently — ranges (`9-17`), steps (`*/15`, `1-30/5`), lists, names (`jan`, `mon`, `sun`, day-of-week 7 folds into 0) — so all invalid fields are reported at once; a wrong field count or unknown macro is a single expression-level error instead. `describeCron` turns a successful parse into one plain-English sentence plus an optional day-rule note, and `buildBreakdown` produces the five per-field rows the table renders (meaning text for valid fields, error text for invalid ones).

### Day rule and DST behaviour

When both day-of-month and day-of-week are restricted (neither is `*`), Vixie cron applies an OR rule: a run matches if *either* side matches. `describeCron` says so in the summary and sets `dayRuleNote`, which the view renders as an explanatory note (`[data-testid="cron-day-note"]`).

`nextRuns(schedule, fromMs, count, zone)` walks the schedule field by field (month → day → hour → minute, never minute by minute through non-matching days) up to a 5-year horizon. In `local` mode the schedule is evaluated against the browser's local wall-clock time: a time removed by a spring-forward DST jump simply does not run, and a repeated fall-back wall time runs once (deduplicated by wall-clock key). In `utc` mode the schedule is evaluated in UTC, so `0 9 * * *` means 09:00 UTC regardless of the browser zone. `runsNotice` reports `This expression never runs.` (e.g. `0 0 30 2 *`) or `Only N run(s) found in the next 5 years.` when the horizon is exhausted before 10 runs.

### Reactive State

`src/composables/use-cron.ts` exposes `input`, `zone` (`'local' | 'utc'`, default `'local'`), the derived `hasInput` / `isValid` / `expressionError` / `breakdown` / `summary` / `dayRuleNote` / `runs` / `runsNotice` computeds, and the `copySummary()` / `applyExample(expression)` / `clearAll()` actions. "Now" is captured in a ref re-set by `watch([input, zone], …, { flush: 'sync', immediate: true })`, so results never mix a schedule with a stale clock and the first run row's relative hint (`formatRelative` from `src/utils/timestamp.ts`, reused unchanged) stays consistent. Copy follows the UUID Generator lifecycle (action id, disposed flag, `onUnmounted` cleanup): the confirmation `Description copied.` clears after two seconds and unmount cancels the pending timer. Types live in `src/types/cron.ts`; suggested expressions are in `src/utils/cron-examples.ts`.

---

## 12. Type System Reference

### `src/types/json.ts`

```typescript
export type JsonPrimitive = string | number | boolean | null

export type JsonValue = JsonPrimitive | JsonObject | JsonArray

export interface JsonObject {
  [key: string]: JsonValue
}

export interface JsonArray extends Array<JsonValue> {}

export type DataType = 'string' | 'number' | 'boolean' | 'null' | 'array' | 'object'

export interface JsonNodeEntry {
  key: string | number   // string for objects, number index for arrays
  value: JsonValue
}

export interface ValidationResult {
  isValid: boolean
  hasError: boolean
  errorMessage: string | null
  parsedData: JsonValue | null
}
```

`JsonArray extends Array<JsonValue>` rather than being a type alias so it participates in nominal typing and is distinguishable from plain arrays.

### `src/types/image-editor.ts`

```typescript
export interface CropBox { x: number; y: number; endX: number; endY: number }

export interface DisplayBox {
  x: number; y: number; endX: number; endY: number
  scale: number    // ratio of display canvas to working canvas
  offsetX: number  // letterbox horizontal offset
  offsetY: number  // letterbox vertical offset
}

export type HandleZone = 'nw'|'ne'|'sw'|'se'|'n'|'s'|'e'|'w'|'move'|null

export type ImageActionType = 'load' | 'flip' | 'rotate' | 'crop'
export type ImageActionStatus = 'applied' | 'pending'

export interface ImageAction {
  id: string
  type: ImageActionType
  params: Record<string, unknown>
  status: ImageActionStatus
  timestamp: string
}

export interface HandleDragState {
  zone: Exclude<HandleZone, null>  // active handle (not null)
  startMouseX: number
  startMouseY: number
  startBox: CropBox               // box state at drag start (delta-based)
}
```

`HandleDragState.startBox` is a snapshot of `cropBox` at mousedown. All drag updates compute delta from start rather than incrementally — this avoids accumulated floating-point drift and makes the drag exactly reproducible.

### `src/types/regex.ts`

```typescript
export type RegexFlag = 'g' | 'i' | 'm' | 's' | 'u' | 'y'
export type RegexMode = 'match' | 'replace'
export type SnippetLanguage = 'typescript' | 'javascript' | 'php' | 'java'

export interface CaptureGroup {
  index: number
  name: string | null
  value: string | undefined
}

export interface RegexMatch {
  index: number
  start: number
  end: number
  text: string
  groups: CaptureGroup[]
}

export interface RegexError { message: string }

export interface RegexResult {
  matches: RegexMatch[]
  truncated: boolean
  error: RegexError | null
}

export interface HighlightSegment {
  text: string
  isMatch: boolean
  matchIndex: number | null
}

export interface RegexExample {
  id: string
  name: string
  description: string
  pattern: string
  flags: RegexFlag[]
  sampleText: string
}

export interface FlagInfo {
  flag: RegexFlag
  label: string
  description: string
}
```

### `src/types/jwt.ts`

```typescript
export type TokenStatus = 'valid' | 'expired' | 'not-yet' | 'unknown'

export interface JwtHeader {
  alg?: string
  typ?: string
  kid?: string
  [key: string]: unknown
}

export interface JwtPayload {
  iss?: string
  sub?: string
  aud?: string | string[]
  exp?: number
  nbf?: number
  iat?: number
  jti?: string
  [key: string]: unknown
}

export interface ClaimTime {
  raw: number
  date: Date | null
  absolute: string
  relative: string
}

export interface ClaimAnalysis {
  status: TokenStatus
  statusLabel: string
  exp: ClaimTime | null
  iat: ClaimTime | null
  nbf: ClaimTime | null
  iss: string | null
  sub: string | null
  aud: string | string[] | null
  jti: string | null
}

export interface DecodedJwt {
  header: JwtHeader
  payload: JwtPayload
  signature: string
}

export interface JwtDecodeSuccess extends DecodedJwt { ok: true }
export interface JwtDecodeFailure { ok: false; error: string }
export type JwtDecodeResult = JwtDecodeSuccess | JwtDecodeFailure

export interface JwtExample {
  id: string
  name: string
  description: string
  token: string
}
```

### `src/types/json-to-ts.ts`

```typescript
export type StringFormat = 'date' | 'date-time' | 'email' | 'uuid' | 'url'

export interface PrimitiveNode { kind: 'primitive'; type: 'string' | 'number' | 'boolean'; format?: StringFormat }
export interface NullNode { kind: 'null' }
export interface EnumNode { kind: 'enum'; name: string; values: string[] }
export interface ArrayNode { kind: 'array'; element: SchemaNode }
export interface ObjectNode { kind: 'object'; name: string; fields: Field[] }
export interface UnionNode { kind: 'union'; options: SchemaNode[] }
export interface UnknownNode { kind: 'unknown' }

export type SchemaNode = PrimitiveNode | NullNode | EnumNode | ArrayNode | ObjectNode | UnionNode | UnknownNode

export interface Field { key: string; value: SchemaNode; optional: boolean }

export interface JsonToTsOptions {
  rootName: string
  style: 'interface' | 'type'
  detectEnums: boolean
  detectFormats: boolean
  emitComments: boolean
}

export const DEFAULT_OPTIONS: JsonToTsOptions = {
  rootName: 'Root',
  style: 'interface',
  detectEnums: true,
  detectFormats: true,
  emitComments: true,
}
```

### `src/utils/color-utils.ts` (exported types)

```typescript
export interface RgbColor { r: number; g: number; b: number }
export interface HslColor { h: number; s: number; l: number }
export interface Color {
  hex: string         // "#rrggbb" lowercase
  r: number; g: number; b: number   // 0–255
  h: number           // 0–360 (degrees)
  s: number           // 0–100 (percent)
  l: number           // 0–100 (percent)
}
export type CopyFormat = 'hex' | 'rgb' | 'hsl'
```

### `src/utils/text-diff.ts` (exported types)

```typescript
export type CharType = 'equal' | 'added' | 'removed'
export type LineType = 'equal' | 'added' | 'removed' | 'modified'
export interface CharDiff { type: CharType; text: string }
export interface DiffLine { type: LineType; content?: string; chars?: CharDiff[] }
export interface DiffStats { added: number; removed: number; modified: number; equal: number }
```

---

## 13. Build & Deployment

### Development

```bash
npm run dev      # Start Vite dev server with HMR
```

### Production Build

```bash
npm run build    # Runs vue-tsc type-check then vite build
```

The `vue-tsc` step runs before `vite build` — if type checking fails, the build does not proceed.

### Preview Production Build

```bash
npm run preview  # Serves the dist/ folder locally
```

### Testing

```bash
npm test         # Run vitest once (CI mode)
npm run test:watch    # Run vitest in watch mode
npm run coverage      # Run vitest with v8 coverage report
```

Tests use **Vitest 4** with **happy-dom** as the DOM environment and **@vue/test-utils** for mounting components. The coverage provider is `@vitest/coverage-v8`.

### Deployment

```bash
npm run deploy   # Build then publish dist/ to gh-pages branch
```

The project deploys to GitHub Pages via the `gh-pages` package. The output directory is `dist/`.

---

*Last updated: Technical reference for lit-code v1.0*
