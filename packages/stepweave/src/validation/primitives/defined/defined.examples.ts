import assert from 'node:assert/strict'
// #region usage
import { createBuilder } from 'stepweave'
import { defined } from 'stepweave/validation'

const v = createBuilder({ defined })
const pipeline = v.defined()
const result = pipeline.execute(null)
// #endregion usage
assert.deepEqual(result, { ok: true, value: null })
assert.deepEqual(pipeline.execute(undefined), { ok: false, error: [{ path: [], cause: { code: 'notDefined', payload: { value: undefined } } }] })
export const definition = pipeline.definition.steps.at(-1)!
