import assert from 'node:assert/strict'
// #region usage
import { createBuilder } from 'stepweave'
import { maxSize } from 'stepweave/validation'

const v = createBuilder({ maxSize })
const pipeline = v.input<Set<number>>()
	.maxSize(3)
const value = new Set([1, 2])
const result = pipeline.execute(value)
// #endregion usage
assert.deepEqual(result, { ok: true, value })
const invalid = new Set([1, 2, 3, 4])
assert.deepEqual(pipeline.execute(invalid), { ok: false, error: [{ path: [], cause: { code: 'notMaxSize', payload: { value: invalid, maximum: 3, size: 4 } } }] })
export const definition = pipeline.definition.steps.at(-1)!
