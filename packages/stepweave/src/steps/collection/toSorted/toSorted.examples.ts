import assert from 'node:assert/strict'
// #region usage
import { createBuilder } from 'stepweave'
import { toSorted } from 'stepweave/steps'

const pipeline = createBuilder({ toSorted })
	.input<readonly number[]>()
	.toSorted((a, b) => a - b)
const result = pipeline.execute([3, 1, 2])
// #endregion usage
assert.deepEqual(result, { ok: true, value: [1, 2, 3] })
export const definition = pipeline.definition.steps[0]!
