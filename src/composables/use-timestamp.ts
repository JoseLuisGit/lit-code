import { ref, computed, onMounted, onUnmounted, watch } from 'vue'
import { copyText } from './use-clipboard'
import { parseTimestampInput, buildTimestamps } from '../utils/timestamp'
import type { TimestampOutputRow, UnitMode } from '../types/timestamp'

export { parseTimestampInput, buildTimestamps }
export type { TimestampOutputRow, UnitMode }

export function useTimestamp() {
  const input = ref('')
  const unitMode = ref<UnitMode>('auto')
  const now = ref(Date.now())
  const hasCopied = ref(false)
  const copiedLabel = ref('')

  let timer: ReturnType<typeof setInterval> | null = null

  // --- Live "now" panel ------------------------------------------------------

  const nowTimestamps = computed(() => buildTimestamps(now.value, now.value))
  const clockDateTime = computed(() => nowTimestamps.value.localDateTime)
  const timeZoneName = computed(() => nowTimestamps.value.timeZoneName)
  const epochSecondsNow = computed(() => String(Math.floor(now.value / 1000)))
  const epochMillisecondsNow = computed(() => String(now.value))

  // --- Converter -------------------------------------------------------------

  const parsed = computed(() => {
    if (!input.value.trim()) return null
    return parseTimestampInput(input.value, unitMode.value)
  })

  const isValid = computed(() => parsed.value !== null && parsed.value.ok)
  const error = computed<string | null>(() => {
    if (!parsed.value || parsed.value.ok) return null
    return parsed.value.error || 'Enter a Unix timestamp or a date to convert.'
  })

  /** Timestamps for the converter input, recomputed each tick so relative stays fresh. */
  const converted = computed(() => {
    if (!parsed.value?.ok) return null
    return buildTimestamps(parsed.value.ms, now.value)
  })

  /** Detected meaning of the input — shown as a hint under the field. */
  const detectedKind = computed<'epoch-seconds' | 'epoch-milliseconds' | 'date' | null>(() => {
    if (!parsed.value?.ok) return null
    if (parsed.value.kind === 'epoch') {
      return parsed.value.unit === 'seconds' ? 'epoch-seconds' : 'epoch-milliseconds'
    }
    return parsed.value.kind
  })

  /** Rows rendered in the output table, each copyable. */
  const outputRows = computed<TimestampOutputRow[]>(() => {
    const t = converted.value
    if (!t) return []
    return [
      { label: 'Local time', value: `${t.localDateTime} (${t.timeZoneName})` },
      { label: 'UTC', value: t.utcDateTime },
      { label: 'ISO 8601', value: t.iso8601 },
      { label: 'Unix seconds', value: String(t.epochSeconds) },
      { label: 'Unix milliseconds', value: String(t.epochMilliseconds) },
      { label: 'Relative', value: t.relative },
    ]
  })

  const hasInput = computed(() => input.value.trim().length > 0)

  // --- Actions -----------------------------------------------------------------

  watch([input, unitMode], () => { hasCopied.value = false })

  async function copyValue(value: string, label: string): Promise<void> {
    if (!value) return
    if (!await copyText(value)) return
    copiedLabel.value = label
    hasCopied.value = true
    setTimeout(() => { hasCopied.value = false }, 2000)
  }

  /** Fills the input with the current epoch in seconds — auto-detected as such. */
  function useNow(): void {
    input.value = epochSecondsNow.value
    unitMode.value = 'auto'
  }

  function clearAll(): void {
    input.value = ''
    unitMode.value = 'auto'
    hasCopied.value = false
  }

  onMounted(() => {
    timer = setInterval(() => { now.value = Date.now() }, 1000)
  })
  onUnmounted(() => {
    if (timer) clearInterval(timer)
  })

  return {
    input,
    unitMode,
    now,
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
  }
}
