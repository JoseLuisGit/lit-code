import { describe, it, expect } from 'vitest'
import {
  encodeUrl,
  decodeUrl,
  URL_SPECIAL_CHARACTERS,
  type UrlMethod,
} from '../../src/utils/url-encoder'

const METHODS: UrlMethod[] = ['component', 'uri']

describe('encodeUrl', () => {
  it('encodes spaces as %20 with component', () => {
    expect(encodeUrl('hello world', 'component')).toBe('hello%20world')
  })

  it('preserves reserved URL characters with uri method', () => {
    expect(encodeUrl('https://a.com/p?q=1&x=2', 'uri')).toBe('https://a.com/p?q=1&x=2')
  })

  it('encodes reserved characters with component method', () => {
    expect(encodeUrl('a/b?c=1&d=2', 'component')).toBe('a%2Fb%3Fc%3D1%26d%3D2')
  })
})

describe('decodeUrl', () => {
  it('decodes percent-encoded text', () => {
    expect(decodeUrl('hello%20world', 'component')).toBe('hello world')
  })

  it('round-trips UTF-8 (accents and emoji) for both methods', () => {
    const text = '🎉 mañana — café'
    for (const method of METHODS) {
      expect(decodeUrl(encodeUrl(text, method), method)).toBe(text)
    }
  })

  it('throws on malformed percent sequences for both methods', () => {
    for (const method of METHODS) {
      expect(() => decodeUrl('%zz', method)).toThrow()
    }
  })
})

describe('URL_SPECIAL_CHARACTERS', () => {
  it('covers the expected special characters', () => {
    const chars = URL_SPECIAL_CHARACTERS.map(entry => entry.char)
    expect(chars).toContain(' ')
    expect(chars).toContain('&')
    expect(chars).toContain('/')
    expect(chars).toContain('@')
  })

  it('stores the encoded form matching encodeUrl for each method', () => {
    for (const entry of URL_SPECIAL_CHARACTERS) {
      expect(entry.component).toBe(encodeUrl(entry.char, 'component'))
      expect(entry.uri).toBe(encodeUrl(entry.char, 'uri'))
    }
  })

  it('shows the method difference for reserved characters', () => {
    const slash = URL_SPECIAL_CHARACTERS.find(entry => entry.char === '/')
    expect(slash?.component).toBe('%2F')
    expect(slash?.uri).toBe('/')
  })

  it('gives every entry a non-empty name', () => {
    for (const entry of URL_SPECIAL_CHARACTERS) {
      expect(entry.name.length, entry.char).toBeGreaterThan(0)
    }
  })
})
