import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  allocateHouseholdCredits,
  equalHouseholdAllocation,
  supporterEntitlement,
} from './allocation.mjs'

test('verified households receive an equal base allocation from the pool', () => {
  assert.equal(equalHouseholdAllocation(500, 10), 50)

  const allocations = allocateHouseholdCredits({
    availableKwh: 500,
    verifiedHouseholds: Array.from({ length: 10 }, (_, i) => `Household ${i + 1}`),
  })
  assert.equal(allocations.length, 10)
  assert.ok(allocations.every(({ creditKwh }) => creditKwh === 50))
  assert.equal(
    allocations.reduce((total, { creditKwh }) => total + creditKwh, 0),
    500,
  )
})

test('allocation is household-based, not contribution-weighted', () => {
  const allocations = allocateHouseholdCredits({
    availableKwh: 90,
    verifiedHouseholds: [
      { wallet: 'household-a', contributionSol: 1 },
      { wallet: 'household-b', contributionSol: 0.01 },
      { wallet: 'household-c', contributionSol: 0 },
    ],
  })
  assert.deepEqual(
    allocations.map(({ household, creditKwh }) => [household, creditKwh]),
    [
      ['household-a', 30],
      ['household-b', 30],
      ['household-c', 30],
    ],
  )
})

test('supporters receive token and public record, not electricity rights', () => {
  assert.deepEqual(supporterEntitlement(), {
    campaignToken: true,
    publicContributionRecord: true,
    electricityRights: false,
    powerCreditsKwh: 0,
    contributionBuysCredits: false,
  })
})

test('allocation rejects invalid pools and household lists', () => {
  assert.throws(() => equalHouseholdAllocation(-1, 10), /availableKwh/)
  assert.throws(() => equalHouseholdAllocation(500, 0), /verifiedHouseholdCount/)
  assert.throws(
    () => allocateHouseholdCredits({ availableKwh: 500, verifiedHouseholds: [] }),
    /verifiedHouseholds/,
  )
  assert.throws(
    () => allocateHouseholdCredits({
      availableKwh: 500,
      verifiedHouseholds: ['Household 1', 'Household 1'],
    }),
    /duplicates/,
  )
})
