import assert from 'node:assert/strict'
// #region usage
import { createBuilder } from 'stepweave'
import { number } from 'stepweave/validation'

const v = createBuilder({ number })
const pipeline = v.number()
const input = 42
const result = pipeline.execute(input)
// #endregion usage
assert.deepEqual(result, { ok: true, value: input })
assert.deepEqual(pipeline.execute('42'), { ok: false, error: [{ path: [], cause: { code: 'notNumber', payload: { value: '42' } } }] })
export const definition = pipeline.definition.steps.at(-1)!
