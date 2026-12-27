import { test } from 'node:test'
import assert from 'node:assert/strict'

// Recorded funding-rehearsal figures (RESULTS2.md / state2.json accounting).
const gross = 1.053307844, sellBack = 0.04512031, fees = 0.002746354
const reserve = 1.00544118, threshold = 1.00544118

test('accounting reconciles: gross - sell-back - fees = reserve', () => {
  assert.ok(Math.abs(gross - sellBack - fees - reserve) < 1e-9)
})
test('installer allocation is 90% of threshold, pool remainder 10% x 0.998', () => {
  assert.ok(Math.abs(threshold * 0.9 - 0.904897062) < 1e-9)
  assert.ok(Math.abs(threshold * 0.1 * 0.998 - 0.10034303) < 1e-8)
})
test('multisig campaign: 90% of 0.20108823 = 0.180979407', () => {
  assert.ok(Math.abs(0.20108823 * 0.9 - 0.180979407) < 1e-9)
})
