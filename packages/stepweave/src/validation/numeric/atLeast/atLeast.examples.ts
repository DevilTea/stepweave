import assert from 'node:assert/strict'
// #region usage
import { createBuilder } from 'stepweave'
import { atLeast, number } from 'stepweave/validation'

const v = createBuilder({ atLeast, number })
const pipeline = v.number()
	.atLeast(3)
const result = pipeline.execute(4)
// #endregion usage
assert.deepEqual(result, { ok: true, value: 4 })
assert.deepEqual(pipeline.execute(2), { ok: false, error: [{ path: [], cause: { code: 'notAtLeast', payload: { value: 2, minimum: 3 } } }] })
export const definition = pipeline.definition.steps.at(-1)!
