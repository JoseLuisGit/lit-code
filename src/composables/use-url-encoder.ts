import { ref, computed, watch } from 'vue'
import { copyText } from './use-clipboard'
import { encodeUrl, decodeUrl } from '../utils/url-encoder'
import type { UrlMethod } from '../utils/url-encoder'

export type { UrlMethod }
export type UrlMode = 'encode' | 'decode'

const DECODE_ERROR = 'Invalid percent-encoding — check the input and try again.'

export function useUrlEncoder() {
  const mode = ref<UrlMode>('encode')
  const method = ref<UrlMethod>('component')
  const inputText = ref('')
  const hasCopied = ref(false)

  const result = computed(() => {
    if (!inputText.value.trim()) return { output: '', error: null as string | null }
    try {
      const output =
        mode.value === 'encode'
          ? encodeUrl(inputText.value, method.value)
          : decodeUrl(inputText.value, method.value)
      return { output, error: null }
    } catch {
      return { output: '', error: DECODE_ERROR }
    }
  })

  const outputText = computed(() => result.value.output)
  const error = computed(() => result.value.error)
  const hasOutput = computed(() => outputText.value.length > 0)

  watch(outputText, () => { hasCopied.value = false })

  async function copyOutput(): Promise<void> {
    if (!hasOutput.value) return
    if (!await copyText(outputText.value)) return
    hasCopied.value = true
    setTimeout(() => { hasCopied.value = false }, 2000)
  }

  function clearAll(): void {
    inputText.value = ''
    hasCopied.value = false
  }

  watch([mode, method], clearAll)

  return {
    mode,
    method,
    inputText,
    outputText,
    error,
    hasOutput,
    hasCopied,
    copyOutput,
    clearAll,
  }
}
