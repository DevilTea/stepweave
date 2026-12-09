import assert from 'node:assert/strict'
// #region usage
import { createPipeline } from 'stepweave'
import { array, string } from 'stepweave/validation'

const item = createPipeline({ mode: 'sync', steps: [string()] })
const step = array(item, 'collect-all')
const pipeline = createPipeline({ mode: 'sync', steps: [step] })
const result = pipeline.execute(['a', 'b'])
// #endregion usage
assert.deepEqual(result, { ok: true, value: ['a', 'b'] })
assert.deepEqual(pipeline.execute([1, 2]), { ok: false, error: [{ path: [0], cause: { code: 'notText', payload: { value: 1 } } }, { path: [1], cause: { code: 'notText', payload: { value: 2 } } }] })
export const definition = step.definition
