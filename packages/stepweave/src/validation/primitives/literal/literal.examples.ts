import assert from 'node:assert/strict'
// #region usage
import { createBuilder } from 'stepweave'
import { literal } from 'stepweave/validation'

const v = createBuilder({ literal })
const pipeline = v.literal('a')
const result = pipeline.execute('a')
// #endregion usage
assert.deepEqual(result, { ok: true, value: 'a' })
assert.deepEqual(pipeline.execute('b'), { ok: false, error: [{ path: [], cause: { code: 'notLiteral', payload: { value: 'b', expected: 'a' } } }] })
export const definition = pipeline.definition.steps.at(-1)!
