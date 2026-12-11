import assert from 'node:assert/strict'
// #region usage
import { createBuilder } from 'stepweave'
import { filter } from 'stepweave/steps'

const pipeline = createBuilder({ filter })
	.input<readonly (string | number)[]>()
	.filter(item => typeof item === 'number')
const result = pipeline.execute([1, 'x', 2])
// #endregion usage
assert.deepEqual(result, { ok: true, value: [1, 2] })
export const definition = pipeline.definition.steps[0]!
