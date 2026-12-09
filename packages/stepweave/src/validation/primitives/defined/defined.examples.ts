import assert from 'node:assert/strict'
// #region usage
import { createPipeline } from 'stepweave'
import { defined } from 'stepweave/validation'

const step = defined()
const pipeline = createPipeline({ mode: 'sync', steps: [step] })
const result = pipeline.execute(null)
// #endregion usage
assert.deepEqual(result, { ok: true, value: null })
assert.deepEqual(pipeline.execute(undefined), { ok: false, error: [{ path: [], cause: { code: 'notDefined', payload: { value: undefined } } }] })
export const definition = step.definition
