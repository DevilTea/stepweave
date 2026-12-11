import assert from 'node:assert/strict'
// #region usage
import { createBuilder } from 'stepweave'
import { jwtFormat, string } from 'stepweave/validation'

const pipeline = createBuilder({ jwtFormat, string })
	.string()
	.jwtFormat()
const result = pipeline.execute('eyJhbGciOiJub25lIn0.e30.')
// #endregion usage
assert.deepEqual(result, { ok: true, value: 'eyJhbGciOiJub25lIn0.e30.' })
assert.deepEqual(pipeline.execute('bad'), { ok: false, error: [{ path: [], cause: { code: 'notJwtFormat', payload: { value: 'bad' } } }] })
export const definition = pipeline.definition.steps.at(-1)!
