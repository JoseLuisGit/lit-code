<script setup lang="ts">
import { ref, watch, onBeforeUnmount } from 'vue'
import { copyAnnouncement, manualCopy, resetClipboardFeedback } from '../composables/use-clipboard'

const dialog = ref<HTMLDialogElement>()
const field = ref<HTMLTextAreaElement>()
watch(manualCopy, value => {
  if (value === null) {
    dialog.value?.close()
  } else {
    dialog.value?.showModal()
    field.value?.select()
  }
}, { flush: 'post' })
onBeforeUnmount(resetClipboardFeedback)
</script>

<template>
  <span class="sr-only" role="status">{{ copyAnnouncement }}</span>
  <dialog ref="dialog" aria-labelledby="manual-copy-title" class="w-96 max-w-[90vw] rounded-xl p-5 backdrop:bg-black/40"
    @close="manualCopy = null">
    <h2 id="manual-copy-title" class="font-semibold mb-2">Copy manually</h2>
    <label for="manual-copy" class="text-sm">Clipboard unavailable. Select and copy this value.</label>
    <textarea id="manual-copy" ref="field" :value="manualCopy ?? ''" readonly class="mt-2 w-full border rounded p-2 font-mono" />
    <button class="mt-2 underline" @click="dialog?.close()">Close</button>
  </dialog>
</template>
