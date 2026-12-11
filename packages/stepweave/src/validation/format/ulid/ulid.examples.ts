import assert from 'node:assert/strict'
// #region usage
import { createBuilder } from 'stepweave'
import { string, ulid } from 'stepweave/validation'

const pipeline = createBuilder({ ulid, string })
	.string()
	.ulid()
const result = pipeline.execute('7ZZZZZZZZZZZZZZZZZZZZZZZZZ')
// #endregion usage
assert.deepEqual(result, { ok: true, value: '7ZZZZZZZZZZZZZZZZZZZZZZZZZ' })
assert.deepEqual(pipeline.execute('8ZZZZZZZZZZZZZZZZZZZZZZZZZ'), { ok: false, error: [{ path: [], cause: { code: 'notUlid', payload: { value: '8ZZZZZZZZZZZZZZZZZZZZZZZZZ' } } }] })
export const definition = pipeline.definition.steps.at(-1)!
