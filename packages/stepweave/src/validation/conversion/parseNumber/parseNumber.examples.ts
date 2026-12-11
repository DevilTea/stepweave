import assert from 'node:assert/strict'
// #region usage
import { createBuilder } from 'stepweave'
import { parseNumber } from 'stepweave/validation'

const v = createBuilder({ parseNumber })
const pipeline = v.input<string>()
	.parseNumber()
const result = pipeline.execute('0xff')
// #endregion usage
assert.deepEqual(result, { ok: true, value: 255 })
export const definition = pipeline.definition.steps.at(-1)!
