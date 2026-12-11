import assert from 'node:assert/strict'
// #region usage
import { createBuilder } from 'stepweave'
import { toSafeNumber } from 'stepweave/validation'

const v = createBuilder({ toSafeNumber })
const pipeline = v.input<bigint>()
	.toSafeNumber()
const result = pipeline.execute(42n)
// #endregion usage
assert.deepEqual(result, { ok: true, value: 42 })
export const definition = pipeline.definition.steps.at(-1)!
