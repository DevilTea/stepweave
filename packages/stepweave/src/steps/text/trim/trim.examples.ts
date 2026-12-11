import assert from 'node:assert/strict'
// #region usage
import { createBuilder } from 'stepweave'
import { trim } from 'stepweave/steps'

const v = createBuilder({ trim })
const pipeline = v.input<string>()
	.trim()
const result = pipeline.execute('  hi  ')
// #endregion usage
assert.deepEqual(result, { ok: true, value: 'hi' })
assert.deepEqual(pipeline.execute('  '), { ok: true, value: '' })
export const definition = pipeline.definition.steps.at(-1)!
