import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  isPoolIncompleteError, isInvalidProposalStatusError, expectedFailureResult,
} from './expected-failure.mjs'

test('only the specific expected program error passes a failure check', () => {
  assert.equal(isPoolIncompleteError(new Error('Pool is incompleted')), true)
  assert.equal(isPoolIncompleteError(new Error('custom program error: 0x177e')), true)
  assert.equal(isPoolIncompleteError(new Error('fetch failed: network timeout')), false)
  assert.equal(isPoolIncompleteError(new Error('Transaction simulation failed')), false)
  assert.equal(isInvalidProposalStatusError(new Error('Invalid proposal status')), true)
  assert.equal(isInvalidProposalStatusError(new Error('fetch failed: network timeout')), false)
  assert.match(
    expectedFailureResult(new Error('network timeout'), isInvalidProposalStatusError, 'threshold'),
    /UNEXPECTED ERROR/)
  assert.match(
    expectedFailureResult(new Error('Invalid proposal status'), isInvalidProposalStatusError, 'threshold'),
    /FAILED AS EXPECTED/)
})
