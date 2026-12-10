import assert from 'node:assert/strict'
// #region usage
import { createBuilder } from 'stepweave'
import { isNaN, number } from 'stepweave/validation'

const v = createBuilder({ isNaN, number })
const pipeline = v.number()
	.isNaN()
const result = pipeline.execute(Number.NaN)
// #endregion usage
assert.deepEqual(result, { ok: true, value: Number.NaN })
assert.deepEqual(pipeline.execute(0), { ok: false, error: [{ path: [], cause: { code: 'notNaN', payload: { value: 0 } } }] })
export const definition = pipeline.definition.steps.at(-1)!
