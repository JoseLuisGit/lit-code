# lit-code

A collection of developer tools built with Vue 3, TypeScript, and Tailwind CSS. Features an interactive home screen for selecting tools, with 5 theme variants and smooth view transitions.

## Tools

### UUID Generator
- Generate UUID v4 individually or in batches of 1–1,000 using the browser's Web Crypto API
- Copy individual identifiers or the entire list, one UUID per line
- Local generation, with no history or persistence between sessions

### JSON Viewer
- Real-time JSON validation with error messages
- Expandable/collapsible tree view with color-coded types
- Automatic JSON formatting and compaction
- Syntax highlighting in the editor

### Text Compare
- Side-by-side text comparison with line-level diff (LCS algorithm)
- Character-level highlighting within modified lines
- Diff navigation (prev/next) with synchronized scroll between panels
- Stats bar: added / removed / modified / equal line counts

### Base64
- Encode text or files to Base64
- LF / CRLF line ending control for text encoding
- Decode Base64 text or files (max 50 MB)
- Copy output or download as `.txt`

### URL Encoder/Decoder
- Live percent-encoding/decoding as you type, with `encodeURIComponent` / `encodeURI` method toggle
- Method helper text explaining when to use query-value encoding vs whole-URL encoding
- Special character reference table with both encodings per character
- Copy output with feedback; decode errors surfaced inline

### Color Palette
- Live color picker with synced HEX / RGB / HSL inputs
- Six palette generators: Shades, Tints, Complementary, Analogous, Triadic, Split Complementary
- Click any swatch to copy in HEX / RGB / HSL format
- "Copy as CSS vars" per palette row

### Regex Tester
- Live match highlighting over the test string as you type
- Flag toggles (`g`, `i`, `m`, `s`, `u`, `y`) with descriptions
- Match list with numbered positions and capture groups (named groups supported)
- Replace mode with `$1`, `$&`, `$<name>` substitution preview
- Ready-to-copy code snippets in TypeScript, JavaScript, PHP and Java with per-language escaping and flag mapping
- Built-in example library (email, URL, ISO date, IPv4, hex color, phone, password, and more)

### JWT Decoder
- Decode header and payload on the fly as you paste a token
- Colored JSON view (reuses the JSON syntax highlighter)
- Live expiry status: Valid / Expired / Not yet valid / Unknown, with countdown updated every second
- Registered claims panel: `exp`, `iat`, `nbf` (timestamp + absolute date + relative), `iss`, `sub`, `aud`, `jti`
- UTF-8 safe payload decoding (handles accented and non-Latin characters)
- Built-in example tokens (valid, expired, not-yet, no-expiry, UTF-8)
- Note: the signature is **not verified** — this tool decodes tokens for inspection only

### Cron Explainer
- Parses a standard 5-field cron expression live, plus `@yearly`/`@annually`/`@monthly`/`@weekly`/`@daily`/`@midnight`/`@hourly` macros
- Plain-English summary with a per-field breakdown table; every invalid field is reported at once
- Next 10 run times in local time or UTC (Local | UTC toggle), with a relative hint on the first run
- Handles the Vixie day-of-month/day-of-week OR rule with an explanatory note, and DST-aware local schedules (skipped times do not run)
- Copy the description to the clipboard with confirmation; built-in example expressions

### Timestamp Converter
- Live "Now" panel with a clock ticking every second and copyable epoch seconds / milliseconds
- Bidirectional conversion in one input: paste an epoch (s or ms) or a date string (`2026-12-08 14:30` or ISO 8601)
- Automatic unit detection by magnitude (≥ 1e12 → milliseconds), with an Auto / Seconds / Milliseconds toggle to override
- Output rows — local time, UTC, ISO 8601, Unix seconds/milliseconds, and a relative string that refreshes live (`in 3 hours`, `2 days ago`) — each one click-to-copy

#### How to use
1. Type a pattern in the `/.../` bar — matching runs live.
2. Toggle flags by clicking their buttons (hover for a description).
3. Paste a test string — matches highlight in place and list on the right.
4. Switch to **Replace** to preview substitutions.
5. Open the **Code** tab to copy a snippet in your language.

#### Flag mapping across languages
| JS | PHP (PCRE) | Java (`Pattern`) |
|----|------------|------------------|
| `i` | `i` | `CASE_INSENSITIVE` |
| `m` | `m` | `MULTILINE` |
| `s` | `s` | `DOTALL` |
| `u` | `u` | `UNICODE_CHARACTER_CLASS` |
| `g` | `preg_match_all` / `preg_replace` | loop with `Matcher.find()` |
| `y` | not supported | not supported |

## Commands

```bash
npm install      # Install dependencies
npm run dev      # Start development server
npm run build    # TypeScript check + production build
npm run preview  # Preview production build
```

## Architecture

```
App.vue                            # Thin shell — gradient bg + <Transition> routing
├── views/HomeView.vue             # Landing screen with tool card grid
├── views/JsonViewerView.vue       # JSON Viewer tool
│       └── DiffOutputPanel.vue   # One diff panel side (left/right)
├── views/TextCompareView.vue      # Text Compare tool
├── views/Base64View.vue           # Base64 Encoder / Decoder tool
├── views/UrlEncoderView.vue      # URL Encoder/Decoder tool
├── views/ColorPaletteView.vue     # Color Palette tool
├── views/JwtDecoderView.vue       # JWT Decoder tool
├── views/RegexTesterView.vue      # Regex Tester tool
├── views/TimestampView.vue        # Timestamp Converter tool
├── views/CronView.vue             # Cron Explainer tool
└── views/UuidGeneratorView.vue    # UUID Generator tool

tools/registry.ts                  # Central tool registry (id, name, status, tags)
types/regex.ts                     # Regex Tester type definitions
types/jwt.ts                       # JWT Decoder type definitions
types/timestamp.ts                 # Timestamp Converter type definitions
types/cron.ts                      # Cron Explainer type definitions
utils/text-diff.ts                 # Pure LCS diff algorithm (no Vue, no DOM)
utils/base64.ts                    # Pure Base64 encode/decode utilities
utils/color-utils.ts               # Pure color math: HEX↔RGB↔HSL + palette generators
utils/regex-engine.ts              # Pure regex compile/match/replace/highlight logic
utils/regex-snippets.ts            # TS/JS/PHP/Java code snippet generators
utils/regex-examples.ts            # Built-in regex example library
utils/jwt.ts                       # Pure JWT base64url decode + claim analysis
utils/jwt-examples.ts              # Built-in JWT example tokens
utils/timestamp.ts                 # Pure epoch parsing, unit detection and date formatting
utils/cron.ts                      # Pure cron parser, next-run scheduler and English describer
utils/cron-examples.ts             # Built-in cron example expressions
utils/uuid.ts                      # UUID quantity validation and batch generation
composables/use-text-diff.ts       # Reactive diff state and navigation
composables/use-base64.ts          # Reactive Base64 encode/decode state
composables/use-color-palette.ts   # Reactive color picker and palette state
composables/use-regex-tester.ts    # Reactive regex testing state
composables/use-jwt.ts             # Reactive JWT decode state with live clock
composables/use-timestamp.ts       # Reactive timestamp conversion state with live relative output
composables/use-cron.ts            # Reactive cron parsing, run preview and copy lifecycle
composables/use-uuid-generator.ts  # UUID generation, clipboard and confirmation lifecycle
composables/use-theme.ts           # 5-theme system with localStorage persistence
components/ToolHeader.vue          # Reusable header with back button + ThemeSelector
```

## Tech Stack

- **Vue 3** — Composition API with `<script setup>`
- **TypeScript** — strict mode
- **Vite** — build tool
- **Tailwind CSS** — utility-first styling
