import assert from 'node:assert/strict'
// #region usage
import { createBuilder } from 'stepweave'
import { finite, number } from 'stepweave/validation'

const v = createBuilder({ finite, number })
const pipeline = v.number()
	.finite()
const result = pipeline.execute(1.5)
// #endregion usage
assert.deepEqual(result, { ok: true, value: 1.5 })
assert.deepEqual(pipeline.execute(Infinity), { ok: false, error: [{ path: [], cause: { code: 'notFinite', payload: { value: Infinity } } }] })
export const definition = pipeline.definition.steps.at(-1)!
