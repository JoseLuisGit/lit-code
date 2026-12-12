<script setup lang="ts">
import { computed } from 'vue'
import ToolHeader from '../components/ToolHeader.vue'
import { useTheme } from '../composables/use-theme'
import { useTimestamp } from '../composables/use-timestamp'
import type { UnitMode } from '../types/timestamp'

const { currentTheme } = useTheme()
const isDarkTheme = computed(() =>
  currentTheme.value.name === 'dark' || currentTheme.value.name === 'midnight'
)

const {
  input,
  unitMode,
  hasCopied,
  copiedLabel,
  clockDateTime,
  timeZoneName,
  epochSecondsNow,
  epochMillisecondsNow,
  converted,
  detectedKind,
  outputRows,
  isValid,
  error,
  hasInput,
  copyValue,
  useNow,
  clearAll,
} = useTimestamp()

const cardClass = computed(() => [
  currentTheme.value.colors.bgCard,
  currentTheme.value.colors.shadow,
  isDarkTheme.value ? 'ring-1 ring-white/10' : 'border border-white/50',
])

const inputClass = computed(() => [
  'w-full font-mono text-sm outline-none transition-all duration-200 focus:ring-2 focus:ring-primary-500/50 rounded-xl px-3 py-2.5',
  currentTheme.value.colors.bgCard,
  currentTheme.value.colors.textPrimary,
  isDarkTheme.value
    ? 'ring-1 ring-white/10 placeholder:text-gray-600'
    : 'border border-white/50 placeholder:text-gray-300',
])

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

const unitOptions: { value: UnitMode; label: string }[] = [
  { value: 'auto', label: 'Auto' },
  { value: 'seconds', label: 'Seconds' },
  { value: 'milliseconds', label: 'Milliseconds' },
]

const detectedLabel = computed<string>(() => {
  switch (detectedKind.value) {
    case 'epoch-seconds': return 'Detected Unix timestamp in seconds'
    case 'epoch-milliseconds': return 'Detected Unix timestamp in milliseconds'
    case 'date': return 'Detected date / time string'
    default: return ''
  }
})
</script>

<template>
  <div class="task-page w-full max-w-7xl mx-auto flex flex-col">
    <ToolHeader
      tool-name="Timestamp Converter"
      tool-description="Convert Unix timestamps to human-readable dates and back — local time, UTC, ISO 8601"
    />

    <div class="flex-1 overflow-y-auto pb-4">
      <div class="grid grid-cols-1 md:grid-cols-2 gap-4 items-start">

        <!-- Converter panel -->
        <div
          class="rounded-2xl p-4 md:p-5 flex flex-col gap-3 transition-all duration-300"
          :class="cardClass"
        >
          <div class="flex items-center justify-between gap-3">
            <span
              class="text-xs font-semibold uppercase tracking-wide transition-colors duration-300"
              :class="currentTheme.colors.textMuted"
            >Convert</span>

            <!-- Unit override toggle -->
            <div
              class="inline-flex rounded-lg p-0.5 gap-0.5 transition-colors duration-300 flex-shrink-0"
              :class="isDarkTheme ? 'bg-white/10' : 'bg-black/5'"
            >
              <button
                v-for="opt in unitOptions"
                :key="opt.value"
                class="px-2.5 py-1 rounded-md text-xs font-medium transition-all duration-200"
                :aria-pressed="unitMode === opt.value"
                :class="unitMode === opt.value ? toggleActiveClass : toggleInactiveClass"
                @click="unitMode = opt.value"
              >{{ opt.label }}</button>
            </div>
          </div>

          <input
            aria-label="Timestamp or date"
            v-model="input"
            :aria-invalid="!!error"
            :aria-describedby="error ? 'input-error' : undefined"
            type="text"
            spellcheck="false"
            autocomplete="off"
            placeholder='Try "1733630400", "1733630400000", or "2026-12-08 14:30"'
            :class="inputClass"
          />

          <div class="flex items-center justify-between gap-2 min-h-[1.25rem]">
            <p v-if="hasInput && !error" class="text-xs transition-colors duration-300" :class="currentTheme.colors.textMuted">
              {{ detectedLabel }}
            </p>
            <button
              v-if="hasInput"
              class="px-2.5 py-1 rounded-lg text-xs font-medium transition-all duration-200 flex-shrink-0"
              :class="ghostBtn"
              @click="clearAll"
            >Clear</button>
          </div>

          <p
            v-if="error" id="input-error" role="alert"
            class="text-xs px-3 py-2 rounded-lg transition-colors duration-300"
            :class="isDarkTheme ? 'bg-red-900/40 text-red-300' : 'bg-red-50 text-red-700 border border-red-200'"
          >{{ error }}</p>

          <div
            v-if="!hasInput && !error"
            class="flex flex-col items-center justify-center gap-2 py-8 transition-colors duration-300"
            :class="currentTheme.colors.textMuted"
          >
            <svg class="w-10 h-10 opacity-30" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5"
                d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <p class="text-xs">Enter a Unix timestamp or date to convert</p>
          </div>

          <!-- Output rows -->
          <div v-if="isValid && converted" class="flex flex-col gap-2">
            <button
              v-for="row in outputRows"
              :key="row.label"
              :aria-label="`Copy ${row.label}: ${row.value}`"
              @click="copyValue(row.value, row.label)"
              class="flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl transition-all duration-200 group text-left"
              :class="isDarkTheme ? 'bg-white/5 hover:bg-white/10' : 'bg-black/[0.03] hover:bg-black/[0.06]'"
            >
              <span class="flex flex-col items-start min-w-0">
                <span
                  class="text-[10px] font-semibold uppercase tracking-wide transition-colors duration-300"
                  :class="currentTheme.colors.textMuted"
                >{{ row.label }}</span>
                <span
                  class="font-mono text-sm tabular-nums break-all transition-colors duration-300"
                  :class="currentTheme.colors.textPrimary"
                >{{ row.value }}</span>
              </span>
              <svg
                v-if="!hasCopied || copiedLabel !== row.label"
                class="w-4 h-4 flex-shrink-0 opacity-80 group-hover:opacity-100 transition-opacity duration-200"
                :class="currentTheme.colors.textMuted"
                fill="none" viewBox="0 0 24 24" stroke="currentColor"
              >
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
                  d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
              </svg>
              <svg v-else class="w-4 h-4 flex-shrink-0 text-green-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7" />
              </svg>
            </button>
          </div>
        </div>

        <!-- Now panel -->
        <div
          class="rounded-2xl p-4 md:p-5 flex flex-col gap-4 transition-all duration-300"
          :class="cardClass"
        >
          <span
            class="text-xs font-semibold uppercase tracking-wide transition-colors duration-300"
            :class="currentTheme.colors.textMuted"
          >Now</span>

          <div class="flex flex-col items-center gap-1 py-2">
            <p
              class="font-mono text-2xl md:text-3xl font-semibold tabular-nums tracking-tight transition-colors duration-300"
              :class="currentTheme.colors.textPrimary"
            >{{ clockDateTime }}</p>
            <p class="text-xs transition-colors duration-300" :class="currentTheme.colors.textMuted">
              Local time · {{ timeZoneName }}
            </p>
          </div>

          <div class="flex flex-col gap-2">
            <button
              v-for="row in [
                { label: 'Epoch seconds', value: epochSecondsNow },
                { label: 'Epoch milliseconds', value: epochMillisecondsNow },
              ]"
              :key="row.label"
              :aria-label="`Copy ${row.label}: ${row.value}`"
              @click="copyValue(row.value, row.label)"
              class="flex items-center justify-between gap-3 px-3 py-2 rounded-xl transition-all duration-200 group"
              :class="isDarkTheme ? 'bg-white/5 hover:bg-white/10' : 'bg-black/[0.03] hover:bg-black/[0.06]'"
            >
              <span class="flex flex-col items-start min-w-0">
                <span
                  class="text-[10px] font-semibold uppercase tracking-wide transition-colors duration-300"
                  :class="currentTheme.colors.textMuted"
                >{{ row.label }}</span>
                <span
                  class="font-mono text-sm tabular-nums truncate transition-colors duration-300"
                  :class="currentTheme.colors.textPrimary"
                >{{ row.value }}</span>
              </span>
              <svg
                v-if="!hasCopied || copiedLabel !== row.label"
                class="w-4 h-4 flex-shrink-0 opacity-80 group-hover:opacity-100 transition-opacity duration-200"
                :class="currentTheme.colors.textMuted"
                fill="none" viewBox="0 0 24 24" stroke="currentColor"
              >
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
                  d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
              </svg>
              <svg v-else class="w-4 h-4 flex-shrink-0 text-green-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7" />
              </svg>
            </button>
          </div>

          <button
            class="px-4 py-2 rounded-xl text-sm font-semibold transition-all duration-200 self-center"
            :class="isDarkTheme ? 'bg-white/15 text-white hover:bg-white/20' : 'bg-primary-600 text-white hover:bg-primary-700'"
            @click="useNow"
          >Use current time</button>
        </div>
      </div>
    </div>
  </div>
</template>
