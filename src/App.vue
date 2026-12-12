<script setup lang="ts">
import { RouterView } from 'vue-router'
import ClipboardFeedback from './components/ClipboardFeedback.vue'
import { useTheme } from './composables/use-theme'

const { currentTheme } = useTheme()
</script>

<template>
  <div
    class="min-h-screen w-full bg-gradient-to-br p-4 md:p-6 lg:p-8 transition-colors duration-300"
    :data-theme="currentTheme.name"
    :class="[currentTheme.colors.bgPrimary, currentTheme.colors.textPrimary]"
  >
    <ClipboardFeedback :key="$route.path" />
    <RouterView v-slot="{ Component, route }">
      <Transition name="view" mode="out-in">
        <component :is="Component" :key="route.path" />
      </Transition>
    </RouterView>
  </div>
</template>

<style scoped>
.view-enter-active,
.view-leave-active {
  transition: opacity 0.2s ease, transform 0.2s ease;
}
.view-enter-from {
  opacity: 0;
  transform: translateY(8px);
}
.view-leave-to {
  opacity: 0;
  transform: translateY(-8px);
}
</style>
