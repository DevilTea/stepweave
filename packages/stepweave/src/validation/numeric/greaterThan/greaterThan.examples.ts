import assert from 'node:assert/strict'
// #region usage
import { createPipeline } from 'stepweave'
import { greaterThan, number } from 'stepweave/validation'

const step = greaterThan(3)
const pipeline = createPipeline({ mode: 'sync', steps: [number(), step] })
const result = pipeline.execute(4)
// #endregion usage
assert.deepEqual(result, { ok: true, value: 4 })
assert.deepEqual(pipeline.execute(3), { ok: false, error: [{ path: [], cause: { code: 'notGreaterThan', payload: { value: 3, minimum: 3 } } }] })
export const definition = step.definition
