import { computed, onUnmounted, ref, watch } from 'vue'
import type { ComputedRef, Ref } from 'vue'
import { copyText } from './use-clipboard'
import { buildBreakdown, describeCron, formatRun, nextRuns, parseCron } from '../utils/cron'
import { formatRelative } from '../utils/timestamp'
import type {
  CronBreakdownRow,
  CronParseResult,
  CronRunsResult,
  CronRunRow,
  CronZone,
} from '../types/cron'

const RUN_COUNT = 10
const HORIZON_YEARS = 5

export interface UseCron {
  input: Ref<string>
  zone: Ref<CronZone>
  hasInput: ComputedRef<boolean>
  isValid: ComputedRef<boolean>
  expressionError: ComputedRef<string | null>
  breakdown: ComputedRef<CronBreakdownRow[]>
  summary: ComputedRef<string | null>
  dayRuleNote: ComputedRef<string | null>
  runs: ComputedRef<CronRunRow[]>
  runsNotice: ComputedRef<string | null>
  copyStatus: Ref<string | null>
  error: Ref<string | null>
  copySummary: () => Promise<void>
  applyExample: (expression: string) => void
  clearAll: () => void
}

export function useCron(): UseCron {
  const input = ref('')
  const zone = ref<CronZone>('local')
  const copyStatus = ref<string | null>(null)
  const error = ref<string | null>(null)
  // "Now" for run calculations. Re-captured whenever the expression or the
  // zone changes so the results never mix schedules with a stale clock.
  const nowMs = ref(0)
  let copyTimer: ReturnType<typeof setTimeout> | null = null
  let actionId = 0
  let disposed = false

  watch(
    [input, zone],
    () => {
      nowMs.value = Date.now()
      beginAction()
      error.value = null
    },
    { flush: 'sync', immediate: true },
  )

  const hasInput = computed(() => input.value.trim() !== '')
  const parsed = computed<CronParseResult | null>(() =>
    hasInput.value ? parseCron(input.value) : null,
  )
  const isValid = computed(() => parsed.value?.ok === true)
  const expressionError = computed<string | null>(() => {
    const result = parsed.value
    return result !== null && !result.ok && result.error !== null ? result.error : null
  })
  const breakdown = computed<CronBreakdownRow[]>(() =>
    hasInput.value && parsed.value !== null ? buildBreakdown(parsed.value) : [],
  )
  const description = computed(() => (parsed.value?.ok ? describeCron(parsed.value) : null))
  const summary = computed<string | null>(() => description.value?.summary ?? null)
  const dayRuleNote = computed<string | null>(() => description.value?.dayRuleNote ?? null)
  const runsResult = computed<CronRunsResult | null>(() => {
    if (parsed.value?.ok !== true) return null
    return nextRuns(parsed.value.schedule, nowMs.value, RUN_COUNT, zone.value)
  })
  const runs = computed<CronRunRow[]>(() => {
    const result = runsResult.value
    if (result === null) return []
    return result.runs.map((ms, index) => ({
      ms,
      label: formatRun(ms, zone.value),
      relative: index === 0 ? formatRelative(ms, nowMs.value) : null,
    }))
  })
  const runsNotice = computed<string | null>(() => {
    const result = runsResult.value
    if (result === null) return null
    if (result.runs.length === 0) return 'This expression never runs.'
    if (result.isExhausted) {
      const n = result.runs.length
      return `Only ${n} run${n === 1 ? '' : 's'} found in the next ${HORIZON_YEARS} years.`
    }
    return null
  })

  function beginAction(): number {
    if (copyTimer !== null) clearTimeout(copyTimer)
    copyTimer = null
    copyStatus.value = null
    return ++actionId
  }

  async function copySummary(): Promise<void> {
    const currentAction = beginAction()
    const text = summary.value
    if (text === null) return
    try {
      if (!await copyText(text)) throw new Error('Clipboard unavailable')
      if (disposed || currentAction !== actionId) return
      error.value = null
      copyStatus.value = 'Description copied.'
      copyTimer = setTimeout(() => {
        copyTimer = null
        copyStatus.value = null
      }, 2000)
    } catch {
      if (!disposed && currentAction === actionId) {
        error.value = 'Could not copy to the clipboard.'
      }
    }
  }

  function applyExample(expression: string): void {
    beginAction()
    error.value = null
    input.value = expression
  }

  function clearAll(): void {
    beginAction()
    error.value = null
    input.value = ''
  }

  onUnmounted(() => {
    disposed = true
    if (copyTimer !== null) clearTimeout(copyTimer)
    copyTimer = null
    ++actionId
  })

  return {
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
  }
}
