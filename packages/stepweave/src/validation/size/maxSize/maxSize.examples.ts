import assert from 'node:assert/strict'
// #region usage
import { createPipeline } from 'stepweave'
import { maxSize } from 'stepweave/validation'

const step = maxSize(3)
const pipeline = createPipeline({ mode: 'sync', steps: [step] })
const value = new Set([1, 2])
const result = pipeline.execute(value)
// #endregion usage
assert.deepEqual(result, { ok: true, value })
const invalid = new Set([1, 2, 3, 4])
assert.deepEqual(pipeline.execute(invalid), { ok: false, error: [{ path: [], cause: { code: 'notMaxSize', payload: { value: invalid, maximum: 3, size: 4 } } }] })
export const definition = step.definition
