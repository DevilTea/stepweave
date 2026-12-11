import assert from 'node:assert/strict'
// #region usage
import { createBuilder } from 'stepweave'
import { mac, string } from 'stepweave/validation'

const pipeline = createBuilder({ mac, string })
	.string()
	.mac()
const result = pipeline.execute('00:1A:2B:3C:4D:5E')
// #endregion usage
assert.deepEqual(result, { ok: true, value: '00:1A:2B:3C:4D:5E' })
assert.deepEqual(pipeline.execute('00:1A-2B:3C:4D:5E'), { ok: false, error: [{ path: [], cause: { code: 'notMac', payload: { value: '00:1A-2B:3C:4D:5E' } } }] })
export const definition = pipeline.definition.steps.at(-1)!
