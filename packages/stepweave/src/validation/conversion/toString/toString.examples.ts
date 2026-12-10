import assert from 'node:assert/strict'
// #region usage
import { createBuilder } from 'stepweave'
import { toString } from 'stepweave/validation'

const v = createBuilder({ toString })
const pipeline = v.input<number>()
	.toString(16)
const result = pipeline.execute(255)
// #endregion usage
assert.deepEqual(result, { ok: true, value: 'ff' })
export const definition = pipeline.definition.steps.at(-1)!
