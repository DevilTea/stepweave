import assert from 'node:assert/strict'
// #region usage
import { createBuilder } from 'stepweave'
import { mapValues } from 'stepweave/steps'

const pipeline = createBuilder({ mapValues })
	.input<ReadonlyMap<string, number>>()
	.mapValues(value => value.toFixed(2))
const result = pipeline.execute(new Map([['a', 1]]))
// #endregion usage
assert.deepEqual(result, { ok: true, value: new Map([['a', '1.00']]) })
export const definition = pipeline.definition.steps[0]!
