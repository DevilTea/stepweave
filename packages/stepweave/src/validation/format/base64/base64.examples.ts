import assert from 'node:assert/strict'
// #region usage
import { createBuilder } from 'stepweave'
import { base64, string } from 'stepweave/validation'

const pipeline = createBuilder({ base64, string })
	.string()
	.base64()
const result = pipeline.execute('Zg==')
// #endregion usage
assert.deepEqual(result, { ok: true, value: 'Zg==' })
assert.deepEqual(pipeline.execute('A'), { ok: false, error: [{ path: [], cause: { code: 'notBase64', payload: { value: 'A' } } }] })
export const definition = pipeline.definition.steps.at(-1)!
