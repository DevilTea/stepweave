import assert from 'node:assert/strict'
// #region usage
import { createBuilder } from 'stepweave'
import { isoTime, string } from 'stepweave/validation'

const pipeline = createBuilder({ isoTime, string })
	.string()
	.isoTime()
const result = pipeline.execute('00:00:00')
// #endregion usage
assert.deepEqual(result, { ok: true, value: '00:00:00' })
assert.deepEqual(pipeline.execute('24:00:00.1'), { ok: false, error: [{ path: [], cause: { code: 'notIsoTime', payload: { value: '24:00:00.1' } } }] })
export const definition = pipeline.definition.steps.at(-1)!
