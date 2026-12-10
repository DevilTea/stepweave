import assert from 'node:assert/strict'
// #region usage
import { createBuilder } from 'stepweave'
import { size } from 'stepweave/validation'

const v = createBuilder({ size })
const pipeline = v.input<Set<number>>()
	.size(3)
const value = new Set([1, 2, 3])
const result = pipeline.execute(value)
// #endregion usage
assert.deepEqual(result, { ok: true, value })
const invalid = new Set([1, 2])
assert.deepEqual(pipeline.execute(invalid), { ok: false, error: [{ path: [], cause: { code: 'notSize', payload: { value: invalid, expected: 3, size: 2 } } }] })
export const definition = pipeline.definition.steps.at(-1)!
