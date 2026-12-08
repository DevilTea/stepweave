import assert from 'node:assert/strict'
// #region usage
import { createPipeline } from 'stepweave'
import { boolean } from 'stepweave/validation'

const step = boolean()
const pipeline = createPipeline({ mode: 'sync', steps: [step] })
const input = false
const result = pipeline.execute(input)
// #endregion usage
assert.deepEqual(result, { ok: true, value: input })
assert.deepEqual(pipeline.execute('false'), { ok: false, error: [{ path: [], cause: { code: 'notBoolean', payload: { value: 'false' } } }] })
export const definition = step.definition
