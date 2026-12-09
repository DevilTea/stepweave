import assert from 'node:assert/strict'
// #region usage
import { createPipeline } from 'stepweave'
import { startsWith } from 'stepweave/validation'

const step = startsWith('he')
const pipeline = createPipeline({ mode: 'sync', steps: [step] })
const value = 'hello'
const result = pipeline.execute(value)
// #endregion usage
assert.deepEqual(result, { ok: true, value })
const invalid = 'world'
assert.deepEqual(pipeline.execute(invalid), { ok: false, error: [{ path: [], cause: { code: 'notStartsWith', payload: { value: invalid, prefix: 'he', position: undefined } } }] })
export const definition = step.definition
