import assert from 'node:assert/strict'
// #region usage
import { createBuilder } from 'stepweave'
import { toEntries } from 'stepweave/steps'

const pipeline = createBuilder({ toEntries })
	.input<ReadonlyMap<string, number>>()
	.toEntries()
const result = pipeline.execute(new Map([['b', 2], ['a', 1]]))
// #endregion usage
assert.deepEqual(result, { ok: true, value: [['b', 2], ['a', 1]] })
export const definition = pipeline.definition.steps[0]!
