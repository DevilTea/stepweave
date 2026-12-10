import assert from 'node:assert/strict'
// #region usage
import { createBuilder } from 'stepweave'
import { lessThan, number } from 'stepweave/validation'

const v = createBuilder({ lessThan, number })
const pipeline = v.number()
	.lessThan(3)
const result = pipeline.execute(2)
// #endregion usage
assert.deepEqual(result, { ok: true, value: 2 })
assert.deepEqual(pipeline.execute(3), { ok: false, error: [{ path: [], cause: { code: 'notLessThan', payload: { value: 3, maximum: 3 } } }] })
export const definition = pipeline.definition.steps.at(-1)!
