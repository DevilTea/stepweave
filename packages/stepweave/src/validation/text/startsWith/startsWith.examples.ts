import assert from 'node:assert/strict'
// #region usage
import { createBuilder } from 'stepweave'
import { startsWith } from 'stepweave/validation'

const v = createBuilder({ startsWith })
const pipeline = v.input<string>()
	.startsWith('he')
const value = 'hello'
const result = pipeline.execute(value)
// #endregion usage
assert.deepEqual(result, { ok: true, value })
const invalid = 'world'
assert.deepEqual(pipeline.execute(invalid), { ok: false, error: [{ path: [], cause: { code: 'notStartsWith', payload: { value: invalid, prefix: 'he', position: undefined } } }] })
export const definition = pipeline.definition.steps.at(-1)!
