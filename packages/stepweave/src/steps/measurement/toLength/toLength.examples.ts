import assert from 'node:assert/strict'
// #region usage
import { createBuilder } from 'stepweave'
import { toLength } from 'stepweave/steps'

const pipeline = createBuilder({ toLength })
	.input<readonly [1, 2, 3]>()
	.toLength()
const result = pipeline.execute([1, 2, 3] as const)
// #endregion usage
assert.deepEqual(result, { ok: true, value: 3 })
export const definition = pipeline.definition.steps[0]!
