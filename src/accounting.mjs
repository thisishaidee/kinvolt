// Kinvolt campaign accounting helpers.
//
// Gross contributions are not the installation reserve: sell-back proceeds
// leave the reserve and trading fees are deducted. At graduation, the
// configured migration fee is allocated to installation funding and the
// remainder seeds the post-graduation pool, less the protocol liquidity
// migration fee used in the recorded demonstration.

function assertAmount(name, value) {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
    throw new TypeError(`${name} must be a finite number greater than or equal to 0`)
  }
}

function assertPercentage(name, value) {
  assertAmount(name, value)
  if (value > 100) throw new TypeError(`${name} must not exceed 100`)
}

/**
 * Reconcile the current reserve from gross contributions.
 * reserve = gross - sell-back proceeds - trading fees
 */
export function reconcile(gross, sellBack, fees) {
  assertAmount('gross', gross)
  assertAmount('sellBack', sellBack)
  assertAmount('fees', fees)
  return gross - sellBack - fees
}

/** Detailed reconciliation, useful for dashboards and evidence records. */
export function reconcileCampaign({ gross, sellBack, fees } = {}) {
  const reserve = reconcile(gross, sellBack, fees)
  return { gross, sellBack, fees, reserve }
}

/**
 * Amount allocated to installation at graduation.
 * The demonstration configures a 90% migration fee.
 */
export function installerAllocation(threshold, migrationFeePercentage = 90) {
  assertAmount('threshold', threshold)
  assertPercentage('migrationFeePercentage', migrationFeePercentage)
  return threshold * (migrationFeePercentage / 100)
}

/**
 * Amount remaining for the post-graduation pool after the migration fee
 * and the protocol liquidity migration fee. The recorded demonstration
 * uses a 90% migration fee and a 0.2% protocol fee on the remainder.
 */
export function poolRemainder(
  threshold,
  migrationFeePercentage = 90,
  protocolLiquidityFeePercentage = 0.2,
) {
  assertAmount('threshold', threshold)
  assertPercentage('migrationFeePercentage', migrationFeePercentage)
  assertPercentage('protocolLiquidityFeePercentage', protocolLiquidityFeePercentage)
  const remainderBeforeProtocolFee = threshold * (1 - migrationFeePercentage / 100)
  return remainderBeforeProtocolFee * (1 - protocolLiquidityFeePercentage / 100)
}
