import assert from 'node:assert/strict'
// #region usage
import { createBuilder } from 'stepweave'
import { trim } from 'stepweave/steps'
import { looseObject, string } from 'stepweave/validation'

const v = createBuilder({ looseObject, string, trim })
const pipeline = v.looseObject({ name: v.string()
	.trim() })
const result = pipeline.execute({ name: ' Ada ', age: 25 })
// #endregion usage
assert.deepEqual(result, { ok: true, value: { name: 'Ada', age: 25 } })
assert.deepEqual(pipeline.execute({ age: 25 }), { ok: false, error: [{ path: ['name'], cause: { code: 'missingKey', payload: { key: 'name' } } }] })
export const definition = pipeline.definition.steps.at(-1)!
