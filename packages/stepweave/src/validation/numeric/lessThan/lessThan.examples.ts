import assert from 'node:assert/strict'
// #region usage
import { createPipeline } from 'stepweave'
import { lessThan, number } from 'stepweave/validation'

const step = lessThan(3)
const pipeline = createPipeline({ mode: 'sync', steps: [number(), step] })
const result = pipeline.execute(2)
// #endregion usage
assert.deepEqual(result, { ok: true, value: 2 })
assert.deepEqual(pipeline.execute(3), { ok: false, error: [{ path: [], cause: { code: 'notLessThan', payload: { value: 3, maximum: 3 } } }] })
export const definition = step.definition
