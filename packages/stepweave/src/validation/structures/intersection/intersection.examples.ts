import assert from 'node:assert/strict'
// #region usage
import { createBuilder } from 'stepweave'
import { intersection, number, object, string } from 'stepweave/validation'

const v = createBuilder({ intersection, object, string, number })
const pipeline = v.intersection([
	v.object({ user: v.object({ name: v.string() }) }),
	v.object({ user: v.object({ age: v.number() }) }),
], 'collect-all')
const result = pipeline.execute({ user: { name: 'Ada', age: 25 } })
// #endregion usage
assert.deepEqual(result, { ok: true, value: { user: { name: 'Ada', age: 25 } } })
export const definition = pipeline.definition.steps[0]!
