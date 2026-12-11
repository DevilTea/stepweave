import assert from 'node:assert/strict'
// #region usage
import { createBuilder } from 'stepweave'
import { slice } from 'stepweave/steps'

const pipeline = createBuilder({ slice })
	.input<readonly number[]>()
	.slice(1, -1)
const result = pipeline.execute([1, 2, 3, 4])
// #endregion usage
assert.deepEqual(result, { ok: true, value: [2, 3] })
export const definition = pipeline.definition.steps[0]!
