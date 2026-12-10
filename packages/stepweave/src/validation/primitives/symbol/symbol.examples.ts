import assert from 'node:assert/strict'
// #region usage
import { createBuilder } from 'stepweave'
import { symbol } from 'stepweave/validation'

const v = createBuilder({ symbol })
const pipeline = v.symbol()
const input = Symbol('id')
const result = pipeline.execute(input)
// #endregion usage
assert.deepEqual(result, { ok: true, value: input })
assert.deepEqual(pipeline.execute('id'), { ok: false, error: [{ path: [], cause: { code: 'notSymbol', payload: { value: 'id' } } }] })
export const definition = pipeline.definition.steps.at(-1)!
