// Completed-run guard for devnet transaction scripts.
//
// A recorded run's state file is evidence: rerunning a script must never
// silently overwrite it. If the canonical state file records the completion
// step, the script refuses to run unless --force-new-run is passed, and a
// forced run writes a timestamped state file instead.
import fs from 'node:fs'

export function resolveStateFile({ completedFile, baseName, completionStep, argv = process.argv, now = new Date() }) {
  const forceNewRun = argv.includes('--force-new-run')
  let priorState = null
  if (fs.existsSync(completedFile)) {
    try { priorState = JSON.parse(fs.readFileSync(completedFile, 'utf8')) } catch { priorState = null }
  }
  const priorRunCompleted = Array.isArray(priorState?.steps) &&
    priorState.steps.some((step) => step.step === completionStep)
  if (priorRunCompleted && !forceNewRun) {
    return {
      refused: true,
      priorRunCompleted,
      forceNewRun,
      priorState,
      stateFile: completedFile,
      message: `Refusing to rerun: ${baseName}.json records a completed run and would be overwritten. ` +
        'Re-run with --force-new-run to write a timestamped state file instead.',
    }
  }
  const stateFile = priorRunCompleted
    ? new URL(`../${baseName}-${now.toISOString().replace(/[:.]/g, '-')}.json`, import.meta.url)
    : completedFile
  return { refused: false, priorRunCompleted, forceNewRun, priorState, stateFile, message: null }
}

export function guardCompletedState(options) {
  const resolved = resolveStateFile(options)
  if (resolved.refused) {
    console.error(resolved.message)
    process.exit(2)
  }
  return resolved
}
