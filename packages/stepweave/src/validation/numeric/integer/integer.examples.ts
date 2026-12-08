import assert from 'node:assert/strict'
// #region usage
import { createPipeline } from 'stepweave'
import { integer, number } from 'stepweave/validation'

const step = integer()
const pipeline = createPipeline({ mode: 'sync', steps: [number(), step] })
const result = pipeline.execute(4)
// #endregion usage
assert.deepEqual(result, { ok: true, value: 4 })
assert.deepEqual(pipeline.execute(1.5), { ok: false, error: [{ path: [], cause: { code: 'notInteger', payload: { value: 1.5 } } }] })
export const definition = step.definition
