import assert from 'node:assert/strict'
// #region usage
import { createPipeline } from 'stepweave'
import { string } from 'stepweave/validation'

const step = string()
const pipeline = createPipeline({ mode: 'sync', steps: [step] })
const result = pipeline.execute('hi')
// #endregion usage
assert.deepEqual(result, { ok: true, value: 'hi' })
assert.deepEqual(pipeline.execute(1), { ok: false, error: [{ path: [], cause: { code: 'notText', payload: { value: 1 } } }] })
export const definition = step.definition
