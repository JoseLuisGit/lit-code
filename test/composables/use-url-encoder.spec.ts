import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { nextTick } from 'vue'
import { useUrlEncoder } from '../../src/composables/use-url-encoder'

function stubClipboard() {
  const writeText = vi.fn().mockResolvedValue(undefined)
  Object.defineProperty(navigator, 'clipboard', {
    value: { writeText },
    configurable: true,
  })
  return writeText
}

describe('useUrlEncoder — live output', () => {
  it('starts empty with no error', () => {
    const url = useUrlEncoder()
    expect(url.outputText.value).toBe('')
    expect(url.error.value).toBeNull()
    expect(url.hasOutput.value).toBe(false)
  })

  it('encodes as the user types', () => {
    const url = useUrlEncoder()
    url.inputText.value = 'hello world'
    expect(url.outputText.value).toBe('hello%20world')
  })

  it('uses the uri method when selected', () => {
    const url = useUrlEncoder()
    url.method.value = 'uri'
    url.inputText.value = 'https://a.com/p?q=1'
    expect(url.outputText.value).toBe('https://a.com/p?q=1')
  })

  it('decodes in decode mode', async () => {
    const url = useUrlEncoder()
    url.mode.value = 'decode'
    await nextTick() // mode watch clears state
    url.inputText.value = 'hello%20world'
    expect(url.outputText.value).toBe('hello world')
  })

  it('sets an error and empty output for malformed percent sequences', async () => {
    const url = useUrlEncoder()
    url.mode.value = 'decode'
    await nextTick()
    url.inputText.value = '%zz'
    expect(url.outputText.value).toBe('')
    expect(url.error.value).toContain('Invalid percent-encoding')
  })

  it('treats blank input as empty output without error', () => {
    const url = useUrlEncoder()
    url.inputText.value = '   '
    expect(url.outputText.value).toBe('')
    expect(url.error.value).toBeNull()
  })
})

describe('useUrlEncoder — state transitions', () => {
  it('switching mode clears state via watch', async () => {
    const url = useUrlEncoder()
    url.inputText.value = 'hello'
    expect(url.outputText.value).not.toBe('')

    url.mode.value = 'decode'
    await nextTick()
    expect(url.inputText.value).toBe('')
    expect(url.outputText.value).toBe('')
    expect(url.hasCopied.value).toBe(false)
  })

  it('switching method clears state via watch', async () => {
    const url = useUrlEncoder()
    url.inputText.value = 'hello'
    expect(url.outputText.value).not.toBe('')

    url.method.value = 'uri'
    await nextTick()
    expect(url.inputText.value).toBe('')
    expect(url.outputText.value).toBe('')
  })

  it('clearAll resets input and output', () => {
    const url = useUrlEncoder()
    url.inputText.value = 'hello'
    expect(url.hasOutput.value).toBe(true)

    url.clearAll()
    expect(url.inputText.value).toBe('')
    expect(url.outputText.value).toBe('')
    expect(url.hasOutput.value).toBe(false)
  })
})

describe('useUrlEncoder — copy', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('copyOutput writes to the clipboard and resets hasCopied after 2s', async () => {
    const writeText = stubClipboard()
    const url = useUrlEncoder()
    url.inputText.value = 'hello world'
    await url.copyOutput()
    expect(writeText).toHaveBeenCalledWith('hello%20world')
    expect(url.hasCopied.value).toBe(true)
    vi.advanceTimersByTime(2000)
    expect(url.hasCopied.value).toBe(false)
  })

  it('copyOutput is a no-op without output', async () => {
    const writeText = stubClipboard()
    const url = useUrlEncoder()
    await url.copyOutput()
    expect(writeText).not.toHaveBeenCalled()
  })
})
