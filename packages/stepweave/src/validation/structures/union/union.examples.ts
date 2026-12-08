import assert from 'node:assert/strict'
// #region usage
import { createPipeline } from 'stepweave'
import { literal, union } from 'stepweave/validation'

const step = union([literal('a'), literal('b')])
const pipeline = createPipeline({ mode: 'sync', steps: [step] })
const result = pipeline.execute('b')
// #endregion usage
assert.deepEqual(result, { ok: true, value: 'b' })
assert.deepEqual(pipeline.execute('c'), { ok: false, error: [{ path: [], cause: { code: 'notLiteral', payload: { value: 'c', expected: 'a' } }, provenance: [{ kind: 'union', branchIndex: 0 }] }, { path: [], cause: { code: 'notLiteral', payload: { value: 'c', expected: 'b' } }, provenance: [{ kind: 'union', branchIndex: 1 }] }] })
export const definition = step.definition
