import assert from 'node:assert/strict'
// #region usage
import { createPipeline } from 'stepweave'
import { nonNullish } from 'stepweave/validation'

const step = nonNullish()
const pipeline = createPipeline({ mode: 'sync', steps: [step] })
const result = pipeline.execute(0)
// #endregion usage
assert.deepEqual(result, { ok: true, value: 0 })
assert.deepEqual(pipeline.execute(null), { ok: false, error: [{ path: [], cause: { code: 'notNonNullish', payload: { value: null } } }] })
export const definition = step.definition
