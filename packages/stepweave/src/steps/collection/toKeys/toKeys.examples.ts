import assert from 'node:assert/strict'
// #region usage
import { createBuilder } from 'stepweave'
import { toKeys } from 'stepweave/steps'

const pipeline = createBuilder({ toKeys })
	.input<ReadonlyMap<string, number>>()
	.toKeys()
const result = pipeline.execute(new Map([['b', 2], ['a', 1]]))
// #endregion usage
assert.deepEqual(result, { ok: true, value: ['b', 'a'] })
export const definition = pipeline.definition.steps[0]!
