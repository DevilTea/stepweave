import assert from 'node:assert/strict'
// #region usage
import { createBuilder } from 'stepweave'
import { instance } from 'stepweave/validation'

class User {
	name = 'Ada'
}
const value = new User()
const pipeline = createBuilder({ instance })
	.instance(User)
const result = pipeline.execute(value)
// #endregion usage
assert.deepEqual(result, { ok: true, value })
assert.deepEqual(pipeline.execute('Ada'), { ok: false, error: [{ path: [], cause: { code: 'notInstance', payload: { value: 'Ada', expected: User } } }] })
export const definition = pipeline.definition.steps.at(-1)!
