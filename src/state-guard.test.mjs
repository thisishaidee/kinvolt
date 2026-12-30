import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { resolveStateFile } from './state-guard.mjs'

function fixture(steps) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kinvolt-state-guard-'))
  const file = path.join(dir, 'state.json')
  if (steps !== null) fs.writeFileSync(file, JSON.stringify({ steps }))
  return pathToFileURL(file)
}

test('no prior state file: canonical file is used', () => {
  const completedFile = fixture(null)
  const r = resolveStateFile({ completedFile, baseName: 'state', completionStep: 'pay-installer', argv: [] })
  assert.equal(r.refused, false)
  assert.equal(r.priorRunCompleted, false)
  assert.equal(r.stateFile, completedFile)
})

test('incomplete prior run: canonical file is used (resume allowed)', () => {
  const completedFile = fixture([{ step: 'curve-built' }])
  const r = resolveStateFile({ completedFile, baseName: 'state', completionStep: 'pay-installer', argv: [] })
  assert.equal(r.refused, false)
  assert.equal(r.stateFile, completedFile)
})

test('completed prior run without --force-new-run: refused', () => {
  const completedFile = fixture([{ step: 'pay-installer' }])
  const r = resolveStateFile({ completedFile, baseName: 'state', completionStep: 'pay-installer', argv: [] })
  assert.equal(r.refused, true)
  assert.match(r.message, /--force-new-run/)
})

test('completed prior run with --force-new-run: timestamped file, canonical untouched', () => {
  const completedFile = fixture([{ step: 'registry-demo' }])
  const r = resolveStateFile({
    completedFile, baseName: 'state2', completionStep: 'registry-demo',
    argv: ['node', 'rehearsal.mjs', '--force-new-run'],
    now: new Date('2026-12-30T08:54:46.000Z'),
  })
  assert.equal(r.refused, false)
  assert.match(r.stateFile.pathname, /state2-2026-12-30T08-54-46-000Z\.json$/)
  assert.notEqual(r.stateFile, completedFile)
})

test('corrupt prior state file: not treated as completed', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kinvolt-state-guard-'))
  const file = path.join(dir, 'state.json')
  fs.writeFileSync(file, 'not json')
  const r = resolveStateFile({ completedFile: pathToFileURL(file), baseName: 'state', completionStep: 'pay-installer', argv: [] })
  assert.equal(r.refused, false)
  assert.equal(r.priorRunCompleted, false)
})
