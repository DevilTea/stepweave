import assert from 'node:assert/strict'
// #region usage
import { createPipeline } from 'stepweave'
import { endsWith } from 'stepweave/validation'

const step = endsWith('lo')
const pipeline = createPipeline({ mode: 'sync', steps: [step] })
const value = 'hello'
const result = pipeline.execute(value)
// #endregion usage
assert.deepEqual(result, { ok: true, value })
const invalid = 'world'
assert.deepEqual(pipeline.execute(invalid), { ok: false, error: [{ path: [], cause: { code: 'notEndsWith', payload: { value: invalid, suffix: 'lo', endPosition: undefined } } }] })
export const definition = step.definition
