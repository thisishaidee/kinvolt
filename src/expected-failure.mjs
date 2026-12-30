// Classify an expected on-chain failure. A network error, timeout or any
// other unexpected error must never be recorded as a passed check: only
// the specific program error the check is designed to trigger counts.
export function errorText(error) {
  const parts = [String(error?.message || error || '')]
  try { parts.push(JSON.stringify(error, Object.getOwnPropertyNames(error ?? {}))) } catch {}
  if (Array.isArray(error?.logs)) parts.push(error.logs.join('\n'))
  if (error?.cause) parts.push(errorText(error.cause))
  return parts.join('\n')
}

// DBC partnerWithdrawMigrationFee before graduation must fail with
// PoolIsIncompleted (Anchor custom error 6014 / 0x177e).
export const isPoolIncompleteError = (error) =>
  /PoolIsIncompleted|Pool is incompleted|custom program error: 0x177e\b|\b6014\b/.test(errorText(error))

// Squads vaultTransactionExecute below the approval threshold must fail
// with Invalid proposal status.
export const isInvalidProposalStatusError = (error) =>
  /Invalid proposal status/.test(errorText(error))

export function expectedFailureResult(error, matches, label) {
  return matches(error)
    ? `FAILED AS EXPECTED (${label})`
    : 'FAILED WITH UNEXPECTED ERROR (check not passed)'
}
