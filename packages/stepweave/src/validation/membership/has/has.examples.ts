import assert from 'node:assert/strict'
// #region usage
import { createPipeline } from 'stepweave'
import { has } from 'stepweave/validation'

const step = has('id')
const pipeline = createPipeline({ mode: 'sync', steps: [step] })
const value = new Map([['id', 1]])
const result = pipeline.execute(value)
// #endregion usage
assert.deepEqual(result, { ok: true, value })
const invalid = new Map([['other', 1]])
assert.deepEqual(pipeline.execute(invalid), { ok: false, error: [{ path: [], cause: { code: 'notHas', payload: { value: invalid, expected: 'id' } } }] })
export const definition = step.definition
