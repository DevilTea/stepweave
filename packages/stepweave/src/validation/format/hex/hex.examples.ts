import assert from 'node:assert/strict'
// #region usage
import { createBuilder } from 'stepweave'
import { hex, string } from 'stepweave/validation'

const pipeline = createBuilder({ hex, string })
	.string()
	.hex()
const result = pipeline.execute('f')
// #endregion usage
assert.deepEqual(result, { ok: true, value: 'f' })
assert.deepEqual(pipeline.execute(''), { ok: false, error: [{ path: [], cause: { code: 'notHex', payload: { value: '' } } }] })
export const definition = pipeline.definition.steps.at(-1)!
