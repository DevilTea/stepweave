import assert from 'node:assert/strict'
// #region usage
import { createBuilder } from 'stepweave'
import { hasValue } from 'stepweave/validation'

const v = createBuilder({ hasValue })
const pipeline = v.input<Map<string, number>>()
	.hasValue(2)
const value = new Map([['id', 2]])
const result = pipeline.execute(value)
// #endregion usage
assert.deepEqual(result, { ok: true, value })
const invalid = new Map([['id', 1]])
assert.deepEqual(pipeline.execute(invalid), { ok: false, error: [{ path: [], cause: { code: 'notHasValue', payload: { value: invalid, expected: 2 } } }] })
export const definition = pipeline.definition.steps.at(-1)!
