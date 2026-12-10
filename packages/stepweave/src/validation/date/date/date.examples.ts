import assert from 'node:assert/strict'
// #region usage
import { createBuilder } from 'stepweave'
import { date } from 'stepweave/validation'

const value = new Date('2026-01-01T00:00:00Z')
const pipeline = createBuilder({ date })
	.date()
const result = pipeline.execute(value)
// #endregion usage
assert.deepEqual(result, { ok: true, value })
assert.deepEqual(pipeline.execute('2026-01-01'), { ok: false, error: [{ path: [], cause: { code: 'notDate', payload: { value: '2026-01-01' } } }] })
export const definition = pipeline.definition.steps.at(-1)!
