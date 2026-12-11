import assert from 'node:assert/strict'
// #region usage
import { createBuilder } from 'stepweave'
import { hostname, string } from 'stepweave/validation'

const pipeline = createBuilder({ hostname, string })
	.string()
	.hostname()
const result = pipeline.execute('localhost')
// #endregion usage
assert.deepEqual(result, { ok: true, value: 'localhost' })
assert.deepEqual(pipeline.execute(''), { ok: false, error: [{ path: [], cause: { code: 'notHostname', payload: { value: '' } } }] })
export const definition = pipeline.definition.steps.at(-1)!
