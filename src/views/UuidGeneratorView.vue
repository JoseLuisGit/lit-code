<script setup lang="ts">
import { computed } from 'vue'
import ToolHeader from '../components/ToolHeader.vue'
import { useTheme } from '../composables/use-theme'
import { useUuidGenerator } from '../composables/use-uuid-generator'

const { currentTheme } = useTheme()
const isDarkTheme = computed(() =>
  currentTheme.value.name === 'dark' || currentTheme.value.name === 'midnight'
)
const {
  quantity, uuids, error, copyStatus, generateOne, generateBatch, copyUuid, copyAll,
} = useUuidGenerator()

const cardClass = computed(() => [
  currentTheme.value.colors.bgCard,
  currentTheme.value.colors.shadow,
  isDarkTheme.value ? 'ring-1 ring-white/10' : 'border border-white/50',
])
const primaryBtn = computed(() =>
  isDarkTheme.value ? 'bg-white/15 text-white hover:bg-white/25' : 'bg-primary-600 text-white hover:bg-primary-700'
)
const secondaryBtn = computed(() => [
  isDarkTheme.value
    ? 'text-gray-300 ring-1 ring-white/15 hover:bg-white/10 disabled:opacity-40'
    : 'text-gray-700 ring-1 ring-gray-300 hover:bg-gray-100 disabled:opacity-40',
])
</script>

<template>
  <div class="task-page max-w-5xl mx-auto w-full pb-8">
    <ToolHeader
      tool-name="UUID Generator"
      tool-description="Generate secure UUID v4 identifiers individually or in batches — entirely in your browser"
    />

    <section class="rounded-2xl p-4 md:p-6 flex flex-col gap-5" :class="cardClass" aria-labelledby="uuid-controls-heading">
      <h2 id="uuid-controls-heading" class="text-lg font-semibold" :class="currentTheme.colors.textPrimary">
        Generate UUID v4 identifiers locally
      </h2>
      <p class="text-sm" :class="currentTheme.colors.textMuted">
        Set a quantity and generate a batch, or create one identifier at a time. Use the copy
        buttons to copy a single UUID or the whole list.
      </p>
      <div class="flex flex-wrap items-end gap-3">
        <div class="flex flex-col gap-1.5">
          <label for="uuid-quantity" class="text-sm font-medium" :class="currentTheme.colors.textPrimary">Quantity</label>
          <input
            id="uuid-quantity"
            :value="quantity"
            :aria-invalid="error !== null"
            aria-describedby="uuid-error"
            @input="quantity = ($event.target as HTMLInputElement).value"
            type="number"
            min="1"
            max="1000"
            step="1"
            class="w-32 rounded-xl px-3 py-2.5 text-sm outline-none focus:ring-2 focus:ring-primary-500/50"
            :class="[currentTheme.colors.bgCard, currentTheme.colors.textPrimary, isDarkTheme ? 'ring-1 ring-white/10' : 'border border-white/50']"
          >
        </div>
        <button type="button" class="rounded-xl px-4 py-2.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500" :class="primaryBtn" @click="generateOne">
          Generate one
        </button>
        <button type="button" class="rounded-xl px-4 py-2.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500" :class="primaryBtn" @click="generateBatch">
          Generate batch
        </button>
      </div>
      <p id="uuid-error" role="alert" class="text-sm text-red-500 empty:hidden">{{ error }}</p>
      <p role="status" aria-live="polite" aria-atomic="true" class="text-sm" :class="isDarkTheme ? 'text-green-300' : 'text-green-700'" aria-label="Copy status">{{ copyStatus }}</p>

      <section :aria-label="`Generated UUIDs (${uuids.length})`" class="flex flex-col gap-3">
        <div class="flex items-center justify-between gap-3">
          <h3 class="text-sm font-medium" :class="currentTheme.colors.textPrimary">Generated UUIDs</h3>
          <div class="flex items-center gap-3">
            <span class="text-xs" :class="currentTheme.colors.textMuted">{{ uuids.length }} identifier{{ uuids.length === 1 ? '' : 's' }}</span>
            <button
              type="button"
              class="rounded-xl px-4 py-2.5 text-sm font-medium transition-colors disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500"
              :class="secondaryBtn"
              :disabled="uuids.length === 0"
              @click="copyAll"
            >
              Copy all
            </button>
          </div>
        </div>
        <ul v-if="uuids.length" data-testid="uuid-results" class="max-h-96 overflow-y-auto rounded-xl divide-y" :class="isDarkTheme ? 'divide-white/10' : 'divide-gray-200'">
          <li v-for="(value, index) in uuids" :key="index" data-testid="uuid-row" class="flex items-center justify-between gap-3 py-2.5 px-3">
            <code class="font-mono text-sm min-w-0 break-all" :class="currentTheme.colors.textPrimary">{{ value }}</code>
            <button
              type="button"
              :aria-label="`Copy UUID ${index + 1}`"
              class="shrink-0 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500"
              :class="secondaryBtn"
              @click="copyUuid(index)"
            >
              Copy
            </button>
          </li>
        </ul>
      </section>
      <p v-if="!uuids.length" class="text-sm" :class="currentTheme.colors.textMuted">Your generated UUIDs will appear here.</p>
    </section>

    <p class="mt-4 text-xs leading-relaxed" :class="currentTheme.colors.textMuted">
      UUID v4 uses the browser's Web Crypto API to generate random identifiers. They are not verified
      for uniqueness: collisions are extremely unlikely, but not mathematically impossible.
      No UUIDs are sent to a server or saved between sessions.
    </p>
  </div>
</template>
