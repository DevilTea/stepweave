import assert from 'node:assert/strict'
// #region usage
import { createBuilder } from 'stepweave'
import { normalize } from 'stepweave/steps'

const pipeline = createBuilder({ normalize })
	.input<string>()
	.normalize('NFC')
const result = pipeline.execute('e\u0301')
// #endregion usage
assert.deepEqual(result, { ok: true, value: 'é' })
export const definition = pipeline.definition.steps.at(-1)!
