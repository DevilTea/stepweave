import assert from 'node:assert/strict'
// #region usage
import { createPipeline } from 'stepweave'
import { object, string } from 'stepweave/validation'

const step = object({ name: string() })
const pipeline = createPipeline({ mode: 'sync', steps: [step] })
const result = pipeline.execute({ name: 'a', extra: 1 })
// #endregion usage
assert.deepEqual(result, { ok: true, value: { name: 'a' } })
assert.deepEqual(pipeline.execute({}), { ok: false, error: [{ path: ['name'], cause: { code: 'missingKey', payload: { key: 'name' } } }] })
export const definition = step.definition
