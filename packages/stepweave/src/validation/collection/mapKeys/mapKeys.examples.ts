import assert from 'node:assert/strict'
// #region usage
import { createBuilder } from 'stepweave'
import { mapKeys } from 'stepweave/validation'

const pipeline = createBuilder({ mapKeys })
	.input<ReadonlyMap<string, number>>()
	.mapKeys(key => key.toUpperCase())
const result = pipeline.execute(new Map([['a', 1]]))
// #endregion usage
assert.deepEqual(result, { ok: true, value: new Map([['A', 1]]) })
export const definition = pipeline.definition.steps[0]!
