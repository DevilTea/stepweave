import assert from 'node:assert/strict'
// #region usage
import { createPipeline } from 'stepweave'
import { never } from 'stepweave/validation'

const step = never()
const pipeline = createPipeline({ mode: 'sync', steps: [step] })
const input = 'anything'
const result = pipeline.execute(input)
// #endregion usage
assert.deepEqual(result, { ok: false, error: [{ path: [], cause: { code: 'neverAccepted', payload: { value: input } } }] })
export const definition = step.definition
