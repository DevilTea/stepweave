import assert from 'node:assert/strict'
// #region usage
import { createBuilder } from 'stepweave'
import { includes } from 'stepweave/validation'

const v = createBuilder({ includes })
const pipeline = v.input<string>()
	.includes('lo')
const value = 'hello'
const result = pipeline.execute(value)
// #endregion usage
assert.deepEqual(result, { ok: true, value })
const invalid = 'world'
assert.deepEqual(pipeline.execute(invalid), { ok: false, error: [{ path: [], cause: { code: 'notIncludes', payload: { value: invalid, expected: 'lo', position: undefined } } }] })
export const definition = pipeline.definition.steps.at(-1)!
