import assert from 'node:assert/strict'
// #region usage
import { createBuilder } from 'stepweave'
import { parseBoolean } from 'stepweave/validation'

const v = createBuilder({ parseBoolean })
const pipeline = v.input<string>()
	.parseBoolean()
const result = pipeline.execute('false')
// #endregion usage
assert.deepEqual(result, { ok: true, value: false })
export const definition = pipeline.definition.steps.at(-1)!
