import assert from 'node:assert/strict'
// #region usage
import { createBuilder } from 'stepweave'
import { toDate } from 'stepweave/steps'

const v = createBuilder({ toDate })
const pipeline = v.input<string>()
	.toDate()
const result = pipeline.execute('2024-01-01T00:00:00Z')
// #endregion usage
assert.deepEqual(result, { ok: true, value: new Date('2024-01-01T00:00:00Z') })
export const definition = pipeline.definition.steps.at(-1)!
