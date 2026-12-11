import assert from 'node:assert/strict'
// #region usage
import { createBuilder } from 'stepweave'
import { toSize } from 'stepweave/steps'

const pipeline = createBuilder({ toSize })
	.input<{ size: 3 }>()
	.toSize()
const result = pipeline.execute({ size: 3 } as const)
// #endregion usage
assert.deepEqual(result, { ok: true, value: 3 })
export const definition = pipeline.definition.steps[0]!
