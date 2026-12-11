import assert from 'node:assert/strict'
// #region usage
import { createBuilder } from 'stepweave'
import { after, date } from 'stepweave/validation'

const bound = new Date('2026-01-02T00:00:00Z')
const value = new Date('2026-01-03T00:00:00Z')
const pipeline = createBuilder({ date, after })
	.date()
	.after(bound)
const result = pipeline.execute(value)
// #endregion usage
assert.deepEqual(result, { ok: true, value })
assert.deepEqual(pipeline.execute(bound), { ok: false, error: [{ path: [], cause: { code: 'notAfter', payload: { value: bound, boundTime: bound.getTime() } } }] })
export const definition = pipeline.definition.steps.at(-1)!
