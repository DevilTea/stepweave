import assert from 'node:assert/strict'
// #region usage
import { createBuilder } from 'stepweave'
import { strictObject, string } from 'stepweave/validation'

const v = createBuilder({ strictObject, string })
const pipeline = v.strictObject({ name: v.string() })
const result = pipeline.execute({ name: 'Ada' })
// #endregion usage
assert.deepEqual(result, { ok: true, value: { name: 'Ada' } })
assert.deepEqual(pipeline.execute({ name: 'Ada', age: 25 }), { ok: false, error: [{ path: [], cause: { code: 'unexpectedKeys', payload: { keys: ['age'], expectedKeys: ['name'] } } }] })
export const definition = pipeline.definition.steps.at(-1)!
