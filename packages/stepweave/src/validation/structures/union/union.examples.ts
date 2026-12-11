import assert from 'node:assert/strict'
// #region usage
import { createBuilder } from 'stepweave'
import { literal, union } from 'stepweave/validation'

const v = createBuilder({ literal, union })
const pipeline = v.union([v.literal('a'), v.literal('b')])
const result = pipeline.execute('b')
// #endregion usage
assert.deepEqual(result, { ok: true, value: 'b' })
assert.deepEqual(pipeline.execute('c'), { ok: false, error: [{ path: [], cause: { code: 'notLiteral', payload: { value: 'c', expected: 'a' } }, provenance: [{ kind: 'union', branchIndex: 0 }] }, { path: [], cause: { code: 'notLiteral', payload: { value: 'c', expected: 'b' } }, provenance: [{ kind: 'union', branchIndex: 1 }] }] })
export const definition = pipeline.definition.steps.at(-1)!
