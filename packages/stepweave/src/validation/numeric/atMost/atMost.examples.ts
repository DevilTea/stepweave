import assert from 'node:assert/strict'
// #region usage
import { createBuilder } from 'stepweave'
import { atMost, number } from 'stepweave/validation'

const v = createBuilder({ atMost, number })
const pipeline = v.number()
	.atMost(3)
const result = pipeline.execute(2)
// #endregion usage
assert.deepEqual(result, { ok: true, value: 2 })
assert.deepEqual(pipeline.execute(4), { ok: false, error: [{ path: [], cause: { code: 'notAtMost', payload: { value: 4, maximum: 3 } } }] })
export const definition = pipeline.definition.steps.at(-1)!
