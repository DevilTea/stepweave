import assert from 'node:assert/strict'
// #region usage
import { createPipeline } from 'stepweave'
import { maxLength } from 'stepweave/validation'

const step = maxLength(3)
const pipeline = createPipeline({ mode: 'sync', steps: [step] })
const value = 'aa'
const result = pipeline.execute(value)
// #endregion usage
assert.deepEqual(result, { ok: true, value })
const invalid = 'aaaa'
assert.deepEqual(pipeline.execute(invalid), { ok: false, error: [{ path: [], cause: { code: 'notMaxLength', payload: { value: invalid, maximum: 3, length: 4 } } }] })
export const definition = step.definition
