<script setup lang="ts">
import { computed } from 'vue'
import ToolHeader from '../components/ToolHeader.vue'
import { useTheme } from '../composables/use-theme'
import { useCron } from '../composables/use-cron'
import { cronExamples } from '../utils/cron-examples'
import type { CronZone } from '../types/cron'

const { currentTheme } = useTheme()
const isDarkTheme = computed(() =>
  currentTheme.value.name === 'dark' || currentTheme.value.name === 'midnight'
)

const {
  input,
  zone,
  hasInput,
  isValid,
  expressionError,
  breakdown,
  summary,
  dayRuleNote,
  runs,
  runsNotice,
  copyStatus,
  error,
  copySummary,
  applyExample,
  clearAll,
} = useCron()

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

const chipClass = computed(() =>
  isDarkTheme.value
    ? 'bg-white/5 text-gray-300 hover:bg-white/10 ring-1 ring-white/10'
    : 'bg-black/[0.03] text-gray-600 hover:bg-black/[0.06] border border-white/50'
)

const zoneOptions: { value: CronZone; label: string }[] = [
  { value: 'local', label: 'Local' },
  { value: 'utc', label: 'UTC' },
]
</script>

<template>
  <div class="task-page w-full max-w-7xl mx-auto flex flex-col">
    <ToolHeader
      tool-name="Cron Explainer"
      tool-description="Explain cron expressions in plain English and preview the next run times in local time or UTC"
    />

    <div class="flex-1 overflow-y-auto pb-4">
      <div class="grid grid-cols-1 md:grid-cols-2 gap-4 items-start">

        <!-- Expression panel -->
        <div
          class="rounded-2xl p-4 md:p-5 flex flex-col gap-3 transition-all duration-300"
          :class="cardClass"
        >
          <span
            class="text-xs font-semibold uppercase tracking-wide transition-colors duration-300"
            :class="currentTheme.colors.textMuted"
          >Expression</span>

          <label for="cron-input" class="sr-only">Cron expression</label>
          <input
            id="cron-input"
            v-model="input"
            :aria-invalid="!!expressionError"
            :aria-describedby="expressionError ? 'input-error' : undefined"
            data-testid="cron-input"
            type="text"
            spellcheck="false"
            autocomplete="off"
            placeholder='Try "0 9 * * *", "*/15 * * * *", or "@daily"'
            :class="inputClass"
          />

          <div class="flex items-center justify-between gap-2 min-h-[1.25rem]">
            <p v-if="hasInput" class="text-xs transition-colors duration-300" :class="currentTheme.colors.textMuted">
              {{ isValid ? 'Valid expression' : 'Invalid expression' }}
            </p>
            <button
              v-if="hasInput"
              class="px-2.5 py-1 rounded-lg text-xs font-medium transition-all duration-200 flex-shrink-0"
              :class="ghostBtn"
              @click="clearAll"
            >Clear</button>
          </div>

          <p
            v-if="expressionError" id="input-error"
            role="alert"
            class="text-xs px-3 py-2 rounded-lg transition-colors duration-300"
            :class="isDarkTheme ? 'bg-red-900/40 text-red-300' : 'bg-red-50 text-red-700 border border-red-200'"
          >{{ expressionError }}</p>

          <div v-if="!hasInput && !expressionError" class="flex flex-col items-center justify-center gap-2 py-8 transition-colors duration-300" :class="currentTheme.colors.textMuted">
            <svg class="w-10 h-10 opacity-30" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5"
                d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <p class="text-xs">Enter a cron expression to see what it means and when it runs.</p>
          </div>

          <!-- Summary + copy -->
          <div v-if="summary" class="flex flex-col gap-2">
            <div class="flex items-start justify-between gap-3">
              <p
                data-testid="cron-summary"
                class="text-sm font-medium leading-relaxed transition-colors duration-300"
                :class="currentTheme.colors.textPrimary"
              >{{ summary }}</p>
              <button
                class="px-2.5 py-1 rounded-lg text-xs font-medium transition-all duration-200 flex-shrink-0"
                :class="ghostBtn"
                @click="copySummary"
              >Copy description</button>
            </div>
            <span role="status" aria-live="polite" class="text-xs" :class="currentTheme.colors.textMuted">
              {{ copyStatus ?? '' }}
            </span>
            <p v-if="error" role="alert" class="text-xs" :class="isDarkTheme ? 'text-red-300' : 'text-red-700'">{{ error }}</p>
            <p
              v-if="dayRuleNote"
              data-testid="cron-day-note"
              class="text-xs px-3 py-2 rounded-lg transition-colors duration-300"
              :class="isDarkTheme ? 'bg-amber-900/30 text-amber-300' : 'bg-amber-50 text-amber-700 border border-amber-200'"
            >{{ dayRuleNote }}</p>
          </div>

          <!-- Field breakdown -->
          <table
            v-if="hasInput && breakdown.length > 0"
            data-testid="cron-breakdown"
            class="w-full text-xs border-collapse"
          >
            <thead>
              <tr class="text-left">
                <th
                  class="pb-1 pr-2 font-semibold uppercase tracking-wide text-[10px]"
                  :class="currentTheme.colors.textMuted"
                >Field</th>
                <th
                  class="pb-1 pr-2 font-semibold uppercase tracking-wide text-[10px]"
                  :class="currentTheme.colors.textMuted"
                >Expression</th>
                <th
                  class="pb-1 font-semibold uppercase tracking-wide text-[10px]"
                  :class="currentTheme.colors.textMuted"
                >Meaning</th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="row in breakdown"
                :key="row.name"
                :data-invalid="row.error !== null ? 'true' : undefined"
                class="border-t transition-colors duration-300"
                :class="isDarkTheme ? 'border-white/10' : 'border-white/50'"
              >
                <td class="py-1.5 pr-2 align-top" :class="currentTheme.colors.textMuted">{{ row.label }}</td>
                <td class="py-1.5 pr-2 align-top font-mono" :class="currentTheme.colors.textPrimary">{{ row.raw }}</td>
                <td
                  class="py-1.5 align-top"
                  :class="row.error !== null
                    ? (isDarkTheme ? 'text-red-300' : 'text-red-700')
                    : currentTheme.colors.textPrimary"
                >{{ row.error ?? row.meaning }}</td>
              </tr>
            </tbody>
          </table>
        </div>

        <!-- Next runs panel -->
        <div
          class="rounded-2xl p-4 md:p-5 flex flex-col gap-3 transition-all duration-300"
          :class="cardClass"
        >
          <div class="flex items-center justify-between gap-3">
            <span
              class="text-xs font-semibold uppercase tracking-wide transition-colors duration-300"
              :class="currentTheme.colors.textMuted"
            >Next runs</span>

            <!-- Zone toggle -->
            <div
              role="group"
              aria-label="Time zone for next runs"
              class="inline-flex rounded-lg p-0.5 gap-0.5 transition-colors duration-300 flex-shrink-0"
              :class="isDarkTheme ? 'bg-white/10' : 'bg-black/5'"
            >
              <button
                v-for="opt in zoneOptions"
                :key="opt.value"
                class="px-2.5 py-1 rounded-md text-xs font-medium transition-all duration-200"
                :class="zone === opt.value ? toggleActiveClass : toggleInactiveClass"
                :aria-pressed="zone === opt.value ? 'true' : 'false'"
                @click="zone = opt.value"
              >{{ opt.label }}</button>
            </div>
          </div>

          <div v-if="!hasInput" class="flex flex-col items-center justify-center gap-2 py-8 transition-colors duration-300" :class="currentTheme.colors.textMuted">
            <p class="text-xs">The next run times appear here once the expression is valid.</p>
          </div>

          <template v-else-if="runs.length > 0 || runsNotice">
            <p
              v-if="runsNotice"
              class="text-xs px-3 py-2 rounded-lg transition-colors duration-300"
              :class="isDarkTheme ? 'bg-amber-900/30 text-amber-300' : 'bg-amber-50 text-amber-700 border border-amber-200'"
            >{{ runsNotice }}</p>
            <table v-if="runs.length > 0" data-testid="cron-runs" class="w-full text-xs border-collapse">
              <tbody>
                <tr
                  v-for="row in runs"
                  :key="row.ms"
                  class="border-t transition-colors duration-300"
                  :class="isDarkTheme ? 'border-white/10' : 'border-white/50'"
                >
                  <td class="py-1.5 font-mono tabular-nums" :class="currentTheme.colors.textPrimary">{{ row.label }}</td>
                  <td class="py-1.5 text-right" :class="currentTheme.colors.textMuted">{{ row.relative ?? '' }}</td>
                </tr>
              </tbody>
            </table>
          </template>
        </div>

      </div>
      <details class="mt-4" :class="currentTheme.colors.textPrimary">
        <summary class="cursor-pointer text-sm font-semibold">Examples</summary>
        <!-- Example chips -->
        <div class="flex flex-wrap gap-1.5 pt-1">
          <button
            v-for="example in cronExamples"
            :key="example.id"
            class="px-2.5 py-1 rounded-lg text-xs font-mono transition-all duration-200"
            :class="chipClass"
            @click="applyExample(example.expression)"
          >{{ example.label }}</button>
        </div>
      </details>
    </div>
  </div>
</template>
