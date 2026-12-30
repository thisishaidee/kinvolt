import { test } from 'node:test'
import assert from 'node:assert/strict'
import { generateKeyPairSigner } from '@solana/kit'
import { HouseholdRegistry, signRedeem, redeemExpiry } from './registry.mjs'

test('verified household redeems with valid signature; unverified rejected', async () => {
  const reg = new HouseholdRegistry('compound-001-devnet')
  const h1 = await generateKeyPairSigner()
  const stranger = await generateKeyPairSigner()
  reg.addHousehold(h1.address, 'Household 1', 50) // simulated kWh
  const expiresAt = redeemExpiry()

  // verified + valid signature -> succeeds
  const sig = await signRedeem(h1, reg.campaignId, 12.5, 'n1', expiresAt)
  const ok = reg.redeem({ wallet: h1.address, kwh: 12.5, nonce: 'n1', signature: sig, expiresAt })
  assert.equal(ok.ok, true)
  assert.equal(ok.remainingKwh, 37.5)

  // replay same nonce -> rejected
  const replay = reg.redeem({ wallet: h1.address, kwh: 12.5, nonce: 'n1', signature: sig, expiresAt })
  assert.equal(replay.ok, false)
  assert.match(replay.reason, /replay/)

  // unverified wallet, even with its own valid signature -> rejected
  const sig2 = await signRedeem(stranger, reg.campaignId, 5, 'n2', expiresAt)
  const no = reg.redeem({ wallet: stranger.address, kwh: 5, nonce: 'n2', signature: sig2, expiresAt })
  assert.equal(no.ok, false)
  assert.match(no.reason, /not a verified household/)

  // verified wallet but signature from another key -> rejected
  const sig3 = await signRedeem(stranger, reg.campaignId, 5, 'n3', expiresAt)
  const forged = reg.redeem({ wallet: h1.address, kwh: 5, nonce: 'n3', signature: sig3, expiresAt })
  assert.equal(forged.ok, false)
  assert.match(forged.reason, /invalid wallet signature/)

  // over-balance -> rejected
  const sig4 = await signRedeem(h1, reg.campaignId, 100, 'n4', expiresAt)
  const over = reg.redeem({ wallet: h1.address, kwh: 100, nonce: 'n4', signature: sig4, expiresAt })
  assert.equal(over.ok, false)
  assert.match(over.reason, /insufficient/)

  assert.equal(reg.balanceKwh(h1.address), 37.5)
  assert.equal(reg.balanceKwh(stranger.address), null)

  // invalid inputs are rejected/thrown, never silently accepted
  assert.throws(() => reg.addHousehold(h1.address, 'Duplicate', 10), /already registered/)
  assert.throws(() => reg.addHousehold(stranger.address, 'Bad credit', -1), /creditKwh/)
  assert.throws(() => reg.addHousehold('', 'No wallet', 10), /wallet/)
  const nan = reg.redeem({ wallet: h1.address, kwh: Number.NaN, nonce: 'n5', signature: sig, expiresAt })
  assert.equal(nan.ok, false)
  assert.match(nan.reason, /finite positive/)
  const noNonce = reg.redeem({ wallet: h1.address, kwh: 1, nonce: '', signature: sig, expiresAt })
  assert.equal(noNonce.ok, false)
  assert.match(noNonce.reason, /nonce is required/)
  // failed attempts must not consume balance
  assert.equal(reg.balanceKwh(h1.address), 37.5)
})

import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

test('file-backed registry survives restart: balance + nonce replay protection', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kinvolt-registry-'))
  const statePath = path.join(dir, 'nested', 'registry-state.json')
  const h1 = await generateKeyPairSigner()
  const reg = new HouseholdRegistry('compound-001-devnet', { statePath })
  reg.addHousehold(h1.address, 'Household 1', 50)
  const expiresAt = redeemExpiry()
  const sig = await signRedeem(h1, reg.campaignId, 12.5, 'persist-n1', expiresAt)
  assert.equal(reg.redeem({ wallet: h1.address, kwh: 12.5, nonce: 'persist-n1', signature: sig, expiresAt }).ok, true)
  assert.equal(fs.existsSync(statePath), true)
  assert.equal(fs.readdirSync(path.dirname(statePath)).some((f) => f.includes('.tmp-')), false)

  // simulated restart: new instance loads persisted state
  const reg2 = new HouseholdRegistry('compound-001-devnet', { statePath })
  assert.equal(reg2.balanceKwh(h1.address), 37.5)
  const replay = reg2.redeem({ wallet: h1.address, kwh: 12.5, nonce: 'persist-n1', signature: sig, expiresAt })
  assert.equal(replay.ok, false)
  assert.match(replay.reason, /replay/)
  assert.equal(reg2.balanceKwh(h1.address), 37.5)
  assert.throws(() => new HouseholdRegistry('other-campaign', { statePath }), /campaign mismatch/)
  fs.rmSync(dir, { recursive: true, force: true })
})

test('expired or far future redemption signatures are rejected; log is capped', async () => {
  const reg = new HouseholdRegistry('compound-001-devnet', { maxLogEntries: 5 })
  const h1 = await generateKeyPairSigner()
  reg.addHousehold(h1.address, 'Household 1', 50)
  const past = Math.floor(Date.now() / 1000) - 60
  const sigPast = await signRedeem(h1, reg.campaignId, 5, 'exp-1', past)
  const expired = reg.redeem({ wallet: h1.address, kwh: 5, nonce: 'exp-1', signature: sigPast, expiresAt: past })
  assert.equal(expired.ok, false)
  assert.match(expired.reason, /expired/)
  const far = Math.floor(Date.now() / 1000) + 3600
  const sigFar = await signRedeem(h1, reg.campaignId, 5, 'exp-2', far)
  const tooFar = reg.redeem({ wallet: h1.address, kwh: 5, nonce: 'exp-2', signature: sigFar, expiresAt: far })
  assert.equal(tooFar.ok, false)
  assert.match(tooFar.reason, /too far/)
  const noExpiry = reg.redeem({ wallet: h1.address, kwh: 5, nonce: 'exp-3', signature: sigFar })
  assert.equal(noExpiry.ok, false)
  assert.match(noExpiry.reason, /expiry is required/)
  for (let i = 0; i < 20; i++) {
    reg.redeem({ wallet: 'stranger', kwh: 1, nonce: `spam-${i}`, signature: sigFar, expiresAt: redeemExpiry() })
  }
  assert.equal(reg.log.length, 5)
  assert.equal(reg.balanceKwh(h1.address), 50)
})
