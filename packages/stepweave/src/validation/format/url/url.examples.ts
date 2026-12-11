import assert from 'node:assert/strict'
// #region usage
import { createBuilder } from 'stepweave'
import { string, url } from 'stepweave/validation'

const pipeline = createBuilder({ string, url })
	.string()
	.url('https', 'ftp')
const result = pipeline.execute('https:example.com')
// #endregion usage
assert.deepEqual(result, { ok: true, value: 'https:example.com' })
assert.deepEqual(pipeline.execute('http://example.com'), { ok: false, error: [{ path: [], cause: { code: 'notUrl', payload: { value: 'http://example.com', protocols: ['https', 'ftp'] } } }] })
export const definition = pipeline.definition.steps.at(-1)!
