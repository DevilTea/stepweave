import assert from 'node:assert/strict'
// #region usage
import { createBuilder } from 'stepweave'
import { bigint } from 'stepweave/validation'

const v = createBuilder({ bigint })
const pipeline = v.bigint()
const input = 42n
const result = pipeline.execute(input)
// #endregion usage
assert.deepEqual(result, { ok: true, value: input })
assert.deepEqual(pipeline.execute(42), { ok: false, error: [{ path: [], cause: { code: 'notBigint', payload: { value: 42 } } }] })
export const definition = pipeline.definition.steps.at(-1)!
