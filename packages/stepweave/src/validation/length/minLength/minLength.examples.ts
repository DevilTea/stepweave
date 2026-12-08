import assert from 'node:assert/strict'
// #region usage
import { createPipeline } from 'stepweave'
import { minLength } from 'stepweave/validation'

const step = minLength(3)
const pipeline = createPipeline({ mode: 'sync', steps: [step] })
const result = pipeline.execute('abc')
// #endregion usage
assert.deepEqual(result, { ok: true, value: 'abc' })
assert.deepEqual(pipeline.execute('ab'), { ok: false, error: [{ path: [], cause: { code: 'tooShort', payload: { value: 'ab', minimum: 3 } } }] })
export const definition = step.definition
