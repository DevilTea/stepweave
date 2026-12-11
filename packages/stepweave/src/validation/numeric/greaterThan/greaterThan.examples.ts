import assert from 'node:assert/strict'
// #region usage
import { createBuilder } from 'stepweave'
import { greaterThan, number } from 'stepweave/validation'

const v = createBuilder({ greaterThan, number })
const pipeline = v.number()
	.greaterThan(3)
const result = pipeline.execute(4)
// #endregion usage
assert.deepEqual(result, { ok: true, value: 4 })
assert.deepEqual(pipeline.execute(3), { ok: false, error: [{ path: [], cause: { code: 'notGreaterThan', payload: { value: 3, minimum: 3 } } }] })
export const definition = pipeline.definition.steps.at(-1)!
