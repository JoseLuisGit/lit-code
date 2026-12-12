import { ref } from 'vue'

export const manualCopy = ref<string | null>(null)
export const copyAnnouncement = ref('')
let version = 0

export function resetClipboardFeedback() {
  version++
  manualCopy.value = null
  copyAnnouncement.value = ''
}

export async function copyText(value: string): Promise<boolean> {
  resetClipboardFeedback()
  const request = version
  try {
    await navigator.clipboard.writeText(value)
    if (request !== version) return false
    copyAnnouncement.value = 'Copied to clipboard.'
    return true
  } catch {
    if (request === version) manualCopy.value = value
    return false
  }
}
