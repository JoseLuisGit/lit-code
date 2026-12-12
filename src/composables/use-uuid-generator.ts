import { onUnmounted, ref } from 'vue'
import { copyText } from './use-clipboard'
import { generateUuids } from '../utils/uuid'

export function useUuidGenerator() {
  const quantity = ref('10')
  const uuids = ref<string[]>([])
  const error = ref<string | null>(null)
  const copyStatus = ref<string | null>(null)
  let copyTimer: ReturnType<typeof setTimeout> | null = null
  let actionId = 0
  let disposed = false

  function beginAction(): number {
    if (copyTimer !== null) clearTimeout(copyTimer)
    copyTimer = null
    copyStatus.value = null
    return ++actionId
  }

  function generate(count: number): void {
    beginAction()
    error.value = null
    try {
      uuids.value = generateUuids(count)
    } catch (cause) {
      error.value = cause instanceof Error &&
        /^(Enter a whole number|UUID generation requires)/.test(cause.message)
        ? cause.message
        : 'Unable to generate UUIDs. Please try again.'
    }
  }

  function generateOne(): void {
    generate(1)
  }

  function generateBatch(): void {
    const value = quantity.value.trim()
    if (!value) {
      generate(NaN)
      return
    }
    const parsed = Number(value)
    generate(Number.isFinite(parsed) ? parsed : NaN)
  }

  async function copy(value: string | undefined, confirmation: string): Promise<void> {
    const currentAction = beginAction()
    if (!value) return
    try {
      if (!await copyText(value)) throw new Error('Clipboard unavailable')
      if (disposed || currentAction !== actionId) return
      error.value = null
      copyStatus.value = confirmation
      copyTimer = setTimeout(() => {
        copyTimer = null
        copyStatus.value = null
      }, 2000)
    } catch {
      if (!disposed && currentAction === actionId) {
        error.value = 'Unable to copy. Check clipboard permissions and use HTTPS or localhost.'
      }
    }
  }

  function copyUuid(index: number): Promise<void> {
    return copy(uuids.value[index], 'UUID copied.')
  }

  function copyAll(): Promise<void> {
    return copy(uuids.value.join('\n'), 'All UUIDs copied.')
  }

  onUnmounted(() => {
    disposed = true
    if (copyTimer !== null) clearTimeout(copyTimer)
    copyTimer = null
    ++actionId
  })

  return { quantity, uuids, error, copyStatus, generateOne, generateBatch, copyUuid, copyAll }
}
