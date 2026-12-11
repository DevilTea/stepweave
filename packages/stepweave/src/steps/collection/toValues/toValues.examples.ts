import assert from 'node:assert/strict'
// #region usage
import { createBuilder } from 'stepweave'
import { toValues } from 'stepweave/steps'

const pipeline = createBuilder({ toValues })
	.input<ReadonlyMap<string, number>>()
	.toValues()
const result = pipeline.execute(new Map([['b', 2], ['a', 1]]))
// #endregion usage
assert.deepEqual(result, { ok: true, value: [2, 1] })
export const definition = pipeline.definition.steps[0]!
