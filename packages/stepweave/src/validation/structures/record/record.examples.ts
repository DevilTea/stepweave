import assert from 'node:assert/strict'
// #region usage
import { createBuilder } from 'stepweave'
import { number, oneOf, record, string } from 'stepweave/validation'

const v = createBuilder({ number, oneOf, record, string })
const key = v.string()
	.transform(value => value.toLowerCase())
	.oneOf('a', 'b')
const pipeline = v.record({ key, value: v.number() })
const result = pipeline.execute({ A: 1, B: 2 })
// #endregion usage
assert.deepEqual(result, { ok: true, value: { a: 1, b: 2 } })
assert.deepEqual(pipeline.execute({ A: 1 }), { ok: false, error: [{ path: ['b'], cause: { code: 'missingKey', payload: { key: 'b' } } }] })
export const definition = pipeline.definition.steps[0]!
