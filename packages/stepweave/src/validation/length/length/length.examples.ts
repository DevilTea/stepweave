import assert from 'node:assert/strict'
// #region usage
import { createPipeline } from 'stepweave'
import { length } from 'stepweave/validation'

const step = length(3)
const pipeline = createPipeline({ mode: 'sync', steps: [step] })
const value = 'aaa'
const result = pipeline.execute(value)
// #endregion usage
assert.deepEqual(result, { ok: true, value })
const invalid = 'aa'
assert.deepEqual(pipeline.execute(invalid), { ok: false, error: [{ path: [], cause: { code: 'notLength', payload: { value: invalid, expected: 3, length: 2 } } }] })
export const definition = step.definition
