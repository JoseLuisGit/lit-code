# URL Encoder/Decoder — Design Spec

**Date:** 2026-08-03
**Status:** Approved design, pending implementation plan

## Context

`lit-code` is a collection of client-side developer tools (JSON Viewer, Text Compare, Base64, Image Editor, Color Palette, Regex Tester, JWT Decoder, JSON → TypeScript). All tools are 100% browser-side, zero external runtime dependencies, and follow a consistent `View → composable → pure utils` architecture with a colocated test suite under `test/`.

This spec adds a **URL Encoder/Decoder** tool: encode/decode text with URL percent-encoding, live as the user types, with a reference table of special characters.

## Goals

- Percent-encode / decode text live (no button), using the browser-native `encodeURIComponent`/`encodeURI` and `decodeURIComponent`/`decodeURI`.
- Let the user pick the encoding **method** — `encodeURIComponent` (encodes everything, for query values) vs `encodeURI` (preserves reserved URL characters like `/`, `:`, `?`, for whole URLs).
- Show a static reference table mapping common special characters to their encoded form under each method, so the tool is also useful as a lookup.
- Follow the repo's `View → composable → pure utils` pattern. No new dependencies.

## Non-goals (v1)

- Full URL parser (scheme/host/path/query breakdown) — deferred; would be a separate extension.
- File encode/decode (Base64 tool already covers file handling).
- Custom charset selection — only the two native methods.

## Architecture

Follows the repo's `View → composable → pure utils` pattern:

```
src/
├── utils/
│   └── url-encoder.ts          # encodeUrl/decodeUrl + special-character table
├── composables/
│   └── use-url-encoder.ts      # reactive live state
└── views/
    └── UrlEncoderView.vue      # tool UI
```

Integration changes (mirroring how Base64 / JWT Decoder were wired in):
- `src/tools/registry.ts` — new entry `url-encoder`, `status: 'active'`, tags `['url', 'encoding', 'text']`.
- `src/router/index.ts` — route `/url-encoder` → `UrlEncoderView.vue`.

### Data flow

```
mode (encode|decode) ─┐
method (component|uri)─┤─▶ outputText (computed, live) ─▶ output panel + copy
inputText ───────────┘
```

`outputText` is a `computed` deriving from the three refs — every keystroke or toggle recomputes it, same reactive pattern as Regex Tester / JWT Decoder.

## Pure utils — `src/utils/url-encoder.ts`

```ts
type UrlMethod = 'component' | 'uri'
```

- `encodeUrl(text, method)`: `component` → `encodeURIComponent(text)`; `uri` → `encodeURI(text)`.
- `decodeUrl(text, method)`: `component` → `decodeURIComponent(text)`; `uri` → `decodeURI(text)`.
- `URL_SPECIAL_CHARACTERS`: a static array `{ char, name, component, uri }[]` covering ~20 characters (space, `!`, `"`, `#`, `$`, `%`, `&`, `'`, `(`, `)`, `*`, `+`, `,`, `/`, `:`, `;`, `=`, `?`, `@`, `[`, `]`). `component`/`uri` hold the precomputed encoded forms (e.g. space → `%20` in both; `/` → `%2F` in component but `/` unchanged in uri).

## Composable — `src/composables/use-url-encoder.ts`

State and API:

```ts
mode: Ref<'encode' | 'decode'>       // default 'encode'
method: Ref<UrlMethod>               // default 'component'
inputText: Ref<string>               // default ''
outputText: ComputedRef<string>      // live derivation
error: Ref<string | null>            // set when decoding invalid percent sequences
hasOutput: ComputedRef<boolean>
hasCopied: Ref<boolean>
copyOutput(): Promise<void>          // clipboard + 2s reset (existing pattern)
clearAll(): void
```

Behavior:
- `outputText` computed runs `encodeUrl`/`decodeUrl`; decode failures (`decodeURIComponent` throws `URIError` on malformed `%`) are caught and stored in `error` while `outputText` falls back to `''`.
- `watch([mode, method])` calls `clearAll()` so switching modes/methods resets input, output, and error (same auto-clear convention as Base64).
- Empty/whitespace input → empty output, no error.

## UI — `UrlEncoderView.vue`

Single-page layout using the standard shell (`ToolHeader`, `useTheme`, local `computed` Tailwind class helpers, `isDarkTheme`):

```
┌ ToolHeader "URL Encoder/Decoder" ───────────────────────┐
│  [Encode | Decode]   method: (encodeURIComponent | encodeURI) │
├────────────────────────────────┬────────────────────────┤
│  Input (textarea)              │  Output (readonly) [Copy]│
├────────────────────────────────┴────────────────────────┤
│  Special character reference table (char | component | uri) │
└─────────────────────────────────────────────────────────┘
```

- **Mode tabs** — Encode / Decode, identical styling to Base64View's mode tabs.
- **Method selector** — two-option toggle with a short helper text explaining the difference (encodeURIComponent for query values; encodeURI for whole URLs).
- **Panels** — input textarea (editable, `v-model`), output textarea (readonly, live). Copy button with `hasCopied` feedback. Clear action.
- **Reference table** — rendered from `URL_SPECIAL_CHARACTERS`, three columns (character, `encodeURIComponent` result, `encodeURI` result), monospace, theme-aware. Static — no interaction needed in v1.
- Decode error, when present, shows as an inline message above the output panel (same red-banner styling as Base64View's error).

## Testing

Colocated specs under `test/`, matching the existing suite's discipline (Vitest, explicit imports, no mocks for pure utils):

- **`test/utils/url-encoder.spec.ts`** — ASCII round-trip; UTF-8 (accents/emojis) round-trip; expected known outputs (`'hello world'` → `'hello%20world'` with component); method difference (`/` preserved in `uri`, `%2F` in `component`); decode throws on malformed percent (`%zz`) for both methods; table consistency (each entry's `component`/`uri` equals `encodeUrl(char, method)`).
- **`test/composables/use-url-encoder.spec.ts`** — live output updates when `inputText`/`mode`/`method` change; switching mode/method clears state via watch; invalid decode → error set + empty output; `hasOutput`; `copyOutput` (clipboard stub + fake timer 2s); `clearAll`.
- **Router** — `test/router/index.spec.ts` keeps a hardcoded list of tool paths; add `'url-encoder'` so the route resolution assertion covers the new tool.

## Verification

- `npm test` — all specs green, including the new utils/composable specs.
- `npm run build` — `vue-tsc -b` type-checks and the production build succeeds.
- Manual end-to-end: navigate to `/url-encoder`, type text with accents and special chars, toggle each method, confirm live output, reference table, copy, and decode-error handling work across light/dark themes.
