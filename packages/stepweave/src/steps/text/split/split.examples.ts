import assert from 'node:assert/strict'
// #region usage
import { createBuilder } from 'stepweave'
import { split } from 'stepweave/steps'

const pipeline = createBuilder({ split })
	.input<string>()
	.split(/(x)?b/)
const result = pipeline.execute('ab')
// #endregion usage
assert.deepEqual(result, { ok: true, value: ['a', undefined, ''] })
export const definition = pipeline.definition.steps.at(-1)!
