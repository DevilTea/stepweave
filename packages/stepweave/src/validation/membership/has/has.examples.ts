import assert from 'node:assert/strict'
// #region usage
import { createBuilder } from 'stepweave'
import { has } from 'stepweave/validation'

const v = createBuilder({ has })
const pipeline = v.input<Map<string, number>>()
	.has('id')
const value = new Map([['id', 1]])
const result = pipeline.execute(value)
// #endregion usage
assert.deepEqual(result, { ok: true, value })
const invalid = new Map([['other', 1]])
assert.deepEqual(pipeline.execute(invalid), { ok: false, error: [{ path: [], cause: { code: 'notHas', payload: { value: invalid, expected: 'id' } } }] })
export const definition = pipeline.definition.steps.at(-1)!
