import assert from 'node:assert/strict'
// #region usage
import { createBuilder } from 'stepweave'
import { trimStart } from 'stepweave/steps'

const pipeline = createBuilder({ trimStart })
	.input<string>()
	.trimStart()
const result = pipeline.execute('  hi  ')
// #endregion usage
assert.deepEqual(result, { ok: true, value: 'hi  ' })
export const definition = pipeline.definition.steps.at(-1)!
