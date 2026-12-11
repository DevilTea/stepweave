import assert from 'node:assert/strict'
// #region usage
import { createBuilder } from 'stepweave'
import { isoDateTime, string } from 'stepweave/validation'

const pipeline = createBuilder({ isoDateTime, string })
	.string()
	.isoDateTime()
const result = pipeline.execute('0000-02-29T24:00:00,00+23:59')
// #endregion usage
assert.deepEqual(result, { ok: true, value: '0000-02-29T24:00:00,00+23:59' })
assert.deepEqual(pipeline.execute('1900-02-29T00:00:00Z'), { ok: false, error: [{ path: [], cause: { code: 'notIsoDateTime', payload: { value: '1900-02-29T00:00:00Z' } } }] })
export const definition = pipeline.definition.steps.at(-1)!
