import assert from 'node:assert/strict'
// #region usage
import { createBuilder } from 'stepweave'
import { endsWith } from 'stepweave/validation'

const v = createBuilder({ endsWith })
const pipeline = v.input<string>()
	.endsWith('lo')
const value = 'hello'
const result = pipeline.execute(value)
// #endregion usage
assert.deepEqual(result, { ok: true, value })
const invalid = 'world'
assert.deepEqual(pipeline.execute(invalid), { ok: false, error: [{ path: [], cause: { code: 'notEndsWith', payload: { value: invalid, suffix: 'lo', endPosition: undefined } } }] })
export const definition = pipeline.definition.steps.at(-1)!
