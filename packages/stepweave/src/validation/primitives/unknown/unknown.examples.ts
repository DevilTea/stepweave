import assert from 'node:assert/strict'
// #region usage
import { createPipeline } from 'stepweave'
import { unknown } from 'stepweave/validation'

const step = unknown()
const pipeline = createPipeline({ mode: 'sync', steps: [step] })
const input = { arbitrary: 42 }
const result = pipeline.execute(input)
// #endregion usage
assert.deepEqual(result, { ok: true, value: input })
export const definition = step.definition
