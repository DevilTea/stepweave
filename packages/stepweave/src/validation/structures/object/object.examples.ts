import assert from 'node:assert/strict'
// #region usage
import { createBuilder } from 'stepweave'
import { object, string } from 'stepweave/validation'

const v = createBuilder({ object, string })
const pipeline = v.object({ name: v.string() })
const result = pipeline.execute({ name: 'a', extra: 1 })
// #endregion usage
assert.deepEqual(result, { ok: true, value: { name: 'a' } })
assert.deepEqual(pipeline.execute({}), { ok: false, error: [{ path: ['name'], cause: { code: 'missingKey', payload: { key: 'name' } } }] })
export const definition = pipeline.definition.steps.at(-1)!
