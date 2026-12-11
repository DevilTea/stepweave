import assert from 'node:assert/strict'
// #region usage
import { createBuilder } from 'stepweave'
import { string } from 'stepweave/validation'

const v = createBuilder({ string })
const pipeline = v.string()
const result = pipeline.execute('hi')
// #endregion usage
assert.deepEqual(result, { ok: true, value: 'hi' })
assert.deepEqual(pipeline.execute(1), { ok: false, error: [{ path: [], cause: { code: 'notText', payload: { value: 1 } } }] })
export const definition = pipeline.definition.steps.at(-1)!
