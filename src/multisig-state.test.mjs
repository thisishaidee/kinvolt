import { test } from 'node:test'
import assert from 'node:assert/strict'
import { priorExecutionTxFor } from './multisig-state.mjs'

const tx = 'https://explorer.solana.com/tx/ABC?cluster=devnet'
const legacyState = {
  steps: [
    { step: 'vault-transaction-create', transactionIndex: '2' },
    { step: 'vault-transaction-execute', tx },
  ],
}

test('prior execution tx attaches only to the same transactionIndex', () => {
  assert.equal(priorExecutionTxFor(legacyState, 2n), tx)
  assert.equal(priorExecutionTxFor(legacyState, '2'), tx)
  // --force-new-run creating a later proposal must not reuse the old tx.
  assert.equal(priorExecutionTxFor(legacyState, 3n), null)
  assert.equal(priorExecutionTxFor(legacyState, 4n), null)
})

test('explicit index/proposal on execute step must match', () => {
  const state = { steps: [{ step: 'vault-transaction-execute', transactionIndex: '5', proposalPda: 'PDA1', tx }] }
  assert.equal(priorExecutionTxFor(state, 5n, 'PDA1'), tx)
  assert.equal(priorExecutionTxFor(state, 5n, 'PDA2'), null)
  assert.equal(priorExecutionTxFor(state, 6n, 'PDA1'), null)
})

test('fails closed with no provable index', () => {
  assert.equal(priorExecutionTxFor({ steps: [{ step: 'vault-transaction-execute', tx }] }, 2n), null)
  assert.equal(priorExecutionTxFor(null, 2n), null)
  assert.equal(priorExecutionTxFor(legacyState, null), null)
})
