import assert from 'node:assert/strict'
// #region usage
import { createBuilder } from 'stepweave'
import { base64Url, string } from 'stepweave/validation'

const pipeline = createBuilder({ base64Url, string })
	.string()
	.base64Url()
const result = pipeline.execute('Zg')
// #endregion usage
assert.deepEqual(result, { ok: true, value: 'Zg' })
assert.deepEqual(pipeline.execute('A'), { ok: false, error: [{ path: [], cause: { code: 'notBase64Url', payload: { value: 'A' } } }] })
export const definition = pipeline.definition.steps.at(-1)!
