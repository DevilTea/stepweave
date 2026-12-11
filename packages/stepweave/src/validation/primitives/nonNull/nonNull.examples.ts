import assert from 'node:assert/strict'
// #region usage
import { createBuilder } from 'stepweave'
import { nonNull } from 'stepweave/validation'

const v = createBuilder({ nonNull })
const pipeline = v.nonNull()
const result = pipeline.execute(undefined)
// #endregion usage
assert.deepEqual(result, { ok: true, value: undefined })
assert.deepEqual(pipeline.execute(null), { ok: false, error: [{ path: [], cause: { code: 'notNonNull', payload: { value: null } } }] })
export const definition = pipeline.definition.steps.at(-1)!
