import assert from 'node:assert/strict'
// #region usage
import { createPipeline } from 'stepweave'
import { toUppercase } from 'stepweave/steps'
import { string } from 'stepweave/validation'

const step = toUppercase()
const pipeline = createPipeline({ mode: 'sync', steps: [string(), step] })
const result = pipeline.execute('hello')
// #endregion usage
assert.deepEqual(result, { ok: true, value: 'HELLO' })
export const definition = step.definition
