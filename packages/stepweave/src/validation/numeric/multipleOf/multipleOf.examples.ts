import assert from 'node:assert/strict'
// #region usage
import { createBuilder } from 'stepweave'
import { multipleOf, number } from 'stepweave/validation'

const v = createBuilder({ multipleOf, number })
const pipeline = v.number()
	.multipleOf(0.1)
const result = pipeline.execute(0.3)
// #endregion usage
assert.deepEqual(result, { ok: true, value: 0.3 })
assert.deepEqual(pipeline.execute(0.1 + 0.2), { ok: false, error: [{ path: [], cause: { code: 'notMultipleOf', payload: { value: 0.30000000000000004, divisor: 0.1 } } }] })
export const definition = pipeline.definition.steps.at(-1)!
