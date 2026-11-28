import assert from 'node:assert/strict'
import test from 'node:test'
import { comparePin, normalizePin } from '../server/utils/pin.ts'

test('compares the configured PIN without returning or logging it', () => {
  assert.equal(comparePin('246810', '246810'), true)
  assert.equal(comparePin('246811', '246810'), false)
  assert.equal(comparePin(undefined, '246810'), false)
})

test('accepts a numeric PIN value returned by environment config parsing', () => {
  assert.equal(comparePin('777554', 777554 as unknown as string), true)
  assert.equal(normalizePin(777554), '777554')
  assert.equal(normalizePin(Number.MAX_SAFE_INTEGER + 1), null)
  assert.equal(normalizePin(true), null)
})

test('rejects empty, oversized, and mismatched PIN values', () => {
  assert.equal(comparePin('', '246810'), false)
  assert.equal(comparePin('x'.repeat(129), '246810'), false)
  assert.equal(comparePin('246810', ''), false)
})
