import assert from 'node:assert/strict'
// #region usage
import { createPipeline } from 'stepweave'
import { oneOf } from 'stepweave/validation'

const step = oneOf('a', 2)
const pipeline = createPipeline({ mode: 'sync', steps: [step] })
const result = pipeline.execute('a')
// #endregion usage
assert.deepEqual(result, { ok: true, value: 'a' })
assert.deepEqual(pipeline.execute('b'), { ok: false, error: [{ path: [], cause: { code: 'notOneOf', payload: { value: 'b', expectedValues: ['a', 2] } } }] })
export const definition = step.definition
