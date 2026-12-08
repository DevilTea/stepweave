import assert from 'node:assert/strict'
// #region usage
import { createPipeline } from 'stepweave'
import { bigint } from 'stepweave/validation'

const step = bigint()
const pipeline = createPipeline({ mode: 'sync', steps: [step] })
const input = 42n
const result = pipeline.execute(input)
// #endregion usage
assert.deepEqual(result, { ok: true, value: input })
assert.deepEqual(pipeline.execute(42), { ok: false, error: [{ path: [], cause: { code: 'notBigint', payload: { value: 42 } } }] })
export const definition = step.definition
