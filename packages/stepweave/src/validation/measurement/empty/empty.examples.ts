import assert from 'node:assert/strict'
// #region usage
import { createPipeline } from 'stepweave'
import { empty } from 'stepweave/validation'

const step = empty('size')
const pipeline = createPipeline({ mode: 'sync', steps: [step] })
const value = new Set<number>()
const result = pipeline.execute(value)
// #endregion usage
assert.deepEqual(result, { ok: true, value })
const invalid = new Set<number>([1])
assert.deepEqual(pipeline.execute(invalid), { ok: false, error: [{ path: [], cause: { code: 'notEmpty', payload: { value: invalid, property: 'size', observed: 1 } } }] })
export const definition = step.definition
