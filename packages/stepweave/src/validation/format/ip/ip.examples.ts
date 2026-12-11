import assert from 'node:assert/strict'
// #region usage
import { createBuilder } from 'stepweave'
import { ip, string } from 'stepweave/validation'

const pipeline = createBuilder({ ip, string })
	.string()
	.ip(6)
const result = pipeline.execute('::1')
// #endregion usage
assert.deepEqual(result, { ok: true, value: '::1' })
assert.deepEqual(pipeline.execute('127.0.0.1'), { ok: false, error: [{ path: [], cause: { code: 'notIp', payload: { value: '127.0.0.1', version: 6 } } }] })
export const definition = pipeline.definition.steps.at(-1)!
