import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createApp, defineComponent } from 'vue'
import { useCron } from '../../src/composables/use-cron'

function withLifecycle<T>(setup: () => T): { result: T; unmount: () => void } {
  let result!: T
  const Root = defineComponent({
    setup() {
      result = setup()
      return () => null
    },
  })
  const app = createApp(Root)
  const host = document.createElement('div')
  app.mount(host)
  return { result, unmount: () => { app.unmount(); host.remove() } }
}

function stubClipboard(): { writeText: ReturnType<typeof vi.fn> } {
  const writeText = vi.fn().mockResolvedValue(undefined)
  Object.defineProperty(navigator, 'clipboard', {
    value: { writeText }, configurable: true,
  })
  return { writeText }
}

let originalTZ: string | undefined

beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(Date.UTC(2026, 11, 8, 12, 0))
  originalTZ = process.env.TZ
  process.env.TZ = 'UTC'
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  Reflect.deleteProperty(navigator, 'clipboard')
  if (originalTZ === undefined) delete process.env.TZ
  else process.env.TZ = originalTZ
})

describe('useCron — parsing state', () => {
  it('starts empty with no results', () => {
    // given
    const { result: cron } = withLifecycle(useCron)
    // when
    // then
    expect(cron.input.value).toBe('')
    expect(cron.hasInput.value).toBe(false)
    expect(cron.breakdown.value).toEqual([])
    expect(cron.summary.value).toBeNull()
    expect(cron.runs.value).toEqual([])
    expect(cron.expressionError.value).toBeNull()
    expect(cron.runsNotice.value).toBeNull()
  })

  it('defaults to the local zone and recomputes runs when switched to UTC', () => {
    // given
    process.env.TZ = 'America/New_York'
    const { result: cron } = withLifecycle(useCron)
    expect(cron.zone.value).toBe('local')
    cron.input.value = '0 9 * * *'
    // when
    const localLabel = cron.runs.value[0].label
    cron.zone.value = 'utc'
    // then
    expect(cron.zone.value).toBe('utc')
    expect(cron.runs.value[0].label).not.toBe(localLabel)
  })

  it('derives summary, breakdown and runs from a valid expression', () => {
    // given
    const { result: cron } = withLifecycle(useCron)
    // when
    cron.input.value = '0 9 * * *'
    cron.zone.value = 'utc'
    // then
    expect(cron.hasInput.value).toBe(true)
    expect(cron.isValid.value).toBe(true)
    expect(cron.summary.value).toBe('At 09:00 every day.')
    expect(cron.breakdown.value).toHaveLength(5)
    expect(cron.runs.value).toHaveLength(10)
    expect(cron.runs.value[0]).toEqual({
      ms: Date.UTC(2026, 11, 9, 9, 0),
      label: 'Wed 2026-12-09 09:00',
      relative: 'in 21 hours',
    })
    expect(cron.runs.value[1].relative).toBeNull()
    expect(cron.runsNotice.value).toBeNull()
  })

  it('does not recompute runs when the clock advances without input or zone changes', () => {
    // given
    const { result: cron } = withLifecycle(useCron)
    cron.input.value = '0 9 * * *'
    cron.zone.value = 'utc'
    const firstRun = cron.runs.value[0].ms
    // when
    vi.advanceTimersByTime(2 * 24 * 60 * 60 * 1000)
    // then
    expect(cron.runs.value[0].ms).toBe(firstRun)
  })

  it('re-captures "now" when the zone changes', () => {
    // given
    const { result: cron } = withLifecycle(useCron)
    cron.input.value = '0 9 * * *'
    cron.zone.value = 'utc'
    vi.advanceTimersByTime(2 * 24 * 60 * 60 * 1000) // now = 2026-12-10T12:00Z
    // when
    cron.zone.value = 'local'
    // then
    expect(cron.runs.value[0].ms).toBe(Date.UTC(2026, 11, 11, 9, 0))
  })

  it('shows a never-runs notice for February 30', () => {
    // given
    const { result: cron } = withLifecycle(useCron)
    // when
    cron.input.value = '0 0 30 2 *'
    // then
    expect(cron.runs.value).toEqual([])
    expect(cron.runsNotice.value).toBe('This expression never runs.')
  })

  it('notices when the 5-year horizon yields a single run', () => {
    // given
    const { result: cron } = withLifecycle(useCron)
    // when
    cron.input.value = '0 0 29 2 *'
    // then
    expect(cron.runs.value).toHaveLength(1)
    expect(cron.runsNotice.value).toBe('Only 1 run found in the next 5 years.')
  })

  it('pluralises the horizon notice when more than one run is found', () => {
    // given
    vi.advanceTimersByTime(365 * 24 * 60 * 60 * 1000) // now = 2027-12-08
    const { result: cron } = withLifecycle(useCron)
    // when
    cron.input.value = '0 0 29 2 *'
    // then
    expect(cron.runs.value).toHaveLength(2) // 2028-02-29 and 2032-02-29
    expect(cron.runsNotice.value).toBe('Only 2 runs found in the next 5 years.')
  })

  it('reports expression-level errors without field breakdown rows', () => {
    // given
    const { result: cron } = withLifecycle(useCron)
    // when
    cron.input.value = '* *'
    // then
    expect(cron.isValid.value).toBe(false)
    expect(cron.expressionError.value).toBe(
      'Expected 5 fields (minute hour day-of-month month day-of-week), got 2.',
    )
    expect(cron.breakdown.value).toEqual([])
    expect(cron.summary.value).toBeNull()
    expect(cron.runs.value).toEqual([])
  })

  it('keeps field errors out of expressionError and clears the summary', () => {
    // given
    const { result: cron } = withLifecycle(useCron)
    // when
    cron.input.value = '0 25 * * *'
    // then
    expect(cron.isValid.value).toBe(false)
    expect(cron.expressionError.value).toBeNull()
    expect(cron.summary.value).toBeNull()
    expect(cron.runs.value).toEqual([])
    expect(cron.breakdown.value).toHaveLength(5)
  })
})

describe('useCron — copy and lifecycle', () => {
  it('copies the summary with a two-second confirmation', async () => {
    // given
    const { writeText } = stubClipboard()
    const { result: cron } = withLifecycle(useCron)
    cron.input.value = '0 9 * * *'
    // when
    await cron.copySummary()
    // then
    expect(writeText).toHaveBeenCalledExactlyOnceWith('At 09:00 every day.')
    expect(cron.copyStatus.value).toBe('Description copied.')
    expect(cron.error.value).toBeNull()
    await vi.advanceTimersByTimeAsync(1999)
    expect(cron.copyStatus.value).toBe('Description copied.')
    await vi.advanceTimersByTimeAsync(1)
    expect(cron.copyStatus.value).toBeNull()
  })

  it('surfaces clipboard rejection as an error', async () => {
    // given
    stubClipboard().writeText.mockRejectedValue(new Error('Permission denied'))
    const { result: cron } = withLifecycle(useCron)
    cron.input.value = '0 9 * * *'
    // when
    await cron.copySummary()
    // then
    expect(cron.copyStatus.value).toBeNull()
    expect(cron.error.value).toBe('Could not copy to the clipboard.')
  })

  it('drops a stale clipboard error once the expression changes', async () => {
    // given
    stubClipboard().writeText.mockRejectedValue(new Error('Permission denied'))
    const { result: cron } = withLifecycle(useCron)
    cron.input.value = '0 9 * * *'
    await cron.copySummary()
    // when
    cron.input.value = '0 25 * * *'
    cron.input.value = '0 9 * * *'
    // then
    expect(cron.error.value).toBeNull()
  })

  it('clears a pending confirmation on unmount', async () => {
    // given
    stubClipboard()
    const { result: cron, unmount } = withLifecycle(useCron)
    cron.input.value = '0 9 * * *'
    await cron.copySummary()
    // when
    unmount()
    // then
    expect(vi.getTimerCount()).toBe(0)
    await vi.advanceTimersByTimeAsync(2000)
    expect(cron.copyStatus.value).toBe('Description copied.')
  })
})

describe('useCron — examples and clearing', () => {
  it('applies an example expression to the input', () => {
    // given
    const { result: cron } = withLifecycle(useCron)
    // when
    cron.applyExample('@hourly')
    // then
    expect(cron.input.value).toBe('@hourly')
    expect(cron.summary.value).toBe('At minute 0 past every hour.')
  })

  it('clears the input and the copy statuses', async () => {
    // given
    stubClipboard()
    const { result: cron } = withLifecycle(useCron)
    cron.input.value = '0 9 * * *'
    await cron.copySummary()
    expect(cron.copyStatus.value).toBe('Description copied.')
    // when
    cron.clearAll()
    // then
    expect(cron.input.value).toBe('')
    expect(cron.copyStatus.value).toBeNull()
    expect(cron.error.value).toBeNull()
    expect(cron.hasInput.value).toBe(false)
  })
})