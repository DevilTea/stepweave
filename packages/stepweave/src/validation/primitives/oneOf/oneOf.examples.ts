import assert from 'node:assert/strict'
// #region usage
import { createBuilder } from 'stepweave'
import { oneOf } from 'stepweave/validation'

const v = createBuilder({ oneOf })
const pipeline = v.oneOf('a', 2)
const result = pipeline.execute('a')
// #endregion usage
assert.deepEqual(result, { ok: true, value: 'a' })
assert.deepEqual(pipeline.execute('b'), { ok: false, error: [{ path: [], cause: { code: 'notOneOf', payload: { value: 'b', expectedValues: ['a', 2] } } }] })
export const definition = pipeline.definition.steps.at(-1)!
