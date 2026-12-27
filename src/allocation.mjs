// Kinvolt household power-credit allocation model.
//
// Power credits are allocated by verified-household eligibility, not by
// contribution size. A shared roof serves the households who live under it,
// so each verified household receives an equal base allocation from the
// available kWh pool for the allocation period. Contributing more does not
// buy more credits, and an external supporter does not receive electricity
// rights merely for funding a campaign.
//
// Supporters receive the campaign token distributed through the funding
// campaign and a public contribution record. The token and record do not
// confer household power credits or access to the electricity supply.

function assertAvailableKwh(availableKwh) {
  if (typeof availableKwh !== 'number' || !Number.isFinite(availableKwh) || availableKwh < 0) {
    throw new TypeError('availableKwh must be a finite number greater than or equal to 0')
  }
}

function householdId(household, index) {
  if (typeof household === 'string' && household.trim()) return household
  if (household && typeof household === 'object') {
    const id = household.wallet ?? household.address ?? household.id ?? household.label
    if (typeof id === 'string' && id.trim()) return id
  }
  throw new TypeError(`verifiedHouseholds[${index}] must identify a verified household`)
}

/**
 * Equal base credit allocation for each verified household.
 *
 * This is intentionally not contribution-weighted: eligibility comes from
 * being a verified household in the compound, and the available pool is
 * divided equally among those households.
 */
export function equalHouseholdAllocation(availableKwh, verifiedHouseholdCount) {
  assertAvailableKwh(availableKwh)
  if (!Number.isInteger(verifiedHouseholdCount) || verifiedHouseholdCount <= 0) {
    throw new TypeError('verifiedHouseholdCount must be a positive integer')
  }
  return availableKwh / verifiedHouseholdCount
}

/**
 * Allocate an available kWh pool equally across verified households.
 *
 * @param {{availableKwh:number, verifiedHouseholds:Array<string|object>}} input
 * @returns {Array<{household:string, creditKwh:number, basis:string}>}
 */
export function allocateHouseholdCredits({ availableKwh, verifiedHouseholds } = {}) {
  assertAvailableKwh(availableKwh)
  if (!Array.isArray(verifiedHouseholds) || verifiedHouseholds.length === 0) {
    throw new TypeError('verifiedHouseholds must be a non-empty array')
  }

  const households = verifiedHouseholds.map(householdId)
  if (new Set(households).size !== households.length) {
    throw new TypeError('verifiedHouseholds must not contain duplicates')
  }

  const creditKwh = equalHouseholdAllocation(availableKwh, households.length)
  return households.map((household) => ({
    household,
    creditKwh,
    basis: 'equal-verified-household',
  }))
}

/**
 * What an external supporter receives for funding a campaign.
 *
 * A supporter may also be a verified household, but that separate status —
 * not the contribution — is what makes them eligible for power credits.
 */
export function supporterEntitlement() {
  return {
    campaignToken: true,
    publicContributionRecord: true,
    electricityRights: false,
    powerCreditsKwh: 0,
    contributionBuysCredits: false,
  }
}
