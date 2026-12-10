import assert from 'node:assert/strict'
// #region usage
import { createBuilder } from 'stepweave'
import { nonNullish } from 'stepweave/validation'

const v = createBuilder({ nonNullish })
const pipeline = v.nonNullish()
const result = pipeline.execute(0)
// #endregion usage
assert.deepEqual(result, { ok: true, value: 0 })
assert.deepEqual(pipeline.execute(null), { ok: false, error: [{ path: [], cause: { code: 'notNonNullish', payload: { value: null } } }] })
export const definition = pipeline.definition.steps.at(-1)!
