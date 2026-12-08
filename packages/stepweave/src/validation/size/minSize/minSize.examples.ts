import assert from 'node:assert/strict'
// #region usage
import { createPipeline } from 'stepweave'
import { minSize } from 'stepweave/validation'

const step = minSize(3)
const pipeline = createPipeline({ mode: 'sync', steps: [step] })
const value = new Set([1, 2, 3])
const result = pipeline.execute(value)
// #endregion usage
assert.deepEqual(result, { ok: true, value })
const invalid = new Set([1, 2])
assert.deepEqual(pipeline.execute(invalid), { ok: false, error: [{ path: [], cause: { code: 'notMinSize', payload: { value: invalid, minimum: 3, size: 2 } } }] })
export const definition = step.definition
