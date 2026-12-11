import assert from 'node:assert/strict'
// #region usage
import { createBuilder } from 'stepweave'
import { file } from 'stepweave/validation'

const value = new File(['hello'], 'hello.txt')
const pipeline = createBuilder({ file })
	.file()
const result = pipeline.execute(value)
// #endregion usage
assert.deepEqual(result, { ok: true, value })
assert.deepEqual(pipeline.execute({}), { ok: false, error: [{ path: [], cause: { code: 'notFile', payload: { value: {} } } }] })
export const definition = pipeline.definition.steps.at(-1)!
