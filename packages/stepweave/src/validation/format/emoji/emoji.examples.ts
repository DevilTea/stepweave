import assert from 'node:assert/strict'
// #region usage
import { createBuilder } from 'stepweave'
import { emoji, string } from 'stepweave/validation'

const pipeline = createBuilder({ emoji, string })
	.string()
	.emoji('structural')
const result = pipeline.execute('😀‍🚀')
// #endregion usage
assert.deepEqual(result, { ok: true, value: '😀‍🚀' })
assert.deepEqual(pipeline.execute('😀x'), { ok: false, error: [{ path: [], cause: { code: 'notEmoji', payload: { value: '😀x', mode: 'structural' } } }] })
export const definition = pipeline.definition.steps.at(-1)!
