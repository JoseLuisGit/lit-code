import { afterEach, describe, expect, it, vi } from 'vitest'
import { generateUuids } from '../../src/utils/uuid'

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('generateUuids', () => {
  it('generates a lowercase standard UUID v4 using the real crypto API', () => {
    const [uuid] = generateUuids(1)
    expect(uuid).toMatch(uuidPattern)
  })

  it('generates the maximum batch exactly once per UUID', () => {
    const randomUUID = vi.fn(() => '123e4567-e89b-42d3-a456-426614174000')
    vi.stubGlobal('crypto', { randomUUID })
    expect(generateUuids(1000)).toHaveLength(1000)
    expect(randomUUID).toHaveBeenCalledTimes(1000)
  })

  it.each([0, -1, 1.5, 1001, NaN, Infinity])(
    'rejects %s without calling crypto',
    (count) => {
      const randomUUID = vi.fn()
      vi.stubGlobal('crypto', { randomUUID })
      expect(() => generateUuids(count)).toThrow('Enter a whole number between 1 and 1,000.')
      expect(randomUUID).not.toHaveBeenCalled()
    },
  )

  it.each(['crypto missing', 'method missing'])('reports unsupported API: %s', (scenario) => {
    if (scenario === 'crypto missing') vi.stubGlobal('crypto', undefined)
    else vi.stubGlobal('crypto', {})
    expect(() => generateUuids(1)).toThrow(
      'UUID generation requires a compatible browser and a secure context (HTTPS or localhost).',
    )
  })

  it('propagates a generation failure without an insecure fallback', () => {
    const randomUUID = vi.fn()
      .mockReturnValueOnce('123e4567-e89b-42d3-a456-426614174000')
      .mockImplementationOnce(() => { throw new Error('Crypto unavailable') })
    vi.stubGlobal('crypto', { randomUUID })
    expect(() => generateUuids(3)).toThrow('Crypto unavailable')
    expect(randomUUID).toHaveBeenCalledTimes(2)
  })
})