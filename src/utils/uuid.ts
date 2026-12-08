export const MAX_UUID_COUNT = 1000

export function generateUuids(count: number): string[] {
  if (!Number.isInteger(count) || count < 1 || count > MAX_UUID_COUNT) {
    throw new Error('Enter a whole number between 1 and 1,000.')
  }

  const uuid = globalThis.crypto?.randomUUID
  if (typeof uuid !== 'function') {
    throw new Error(
      'UUID generation requires a compatible browser and a secure context (HTTPS or localhost).',
    )
  }

  const results: string[] = []
  for (let index = 0; index < count; index++) {
    results.push(uuid.call(globalThis.crypto))
  }
  return results
}