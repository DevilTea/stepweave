import assert from 'node:assert/strict'
// #region usage
import { createBuilder } from 'stepweave'
import { isoDate, string } from 'stepweave/validation'

const pipeline = createBuilder({ isoDate, string })
	.string()
	.isoDate()
const result = pipeline.execute('2024-02-29')
// #endregion usage
assert.deepEqual(result, { ok: true, value: '2024-02-29' })
assert.deepEqual(pipeline.execute('1900-02-29'), { ok: false, error: [{ path: [], cause: { code: 'notIsoDate', payload: { value: '1900-02-29' } } }] })
export const definition = pipeline.definition.steps.at(-1)!
