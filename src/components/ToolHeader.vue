<script setup lang="ts">
import ThemeSelector from './ThemeSelector.vue'
import { useTheme } from '../composables/use-theme'

defineProps<{ toolName: string; toolDescription?: string }>()
const { currentTheme } = useTheme()
</script>

<template>
  <header class="mb-6 border-b pb-5" :class="[currentTheme.colors.textPrimary, currentTheme.colors.border]">
    <nav class="flex items-center justify-between gap-3 mb-3">
      <RouterLink to="/" class="inline-flex min-h-11 items-center gap-2 font-medium text-sm hover:underline">
        <span aria-hidden="true">←</span> All tools
      </RouterLink>
      <ThemeSelector />
    </nav>
    <h1 class="text-2xl md:text-3xl font-bold tracking-tight">{{ toolName }}</h1>
    <p v-if="toolDescription" class="mt-1 text-sm" :class="currentTheme.colors.textMuted">{{ toolDescription }}</p>
  </header>
</template>
