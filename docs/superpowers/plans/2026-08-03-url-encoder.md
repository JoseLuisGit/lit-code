# URL Encoder/Decoder Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a live URL Encoder/Decoder tool (percent-encoding with `encodeURIComponent`/`encodeURI` method toggle and a special-character reference table) to the lit-code developer tools app.

**Architecture:** Follows the repo's `View → composable → pure utils` pattern. `utils/url-encoder.ts` holds pure encode/decode functions plus a static character table; `composables/use-url-encoder.ts` exposes live reactive state (`outputText` is a `computed` deriving from `mode`/`method`/`inputText`); `views/UrlEncoderView.vue` renders the UI. Integration touches `registry.ts`, `router/index.ts`, the router spec, and the README.

**Tech Stack:** Vue 3 (Composition API, `<script setup>`), TypeScript (strict), Tailwind CSS, Vitest.

## Global Constraints

- No new runtime dependencies (browser-native `encodeURIComponent`/`encodeURI`/`decodeURIComponent`/`decodeURI` only).
- Vue Composition API with `<script setup>` exclusively.
- Pure functions go in `src/utils/` with `function` keyword named exports; no Vue imports in utils.
- Composables return a typed object of `refs`/`computed`/methods.
- Named exports for all functions; descriptive boolean names (`hasOutput`).
- Documentation and commit messages in English.
- Tests colocated under `test/` using Vitest; no mocks for pure utils.

---

### Task 1: Pure utils — `src/utils/url-encoder.ts`

**Files:**
- Create: `src/utils/url-encoder.ts`
- Test: `test/utils/url-encoder.spec.ts`

**Interfaces:**
- Produces:
  - `type UrlMethod = 'component' | 'uri'`
  - `interface SpecialCharacter { char: string; name: string; component: string; uri: string }`
  - `function encodeUrl(text: string, method: UrlMethod): string`
  - `function decodeUrl(text: string, method: UrlMethod): string`
  - `const URL_SPECIAL_CHARACTERS: SpecialCharacter[]`

- [ ] **Step 1: Write the failing test**

Create `test/utils/url-encoder.spec.ts`:

```ts
import { describe, it, expect } from 'vitest'
import {
  encodeUrl,
  decodeUrl,
  URL_SPECIAL_CHARACTERS,
  type UrlMethod,
} from '../../src/utils/url-encoder'

const METHODS: UrlMethod[] = ['component', 'uri']

describe('encodeUrl', () => {
  it('encodes spaces as %20 with component', () => {
    expect(encodeUrl('hello world', 'component')).toBe('hello%20world')
  })

  it('preserves reserved URL characters with uri method', () => {
    expect(encodeUrl('https://a.com/p?q=1&x=2', 'uri')).toBe('https://a.com/p?q=1&x=2')
  })

  it('encodes reserved characters with component method', () => {
    expect(encodeUrl('a/b?c=1&d=2', 'component')).toBe('a%2Fb%3Fc%3D1%26d%3D2')
  })
})

describe('decodeUrl', () => {
  it('decodes percent-encoded text', () => {
    expect(decodeUrl('hello%20world', 'component')).toBe('hello world')
  })

  it('round-trips UTF-8 (accents and emoji) for both methods', () => {
    const text = '🎉 mañana — café'
    for (const method of METHODS) {
      expect(decodeUrl(encodeUrl(text, method), method)).toBe(text)
    }
  })

  it('throws on malformed percent sequences for both methods', () => {
    for (const method of METHODS) {
      expect(() => decodeUrl('%zz', method)).toThrow()
    }
  })
})

describe('URL_SPECIAL_CHARACTERS', () => {
  it('covers the expected special characters', () => {
    const chars = URL_SPECIAL_CHARACTERS.map(entry => entry.char)
    expect(chars).toContain(' ')
    expect(chars).toContain('&')
    expect(chars).toContain('/')
    expect(chars).toContain('@')
  })

  it('stores the encoded form matching encodeUrl for each method', () => {
    for (const entry of URL_SPECIAL_CHARACTERS) {
      expect(entry.component).toBe(encodeUrl(entry.char, 'component'))
      expect(entry.uri).toBe(encodeUrl(entry.char, 'uri'))
    }
  })

  it('shows the method difference for reserved characters', () => {
    const slash = URL_SPECIAL_CHARACTERS.find(entry => entry.char === '/')
    expect(slash?.component).toBe('%2F')
    expect(slash?.uri).toBe('/')
  })

  it('gives every entry a non-empty name', () => {
    for (const entry of URL_SPECIAL_CHARACTERS) {
      expect(entry.name.length, entry.char).toBeGreaterThan(0)
    }
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run test/utils/url-encoder.spec.ts`
Expected: FAIL with module resolution error (`Cannot find module '../../src/utils/url-encoder'`).

- [ ] **Step 3: Write minimal implementation**

Create `src/utils/url-encoder.ts`:

```ts
export type UrlMethod = 'component' | 'uri'

export interface SpecialCharacter {
  char: string
  name: string
  component: string
  uri: string
}

export function encodeUrl(text: string, method: UrlMethod): string {
  return method === 'component' ? encodeURIComponent(text) : encodeURI(text)
}

export function decodeUrl(text: string, method: UrlMethod): string {
  return method === 'component' ? decodeURIComponent(text) : decodeURI(text)
}

const CHARACTER_NAMES: [string, string][] = [
  [' ', 'space'],
  ['!', 'exclamation mark'],
  ['"', 'double quote'],
  ['#', 'hash'],
  ['$', 'dollar sign'],
  ['%', 'percent sign'],
  ['&', 'ampersand'],
  ["'", 'single quote'],
  ['(', 'left parenthesis'],
  [')', 'right parenthesis'],
  ['*', 'asterisk'],
  ['+', 'plus sign'],
  [',', 'comma'],
  ['/', 'slash'],
  [':', 'colon'],
  [';', 'semicolon'],
  ['=', 'equals sign'],
  ['?', 'question mark'],
  ['@', 'at sign'],
  ['[', 'left bracket'],
  [']', 'right bracket'],
]

export const URL_SPECIAL_CHARACTERS: SpecialCharacter[] = CHARACTER_NAMES.map(
  ([char, name]) => ({
    char,
    name,
    component: encodeUrl(char, 'component'),
    uri: encodeUrl(char, 'uri'),
  }),
)
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run test/utils/url-encoder.spec.ts`
Expected: PASS (7 tests).

- [ ] **Step 5: Commit**

```bash
git add src/utils/url-encoder.ts test/utils/url-encoder.spec.ts
git commit -m "feat: add URL percent-encoding utils and special character table"
```

---

### Task 2: Composable — `src/composables/use-url-encoder.ts`

**Files:**
- Create: `src/composables/use-url-encoder.ts`
- Test: `test/composables/use-url-encoder.spec.ts`

**Interfaces:**
- Consumes: `encodeUrl`, `decodeUrl`, `type UrlMethod` from `../utils/url-encoder` (Task 1).
- Produces:
  - `type UrlMode = 'encode' | 'decode'`
  - `function useUrlEncoder(): { mode: Ref<UrlMode>; method: Ref<UrlMethod>; inputText: Ref<string>; outputText: ComputedRef<string>; error: ComputedRef<string | null>; hasOutput: ComputedRef<boolean>; hasCopied: Ref<boolean>; copyOutput: () => Promise<void>; clearAll: () => void }`

- [ ] **Step 1: Write the failing test**

Create `test/composables/use-url-encoder.spec.ts`:

```ts
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { nextTick } from 'vue'
import { useUrlEncoder } from '../../src/composables/use-url-encoder'

function stubClipboard() {
  const writeText = vi.fn().mockResolvedValue(undefined)
  Object.defineProperty(navigator, 'clipboard', {
    value: { writeText },
    configurable: true,
  })
  return writeText
}

describe('useUrlEncoder — live output', () => {
  it('starts empty with no error', () => {
    const url = useUrlEncoder()
    expect(url.outputText.value).toBe('')
    expect(url.error.value).toBeNull()
    expect(url.hasOutput.value).toBe(false)
  })

  it('encodes as the user types', () => {
    const url = useUrlEncoder()
    url.inputText.value = 'hello world'
    expect(url.outputText.value).toBe('hello%20world')
  })

  it('uses the uri method when selected', () => {
    const url = useUrlEncoder()
    url.method.value = 'uri'
    url.inputText.value = 'https://a.com/p?q=1'
    expect(url.outputText.value).toBe('https://a.com/p?q=1')
  })

  it('decodes in decode mode', async () => {
    const url = useUrlEncoder()
    url.mode.value = 'decode'
    await nextTick() // mode watch clears state
    url.inputText.value = 'hello%20world'
    expect(url.outputText.value).toBe('hello world')
  })

  it('sets an error and empty output for malformed percent sequences', async () => {
    const url = useUrlEncoder()
    url.mode.value = 'decode'
    await nextTick()
    url.inputText.value = '%zz'
    expect(url.outputText.value).toBe('')
    expect(url.error.value).toContain('Invalid percent-encoding')
  })

  it('treats blank input as empty output without error', () => {
    const url = useUrlEncoder()
    url.inputText.value = '   '
    expect(url.outputText.value).toBe('')
    expect(url.error.value).toBeNull()
  })
})

describe('useUrlEncoder — state transitions', () => {
  it('switching mode clears state via watch', async () => {
    const url = useUrlEncoder()
    url.inputText.value = 'hello'
    expect(url.outputText.value).not.toBe('')

    url.mode.value = 'decode'
    await nextTick()
    expect(url.inputText.value).toBe('')
    expect(url.outputText.value).toBe('')
    expect(url.hasCopied.value).toBe(false)
  })

  it('switching method clears state via watch', async () => {
    const url = useUrlEncoder()
    url.inputText.value = 'hello'
    expect(url.outputText.value).not.toBe('')

    url.method.value = 'uri'
    await nextTick()
    expect(url.inputText.value).toBe('')
    expect(url.outputText.value).toBe('')
  })

  it('clearAll resets input and output', () => {
    const url = useUrlEncoder()
    url.inputText.value = 'hello'
    expect(url.hasOutput.value).toBe(true)

    url.clearAll()
    expect(url.inputText.value).toBe('')
    expect(url.outputText.value).toBe('')
    expect(url.hasOutput.value).toBe(false)
  })
})

describe('useUrlEncoder — copy', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('copyOutput writes to the clipboard and resets hasCopied after 2s', async () => {
    const writeText = stubClipboard()
    const url = useUrlEncoder()
    url.inputText.value = 'hello world'
    await url.copyOutput()
    expect(writeText).toHaveBeenCalledWith('hello%20world')
    expect(url.hasCopied.value).toBe(true)
    vi.advanceTimersByTime(2000)
    expect(url.hasCopied.value).toBe(false)
  })

  it('copyOutput is a no-op without output', async () => {
    const writeText = stubClipboard()
    const url = useUrlEncoder()
    await url.copyOutput()
    expect(writeText).not.toHaveBeenCalled()
  })
})
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run test/composables/use-url-encoder.spec.ts`
Expected: FAIL with module resolution error (`Cannot find module '../../src/composables/use-url-encoder'`).

- [ ] **Step 3: Write minimal implementation**

Create `src/composables/use-url-encoder.ts`:

```ts
import { ref, computed, watch } from 'vue'
import { encodeUrl, decodeUrl } from '../utils/url-encoder'
import type { UrlMethod } from '../utils/url-encoder'

export type { UrlMethod }
export type UrlMode = 'encode' | 'decode'

const DECODE_ERROR = 'Invalid percent-encoding — check the input and try again.'

export function useUrlEncoder() {
  const mode = ref<UrlMode>('encode')
  const method = ref<UrlMethod>('component')
  const inputText = ref('')
  const hasCopied = ref(false)

  const result = computed(() => {
    if (!inputText.value.trim()) return { output: '', error: null as string | null }
    try {
      const output =
        mode.value === 'encode'
          ? encodeUrl(inputText.value, method.value)
          : decodeUrl(inputText.value, method.value)
      return { output, error: null }
    } catch {
      return { output: '', error: DECODE_ERROR }
    }
  })

  const outputText = computed(() => result.value.output)
  const error = computed(() => result.value.error)
  const hasOutput = computed(() => outputText.value.length > 0)

  async function copyOutput(): Promise<void> {
    if (!hasOutput.value) return
    await navigator.clipboard.writeText(outputText.value)
    hasCopied.value = true
    setTimeout(() => { hasCopied.value = false }, 2000)
  }

  function clearAll(): void {
    inputText.value = ''
    hasCopied.value = false
  }

  watch([mode, method], clearAll)

  return {
    mode,
    method,
    inputText,
    outputText,
    error,
    hasOutput,
    hasCopied,
    copyOutput,
    clearAll,
  }
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run test/composables/use-url-encoder.spec.ts`
Expected: PASS (11 tests).

- [ ] **Step 5: Commit**

```bash
git add src/composables/use-url-encoder.ts test/composables/use-url-encoder.spec.ts
git commit -m "feat: add use-url-encoder composable with live encode/decode state"
```

---

### Task 3: Tool view — `src/views/UrlEncoderView.vue`

**Files:**
- Create: `src/views/UrlEncoderView.vue`

**Interfaces:**
- Consumes: `useUrlEncoder()` from `../composables/use-url-encoder` (Task 2); `URL_SPECIAL_CHARACTERS` from `../utils/url-encoder` (Task 1); `ToolHeader` component; `useTheme` composable.
- Produces: default-exported SFC used by the router in Task 4.

- [ ] **Step 1: Create the view component**

Create `src/views/UrlEncoderView.vue`:

```vue
<script setup lang="ts">
import { computed } from 'vue'
import ToolHeader from '../components/ToolHeader.vue'
import { useTheme } from '../composables/use-theme'
import { useUrlEncoder } from '../composables/use-url-encoder'
import { URL_SPECIAL_CHARACTERS } from '../utils/url-encoder'

const { currentTheme } = useTheme()
const isDarkTheme = computed(() =>
  currentTheme.value.name === 'dark' || currentTheme.value.name === 'midnight'
)

const {
  mode,
  method,
  inputText,
  outputText,
  error,
  hasOutput,
  hasCopied,
  copyOutput,
  clearAll,
} = useUrlEncoder()

const cardClass = computed(() => [
  currentTheme.value.colors.bgCard,
  currentTheme.value.colors.shadow,
  isDarkTheme.value ? 'ring-1 ring-white/10' : 'border border-white/50',
])

const tabActiveClass = computed(() =>
  isDarkTheme.value
    ? 'bg-white/15 text-white'
    : 'bg-white text-gray-900 shadow-sm'
)

const tabInactiveClass = computed(() =>
  isDarkTheme.value
    ? 'text-gray-400 hover:text-gray-200'
    : 'text-gray-500 hover:text-gray-800'
)

const toggleActiveClass = computed(() =>
  isDarkTheme.value
    ? 'bg-white/15 text-white'
    : 'bg-primary-600 text-white'
)

const toggleInactiveClass = computed(() =>
  isDarkTheme.value
    ? 'text-gray-400 hover:text-gray-200 hover:bg-white/10'
    : 'text-gray-500 hover:text-gray-700 hover:bg-black/5'
)

const ghostBtn = computed(() =>
  isDarkTheme.value
    ? 'text-gray-400 hover:text-gray-200 hover:bg-white/10'
    : 'text-gray-500 hover:text-gray-700 hover:bg-black/5'
)

const textareaClass = computed(() => [
  'w-full font-mono text-sm outline-none transition-all duration-200 focus:ring-2 focus:ring-primary-500/50 rounded-xl p-3',
  currentTheme.value.colors.bgCard,
  currentTheme.value.colors.textPrimary,
  isDarkTheme.value
    ? 'ring-1 ring-white/10 placeholder:text-gray-600'
    : 'border border-white/50 placeholder:text-gray-300',
])
</script>

<template>
  <div class="h-[calc(100vh-2rem)] md:h-[calc(100vh-3rem)] lg:h-[calc(100vh-4rem)] max-w-[1800px] mx-auto flex flex-col">
    <ToolHeader
      tool-name="URL Encoder/Decoder"
      tool-description="Percent-encode and decode text with a live preview"
    />

    <div class="flex-1 flex flex-col gap-4 overflow-hidden">
      <!-- Mode + method controls -->
      <div class="flex flex-col items-center gap-3 flex-shrink-0">
        <div
          class="inline-flex rounded-xl p-1 gap-1 transition-colors duration-300"
          :class="isDarkTheme ? 'bg-white/10' : 'bg-black/5'"
        >
          <button
            class="px-5 py-1.5 rounded-lg text-sm font-semibold transition-all duration-200"
            :class="mode === 'encode' ? tabActiveClass : tabInactiveClass"
            @click="mode = 'encode'"
          >Encode</button>
          <button
            class="px-5 py-1.5 rounded-lg text-sm font-semibold transition-all duration-200"
            :class="mode === 'decode' ? tabActiveClass : tabInactiveClass"
            @click="mode = 'decode'"
          >Decode</button>
        </div>

        <div class="flex items-center gap-3">
          <div
            class="inline-flex rounded-lg p-0.5 gap-0.5 transition-colors duration-300"
            :class="isDarkTheme ? 'bg-white/10' : 'bg-black/5'"
          >
            <button
              class="px-3 py-1 rounded-md text-xs font-mono font-medium transition-all duration-200"
              :class="method === 'component' ? toggleActiveClass : toggleInactiveClass"
              @click="method = 'component'"
            >encodeURIComponent</button>
            <button
              class="px-3 py-1 rounded-md text-xs font-mono font-medium transition-all duration-200"
              :class="method === 'uri' ? toggleActiveClass : toggleInactiveClass"
              @click="method = 'uri'"
            >encodeURI</button>
          </div>
        </div>
        <p
          class="text-xs text-center max-w-xl transition-colors duration-300"
          :class="currentTheme.colors.textMuted"
        >
          <span class="font-mono">encodeURIComponent</span> encodes every special character — use it for
          query values. <span class="font-mono">encodeURI</span> preserves reserved URL characters
          (<span class="font-mono">/ : ? &amp; = +</span>) — use it for whole URLs.
        </p>
      </div>

      <!-- Input / Output panels -->
      <div class="flex-1 grid grid-cols-1 lg:grid-cols-2 gap-4 overflow-hidden">
        <div
          class="rounded-2xl p-4 md:p-5 flex flex-col gap-3 overflow-hidden transition-all duration-300"
          :class="cardClass"
        >
          <span
            class="text-xs font-semibold uppercase tracking-wide flex-shrink-0 transition-colors duration-300"
            :class="currentTheme.colors.textMuted"
          >Input</span>
          <textarea
            v-model="inputText"
            :placeholder="mode === 'encode' ? 'Paste text to encode...' : 'Paste percent-encoded text to decode...'"
            class="flex-1 resize-none"
            :class="textareaClass"
          />
          <div class="flex-shrink-0 flex justify-end">
            <span
              class="text-[11px] transition-colors duration-300"
              :class="currentTheme.colors.textMuted"
            >{{ inputText.length.toLocaleString() }} chars</span>
          </div>
        </div>

        <div
          class="rounded-2xl p-4 md:p-5 flex flex-col gap-3 overflow-hidden transition-all duration-300"
          :class="cardClass"
        >
          <div class="flex items-center justify-between flex-shrink-0">
            <span
              class="text-xs font-semibold uppercase tracking-wide transition-colors duration-300"
              :class="currentTheme.colors.textMuted"
            >Output</span>
            <div class="flex items-center gap-1">
              <button
                v-if="hasOutput"
                class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium transition-all duration-200"
                :class="ghostBtn"
                @click="copyOutput"
              >
                <svg v-if="!hasCopied" class="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
                    d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
                </svg>
                <svg v-else class="w-3.5 h-3.5 text-green-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7" />
                </svg>
                {{ hasCopied ? 'Copied!' : 'Copy' }}
              </button>
              <button
                v-if="hasOutput"
                class="px-2.5 py-1 rounded-lg text-xs font-medium transition-all duration-200"
                :class="ghostBtn"
                @click="clearAll"
              >Clear</button>
            </div>
          </div>

          <p
            v-if="error"
            class="text-xs px-3 py-2 rounded-lg flex-shrink-0 transition-colors duration-300"
            :class="isDarkTheme ? 'bg-red-900/40 text-red-300' : 'bg-red-50 text-red-700 border border-red-200'"
          >{{ error }}</p>

          <div
            v-if="!hasOutput && !error"
            class="flex-1 flex flex-col items-center justify-center gap-2 transition-colors duration-300"
            :class="currentTheme.colors.textMuted"
          >
            <svg class="w-10 h-10 opacity-30" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5"
                d="M10 13a5 5 0 007.54.54l3-3a5 5 0 00-7.07-7.07l-1.72 1.71M14 11a5 5 0 00-7.54-.54l-3 3a5 5 0 007.07 7.07l1.71-1.71" />
            </svg>
            <p class="text-xs">Result appears here as you type</p>
          </div>

          <textarea
            v-if="hasOutput"
            :value="outputText"
            readonly
            class="flex-1 resize-none"
            :class="textareaClass"
          />

          <div v-if="hasOutput" class="flex-shrink-0 flex justify-end">
            <span
              class="text-[11px] transition-colors duration-300"
              :class="currentTheme.colors.textMuted"
            >{{ outputText.length.toLocaleString() }} chars</span>
          </div>
        </div>
      </div>

      <!-- Reference table -->
      <div
        class="rounded-2xl p-4 md:p-5 flex-shrink-0 transition-all duration-300"
        :class="cardClass"
      >
        <div class="flex items-center justify-between mb-3">
          <span
            class="text-xs font-semibold uppercase tracking-wide transition-colors duration-300"
            :class="currentTheme.colors.textMuted"
          >Special characters</span>
          <span
            class="text-[11px] transition-colors duration-300"
            :class="currentTheme.colors.textMuted"
          >{{ URL_SPECIAL_CHARACTERS.length }} characters</span>
        </div>
        <div class="max-h-40 overflow-y-auto">
          <table class="w-full text-left text-xs">
            <thead>
              <tr class="transition-colors duration-300" :class="currentTheme.colors.textMuted">
                <th class="pb-1.5 pr-3 font-semibold">Character</th>
                <th class="pb-1.5 pr-3 font-semibold">Name</th>
                <th class="pb-1.5 pr-3 font-semibold font-mono">encodeURIComponent</th>
                <th class="pb-1.5 font-semibold font-mono">encodeURI</th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="entry in URL_SPECIAL_CHARACTERS"
                :key="entry.char"
                class="transition-colors duration-300"
                :class="currentTheme.colors.textPrimary"
              >
                <td class="py-1 pr-3">
                  <code
                    class="inline-flex items-center justify-center w-6 h-6 rounded-md text-sm font-mono transition-colors duration-300"
                    :class="isDarkTheme ? 'bg-white/10' : 'bg-black/5'"
                  >{{ entry.char === ' ' ? '␣' : entry.char }}</code>
                </td>
                <td class="py-1 pr-3" :class="currentTheme.colors.textSecondary">{{ entry.name }}</td>
                <td class="py-1 pr-3 font-mono">{{ entry.component }}</td>
                <td class="py-1 font-mono">{{ entry.uri }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  </div>
</template>
```

- [ ] **Step 2: Verify the view compiles**

Run: `npx vue-tsc -b --force`
Expected: PASS — no TypeScript errors in the new view.

- [ ] **Step 3: Commit**

```bash
git add src/views/UrlEncoderView.vue
git commit -m "feat: add URL Encoder/Decoder tool view"
```

---

### Task 4: Integration — registry, router, router spec, README

**Files:**
- Modify: `src/tools/registry.ts` (insert `url-encoder` entry after the `base64` entry, lines ~40)
- Modify: `src/router/index.ts` (insert route after the `base64` route, lines ~22)
- Modify: `test/router/index.spec.ts` (add `'url-encoder'` to `toolPaths`)
- Modify: `README.md` (add tool section under `## Tools` and an architecture bullet)

**Interfaces:**
- Consumes: `src/views/UrlEncoderView.vue` from Task 3.

- [ ] **Step 1: Add the registry entry**

In `src/tools/registry.ts`, after the `base64` entry (after line 40), insert:

```ts
  {
    id: 'url-encoder',
    name: 'URL Encoder/Decoder',
    description: 'Percent-encode and decode text with method selection and a special character reference table.',
    icon: 'M10 13a5 5 0 007.54.54l3-3a5 5 0 00-7.07-7.07l-1.72 1.71M14 11a5 5 0 00-7.54-.54l-3 3a5 5 0 007.07 7.07l1.71-1.71',
    iconViewBox: '0 0 24 24',
    status: 'active',
    tags: ['url', 'encoding', 'text'],
  },
```

- [ ] **Step 2: Add the route**

In `src/router/index.ts`, after the `base64` route (after line 22), insert:

```ts
  {
    path: '/url-encoder',
    name: 'url-encoder',
    component: () => import('../views/UrlEncoderView.vue'),
  },
```

- [ ] **Step 3: Extend the router spec**

In `test/router/index.spec.ts`, add `'url-encoder'` to the `toolPaths` array (after `'base64'`, line 13):

```ts
      'base64',
      'url-encoder',
```

- [ ] **Step 4: Run the integration tests**

Run: `npx vitest run`
Expected: PASS — includes the new utils/composable specs, the registry smoke test (`every active tool has a matching route`), and the extended router spec.

- [ ] **Step 5: Update the README**

In `README.md`, after the **Base64** section and before **Color Palette**, add:

```markdown
### URL Encoder/Decoder
- Live percent-encoding/decoding as you type, with `encodeURIComponent` / `encodeURI` method toggle
- Method helper text explaining when to use query-value encoding vs whole-URL encoding
- Special character reference table with both encodings per character
- Copy output with feedback; decode errors surfaced inline
```

In the README `Architecture` section, add a bullet under the views list:

```markdown
├── views/UrlEncoderView.vue      # URL Encoder/Decoder tool
```

- [ ] **Step 6: Run the full verification**

Run: `npm test`
Expected: PASS — full suite green.

Run: `npm run build`
Expected: PASS — `vue-tsc -b` type-check and Vite production build both succeed.

- [ ] **Step 7: Commit**

```bash
git add src/tools/registry.ts src/router/index.ts test/router/index.spec.ts README.md
git commit -m "feat: wire URL Encoder/Decoder tool into registry, router, and docs"
```

---

## Self-Review

**1. Spec coverage:**
- Goals (live encode/decode, method toggle, reference table) → Tasks 1–3. ✓
- Architecture (utils/composable/view) → Tasks 1, 2, 3. ✓
- Integration (registry, router, README) → Task 4. ✓
- Testing (utils, composable, router) → Tasks 1, 2, 4. ✓
- Verification (`npm test`, `npm run build`) → Task 4 Step 6. ✓
- Non-goals respected (no URL parser, no file handling, no custom charset). ✓

**2. Placeholder scan:** No TBD/TODO/vague steps; every code step contains full file contents or exact snippets. ✓

**3. Type consistency:**
- `UrlMethod = 'component' | 'uri'` defined in Task 1, consumed identically in Tasks 2–3. ✓
- `encodeUrl`/`decodeUrl(text, method)` signatures match across Tasks 1–2. ✓
- `URL_SPECIAL_CHARACTERS` fields (`char`, `name`, `component`, `uri`) match the table rendering in Task 3 and the tests in Task 1. ✓
- Composable return shape (`mode`, `method`, `inputText`, `outputText`, `error`, `hasOutput`, `hasCopied`, `copyOutput`, `clearAll`) matches Task 3 destructuring and Task 2 tests. ✓
