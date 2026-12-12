import { afterEach, describe, expect, it, vi } from 'vitest'
import { copyText, copyAnnouncement, manualCopy, resetClipboardFeedback } from '../../src/composables/use-clipboard'

afterEach(() => {
  resetClipboardFeedback()
  vi.unstubAllGlobals()
})

describe('copyText', () => {
  it('announces success when the clipboard accepts the value', async () => {
    // given
    const writeText = vi.fn().mockResolvedValue(undefined)
    vi.stubGlobal('navigator', { clipboard: { writeText } })

    // when
    const isCopied = await copyText('value')

    // then
    expect(isCopied).toBe(true)
    expect(writeText).toHaveBeenCalledWith('value')
    expect(copyAnnouncement.value).toBe('Copied to clipboard.')
    expect(manualCopy.value).toBeNull()
  })

  it('offers the exact multiline value when clipboard permission is denied', async () => {
    // given
    vi.stubGlobal('navigator', { clipboard: { writeText: vi.fn().mockRejectedValue(new Error('Denied')) } })

    // when
    const isCopied = await copyText('first\nsecond')

    // then
    expect(isCopied).toBe(false)
    expect(manualCopy.value).toBe('first\nsecond')
    expect(copyAnnouncement.value).toBe('')
  })

  it('falls back to manual copy when the clipboard API is missing', async () => {
    // given
    vi.stubGlobal('navigator', {})

    // when
    const isCopied = await copyText('value')

    // then
    expect(isCopied).toBe(false)
    expect(manualCopy.value).toBe('value')
  })

  it('ignores the outcome of a copy superseded by a reset', async () => {
    // given
    let rejectWrite: (reason: Error) => void = () => {}
    vi.stubGlobal('navigator', {
      clipboard: { writeText: () => new Promise<void>((_, reject) => { rejectWrite = reject }) },
    })
    const pending = copyText('stale')

    // when
    resetClipboardFeedback()
    rejectWrite(new Error('Denied'))

    // then
    expect(await pending).toBe(false)
    expect(manualCopy.value).toBeNull()
  })
})
