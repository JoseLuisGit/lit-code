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
  <div class="task-page w-full max-w-7xl mx-auto flex flex-col">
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
            :aria-pressed="mode === 'encode'"
            :class="mode === 'encode' ? tabActiveClass : tabInactiveClass"
            @click="mode = 'encode'"
          >Encode</button>
          <button
            class="px-5 py-1.5 rounded-lg text-sm font-semibold transition-all duration-200"
            :aria-pressed="mode === 'decode'"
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
              :aria-pressed="method === 'component'"
              :class="method === 'component' ? toggleActiveClass : toggleInactiveClass"
              @click="method = 'component'"
            >encodeURIComponent</button>
            <button
              class="px-3 py-1 rounded-md text-xs font-mono font-medium transition-all duration-200"
              :aria-pressed="method === 'uri'"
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
      <div class="flex-1 grid grid-cols-1 md:grid-cols-2 gap-4 overflow-hidden">
        <div
          class="rounded-2xl p-4 md:p-5 flex flex-col gap-3 overflow-hidden transition-all duration-300"
          :class="cardClass"
        >
          <span
            class="text-xs font-semibold uppercase tracking-wide flex-shrink-0 transition-colors duration-300"
            :class="currentTheme.colors.textMuted"
          >Input</span>
          <textarea
            aria-label="Input text"
            v-model="inputText"
            :aria-invalid="!!error"
            :aria-describedby="error ? 'input-error' : undefined"
            :placeholder="mode === 'encode' ? 'Paste text to encode...' : 'Paste percent-encoded text to decode...'"
            class="flex-1 resize-none"
            :class="textareaClass"
          />
          <p
            v-if="error" id="input-error" role="alert"
            class="text-xs px-3 py-2 rounded-lg flex-shrink-0 transition-colors duration-300"
            :class="isDarkTheme ? 'bg-red-900/40 text-red-300' : 'bg-red-50 text-red-700 border border-red-200'"
          >{{ error }}</p>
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
            aria-label="Output"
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
      <details
        class="rounded-2xl p-4 md:p-5 flex-shrink-0 transition-all duration-300"
        :class="cardClass"
      >
        <summary class="cursor-pointer py-2">
          <span
            class="text-xs font-semibold uppercase tracking-wide transition-colors duration-300"
            :class="currentTheme.colors.textMuted"
          >Special characters</span>
          <span
            class="text-[11px] transition-colors duration-300"
            :class="currentTheme.colors.textMuted"
          >{{ URL_SPECIAL_CHARACTERS.length }} characters</span>
        </summary>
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
      </details>
    </div>
  </div>
</template>
