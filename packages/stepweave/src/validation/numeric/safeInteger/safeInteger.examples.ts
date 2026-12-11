import assert from 'node:assert/strict'
// #region usage
import { createBuilder } from 'stepweave'
import { number, safeInteger } from 'stepweave/validation'

const v = createBuilder({ number, safeInteger })
const pipeline = v.number()
	.safeInteger()
const result = pipeline.execute(4)
// #endregion usage
assert.deepEqual(result, { ok: true, value: 4 })
assert.deepEqual(pipeline.execute(Number.MAX_SAFE_INTEGER + 1), { ok: false, error: [{ path: [], cause: { code: 'notSafeInteger', payload: { value: Number.MAX_SAFE_INTEGER + 1 } } }] })
export const definition = pipeline.definition.steps.at(-1)!
