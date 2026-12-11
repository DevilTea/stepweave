import assert from 'node:assert/strict'
// #region usage
import { createBuilder } from 'stepweave'
import { toNumber } from 'stepweave/validation'

const v = createBuilder({ toNumber })
const pipeline = v.toNumber()
const result = pipeline.execute(null)
// #endregion usage
assert.deepEqual(result, { ok: true, value: 0 })
export const definition = pipeline.definition.steps.at(-1)!
