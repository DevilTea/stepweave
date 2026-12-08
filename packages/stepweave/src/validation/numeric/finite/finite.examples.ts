import assert from 'node:assert/strict'
// #region usage
import { createPipeline } from 'stepweave'
import { finite, number } from 'stepweave/validation'

const step = finite()
const pipeline = createPipeline({ mode: 'sync', steps: [number(), step] })
const result = pipeline.execute(1.5)
// #endregion usage
assert.deepEqual(result, { ok: true, value: 1.5 })
assert.deepEqual(pipeline.execute(Infinity), { ok: false, error: [{ path: [], cause: { code: 'notFinite', payload: { value: Infinity } } }] })
export const definition = step.definition
