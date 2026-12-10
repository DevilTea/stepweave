import assert from 'node:assert/strict'
// #region usage
import { createBuilder } from 'stepweave'
import { boolean } from 'stepweave/validation'

const v = createBuilder({ boolean })
const pipeline = v.boolean()
const input = false
const result = pipeline.execute(input)
// #endregion usage
assert.deepEqual(result, { ok: true, value: input })
assert.deepEqual(pipeline.execute('false'), { ok: false, error: [{ path: [], cause: { code: 'notBoolean', payload: { value: 'false' } } }] })
export const definition = pipeline.definition.steps.at(-1)!
