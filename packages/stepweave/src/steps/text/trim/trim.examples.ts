import assert from 'node:assert/strict'
// #region usage
import { createPipeline } from 'stepweave'
import { trim } from 'stepweave/steps'

const step = trim()
const pipeline = createPipeline({ mode: 'sync', steps: [step] })
const result = pipeline.execute('  hi  ')
// #endregion usage
assert.deepEqual(result, { ok: true, value: 'hi' })
assert.deepEqual(pipeline.execute('  '), { ok: true, value: '' })
export const definition = step.definition
