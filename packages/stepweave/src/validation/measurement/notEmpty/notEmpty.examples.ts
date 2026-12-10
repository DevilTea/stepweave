import assert from 'node:assert/strict'
// #region usage
import { createBuilder } from 'stepweave'
import { notEmpty } from 'stepweave/validation'

const v = createBuilder({ notEmpty })
const pipeline = v.input<Set<number>>()
	.notEmpty('size')
const value = new Set<number>([1])
const result = pipeline.execute(value)
// #endregion usage
assert.deepEqual(result, { ok: true, value })
const invalid = new Set<number>()
assert.deepEqual(pipeline.execute(invalid), { ok: false, error: [{ path: [], cause: { code: 'notNonEmpty', payload: { value: invalid, property: 'size', observed: 0 } } }] })
export const definition = pipeline.definition.steps.at(-1)!
