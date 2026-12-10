import assert from 'node:assert/strict'
// #region usage
import { createBuilder } from 'stepweave'
import { stringifyJSON } from 'stepweave/validation'

const v = createBuilder({ stringifyJSON })
const pipeline = v.stringifyJSON()
const result = pipeline.execute({ name: 'Ada', omitted: undefined })
// #endregion usage
assert.deepEqual(result, { ok: true, value: '{"name":"Ada"}' })
assert.deepEqual(pipeline.execute(undefined), { ok: false, error: [{ path: [], cause: { code: 'unserializable', payload: { value: undefined } } }] })
export const definition = pipeline.definition.steps.at(-1)!
