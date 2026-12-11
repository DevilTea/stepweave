import assert from 'node:assert/strict'
// #region usage
import { createBuilder } from 'stepweave'
import { refine } from 'stepweave/validation'

const v = createBuilder({ refine })
const pipeline = v.input<string | number>()
	.refine(value => typeof value === 'string')
const result = pipeline.execute('hello')
// #endregion usage
assert.deepEqual(result, { ok: true, value: 'hello' })
assert.deepEqual(pipeline.execute(1), { ok: false, error: [{ path: [], cause: { code: 'predicateFailed', payload: { value: 1 } } }] })
export const definition = pipeline.definition.steps[0]!
