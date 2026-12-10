import assert from 'node:assert/strict'
// #region usage
import { createBuilder } from 'stepweave'
import { toUppercase } from 'stepweave/steps'
import { string } from 'stepweave/validation'

const v = createBuilder({ toUppercase, string })
const pipeline = v.string()
	.toUppercase()
const result = pipeline.execute('hello')
// #endregion usage
assert.deepEqual(result, { ok: true, value: 'HELLO' })
export const definition = pipeline.definition.steps.at(-1)!
