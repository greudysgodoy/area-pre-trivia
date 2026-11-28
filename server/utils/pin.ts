import { timingSafeEqual } from 'node:crypto'

const MAX_PIN_LENGTH = 128

export function normalizePin(value: unknown): string | null {
  if (typeof value === 'string') return value
  if (typeof value === 'number' && Number.isSafeInteger(value) && value >= 0) return String(value)
  return null
}

export function comparePin(candidate: unknown, configuredPin: unknown): boolean {
  const expected = normalizePin(configuredPin)
  if (typeof candidate !== 'string' || !expected) return false
  if (candidate.length === 0 || candidate.length > MAX_PIN_LENGTH || expected.length > MAX_PIN_LENGTH) return false

  const candidateBuffer = Buffer.from(candidate)
  const expectedBuffer = Buffer.from(expected)
  return candidateBuffer.length === expectedBuffer.length
    && timingSafeEqual(candidateBuffer, expectedBuffer)
}
