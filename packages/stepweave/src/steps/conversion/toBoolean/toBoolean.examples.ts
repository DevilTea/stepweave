import assert from 'node:assert/strict'
// #region usage
import { createBuilder } from 'stepweave'
import { toBoolean } from 'stepweave/steps'

const v = createBuilder({ toBoolean })
const pipeline = v.toBoolean()
const result = pipeline.execute('false')
// #endregion usage
assert.deepEqual(result, { ok: true, value: true })
export const definition = pipeline.definition.steps.at(-1)!
