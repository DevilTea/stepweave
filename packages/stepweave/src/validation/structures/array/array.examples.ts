import assert from 'node:assert/strict'
// #region usage
import { createBuilder } from 'stepweave'
import { array, string } from 'stepweave/validation'

const v = createBuilder({ array, string })
const item = v.string()
const pipeline = v.array(item, 'collect-all')
const result = pipeline.execute(['a', 'b'])
// #endregion usage
assert.deepEqual(result, { ok: true, value: ['a', 'b'] })
assert.deepEqual(pipeline.execute([1, 2]), { ok: false, error: [{ path: [0], cause: { code: 'notText', payload: { value: 1 } } }, { path: [1], cause: { code: 'notText', payload: { value: 2 } } }] })
export const definition = pipeline.definition.steps.at(-1)!
