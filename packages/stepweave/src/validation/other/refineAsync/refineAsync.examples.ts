/* eslint-disable antfu/no-top-level-await -- Await example assertions during documentation import. */
import assert from 'node:assert/strict'
// #region usage
import { createBuilder } from 'stepweave'
import { refineAsync } from 'stepweave/validation'

const v = createBuilder({ refineAsync })
const pipeline = v.async()
	.input<number>()
	.refineAsync(async value => value > 0)
const result = await pipeline.execute(1)
// #endregion usage
assert.deepEqual(result, { ok: true, value: 1 })
assert.deepEqual(await pipeline.execute(-1), { ok: false, error: [{ path: [], cause: { code: 'predicateFailed', payload: { value: -1 } } }] })
export const definition = pipeline.definition.steps[0]!
