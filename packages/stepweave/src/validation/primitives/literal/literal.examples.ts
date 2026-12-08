import assert from 'node:assert/strict'
// #region usage
import { createPipeline } from 'stepweave'
import { literal } from 'stepweave/validation'

const step = literal('a')
const pipeline = createPipeline({ mode: 'sync', steps: [step] })
const result = pipeline.execute('a')
// #endregion usage
assert.deepEqual(result, { ok: true, value: 'a' })
assert.deepEqual(pipeline.execute('b'), { ok: false, error: [{ path: [], cause: { code: 'notLiteral', payload: { value: 'b', expected: 'a' } } }] })
export const definition = step.definition
