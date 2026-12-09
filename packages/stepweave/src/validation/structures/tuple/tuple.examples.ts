import assert from 'node:assert/strict'
// #region usage
import { createBuilder } from 'stepweave'
import { array, boolean, literal, string, tuple } from 'stepweave/validation'

const v = createBuilder({ array, boolean, literal, string, tuple })
const a = v.tuple([v.literal(1), v.literal(2)])
const b = v.tuple([v.literal(3), v.literal(4)])
const pipeline = v.tuple([
	{ spread: a, take: 2 },
	{ spread: v.array(v.boolean()), take: 'rest' },
	{ spread: b, take: 2 },
	v.string(),
])
const result = pipeline.execute([1, 2, true, 3, 4, 'x'])
// #endregion usage
assert.deepEqual(result, { ok: true, value: [1, 2, true, 3, 4, 'x'] })
assert.deepEqual(pipeline.execute([1, 2, 3, 4, 'x']), { ok: true, value: [1, 2, 3, 4, 'x'] })
export const definition = pipeline.definition.steps[0]!
