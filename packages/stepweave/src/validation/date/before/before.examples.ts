import assert from 'node:assert/strict'
// #region usage
import { createBuilder } from 'stepweave'
import { before, date } from 'stepweave/validation'

const bound = new Date('2026-01-02T00:00:00Z')
const value = new Date('2026-01-01T00:00:00Z')
const pipeline = createBuilder({ date, before })
	.date()
	.before(bound)
const result = pipeline.execute(value)
// #endregion usage
assert.deepEqual(result, { ok: true, value })
assert.deepEqual(pipeline.execute(bound), { ok: false, error: [{ path: [], cause: { code: 'notBefore', payload: { value: bound, boundTime: bound.getTime() } } }] })
export const definition = pipeline.definition.steps.at(-1)!
