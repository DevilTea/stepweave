import assert from 'node:assert/strict'
// #region usage
import { createPipeline } from 'stepweave'
import { symbol } from 'stepweave/validation'

const step = symbol()
const pipeline = createPipeline({ mode: 'sync', steps: [step] })
const input = Symbol('id')
const result = pipeline.execute(input)
// #endregion usage
assert.deepEqual(result, { ok: true, value: input })
assert.deepEqual(pipeline.execute('id'), { ok: false, error: [{ path: [], cause: { code: 'notSymbol', payload: { value: 'id' } } }] })
export const definition = step.definition
