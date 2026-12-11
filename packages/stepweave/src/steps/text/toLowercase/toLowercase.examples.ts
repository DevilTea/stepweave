import assert from 'node:assert/strict'
// #region usage
import { createBuilder } from 'stepweave'
import { toLowercase } from 'stepweave/steps'

const pipeline = createBuilder({ toLowercase })
	.input<string>()
	.toLowercase()
const result = pipeline.execute('HELLO 你好')
// #endregion usage
assert.deepEqual(result, { ok: true, value: 'hello 你好' })
export const definition = pipeline.definition.steps.at(-1)!
