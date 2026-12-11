import assert from 'node:assert/strict'
// #region usage
import { createBuilder } from 'stepweave'
import { parseBigint } from 'stepweave/validation'

const v = createBuilder({ parseBigint })
const pipeline = v.input<string>()
	.parseBigint()
const result = pipeline.execute('0xff')
// #endregion usage
assert.deepEqual(result, { ok: true, value: 255n })
export const definition = pipeline.definition.steps.at(-1)!
