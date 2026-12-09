import assert from 'node:assert/strict'
// #region usage
import { createPipeline } from 'stepweave'
import { nonNull } from 'stepweave/validation'

const step = nonNull()
const pipeline = createPipeline({ mode: 'sync', steps: [step] })
const result = pipeline.execute(undefined)
// #endregion usage
assert.deepEqual(result, { ok: true, value: undefined })
assert.deepEqual(pipeline.execute(null), { ok: false, error: [{ path: [], cause: { code: 'notNonNull', payload: { value: null } } }] })
export const definition = step.definition
