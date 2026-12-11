import assert from 'node:assert/strict'
// #region usage
import { createBuilder } from 'stepweave'
import { email, string } from 'stepweave/validation'

const pipeline = createBuilder({ email, string })
	.string()
	.email()
const result = pipeline.execute('a@localhost')
// #endregion usage
assert.deepEqual(result, { ok: true, value: 'a@localhost' })
assert.deepEqual(pipeline.execute('a..b@example.com'), { ok: false, error: [{ path: [], cause: { code: 'notEmail', payload: { value: 'a..b@example.com' } } }] })
export const definition = pipeline.definition.steps.at(-1)!
