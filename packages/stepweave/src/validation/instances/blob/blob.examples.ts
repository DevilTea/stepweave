import assert from 'node:assert/strict'
// #region usage
import { createBuilder } from 'stepweave'
import { blob } from 'stepweave/validation'

const value = new Blob(['hello'])
const pipeline = createBuilder({ blob })
	.blob()
const result = pipeline.execute(value)
// #endregion usage
assert.deepEqual(result, { ok: true, value })
assert.deepEqual(pipeline.execute({}), { ok: false, error: [{ path: [], cause: { code: 'notBlob', payload: { value: {} } } }] })
export const definition = pipeline.definition.steps.at(-1)!
