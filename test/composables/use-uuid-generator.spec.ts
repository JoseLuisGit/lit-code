import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createApp, defineComponent, nextTick } from 'vue'
import { useUuidGenerator } from '../../src/composables/use-uuid-generator'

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

beforeEach(() => {
  vi.useFakeTimers()
  vi.stubGlobal('crypto', {
    randomUUID: () => '123e4567-e89b-42d3-a456-426614174000',
  })
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  Reflect.deleteProperty(navigator, 'clipboard')
})

describe('useUuidGenerator — clipboard and lifecycle', () => {
  it('copies exactly the first UUID', async () => {
    const { writeText } = stubClipboard()
    const { result: generator } = withLifecycle(useUuidGenerator)
    vi.stubGlobal('crypto', { randomUUID: () => '123e4567-e89b-42d3-a456-426614174000' })
    generator.generateBatch()
    await generator.copyUuid(0)
    expect(writeText).toHaveBeenCalledExactlyOnceWith('123e4567-e89b-42d3-a456-426614174000')
    expect(generator.copyStatus.value).toBe('UUID copied.')
    expect(generator.error.value).toBeNull()
  })

  it('copies the batch one UUID per line without a trailing newline', async () => {
    const { writeText } = stubClipboard()
    const { result: generator } = withLifecycle(useUuidGenerator)
    generator.generateBatch()
    await generator.copyAll()
    expect(writeText).toHaveBeenCalledExactlyOnceWith(Array(10).fill('123e4567-e89b-42d3-a456-426614174000').join('\n'))
    expect(generator.copyStatus.value).toBe('All UUIDs copied.')
    expect(generator.error.value).toBeNull()
  })

  it.each([[[], 0], [['123e4567-e89b-42d3-a456-426614174000'], -1], [['123e4567-e89b-42d3-a456-426614174000'], 1]])(
    'does not copy an unavailable row (%s, index %s)', async (values, index) => {
      const { writeText } = stubClipboard()
      const { result: generator } = withLifecycle(useUuidGenerator)
      for (const value of values) generator.uuids.value.push(value)
      await generator.copyUuid(index)
      expect(writeText).not.toHaveBeenCalled()
      expect(generator.copyStatus.value).toBeNull()
    },
  )

  it('handles a missing clipboard API without rejecting', async () => {
    const { result: generator } = withLifecycle(useUuidGenerator)
    generator.generateOne()
    Reflect.deleteProperty(navigator, 'clipboard')
    Object.defineProperty(navigator, 'clipboard', { value: undefined, configurable: true })
    expect('clipboard' in navigator && navigator.clipboard).toBeUndefined()
    await expect(generator.copyAll()).resolves.toBeUndefined()
    expect(generator.copyStatus.value).toBeNull()
    expect(generator.error.value).toBe('Unable to copy. Check clipboard permissions and use HTTPS or localhost.')
  })

  it('handles clipboard rejection without a false confirmation', async () => {
    stubClipboard().writeText.mockRejectedValue(new Error('Permission denied'))
    const { result: generator } = withLifecycle(useUuidGenerator)
    generator.generateOne()
    await expect(generator.copyAll()).resolves.toBeUndefined()
    expect(generator.copyStatus.value).toBeNull()
    expect(generator.error.value).toBe('Unable to copy. Check clipboard permissions and use HTTPS or localhost.')
  })

  it('expires confirmation after two seconds and restarts it on a new copy', async () => {
    stubClipboard()
    const { result: generator } = withLifecycle(useUuidGenerator)
    generator.generateBatch()
    await generator.copyUuid(0)
    await vi.advanceTimersByTimeAsync(1999)
    expect(generator.copyStatus.value).toBe('UUID copied.')
    await vi.advanceTimersByTimeAsync(1)
    expect(generator.copyStatus.value).toBeNull()
    await generator.copyUuid(1)
    await vi.advanceTimersByTimeAsync(1999)
    expect(generator.copyStatus.value).toBe('UUID copied.')
    await vi.advanceTimersByTimeAsync(1)
    expect(generator.copyStatus.value).toBeNull()
  })

  it.each(['copy', 'generate'] as const)('only the latest %s action publishes feedback', async (action) => {
    const { writeText } = stubClipboard()
    const { result: generator } = withLifecycle(useUuidGenerator)
    generator.generateBatch()
    let resolveFirst!: (value: undefined) => void
    writeText.mockImplementationOnce(() => new Promise(resolve => { resolveFirst = resolve }))
    const first = generator.copyUuid(0)
    writeText.mockRejectedValueOnce(new Error('Denied'))
    const second = generator.copyUuid(1)
    await second
    resolveFirst(undefined)
    await first
    expect(generator.copyStatus.value).toBeNull()
    expect(generator.error.value).toBe('Unable to copy. Check clipboard permissions and use HTTPS or localhost.')

    generator.generateOne()
    let resolveCopy!: (value: undefined) => void
    writeText.mockImplementationOnce(() => new Promise(resolve => { resolveCopy = resolve }))
    const pending = generator.copyAll()
    generator.generateOne()
    resolveCopy(undefined)
    await pending
    expect(generator.copyStatus.value).toBeNull()
    expect(generator.uuids.value).toHaveLength(1)
  })

  it('ignores a copy resolved after unmount and leaves no timers', async () => {
    let resolveCopy!: (value: undefined) => void
    stubClipboard().writeText.mockImplementationOnce(() => new Promise(resolve => { resolveCopy = resolve }))
    const { result: generator, unmount } = withLifecycle(useUuidGenerator)
    generator.generateOne()
    const pending = generator.copyAll()
    unmount()
    const previous = generator.uuids.value
    resolveCopy(undefined)
    await pending
    await nextTick()
    expect(generator.uuids.value).toBe(previous)
    expect(generator.copyStatus.value).toBeNull()
    expect(generator.error.value).toBeNull()
    expect(vi.getTimerCount()).toBe(0)
  })

  it('clears a previous generation error after a successful copy', async () => {
    const { result: generator } = withLifecycle(useUuidGenerator)
    generator.generateOne()
    generator.quantity.value = '0'
    generator.generateBatch()
    expect(generator.error.value).not.toBeNull()
    stubClipboard()
    await generator.copyAll()
    expect(generator.copyStatus.value).toBe('All UUIDs copied.')
    expect(generator.error.value).toBeNull()
  })

  it('clears a previous copy confirmation after successful generation', async () => {
    stubClipboard()
    const { result: generator } = withLifecycle(useUuidGenerator)
    generator.generateOne()
    await generator.copyAll()
    expect(generator.copyStatus.value).toBe('All UUIDs copied.')
    generator.generateOne()
    expect(generator.copyStatus.value).toBeNull()
  })

  it('cancels an active confirmation on unmount', async () => {
    stubClipboard()
    const { result: generator, unmount } = withLifecycle(useUuidGenerator)
    generator.generateOne()
    await generator.copyAll()
    unmount()
    expect(vi.getTimerCount()).toBe(0)
    expect(generator.copyStatus.value).toBe('All UUIDs copied.')
    await vi.advanceTimersByTimeAsync(2000)
    expect(generator.copyStatus.value).toBe('All UUIDs copied.')
  })
})

describe('useUuidGenerator — generation', () => {
  it('starts empty without errors and generates ten by default', () => {
    const { result: generator } = withLifecycle(useUuidGenerator)
    expect(generator.quantity.value).toBe('10')
    expect(generator.uuids.value).toEqual([])
    expect(generator.error.value).toBeNull()
    expect(generator.copyStatus.value).toBeNull()
    generator.generateBatch()
    expect(generator.uuids.value).toHaveLength(10)
    expect(generator.error.value).toBeNull()
  })

  it.each(['1', '1000'])('supports a batch of %s', (quantity) => {
    const { result: generator } = withLifecycle(useUuidGenerator)
    generator.quantity.value = quantity
    generator.generateBatch()
    expect(generator.uuids.value).toHaveLength(Number(quantity))
  })

  it('generates one even when quantity is empty', () => {
    const { result: generator } = withLifecycle(useUuidGenerator)
    generator.generateBatch()
    generator.quantity.value = ''
    generator.generateOne()
    expect(generator.uuids.value).toHaveLength(1)
  })

  it.each(['', ' ', 'abc', 'NaN', 'Infinity', '1.5', '0', '1001'])(
    'rejects quantity %j without replacing previous results',
    (quantity) => {
      const { result: generator } = withLifecycle(useUuidGenerator)
      generator.generateOne()
      const previous = generator.uuids.value
      generator.quantity.value = quantity
      generator.generateBatch()
      expect(generator.error.value).toBe('Enter a whole number between 1 and 1,000.')
      expect(generator.uuids.value).toBe(previous)
    },
  )

  it('preserves previous results when crypto fails', () => {
    const { result: generator } = withLifecycle(useUuidGenerator)
    generator.generateOne()
    const previous = generator.uuids.value
    vi.stubGlobal('crypto', {
      randomUUID: vi.fn().mockImplementation(() => { throw new Error('Crypto failure') }),
    })
    generator.generateBatch()
    expect(generator.uuids.value).toBe(previous)
    expect(generator.error.value).toBe('Unable to generate UUIDs. Please try again.')
  })

  it('retains a known secure-context error', () => {
    const { result: generator } = withLifecycle(useUuidGenerator)
    vi.stubGlobal('crypto', undefined)
    generator.generateOne()
    expect(generator.error.value).toBe(
      'UUID generation requires a compatible browser and a secure context (HTTPS or localhost).',
    )
  })

  it('clears previous errors after successful generation', () => {
    const { result: generator } = withLifecycle(useUuidGenerator)
    vi.stubGlobal('crypto', undefined)
    generator.generateOne()
    vi.stubGlobal('crypto', { randomUUID: () => '123e4567-e89b-42d3-a456-426614174000' })
    generator.generateOne()
    expect(generator.error.value).toBeNull()
    expect(generator.uuids.value).toHaveLength(1)
  })
})