<script lang="ts">
let catalogue = { query: '', origin: '', scroll: 0 }
</script>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import ThemeSelector from '../components/ThemeSelector.vue'
import { useTheme } from '../composables/use-theme'
import { searchTools } from '../tools/registry'

const { currentTheme } = useTheme()
const query = ref(catalogue.query)
const search = ref<HTMLInputElement>()
const results = computed(() => searchTools(query.value))

function remember(origin: string, event: MouseEvent) {
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
  catalogue = { query: query.value, origin, scroll: window.scrollY }
}

onMounted(() => {
  if (catalogue.origin) {
    document.getElementById(catalogue.origin)?.focus({ preventScroll: true })
    window.scrollTo(0, catalogue.scroll)
  }
})

function clearSearch() {
  query.value = ''
  search.value?.focus()
}
</script>

<template>
  <main class="max-w-6xl mx-auto pb-10" :class="currentTheme.colors.textPrimary">
    <header class="flex items-center justify-between border-b pb-4 mb-8" :class="currentTheme.colors.border">
      <span class="font-mono font-semibold tracking-tight text-lg">lit-code</span>
      <ThemeSelector />
    </header>
    <h1 class="text-4xl md:text-5xl font-bold tracking-tight mb-6">Developer tools</h1>
    <label for="tool-search" class="block mb-2 text-sm font-semibold">Find a tool</label>
    <input id="tool-search" ref="search" v-model="query" type="search" placeholder="Search by tool or task"
      class="w-full max-w-xl border rounded-xl px-4 py-3 mb-6" :class="[currentTheme.colors.bgCard, currentTheme.colors.border]">
    <div class="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      <component :is="tool.status === 'active' ? 'RouterLink' : 'article'" v-for="tool in results" :id="tool.id"
        :key="tool.id" :to="tool.status === 'active' ? '/' + tool.id : undefined"
        class="flex flex-col gap-3 rounded-xl border p-5" :class="[currentTheme.colors.bgCard, currentTheme.colors.border, currentTheme.colors.bgCardHover]"
        @click="remember(tool.id, $event)">
        <div class="flex items-center justify-between">
          <svg class="w-6 h-6" :viewBox="tool.iconViewBox" fill="none" stroke="currentColor" aria-hidden="true">
            <path :d="tool.icon" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.6" />
          </svg>
          <span v-if="tool.status === 'active'" aria-hidden="true">↗</span>
          <span v-else>Coming soon</span>
        </div>
        <h2 class="text-lg font-semibold tracking-tight">{{ tool.name }}</h2>
        <p class="text-sm leading-relaxed" :class="currentTheme.colors.textMuted">{{ tool.description }}</p>
      </component>
    </div>
    <div v-if="!results.length" class="py-8">
      <p role="status">No tools found for “{{ query }}”.</p>
      <button class="underline mt-2" @click="clearSearch">Clear search</button>
    </div>
  </main>
</template>
