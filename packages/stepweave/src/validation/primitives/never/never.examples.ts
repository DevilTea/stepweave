import assert from 'node:assert/strict'
// #region usage
import { createBuilder } from 'stepweave'
import { never } from 'stepweave/validation'

const v = createBuilder({ never })
const pipeline = v.never()
const input = 'anything'
const result = pipeline.execute(input)
// #endregion usage
assert.deepEqual(result, { ok: false, error: [{ path: [], cause: { code: 'neverAccepted', payload: { value: input } } }] })
export const definition = pipeline.definition.steps.at(-1)!
