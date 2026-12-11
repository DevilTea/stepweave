import assert from 'node:assert/strict'
// #region usage
import { createBuilder } from 'stepweave'
import { cuid2, string } from 'stepweave/validation'

const pipeline = createBuilder({ cuid2, string })
	.string()
	.cuid2()
const result = pipeline.execute('a0')
// #endregion usage
assert.deepEqual(result, { ok: true, value: 'a0' })
assert.deepEqual(pipeline.execute('a'), { ok: false, error: [{ path: [], cause: { code: 'notCuid2', payload: { value: 'a' } } }] })
export const definition = pipeline.definition.steps.at(-1)!
