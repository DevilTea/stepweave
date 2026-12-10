import assert from 'node:assert/strict'
// #region usage
import { createBuilder } from 'stepweave'
import { map, number, string } from 'stepweave/validation'

const v = createBuilder({ map, number, string })
const pipeline = v.map({ key: v.string()
	.transform(value => value.toUpperCase()), value: v.number() })
const result = pipeline.execute(new Map([['a', 1], ['b', 2]]))
// #endregion usage
assert.deepEqual(result, { ok: true, value: new Map([['A', 1], ['B', 2]]) })
export const definition = pipeline.definition.steps[0]!
