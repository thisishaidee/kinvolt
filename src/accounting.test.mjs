import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  installerAllocation,
  installerAllocationLamports,
  poolRemainder,
  reconcile,
  reconcileCampaign,
} from './accounting.mjs'

// Recorded funding-rehearsal figures (RESULTS2.md / state2.json accounting).
const gross = 1.053307844, sellBack = 0.04512031, fees = 0.002746354
const reserve = 1.00544118, threshold = 1.00544118

test('accounting reconciles: gross - sell-back - fees = reserve', () => {
  assert.ok(Math.abs(reconcile(gross, sellBack, fees) - reserve) < 1e-9)
  assert.deepEqual(reconcileCampaign({ gross, sellBack, fees }), {
    gross,
    sellBack,
    fees,
    reserve: reconcile(gross, sellBack, fees),
  })
})

test('installer allocation is 90% of threshold, pool remainder 10% x 0.998', () => {
  assert.ok(Math.abs(installerAllocation(threshold) - 0.904897062) < 1e-9)
  assert.ok(Math.abs(poolRemainder(threshold) - 0.10034303) < 1e-8)
})

test('multisig campaign: 90% of 0.20108823 = 0.180979407', () => {
  assert.ok(Math.abs(installerAllocation(0.20108823) - 0.180979407) < 1e-9)
})

test('accounting helpers reject invalid inputs', () => {
  assert.throws(() => reconcile(-1, 0, 0), /gross/)
  assert.throws(() => installerAllocation(1, 101), /migrationFeePercentage/)
  assert.throws(() => poolRemainder(Number.NaN), /threshold/)
})

test('installer allocation in lamports is bigint-safe', () => {
  assert.equal(installerAllocationLamports(1_005_441_180n), 904_897_062n)
  assert.equal(installerAllocationLamports(201_088_230n), 180_979_407n)
  assert.equal(installerAllocationLamports(101n), 90n) // truncates
  assert.equal(installerAllocationLamports(100n, 100), 100n)
  assert.equal(installerAllocationLamports(100n, 0n), 0n)
  assert.throws(() => installerAllocationLamports(100), /thresholdLamports/)
  assert.throws(() => installerAllocationLamports(-1n), /thresholdLamports/)
  assert.throws(() => installerAllocationLamports(100n, 90.5), /pct/)
  assert.throws(() => installerAllocationLamports(100n, 101), /pct/)
})
