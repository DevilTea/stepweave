import assert from 'node:assert/strict'
// #region usage
import { createBuilder } from 'stepweave'
import { unknown } from 'stepweave/validation'

const v = createBuilder({ unknown })
const pipeline = v.unknown()
const input = { arbitrary: 42 }
const result = pipeline.execute(input)
// #endregion usage
assert.deepEqual(result, { ok: true, value: input })
export const definition = pipeline.definition.steps.at(-1)!
