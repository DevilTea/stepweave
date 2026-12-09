import assert from 'node:assert/strict'
// #region usage
import { createPipeline } from 'stepweave'
import { hasValue } from 'stepweave/validation'

const step = hasValue(2)
const pipeline = createPipeline({ mode: 'sync', steps: [step] })
const value = new Map([['id', 2]])
const result = pipeline.execute(value)
// #endregion usage
assert.deepEqual(result, { ok: true, value })
const invalid = new Map([['id', 1]])
assert.deepEqual(pipeline.execute(invalid), { ok: false, error: [{ path: [], cause: { code: 'notHasValue', payload: { value: invalid, expected: 2 } } }] })
export const definition = step.definition
