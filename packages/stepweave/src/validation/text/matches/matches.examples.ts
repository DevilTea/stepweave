import assert from 'node:assert/strict'
// #region usage
import { createBuilder } from 'stepweave'
import { matches } from 'stepweave/validation'

const v = createBuilder({ matches })
const pipeline = v.input<string>()
	.matches(/^he/i)
const value = 'Hello'
const result = pipeline.execute(value)
// #endregion usage
assert.deepEqual(result, { ok: true, value })
const invalid = 'world'
assert.deepEqual(pipeline.execute(invalid), { ok: false, error: [{ path: [], cause: { code: 'notMatches', payload: { value: invalid, source: '^he', flags: 'i' } } }] })
export const definition = pipeline.definition.steps.at(-1)!
