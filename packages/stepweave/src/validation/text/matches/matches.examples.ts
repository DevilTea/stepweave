import assert from 'node:assert/strict'
// #region usage
import { createPipeline } from 'stepweave'
import { matches } from 'stepweave/validation'

const step = matches(/^he/i)
const pipeline = createPipeline({ mode: 'sync', steps: [step] })
const value = 'Hello'
const result = pipeline.execute(value)
// #endregion usage
assert.deepEqual(result, { ok: true, value })
const invalid = 'world'
assert.deepEqual(pipeline.execute(invalid), { ok: false, error: [{ path: [], cause: { code: 'notMatches', payload: { value: invalid, source: '^he', flags: 'i' } } }] })
export const definition = step.definition
