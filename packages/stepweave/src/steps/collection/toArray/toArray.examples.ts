import assert from 'node:assert/strict'
// #region usage
import { createBuilder } from 'stepweave'
import { toArray } from 'stepweave/steps'

const pipeline = createBuilder({ toArray })
	.input<ReadonlySet<string>>()
	.toArray()
const result = pipeline.execute(new Set(['b', 'a']))
// #endregion usage
assert.deepEqual(result, { ok: true, value: ['b', 'a'] })
export const definition = pipeline.definition.steps[0]!
