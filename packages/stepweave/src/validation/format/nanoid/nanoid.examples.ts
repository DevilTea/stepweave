import assert from 'node:assert/strict'
// #region usage
import { createBuilder } from 'stepweave'
import { nanoid, string } from 'stepweave/validation'

const pipeline = createBuilder({ nanoid, string })
	.string()
	.nanoid()
const result = pipeline.execute('a')
// #endregion usage
assert.deepEqual(result, { ok: true, value: 'a' })
assert.deepEqual(pipeline.execute(''), { ok: false, error: [{ path: [], cause: { code: 'notNanoid', payload: { value: '' } } }] })
export const definition = pipeline.definition.steps.at(-1)!
