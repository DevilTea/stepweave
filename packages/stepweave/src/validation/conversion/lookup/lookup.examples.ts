import assert from 'node:assert/strict'
// #region usage
import { createBuilder } from 'stepweave'
import { lookup } from 'stepweave/validation'

const v = createBuilder({ lookup })
const pipeline = v.lookup(['yes', true], ['Y', true], ['no', false], ['N', false])
const result = pipeline.execute('Y')
// #endregion usage
assert.deepEqual(result, { ok: true, value: true })
assert.deepEqual(pipeline.execute('unknown'), { ok: false, error: [{ path: [], cause: { code: 'unmappedValue', payload: { value: 'unknown', expectedValues: ['yes', 'Y', 'no', 'N'] } } }] })
export const definition = pipeline.definition.steps.at(-1)!
