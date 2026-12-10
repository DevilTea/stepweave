import assert from 'node:assert/strict'
// #region usage
import { createBuilder } from 'stepweave'
import { integer, number } from 'stepweave/validation'

const v = createBuilder({ integer, number })
const pipeline = v.number()
	.integer()
const result = pipeline.execute(4)
// #endregion usage
assert.deepEqual(result, { ok: true, value: 4 })
assert.deepEqual(pipeline.execute(1.5), { ok: false, error: [{ path: [], cause: { code: 'notInteger', payload: { value: 1.5 } } }] })
export const definition = pipeline.definition.steps.at(-1)!
