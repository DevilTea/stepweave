import assert from 'node:assert/strict'
// #region usage
import { createBuilder } from 'stepweave'
import { toBigint } from 'stepweave/validation'

const v = createBuilder({ toBigint })
const pipeline = v.toBigint()
const result = pipeline.execute('42')
// #endregion usage
assert.deepEqual(result, { ok: true, value: 42n })
export const definition = pipeline.definition.steps.at(-1)!
