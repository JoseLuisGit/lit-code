import { afterEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import ClipboardFeedback from '../../src/components/ClipboardFeedback.vue'
import { copyText, resetClipboardFeedback } from '../../src/composables/use-clipboard'

afterEach(() => {
  resetClipboardFeedback()
  vi.unstubAllGlobals()
})

describe('ClipboardFeedback', () => {
  it('announces a successful copy to screen readers', async () => {
    // given
    vi.stubGlobal('navigator', { clipboard: { writeText: vi.fn().mockResolvedValue(undefined) } })
    const wrapper = mount(ClipboardFeedback, { attachTo: document.body })

    // when
    await copyText('value')
    await flushPromises()

    // then
    expect(wrapper.get('[role="status"]').text()).toBe('Copied to clipboard.')
    wrapper.unmount()
  })

  it('opens a dialog with the exact value when the clipboard is denied', async () => {
    // given
    vi.stubGlobal('navigator', { clipboard: { writeText: vi.fn().mockRejectedValue(new Error('Denied')) } })
    const wrapper = mount(ClipboardFeedback, { attachTo: document.body })

    // when
    await copyText('first\nsecond')
    await flushPromises()

    // then
    expect((wrapper.get('dialog').element as HTMLDialogElement).open).toBe(true)
    expect((wrapper.get('textarea').element as HTMLTextAreaElement).value).toBe('first\nsecond')
    expect(wrapper.get('[role="status"]').text()).toBe('')
    wrapper.unmount()
  })
})
