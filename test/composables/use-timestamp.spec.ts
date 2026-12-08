import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { createApp, defineComponent } from 'vue'
import { useTimestamp } from '../../src/composables/use-timestamp'

/**
 * Mounts the composable inside a throwaway component so lifecycle hooks
 * (onMounted/onUnmounted) actually run — needed to exercise the live clock.
 */
function withLifecycle<T>(setup: () => T): { result: T; unmount: () => void } {
  let result!: T
  const TestRoot = defineComponent({
    setup() {
      result = setup()
      return () => null
    },
  })
  const app = createApp(TestRoot)
  app.mount(document.createElement('div'))
  return { result, unmount: () => app.unmount() }
}

function stubClipboard() {
  const writeText = vi.fn().mockResolvedValue(undefined)
  Object.defineProperty(navigator, 'clipboard', {
    value: { writeText },
    configurable: true,
  })
  return { writeText }
}

describe('useTimestamp — initial state', () => {
  it('starts with empty input and no result or error', () => {
    const ts = useTimestamp()
    expect(ts.input.value).toBe('')
    expect(ts.hasInput.value).toBe(false)
    expect(ts.converted.value).toBeNull()
    expect(ts.error.value).toBeNull()
    expect(ts.outputRows.value).toEqual([])
  })

  it('exposes live now values as strings', () => {
    const ts = useTimestamp()
    expect(ts.clockDateTime.value).toMatch(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/)
    expect(Number(ts.epochSecondsNow.value)).toBeGreaterThan(0)
    expect(String(Number(ts.epochMillisecondsNow.value))).toHaveLength(13)
  })

  it('advances the clock when timers tick', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date(Date.UTC(2026, 11, 8, 18, 30, 0)))
    const { result: ts, unmount } = withLifecycle(() => useTimestamp())
    expect(ts.epochSecondsNow.value).toBe('1796754600')

    vi.advanceTimersByTime(5000)
    expect(Number(ts.epochSecondsNow.value)).toBe(1796754605)
    unmount()
    vi.useRealTimers()
  })
})

describe('useTimestamp — conversion', () => {
  it('converts an epoch-seconds input into all representations', () => {
    const ts = useTimestamp()
    ts.input.value = '1733630400' // 2024-12-08T04:00:00Z

    expect(ts.isValid.value).toBe(true)
    expect(ts.detectedKind.value).toBe('epoch-seconds')
    const iso = ts.converted.value?.iso8601 ?? ''
    expect(iso.startsWith('2024-12-08T0')).toBe(true)

    const rows = Object.fromEntries(ts.outputRows.value.map((r) => [r.label, r.value]))
    expect(rows['Unix seconds']).toBe('1733630400')
    expect(rows['Unix milliseconds']).toBe('1733630400000')
  })

  it('auto-detects millisecond input', () => {
    const ts = useTimestamp()
    ts.input.value = '1733630400123'
    expect(ts.detectedKind.value).toBe('epoch-milliseconds')
  })

  it('honors the unit toggle override', () => {
    const ts = useTimestamp()
    ts.input.value = '1500'
    expect(ts.detectedKind.value).toBe('epoch-seconds')

    ts.unitMode.value = 'milliseconds'
    expect(ts.detectedKind.value).toBe('epoch-milliseconds')
  })

  it('converts a date-string input', () => {
    const ts = useTimestamp()
    ts.input.value = '2026-12-08T18:30:00Z'
    expect(ts.isValid.value).toBe(true)
    expect(ts.detectedKind.value).toBe('date')
    expect(ts.converted.value?.utcDateTime).toBe('2026-12-08 18:30:00 UTC')
  })

  it('surfaces parse errors for invalid input', () => {
    const ts = useTimestamp()
    ts.input.value = 'definitely not a timestamp'
    expect(ts.isValid.value).toBe(false)
    expect(ts.error.value).toContain('Could not understand')
  })

  it('stays silent on blank input but reports hasInput correctly', () => {
    const ts = useTimestamp()
    ts.input.value = '   '
    expect(ts.hasInput.value).toBe(false)
    expect(ts.converted.value).toBeNull()
    expect(ts.error.value).toBeNull()
  })

  it('refreshes the relative output as time advances', () => {
    vi.useFakeTimers()
    const base = Date.UTC(2026, 11, 8, 18, 30, 0)
    vi.setSystemTime(base - 2 * 3_600_000)

    const { result: ts, unmount } = withLifecycle(() => useTimestamp())
    ts.input.value = String(Math.floor(base / 1000))

    expect(ts.converted.value?.relative).toBe('in 2 hours')
    vi.advanceTimersByTime(5 * 3_600_000)
    // now = base + 3h, so the target flipped from future to past
    expect(ts.converted.value?.relative).toBe('3 hours ago')
    unmount()
    vi.useRealTimers()
  })
})

describe('useTimestamp — actions', () => {
  it('useNow fills the input with the current epoch in seconds detection range', () => {
    vi.useFakeTimers()
    const fixed = Date.UTC(2026, 11, 8, 18, 30, 0)
    vi.setSystemTime(fixed)

    const ts = useTimestamp()
    ts.useNow()
    expect(ts.input.value).toBe(String(Math.floor(fixed / 1000)))
    expect(ts.detectedKind.value).toBe('epoch-seconds')
    vi.useRealTimers()
  })

  it('clearAll resets input and unit mode', () => {
    const ts = useTimestamp()
    ts.input.value = '1733630400'
    ts.unitMode.value = 'milliseconds'
    ts.clearAll()
    expect(ts.input.value).toBe('')
    expect(ts.unitMode.value).toBe('auto')
  })

  it('copyValue writes to the clipboard and flags copiedLabel', async () => {
    vi.useFakeTimers()
    const { writeText } = stubClipboard()
    const ts = useTimestamp()
    await ts.copyValue('1733630400', 'Unix seconds')
    expect(writeText).toHaveBeenCalledWith('1733630400')
    expect(ts.hasCopied.value).toBe(true)
    expect(ts.copiedLabel.value).toBe('Unix seconds')

    vi.advanceTimersByTime(2500)
    expect(ts.hasCopied.value).toBe(false)
    vi.useRealTimers()
  })

  it('copyValue ignores empty values', async () => {
    const { writeText } = stubClipboard()
    const ts = useTimestamp()
    await ts.copyValue('', 'nothing')
    expect(writeText).not.toHaveBeenCalled()
    expect(ts.hasCopied.value).toBe(false)
  })
})