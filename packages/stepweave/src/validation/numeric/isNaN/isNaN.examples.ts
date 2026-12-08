import assert from 'node:assert/strict'
// #region usage
import { createPipeline } from 'stepweave'
import { isNaN, number } from 'stepweave/validation'

const step = isNaN()
const pipeline = createPipeline({ mode: 'sync', steps: [number(), step] })
const result = pipeline.execute(Number.NaN)
// #endregion usage
assert.deepEqual(result, { ok: true, value: Number.NaN })
assert.deepEqual(pipeline.execute(0), { ok: false, error: [{ path: [], cause: { code: 'notNaN', payload: { value: 0 } } }] })
export const definition = step.definition
