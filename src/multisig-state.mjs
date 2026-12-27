// Guard against attaching a prior run's execution transaction to a
// different multisig proposal (e.g. under --force-new-run, which reuses
// wallets/pool but may create a later proposal index).
//
// The prior execution tx is returned only when the prior state proves it
// belongs to the SAME transactionIndex (and proposal, when recorded).
// Legacy state files record transactionIndex on the preceding
// 'vault-transaction-create' step rather than on the execute step, so
// that is used as the index source. No provable match -> null (fail closed).
export function priorExecutionTxFor(priorState, transactionIndex, proposalPda = null) {
  const steps = Array.isArray(priorState?.steps) ? priorState.steps : []
  const wantedIndex = transactionIndex?.toString()
  if (!wantedIndex) return null
  for (let i = steps.length - 1; i >= 0; i--) {
    const step = steps[i]
    if (step?.step !== 'vault-transaction-execute') continue
    if (typeof step.tx !== 'string' || !step.tx.includes('/tx/')) continue
    let stepIndex = step.transactionIndex?.toString() ?? null
    if (!stepIndex) {
      for (let j = i - 1; j >= 0; j--) {
        if (steps[j]?.step === 'vault-transaction-create' && steps[j].transactionIndex != null) {
          stepIndex = steps[j].transactionIndex.toString()
          break
        }
      }
    }
    if (stepIndex !== wantedIndex) return null
    const stepProposal = step.proposalPda ?? step.proposal ?? null
    if (proposalPda && stepProposal && String(stepProposal) !== String(proposalPda)) return null
    return step.tx
  }
  return null
}
